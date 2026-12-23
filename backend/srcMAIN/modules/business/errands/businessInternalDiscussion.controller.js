import { createHash, randomUUID } from "node:crypto";
import { getDatabasePool } from "../../../config/database.js";
import { supabaseAdmin } from "../../../config/supabase.js";
import { notifyUsers } from "../../notifications/notification.service.js";

const IMAGE_LIMIT = 650 * 1024;
const ALLOWED_IMAGES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

class DiscussionError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new DiscussionError(status, message); };
const validUuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value || ""));

function parseImage(value) {
  if (!value) return null;
  if (typeof value !== "object") fail(400, "The image attachment is invalid.");
  const filename = String(value.filename || "image").replace(/[\\/\0-\x1f]/g, "_").slice(0, 180);
  const match = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(String(value.dataUrl || ""));
  if (!match || !ALLOWED_IMAGES.has(match[1])) fail(400, "Attach a JPG, PNG, WEBP or GIF image.");
  const data = Buffer.from(match[2], "base64");
  if (!data.length || data.length > IMAGE_LIMIT) fail(400, "Images must be 650 KB or smaller for secure in-app messaging.");
  return { filename, mimeType: match[1], data, sha256: createHash("sha256").update(data).digest("hex") };
}

function handleError(res, error) {
  if (error instanceof DiscussionError) return res.status(error.status).json({ success: false, message: error.message });
  if (error?.code === "23505") return res.status(409).json({ success: false, message: "The discussion already exists. Refresh and try again." });
  if (error?.code === "23514" || error?.code === "23503") return res.status(400).json({ success: false, message: error.message || "This discussion action is not allowed." });
  console.error("Business internal discussion error:", error);
  return res.status(500).json({ success: false, message: "We couldn't complete that discussion action." });
}

async function requireActiveBusinessMember(db, businessId, userId, { lock = false } = {}) {
  const result = await db.query(
    `SELECT bm.id, bm.membership_role
       FROM public.business_members bm
      WHERE bm.business_id = $1::uuid AND bm.user_id = $2::uuid
        AND bm.membership_status = 'active'
      LIMIT 1 ${lock ? "FOR SHARE" : ""}`,
    [businessId, userId],
  );
  if (!result.rows[0]) fail(404, "This business discussion is not available in your workspace.");
  return result.rows[0];
}

async function syncActiveParticipants(db, chatId, businessId) {
  await db.query(
    `INSERT INTO public.erand_chat_participants
       (chat_id, profile_id, participant_role, disclosure_accepted_at)
     SELECT $1::uuid, bm.user_id, 'business_member', NOW()
       FROM public.business_members bm
      WHERE bm.business_id = $2::uuid AND bm.membership_status = 'active'
     ON CONFLICT (chat_id, profile_id) DO NOTHING`,
    [chatId, businessId],
  );
}

export async function openBusinessInternalDiscussion(req, res) {
  const { errandId } = req.params;
  if (!validUuid(errandId)) return res.status(400).json({ success: false, message: "The errand ID is invalid." });
  const db = getDatabasePool();
  const client = await db.connect();
  try {
    const businessId = req.business?.business_id;
    const userId = req.user?.id;
    if (!businessId || !userId) fail(401, "A valid business session is required.");
    await client.query("BEGIN");
    await requireActiveBusinessMember(client, businessId, userId, { lock: true });
    const errandResult = await client.query(
      `SELECT id, reference_code, title FROM public.erands
        WHERE id = $1::uuid AND business_id = $2::uuid AND deleted_at IS NULL
        FOR SHARE`,
      [errandId, businessId],
    );
    if (!errandResult.rows[0]) fail(404, "This business errand could not be found.");
    let chatResult = await client.query(
      `SELECT id FROM public.erand_chats
        WHERE erand_id = $1::uuid AND chat_type = 'business_internal'
        FOR UPDATE`,
      [errandId],
    );
    let chatId = chatResult.rows[0]?.id;
    let created = false;
    if (!chatId) {
      const inserted = await client.query(
        `INSERT INTO public.erand_chats
           (erand_id, customer_id, erander_id, chat_type, business_id, status)
         VALUES ($1::uuid, NULL, NULL, 'business_internal', $2::uuid, 'open')
         ON CONFLICT (erand_id) WHERE chat_type = 'business_internal' DO NOTHING
         RETURNING id`,
        [errandId, businessId],
      );
      chatId = inserted.rows[0]?.id;
      created = Boolean(chatId);
      if (!chatId) {
        chatResult = await client.query(
          `SELECT id FROM public.erand_chats
            WHERE erand_id = $1::uuid AND chat_type = 'business_internal'
            FOR UPDATE`,
          [errandId],
        );
        chatId = chatResult.rows[0]?.id;
      }
      if (!chatId) fail(500, "The internal discussion could not be created.");
    }
    await syncActiveParticipants(client, chatId, businessId);
    if (created) {
      await client.query(
        `INSERT INTO public.erand_chat_events (chat_id, actor_id, event_type, details)
         VALUES ($1::uuid, $2::uuid, 'created', jsonb_build_object('chat_type','business_internal','business_id',$3::text))`,
        [chatId, userId, businessId],
      );
    }
    await client.query(
      `UPDATE public.erand_chat_participants SET last_read_at = NOW()
        WHERE chat_id = $1::uuid AND profile_id = $2::uuid`,
      [chatId, userId],
    );
    await client.query("COMMIT");
    return res.json({ success: true, data: { chatId, created } });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    return handleError(res, error);
  } finally { client.release(); }
}

async function getDiscussionAccess(db, chatId, businessId, userId, { lock = false } = {}) {
  await requireActiveBusinessMember(db, businessId, userId, { lock });
  const result = await db.query(
    `SELECT c.id, c.erand_id, c.business_id, c.status, c.created_at, c.last_message_at,
            e.reference_code, e.title AS errand_title,
            cp.last_read_at,
            COALESCE(unread.unread_count, 0)::int AS unread_count
       FROM public.erand_chats c
       JOIN public.erands e ON e.id = c.erand_id AND e.business_id = c.business_id
       JOIN public.erand_chat_participants cp ON cp.chat_id = c.id AND cp.profile_id = $3::uuid
       LEFT JOIN LATERAL (
         SELECT count(*) AS unread_count FROM public.erand_chat_messages m
          WHERE m.chat_id = c.id AND m.sender_id <> $3::uuid
            AND (cp.last_read_at IS NULL OR m.created_at > cp.last_read_at)
       ) unread ON TRUE
      WHERE c.id = $1::uuid AND c.business_id = $2::uuid
        AND c.chat_type = 'business_internal'
      LIMIT 1 ${lock ? "FOR UPDATE OF c, cp" : ""}`,
    [chatId, businessId, userId],
  );
  if (!result.rows[0]) fail(404, "This business discussion could not be found.");
  return result.rows[0];
}

async function getDiscussionMessages(db, chatId, before, limit) {
  const result = await db.query(
    `SELECT m.id, m.chat_id, m.sender_id, m.message_type, m.body,
            m.reply_to_message_id, m.created_at,
            COALESCE(NULLIF(p.display_name, ''), NULLIF(concat_ws(' ', p.first_name, p.last_name), ''), 'Business member') AS sender_name,
            p.avatar_url, reply.body AS reply_body, reply.sender_id AS reply_sender_id,
            COALESCE(NULLIF(rp.display_name, ''), concat_ws(' ', rp.first_name, rp.last_name)) AS reply_sender_name,
            a.id AS attachment_id, a.original_filename, a.mime_type, a.size_bytes
       FROM public.erand_chat_messages m
       JOIN public.profiles p ON p.id = m.sender_id
       LEFT JOIN public.erand_chat_messages reply ON reply.chat_id = m.chat_id AND reply.id = m.reply_to_message_id
       LEFT JOIN public.profiles rp ON rp.id = reply.sender_id
       LEFT JOIN public.erand_chat_attachments a ON a.message_id = m.id
      WHERE m.chat_id = $1::uuid AND ($2::timestamptz IS NULL OR m.created_at < $2::timestamptz)
      ORDER BY m.created_at DESC LIMIT $3`,
    [chatId, before, Math.min(Math.max(Number(limit) || 100, 1), 500)],
  );
  return result.rows.reverse();
}

export async function getBusinessInternalDiscussion(req, res) {
  try {
    const { chatId } = req.params;
    if (!validUuid(chatId)) fail(400, "The discussion ID is invalid.");
    const businessId = req.business?.business_id;
    const userId = req.user?.id;
    const db = getDatabasePool();
    const chat = await getDiscussionAccess(db, chatId, businessId, userId);
    const messages = await getDiscussionMessages(db, chatId, req.query.before || null, req.query.limit);
    await db.query(
      `UPDATE public.erand_chat_participants SET last_read_at = NOW()
        WHERE chat_id = $1::uuid AND profile_id = $2::uuid`,
      [chatId, userId],
    );
    const members = await db.query(
      `SELECT bm.user_id, bm.membership_role,
              COALESCE(NULLIF(p.display_name, ''), NULLIF(concat_ws(' ', p.first_name, p.last_name), ''), 'Business member') AS display_name,
              p.avatar_url
         FROM public.business_members bm JOIN public.profiles p ON p.id = bm.user_id
        WHERE bm.business_id = $1::uuid AND bm.membership_status = 'active'
        ORDER BY CASE bm.membership_role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, display_name`,
      [businessId],
    );
    return res.json({ success: true, data: { chat, messages, members: members.rows, viewerId: userId } });
  } catch (error) { return handleError(res, error); }
}

export async function sendBusinessInternalMessage(req, res) {
  const { chatId } = req.params;
  if (!validUuid(chatId)) return res.status(400).json({ success: false, message: "The discussion ID is invalid." });
  const db = getDatabasePool();
  const client = await db.connect();
  let uploadedPath = null;
  try {
    const businessId = req.business?.business_id;
    const userId = req.user?.id;
    const body = typeof req.body?.body === "string" ? req.body.body.trim() : "";
    const replyTo = req.body?.replyToMessageId || null;
    const image = parseImage(req.body?.image);
    if (!body && !image) fail(400, "Write a message or attach an image.");
    if (body.length > 5000) fail(400, "Messages cannot exceed 5,000 characters.");
    if (replyTo && !validUuid(replyTo)) fail(400, "The reply reference is invalid.");
    await client.query("BEGIN");
    const chat = await getDiscussionAccess(client, chatId, businessId, userId, { lock: true });
    if (chat.status !== "open") fail(409, "This discussion is closed.");
    if (replyTo) {
      const reply = await client.query(
        `SELECT id FROM public.erand_chat_messages
          WHERE id = $1::uuid AND chat_id = $2::uuid AND message_type = 'text'`,
        [replyTo, chatId],
      );
      if (!reply.rows[0]) fail(400, "You can reply only to a text message in this discussion.");
    }
    const messageType = image ? "image" : "text";
    const inserted = await client.query(
      `INSERT INTO public.erand_chat_messages (chat_id, sender_id, message_type, body, reply_to_message_id)
       VALUES ($1::uuid, $2::uuid, $3, $4, $5::uuid) RETURNING id, created_at`,
      [chatId, userId, messageType, body || null, replyTo],
    );
    const message = inserted.rows[0];
    if (image) {
      if (!supabaseAdmin) fail(503, "Image sharing is not configured yet.");
      uploadedPath = `${chatId}/${message.id}/${randomUUID()}-${image.filename}`;
      const upload = await supabaseAdmin.storage.from("chat-attachments").upload(uploadedPath, image.data, {
        contentType: image.mimeType, cacheControl: "0", upsert: false,
      });
      if (upload.error) fail(502, "The image could not be securely uploaded.");
      await client.query(
        `INSERT INTO public.erand_chat_attachments
          (chat_id, message_id, original_filename, mime_type, size_bytes, sha256, storage_path)
         VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7)`,
        [chatId, message.id, image.filename, image.mimeType, image.data.length, image.sha256, uploadedPath],
      );
    }
    await client.query(`UPDATE public.erand_chats SET last_message_at = $2 WHERE id = $1::uuid`, [chatId, message.created_at]);
    await client.query(
      `UPDATE public.erand_chat_participants SET last_read_at = NOW()
        WHERE chat_id = $1::uuid AND profile_id = $2::uuid`,
      [chatId, userId],
    );
    await client.query(
      `INSERT INTO public.erand_chat_events (chat_id, actor_id, event_type, details)
       VALUES ($1::uuid, $2::uuid, 'business_message_sent', jsonb_build_object('message_id',$3::text))`,
      [chatId, userId, message.id],
    );
    const recipients = await client.query(
      `SELECT user_id FROM public.business_members
        WHERE business_id = $1::uuid AND membership_status = 'active' AND user_id <> $2::uuid`,
      [businessId, userId],
    );
    const errand = await client.query(`SELECT title, reference_code FROM public.erands WHERE id = $1::uuid`, [chat.erand_id]);
    await client.query("COMMIT");
    notifyUsers(recipients.rows.map((row) => row.user_id), {
      type: "business_internal_message",
      title: "New message in a business errand discussion",
      body: `${errand.rows[0]?.title || "A business errand"}: ${body || "An image was shared."}`.slice(0, 240),
      actionUrl: `/business/errands/${chat.erand_id}`,
      entityType: "erand",
      entityId: chat.erand_id,
      data: { business_id: businessId, chat_id: chatId, chat_type: "business_internal" },
      dedupeKey: `business-internal-chat:${message.id}`,
    }).catch((error) => console.error("Business discussion notifications failed:", error?.message));
    return res.status(201).json({ success: true, data: { message: {
      id: message.id, chat_id: chatId, sender_id: userId, message_type: messageType,
      body: body || null, reply_to_message_id: replyTo, created_at: message.created_at,
      attachment: image ? { original_filename: image.filename, mime_type: image.mimeType, size_bytes: image.data.length } : null,
    } } });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    if (uploadedPath && supabaseAdmin) await supabaseAdmin.storage.from("chat-attachments").remove([uploadedPath]).catch(() => {});
    return handleError(res, error);
  } finally { client.release(); }
}

export async function getBusinessInternalAttachment(req, res) {
  try {
    const { attachmentId } = req.params;
    if (!validUuid(attachmentId)) fail(400, "The attachment ID is invalid.");
    const businessId = req.business?.business_id;
    const userId = req.user?.id;
    await requireActiveBusinessMember(getDatabasePool(), businessId, userId);
    const result = await getDatabasePool().query(
      `SELECT a.storage_path, a.mime_type, a.original_filename
         FROM public.erand_chat_attachments a
         JOIN public.erand_chats c ON c.id = a.chat_id
         JOIN public.erand_chat_participants cp ON cp.chat_id = c.id AND cp.profile_id = $3::uuid
        WHERE a.id = $1::uuid AND c.business_id = $2::uuid
          AND c.chat_type = 'business_internal' AND cp.hidden_at IS NULL`,
      [attachmentId, businessId, userId],
    );
    const attachment = result.rows[0];
    if (!attachment) fail(404, "This discussion attachment could not be found.");
    if (!supabaseAdmin) fail(503, "Private chat image storage is not configured.");
    const download = await supabaseAdmin.storage.from("chat-attachments").download(attachment.storage_path);
    if (download.error || !download.data) fail(404, "This attachment could not be retrieved.");
    res.setHeader("Content-Type", attachment.mime_type);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(attachment.original_filename)}`);
    res.setHeader("Cache-Control", "private, no-store");
    return res.send(Buffer.from(await download.data.arrayBuffer()));
  } catch (error) { return handleError(res, error); }
}
