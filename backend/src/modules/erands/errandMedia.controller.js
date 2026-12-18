import { createHash, randomUUID } from "node:crypto";
import multer from "multer";
import { getDatabasePool } from "../../config/database.js";
import { supabaseAdmin } from "../../config/supabase.js";
import { ERRAND_MEDIA_BUCKET, getSignedMediaForEntity } from "./errandMedia.service.js";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export const errandImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter(_req, file, callback) {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      const error = new Error("Only JPEG, PNG, WEBP and GIF images are supported.");
      error.status = 400;
      return callback(error);
    }
    callback(null, true);
  },
});

function fail(res, status, message) {
  return res.status(status).json({ success: false, message });
}

function matchesImageSignature(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer)) return false;
  if (mimeType === "image/jpeg") return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === "image/png") return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mimeType === "image/webp") return buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  if (mimeType === "image/gif") return buffer.length >= 6 && ["GIF87a", "GIF89a"].includes(buffer.toString("ascii", 0, 6));
  return false;
}

function cleanFilename(value) {
  return String(value || "image")
    .trim()
    .replace(/[\r\n\\/]/g, "_")
    .replace(/[^\p{L}\p{N}._ -]/gu, "_")
    .slice(0, 160) || "image";
}

function validUuid(value) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function uploadError(res, error) {
  const status = error?.status || (error?.code === "LIMIT_FILE_SIZE" ? 413 : 400);
  return fail(res, status, error?.code === "LIMIT_FILE_SIZE" ? "Images must be 8 MB or smaller." : error?.message || "The image upload failed.");
}

async function storeImage({ file, userId, errandId, offerId = null, mediaScope, versionNumber = 1, attachmentPurpose = "general", erandItemId = null }) {
  if (!supabaseAdmin) throw Object.assign(new Error("Private media storage is not configured on the server."), { status: 503 });
  if (!file || !ALLOWED_MIME.has(file.mimetype) || !matchesImageSignature(file.buffer, file.mimetype)) {
    throw Object.assign(new Error("The uploaded file does not match a supported image format."), { status: 400 });
  }
  if (!file.size || file.size > MAX_IMAGE_BYTES) throw Object.assign(new Error("Images must be 8 MB or smaller."), { status: 413 });

  const extension = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" })[file.mimetype];
  const storagePath = `${errandId}/${mediaScope}/${randomUUID()}.${extension}`;
  const { error: storageError } = await supabaseAdmin.storage
    .from(ERRAND_MEDIA_BUCKET)
    .upload(storagePath, file.buffer, { contentType: file.mimetype, upsert: false, cacheControl: "3600" });
  if (storageError) throw Object.assign(new Error("The image could not be saved. Please try again."), { status: 502, cause: storageError });

  try {
    const result = await getDatabasePool().query(
      `INSERT INTO public.erand_media_attachments
         (errand_id, offer_id, uploaded_by, media_scope, version_number, original_filename,
          mime_type, size_bytes, sha256, storage_path, attachment_purpose, erand_item_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id, errand_id, offer_id, media_scope, version_number, original_filename,
                 mime_type, size_bytes, attachment_purpose, erand_item_id, created_at`,
      [errandId, offerId, userId, mediaScope, versionNumber, cleanFilename(file.originalname), file.mimetype, file.size,
       createHash("sha256").update(file.buffer).digest("hex"), storagePath, attachmentPurpose, erandItemId]
    );
    return result.rows[0];
  } catch (error) {
    await supabaseAdmin.storage.from(ERRAND_MEDIA_BUCKET).remove([storagePath]).catch(() => {});
    throw error;
  }
}

export async function uploadErrandImage(req, res) {
  const userId = req.user?.id;
  const errandId = req.params.id;
  if (!userId) return fail(res, 401, "Authentication is required.");
  if (!validUuid(errandId)) return fail(res, 400, "The errand ID is invalid.");
  const attachmentPurpose = String(req.body?.purpose || "general").trim().toLowerCase();
  const erandItemId = req.body?.item_id ? String(req.body.item_id) : null;
  const procurementPurposes = new Set(["receipt", "quantity_proof", "weight_proof", "purchase_evidence"]);
  if (attachmentPurpose !== "general" && !procurementPurposes.has(attachmentPurpose)) {
    return fail(res, 400, "Choose a valid evidence purpose.");
  }
  if (erandItemId && !validUuid(erandItemId)) return fail(res, 400, "The item ID is invalid.");
  if (procurementPurposes.has(attachmentPurpose) && !erandItemId) {
    return fail(res, 400, "Select the item this evidence belongs to.");
  }
  if (attachmentPurpose === "general" && erandItemId) {
    return fail(res, 400, "General errand images cannot be linked to a procurement item.");
  }
  try {
    const check = await getDatabasePool().query(
      `SELECT id, requested_by, business_id, assigned_erander_id, status, deleted_at, current_version
         FROM public.erands WHERE id = $1`, [errandId]
    );
    const errand = check.rows[0];
    if (!errand) return fail(res, 404, "This errand could not be found.");
    const authorizedBusiness = Boolean(req.business?.business_id && errand.business_id === req.business.business_id);
    const authorizedPersonal = !req.business && !errand.business_id && errand.requested_by === userId;
    const authorizedAssignedErander = !req.business && errand.assigned_erander_id === userId && procurementPurposes.has(attachmentPurpose);
    if (!authorizedBusiness && !authorizedPersonal && !authorizedAssignedErander) {
      return fail(res, 403, "You are not authorized to add evidence to this errand.");
    }
    if (authorizedAssignedErander) {
      const profile = await getDatabasePool().query(
        `SELECT account_status, user_roles FROM public.profiles WHERE id = $1::uuid`, [userId]
      );
      const roles = Array.isArray(profile.rows[0]?.user_roles) ? profile.rows[0].user_roles : [];
      if (profile.rows[0]?.account_status !== "active" || !roles.includes("erander")) {
        return fail(res, 403, "An active erander account is required to upload purchase evidence.");
      }
    }
    if (errand.deleted_at) return fail(res, 409, "Evidence cannot be added to a deleted errand.");

    if (authorizedAssignedErander && !["in_progress", "completion_submitted"].includes(errand.status)) {
      return fail(res, 409, "Purchase evidence can only be added while the errand is being executed or reviewed.");
    }
    if (!authorizedAssignedErander && !["open", "draft", "offer_selected", "awaiting_funding", "funded", "in_progress", "completion_submitted"].includes(errand.status)) {
      return fail(res, 409, "Images can no longer be added to this errand.");
    }
    if (erandItemId) {
      const item = await getDatabasePool().query(
        `SELECT procurement_status FROM public.erand_items WHERE id = $1::uuid AND erand_id = $2::uuid AND is_current = TRUE`,
        [erandItemId, errandId]
      );
      if (!item.rowCount) return fail(res, 404, "The selected current errand item could not be found.");
      if (item.rows[0].procurement_status === "approved") return fail(res, 409, "Additional evidence cannot be attached after this item is approved.");
    }

    const count = await getDatabasePool().query(
      `SELECT COUNT(*)::int AS count FROM public.erand_media_attachments
        WHERE errand_id = $1 AND attachment_purpose = $2`, [errandId, attachmentPurpose]
    );
    const limit = attachmentPurpose === "general" ? 5 : 30;
    if (count.rows[0].count >= limit) return fail(res, 409, `An errand can have up to ${limit} ${attachmentPurpose === "general" ? "general images" : "procurement evidence images"}.`);

    const attachment = await storeImage({
      file: req.file, userId, errandId, mediaScope: "errand",
      versionNumber: errand.current_version || 1, attachmentPurpose,
      erandItemId,
    });
    return res.status(201).json({ success: true, message: "Errand evidence uploaded.", data: { attachment } });
  } catch (error) {
    if (error?.status) return fail(res, error.status, error.message);
    console.error("Errand image upload failed:", error);
    return fail(res, 500, "The errand image could not be uploaded.");
  }
}

export async function uploadOfferImage(req, res) {
  const userId = req.user?.id;
  const offerId = req.params.offerId;
  if (!userId) return fail(res, 401, "Authentication is required.");
  if (!validUuid(offerId)) return fail(res, 400, "The offer ID is invalid.");
  try {
    const check = await getDatabasePool().query(
      `SELECT o.id, o.erand_id, o.offered_by, o.status, e.current_version
         FROM public.erand_offers o JOIN public.erands e ON e.id = o.erand_id
        WHERE o.id = $1`, [offerId]
    );
    const offer = check.rows[0];
    if (!offer) return fail(res, 404, "This offer could not be found.");
    if (offer.offered_by !== userId) return fail(res, 403, "Only the erander who submitted this offer can add offer images.");
    if (offer.status !== "pending") return fail(res, 409, "Images can only be added while an offer is pending.");
    const count = await getDatabasePool().query(
      `SELECT COUNT(*)::int AS count FROM public.erand_media_attachments WHERE offer_id = $1 AND media_scope = 'offer'`, [offerId]
    );
    if (count.rows[0].count >= 5) return fail(res, 409, "An offer can have up to five images.");
    const attachment = await storeImage({ file: req.file, userId, errandId: offer.erand_id, offerId, mediaScope: "offer", versionNumber: offer.current_version || 1 });
    return res.status(201).json({ success: true, message: "Offer image uploaded.", data: { attachment } });
  } catch (error) {
    if (error?.status) return fail(res, error.status, error.message);
    console.error("Offer image upload failed:", error);
    return fail(res, 500, "The offer image could not be uploaded.");
  }
}

export async function listErrandImages(req, res) {
  const userId = req.user?.id;
  const errandId = req.params.id;
  if (!userId) return fail(res, 401, "Authentication is required.");
  if (!validUuid(errandId)) return fail(res, 400, "The errand ID is invalid.");
  try {
    const access = await getDatabasePool().query(
      `SELECT 1 FROM public.erands e
        WHERE e.id = $1 AND (
          (e.business_id IS NULL AND e.requested_by = $2)
          OR ($3::uuid IS NOT NULL AND e.business_id = $3::uuid)
          OR e.assigned_erander_id = $2
          OR (e.category <> 'confidential' AND EXISTS (
            SELECT 1 FROM public.erand_offers o WHERE o.erand_id = e.id AND o.offered_by = $2
          ))
        )`, [errandId, userId, req.business?.business_id || null]
    );
    if (!access.rowCount) return fail(res, 403, "You are not authorized to view these images.");
    const media = await getSignedMediaForEntity(getDatabasePool(), { errandId });
    return res.json({ success: true, data: { media } });
  } catch (error) {
    console.error("Errand image retrieval failed:", error);
    return fail(res, 500, "Errand images could not be retrieved.");
  }
}

export async function listOfferImages(req, res) {
  const userId = req.user?.id;
  const offerId = req.params.offerId;
  if (!userId) return fail(res, 401, "Authentication is required.");
  if (!validUuid(offerId)) return fail(res, 400, "The offer ID is invalid.");
  try {
    const access = await getDatabasePool().query(
      `SELECT 1 FROM public.erand_offers o JOIN public.erands e ON e.id = o.erand_id
        WHERE o.id = $1 AND (
          o.offered_by = $2 OR (e.business_id IS NULL AND e.requested_by = $2)
          OR ($3::uuid IS NOT NULL AND e.business_id = $3::uuid)
          OR e.assigned_erander_id = $2
        )`, [offerId, userId, req.business?.business_id || null]
    );
    if (!access.rowCount) return fail(res, 403, "You are not authorized to view these offer images.");
    const media = await getSignedMediaForEntity(getDatabasePool(), { offerId });
    return res.json({ success: true, data: { media } });
  } catch (error) {
    console.error("Offer image retrieval failed:", error);
    return fail(res, 500, "Offer images could not be retrieved.");
  }
}

export function parseErrandImageUpload(req, res, next) {
  errandImageUpload.single("image")(req, res, (error) => {
    if (error) return uploadError(res, error);
    if (!req.file) return fail(res, 400, "Choose an image to upload.");
    next();
  });
}
