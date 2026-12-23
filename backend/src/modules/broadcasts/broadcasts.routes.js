
import { Router } from "express";
import sanitizeHtml from "sanitize-html";
import { htmlToText } from "html-to-text";

import { getDatabasePool } from "../../config/database.js";
import { requireAdminAuth } from "../../middleware/requireAdminAuth.js";
import { requireCsrf } from "../../middleware/csrfProtection.js";
import { notifyUsers } from "../notifications/notification.service.js";
import { getSender } from "../notifications/notificationEmail.worker.js";
import { supabaseAdmin } from "../../config/supabase.js";

const router = Router();

const LIVE =
  "active = true AND (ends_at IS NULL OR ends_at > now())";

const CACHE_TTL = 15000;
const USER_PAGE_SIZE = 1000;
const EMAIL_BATCH_SIZE = 50;

const MAX_TITLE_LENGTH = 200;
const MAX_BODY_LENGTH = 30000;

const MAINTENANCE_MODES = new Set([
  null,
  "full",
  "read_only",
]);

let cache = {
  at: 0,
  rows: [],
};

const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// --------------------------------------------------
// HTML SANITIZATION
// --------------------------------------------------

const RICH_TAGS = [
  "p",
  "div",
  "br",
  "b",
  "strong",
  "i",
  "em",
  "u",
  "s",
  "strike",
  "del",
  "code",
  "a",
  "hr",
  "h2",
  "h3",
  "h6",
  "ul",
  "ol",
  "li",
];

const safeHtml = (value = "") => {
  return sanitizeHtml(value, {
    allowedTags: RICH_TAGS,

    allowedAttributes: {
      a: ["href"],
    },

    allowedSchemes: [
      "http",
      "https",
      "mailto",
      "tel",
    ],

    allowedSchemesByTag: {
      a: ["http", "https", "mailto", "tel"],
    },

    allowProtocolRelative: false,

    disallowedTagsMode: "discard",
  });
};

// Convert rich text to readable plain text.
const toPlainText = (value = "") => {
  const clean = safeHtml(value);

  return htmlToText(clean, {
    wordwrap: false,
    selectors: [
      {
        selector: "a",
        options: {
          hideLinkHrefIfSameAsText: true,
        },
      },
      {
        selector: "hr",
        format: "skip",
      },
    ],
  })
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

// Determine whether the message contains supported rich formatting.
const hasRichFormatting = (value = "") =>
  /<\/?(p|div|br|b|strong|i|em|u|s|strike|del|code|a|hr|h[236]|ul|ol|li)\b[^>]*>/i.test(
    value
  );

// --------------------------------------------------
// VALIDATION HELPERS
// --------------------------------------------------

function validateTitle(value) {
  if (typeof value !== "string") {
    return "Add a valid title.";
  }

  const title = value.trim();

  if (!title) return "Add a title.";

  if (title.length > MAX_TITLE_LENGTH) {
    return `Title cannot exceed ${MAX_TITLE_LENGTH} characters.`;
  }

  return null;
}

function validateBody(value) {
  if (typeof value !== "string") {
    return "Add a valid message.";
  }

  if (!value.trim()) {
    return "Add a message.";
  }

  if (value.length > MAX_BODY_LENGTH) {
    return `Message cannot exceed ${MAX_BODY_LENGTH} characters.`;
  }

  if (!toPlainText(value)) {
    return "Message cannot be empty.";
  }

  return null;
}

function validateMaintenance(value) {
  if (!MAINTENANCE_MODES.has(value)) {
    return "Invalid maintenance mode.";
  }

  return null;
}

function parseEndsAt(value) {
  if (value === null || value === "") {
    return { valid: true, value: null };
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? { valid: false }
      : { valid: true, value };
  }

  if (typeof value !== "string") {
    return { valid: false };
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return { valid: false };
  }

  return { valid: true, value: date };
}

// --------------------------------------------------
// CACHE
// --------------------------------------------------

function invalidateCache() {
  cache.at = 0;
  cache.rows = [];
}

async function live() {
  if (Date.now() - cache.at > CACHE_TTL) {
    const { rows } = await getDatabasePool().query(`
      SELECT
        id,
        title,
        body,
        maintenance,
        active,
        created_at,
        ends_at
      FROM public.broadcasts
      WHERE ${LIVE}
      ORDER BY created_at DESC
    `);

    cache = {
      at: Date.now(),
      rows,
    };
  }

  return cache.rows;
}

// --------------------------------------------------
// MAINTENANCE GUARD
// --------------------------------------------------

export async function maintenanceGuard(req, res, next) {
  try {
    const bypass =
      /^\/(admin|auth\/admin|auth\/csrf|broadcasts|payments\/webhook)(\/|$)/.test(
        req.path
      );

    if (bypass) return next();

    const rows = await live();

    const full = rows.some(
      (r) => r.maintenance === "full"
    );

    const readOnly = rows.some(
      (r) => r.maintenance === "read_only"
    );

    const isSafeMethod = [
      "GET",
      "HEAD",
      "OPTIONS",
    ].includes(req.method);

    const isAuthAction =
      /\/(login|logout|refresh)$/.test(req.path);

    if (
      full ||
      (readOnly && !isSafeMethod && !isAuthAction)
    ) {
      return res.status(503).json({
        success: false,
        message:
          "ERANDER is under maintenance. Please try again later.",
      });
    }

    return next();
  } catch (error) {
    console.error(
      "Maintenance check:",
      error.message
    );

    // Fail open: application remains accessible
    // if the maintenance database check fails.
    return next();
  }
}

// --------------------------------------------------
// BROADCAST DELIVERY
// --------------------------------------------------

async function deliver(item) {
  const sender = getSender();

  const text = toPlainText(item.body);

  const html = hasRichFormatting(item.body)
    ? safeHtml(item.body)
    : undefined;

  // Process users in pages instead of loading
  // the entire user database into memory.
  for (
    let page = 1;
    ;
    page += 1
  ) {
    const {
      data,
      error,
    } = await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage: USER_PAGE_SIZE,
    });

    if (error) throw error;

    const users = data.users || [];

    if (!users.length) break;

    // In-app notifications.
    const userIds = users.map((u) => u.id);

    await notifyUsers(userIds, {
      type: "broadcast",
      title: item.title,
      body: text,
      actionUrl: "/dashboard",
      entityType: "broadcast",
      entityId: item.id,
      dedupeKey: `broadcast:${item.id}`,
    });

    // Email notifications.
    if (sender) {
      const emails = users
        .map((u) => u.email)
        .filter(Boolean);

      for (
        let i = 0;
        i < emails.length;
        i += EMAIL_BATCH_SIZE
      ) {
        await sender.mailer.sendMail({
          from: sender.from,
          bcc: emails.slice(
            i,
            i + EMAIL_BATCH_SIZE
          ),
          subject: item.title,
          text,
          ...(html ? { html } : {}),
        });
      }
    }

    if (users.length < USER_PAGE_SIZE) break;
  }
}

// --------------------------------------------------
// PUBLIC: LIST ACTIVE BROADCASTS
// --------------------------------------------------

router.get(
  "/broadcasts",
  wrap(async (req, res) => {
    res.json({
      success: true,
      data: await live(),
    });
  })
);

// --------------------------------------------------
// ADMIN: LIST ALL BROADCASTS
// --------------------------------------------------

router.get(
  "/admin/broadcasts",
  requireAdminAuth,
  wrap(async (req, res) => {
    const { rows } = await getDatabasePool().query(`
      SELECT *
      FROM public.broadcasts
      ORDER BY created_at DESC
    `);

    res.json({
      success: true,
      data: rows,
    });
  })
);

// --------------------------------------------------
// ADMIN: GET SINGLE BROADCAST
// --------------------------------------------------

router.get(
  "/admin/broadcasts/:id",
  requireAdminAuth,
  wrap(async (req, res) => {
    const { rows } = await getDatabasePool().query(
      `
        SELECT *
        FROM public.broadcasts
        WHERE id = $1
      `,
      [req.params.id]
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: "Broadcast not found.",
      });
    }

    res.json({
      success: true,
      data: rows[0],
    });
  })
);

// --------------------------------------------------
// ADMIN: CREATE BROADCAST
// --------------------------------------------------

router.post(
  "/admin/broadcasts",
  requireAdminAuth,
  requireCsrf,
  wrap(async (req, res) => {
    const {
      title,
      body,
      maintenance = null,
      endsAt = null,
    } = req.body || {};

    const titleError = validateTitle(title);
    const bodyError = validateBody(body);
    const maintenanceError =
      validateMaintenance(maintenance);

    const parsedEndsAt = parseEndsAt(endsAt);

    if (titleError || bodyError || maintenanceError) {
      return res.status(400).json({
        success: false,
        message:
          titleError ||
          bodyError ||
          maintenanceError,
      });
    }

    if (!parsedEndsAt.valid) {
      return res.status(400).json({
        success: false,
        message: "Invalid broadcast expiry date.",
      });
    }

    const cleanTitle = title.trim().replace(/[\r\n]+/g, " ");
    const cleanBody = safeHtml(body);

    const { rows } = await getDatabasePool().query(
      `
        INSERT INTO public.broadcasts
          (title, body, maintenance, ends_at)
        VALUES ($1, $2, $3, $4)
        RETURNING *
      `,
      [
        cleanTitle,
        cleanBody,
        maintenance,
        parsedEndsAt.value,
      ]
    );

    const item = rows[0];

    invalidateCache();

    // Delivery happens separately from the HTTP response.
    deliver(item).catch((error) => {
      console.error(
        "Broadcast delivery:",
        error.message
      );
    });

    res.status(201).json({
      success: true,
      message: "Broadcast published.",
      data: item,
    });
  })
);

// --------------------------------------------------
// ADMIN: UPDATE BROADCAST
// --------------------------------------------------

router.patch(
  "/admin/broadcasts/:id",
  requireAdminAuth,
  requireCsrf,
  wrap(async (req, res) => {
    const {
      title,
      body,
      maintenance,
      endsAt,
      active,
    } = req.body || {};

    const fields = [];
    const values = [];

    let i = 1;

    if (title !== undefined) {
      const error = validateTitle(title);

      if (error) {
        return res.status(400).json({
          success: false,
          message: error,
        });
      }

      fields.push(`title = $${i++}`);
      values.push(
        title.trim().replace(/[\r\n]+/g, " ")
      );
    }

    if (body !== undefined) {
      const error = validateBody(body);

      if (error) {
        return res.status(400).json({
          success: false,
          message: error,
        });
      }

      fields.push(`body = $${i++}`);
      values.push(safeHtml(body));
    }

    if (maintenance !== undefined) {
      const error = validateMaintenance(maintenance);

      if (error) {
        return res.status(400).json({
          success: false,
          message: error,
        });
      }

      fields.push(`maintenance = $${i++}`);
      values.push(maintenance);
    }

    if (endsAt !== undefined) {
      const parsed = parseEndsAt(endsAt);

      if (!parsed.valid) {
        return res.status(400).json({
          success: false,
          message: "Invalid broadcast expiry date.",
        });
      }

      fields.push(`ends_at = $${i++}`);
      values.push(parsed.value);
    }

    if (active !== undefined) {
      if (typeof active !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "Active must be a boolean.",
        });
      }

      fields.push(`active = $${i++}`);
      values.push(active);
    }

    if (!fields.length) {
      return res.status(400).json({
        success: false,
        message: "No fields to update.",
      });
    }

    values.push(req.params.id);

    const { rows } = await getDatabasePool().query(
      `
        UPDATE public.broadcasts
        SET ${fields.join(", ")}
        WHERE id = $${i}
        RETURNING *
      `,
      values
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: "Broadcast not found.",
      });
    }

    invalidateCache();

    res.json({
      success: true,
      message: "Broadcast updated.",
      data: rows[0],
    });
  })
);

// --------------------------------------------------
// ADMIN: END BROADCAST
// --------------------------------------------------

router.post(
  "/admin/broadcasts/:id/end",
  requireAdminAuth,
  requireCsrf,
  wrap(async (req, res) => {
    const { rowCount } = await getDatabasePool().query(
      `
        UPDATE public.broadcasts
        SET active = false
        WHERE id = $1
      `,
      [req.params.id]
    );

    if (!rowCount) {
      return res.status(404).json({
        success: false,
        message: "Broadcast not found.",
      });
    }

    invalidateCache();

    res.json({
      success: true,
      message: "Broadcast ended.",
    });
  })
);

// --------------------------------------------------
// ADMIN: DELETE BROADCAST
// --------------------------------------------------

router.delete(
  "/admin/broadcasts/:id",
  requireAdminAuth,
  requireCsrf,
  wrap(async (req, res) => {
    const { rowCount } = await getDatabasePool().query(
      `
        DELETE FROM public.broadcasts
        WHERE id = $1
      `,
      [req.params.id]
    );

    if (!rowCount) {
      return res.status(404).json({
        success: false,
        message: "Broadcast not found.",
      });
    }

    invalidateCache();

    res.json({
      success: true,
      message: "Broadcast deleted.",
    });
  })
);

// --------------------------------------------------
// ADMIN: REDELIVER BROADCAST
// --------------------------------------------------

router.post(
  "/admin/broadcasts/:id/redeliver",
  requireAdminAuth,
  requireCsrf,
  wrap(async (req, res) => {
    const { rows } = await getDatabasePool().query(
      `
        SELECT *
        FROM public.broadcasts
        WHERE id = $1
      `,
      [req.params.id]
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: "Broadcast not found.",
      });
    }

    const item = rows[0];

    if (!item.active) {
      return res.status(400).json({
        success: false,
        message:
          "Cannot redeliver an inactive broadcast. Reactivate it first.",
      });
    }

    deliver(item).catch((error) => {
      console.error(
        "Broadcast redelivery:",
        error.message
      );
    });

    res.json({
      success: true,
      message: "Broadcast redelivery started.",
      data: item,
    });
  })
);

export default router;
