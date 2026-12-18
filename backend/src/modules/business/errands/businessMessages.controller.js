import { getDatabasePool } from "../../../config/database.js";

export async function listBusinessMessages(req, res, next) {
  try {
    const businessId = req.business?.business_id;
    const userId = req.user?.id;
    if (!businessId || !userId) {
      return res.status(401).json({ success: false, message: "A valid business session is required." });
    }
    const search = String(req.query.search || "").trim().slice(0, 100);
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pageSize = 30;
    const archived = req.query.archived === "true";
    const archivedFilter = archived ? "IS NOT NULL" : "IS NULL";
    const db = getDatabasePool();
    // Newly active members are added to each existing internal discussion before listing.
    await db.query(
      `INSERT INTO public.erand_chat_participants (chat_id, profile_id, participant_role, disclosure_accepted_at)
       SELECT c.id, bm.user_id, 'business_member', NOW()
         FROM public.erand_chats c
         JOIN public.business_members bm ON bm.business_id = c.business_id AND bm.membership_status = 'active'
        WHERE c.business_id = $1::uuid AND c.chat_type = 'business_internal'
       ON CONFLICT (chat_id, profile_id) DO NOTHING`, [businessId]);
    const filter = `e.business_id = $1::uuid
      AND c.chat_type IN ('customer_erander', 'business_internal')
      AND cp.profile_id = CASE WHEN c.chat_type = 'business_internal' THEN $2::uuid ELSE c.customer_id END
      AND cp.hidden_at IS NULL
      AND cp.archived_at ${archivedFilter}
      AND EXISTS (SELECT 1 FROM public.business_members bm WHERE bm.business_id = e.business_id AND bm.user_id = $2::uuid AND bm.membership_status = 'active')
      AND ($3 = '' OR e.title ILIKE '%' || $3 || '%' OR e.reference_code ILIKE '%' || $3 || '%'
        OR other.display_name ILIKE '%' || $3 || '%' OR other.first_name ILIKE '%' || $3 || '%' OR other.last_name ILIKE '%' || $3 || '%'
        OR (c.chat_type = 'business_internal' AND EXISTS (
          SELECT 1 FROM public.business_members bm2 JOIN public.profiles bp ON bp.id = bm2.user_id
           WHERE bm2.business_id = e.business_id AND bm2.membership_status = 'active'
             AND (bp.display_name ILIKE '%' || $3 || '%' OR bp.first_name ILIKE '%' || $3 || '%' OR bp.last_name ILIKE '%' || $3 || '%')
        )))`;
    const [count, rows] = await Promise.all([
      db.query(`SELECT count(*)::int AS total
        FROM public.erand_chats c
        JOIN public.erand_chat_participants cp ON cp.chat_id = c.id
        JOIN public.erands e ON e.id = c.erand_id
        LEFT JOIN public.profiles other ON other.id = CASE WHEN c.chat_type = 'customer_erander' THEN c.erander_id ELSE c.customer_id END
        WHERE ${filter}`, [businessId, userId, search]),
      db.query(`SELECT c.id, c.erand_id, c.chat_type, c.status, c.created_at, c.last_message_at,
          e.reference_code, e.title AS errand_title,
          other.id AS other_profile_id,
          CASE WHEN c.chat_type = 'business_internal' THEN 'Business team discussion'
            ELSE COALESCE(NULLIF(other.display_name, ''), NULLIF(concat_ws(' ', other.first_name, other.last_name), ''), 'ERANDER user') END AS other_display_name,
          other.avatar_url,
          CASE WHEN cp.disclosure_accepted_at IS NOT NULL THEN lm.body ELSE NULL END AS last_message_body,
          lm.sender_id AS last_message_sender_id,
          COALESCE(unread.unread_count, 0)::int AS unread_count,
          cp.archived_at
        FROM public.erand_chats c
        JOIN public.erand_chat_participants cp ON cp.chat_id = c.id
        JOIN public.erands e ON e.id = c.erand_id
        LEFT JOIN public.profiles other ON other.id = CASE WHEN c.chat_type = 'customer_erander' THEN c.erander_id ELSE c.customer_id END
        LEFT JOIN LATERAL (SELECT m.body, m.sender_id FROM public.erand_chat_messages m WHERE m.chat_id = c.id ORDER BY m.created_at DESC LIMIT 1) lm ON true
        LEFT JOIN LATERAL (SELECT count(*) AS unread_count FROM public.erand_chat_messages m WHERE m.chat_id = c.id AND m.sender_id <> cp.profile_id AND (cp.last_read_at IS NULL OR m.created_at > cp.last_read_at)) unread ON true
        WHERE ${filter}
        ORDER BY c.last_message_at DESC NULLS LAST, c.created_at DESC
        LIMIT $4 OFFSET $5`, [businessId, userId, search, pageSize, (page - 1) * pageSize]),
    ]);
    return res.json({ success: true, data: { chats: rows.rows, pagination: { page, pageSize, total: count.rows[0]?.total || 0, totalPages: Math.max(1, Math.ceil((count.rows[0]?.total || 0) / pageSize)) } } });
  } catch (error) { next(error); }
}

export async function listBusinessActivity(req, res, next) {
  try {
    const businessId = req.business?.business_id;
    const userId = req.user?.id;
    if (!businessId || !userId) {
      return res.status(401).json({ success: false, message: "A valid business session is required." });
    }
    const page = Math.max(1, Number.parseInt(req.query?.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query?.limit, 10) || 30));
    const offset = (page - 1) * limit;
    const db = getDatabasePool();
    const where = `n.recipient_id = $2::uuid
      AND EXISTS (SELECT 1 FROM public.business_members bm WHERE bm.user_id=n.recipient_id AND bm.business_id=$1::uuid AND bm.membership_status='active')
      AND (e.id IS NOT NULL OR n.data->>'business_id'=$1::text)`;
    const [result, count, unread] = await Promise.all([
      db.query(`SELECT n.id, n.notification_type, n.title, n.body, n.action_url,
              n.entity_type, n.entity_id, n.data, n.read_at, n.created_at,
              e.id AS business_errand_id, e.reference_code, e.title AS errand_title
         FROM public.user_notifications n
         LEFT JOIN public.erands e ON n.entity_id::text=e.id::text AND e.business_id=$1::uuid
        WHERE ${where}
        ORDER BY n.created_at DESC LIMIT $3 OFFSET $4`, [businessId, userId, limit, offset]),
      db.query(`SELECT COUNT(*)::int AS total FROM public.user_notifications n
        LEFT JOIN public.erands e ON n.entity_id::text=e.id::text AND e.business_id=$1::uuid WHERE ${where}`, [businessId, userId]),
      db.query(`SELECT COUNT(*)::int AS total FROM public.user_notifications n
        LEFT JOIN public.erands e ON n.entity_id::text=e.id::text AND e.business_id=$1::uuid WHERE ${where} AND n.read_at IS NULL`, [businessId, userId]),
    ]);
    const total=count.rows[0]?.total||0;
    return res.json({ success: true, data: { activity: result.rows, unreadCount: unread.rows[0]?.total||0, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total/limit)) } } });
  } catch (error) { next(error); }
}

export async function markBusinessActivityRead(req, res, next) {
  try {
    const businessId = req.business?.business_id;
    const userId = req.user?.id;
    const notificationId = req.params.notificationId;
    if (!businessId || !userId || !notificationId) {
      return res.status(400).json({ success: false, message: "A valid business notification is required." });
    }
    const result = await getDatabasePool().query(
      `UPDATE public.user_notifications n
          SET read_at = COALESCE(n.read_at, NOW())
        WHERE n.id = $1::uuid
          AND n.recipient_id = $3::uuid
          AND EXISTS (
            SELECT 1 FROM public.business_members bm
             WHERE bm.user_id = n.recipient_id
               AND bm.business_id = $2::uuid
               AND bm.membership_status = 'active'
          )
          AND (
            EXISTS (SELECT 1 FROM public.erands e WHERE e.id = n.entity_id AND e.business_id = $2::uuid)
            OR n.data->>'business_id' = $2::text
          )
        RETURNING n.id, n.read_at`,
      [notificationId, businessId, userId],
    );
    if (!result.rowCount) return res.status(404).json({ success: false, message: "Your business notification was not found." });
    return res.json({ success: true, data: result.rows[0] });
  } catch (error) { next(error); }
}
