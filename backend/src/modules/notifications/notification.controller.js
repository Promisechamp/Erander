import { getDatabasePool } from "../../config/database.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validUuid(value) {
  return typeof value === "string" && UUID.test(value);
}

/**
 * One notification implementation, two scopes.
 *
 *  personal : the user's own notifications that are NOT about a business
 *  business : notifications about the active business (data.business_id or a
 *             business errand) delivered to a member of that business
 *
 * The business id comes from the verified membership (requireBusinessAuth) and
 * is UUID-checked, so it is safe to inline as a literal; positional parameters
 * therefore stay identical between the two scopes.
 */
function scopeSql(req, alias = "n") {
  // Admins are also ordinary users (same recipient_id), so split by destination.
  const isAdminItem = `(COALESCE(${alias}.action_url, '') LIKE '/admin%' OR ${alias}.notification_type LIKE 'admin\\_%')`;
  if (req.admin) return isAdminItem;
  const businessId = req.business?.business_id;
  if (businessId) {
    if (!validUuid(businessId)) throw new Error("Invalid business scope.");
    return `NOT ${isAdminItem} AND (${alias}.data->>'business_id' = '${businessId}'
      OR EXISTS (SELECT 1 FROM public.erands e WHERE e.id = ${alias}.entity_id AND e.business_id = '${businessId}'::uuid))
      AND EXISTS (SELECT 1 FROM public.business_members bm
                   WHERE bm.user_id = ${alias}.recipient_id AND bm.business_id = '${businessId}'::uuid
                     AND bm.membership_status = 'active')`;
  }
  return `NOT ${isAdminItem} AND COALESCE(${alias}.data->>'business_id', '') = ''
    AND NOT EXISTS (SELECT 1 FROM public.erands e WHERE e.id = ${alias}.entity_id AND e.business_id IS NOT NULL)`;
}

export async function listNotifications(req, res, next) {
  try {
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const before = req.query.before && validUuid(req.query.before) ? req.query.before : null;
    const db = getDatabasePool();
    const [items, count] = await Promise.all([
      db.query(
        `SELECT n.id, n.notification_type, n.title, n.body, n.action_url, n.entity_type,
                n.entity_id, n.data, n.read_at, n.created_at
           FROM public.user_notifications n
          WHERE n.recipient_id = $1::uuid
            AND ${scopeSql(req, "n")}
            AND ($2::uuid IS NULL OR n.created_at < (
              SELECT n2.created_at FROM public.user_notifications n2
               WHERE n2.id = $2::uuid AND n2.recipient_id = $1::uuid
                 AND ${scopeSql(req, "n2")}
            ))
          ORDER BY n.created_at DESC LIMIT $3`, [req.user.id, before, limit]
      ),
      db.query(`SELECT count(*)::integer AS unread_count
        FROM public.user_notifications n
        WHERE n.recipient_id = $1::uuid AND n.read_at IS NULL
          AND ${scopeSql(req, "n")}`, [req.user.id]),
    ]);
    return res.json({ success: true, data: { notifications: items.rows, unreadCount: count.rows[0]?.unread_count || 0 } });
  } catch (error) { next(error); }
}

export async function markNotificationRead(req, res, next) {
  try {
    const { notificationId } = req.params;
    if (!validUuid(notificationId)) return res.status(400).json({ success: false, message: "The notification ID is invalid." });
    const result = await getDatabasePool().query(
      `UPDATE public.user_notifications n SET read_at = COALESCE(n.read_at, now())
        WHERE n.id = $1::uuid AND n.recipient_id = $2::uuid
          AND ${scopeSql(req, "n")}
        RETURNING n.id, n.read_at`, [notificationId, req.user.id]
    );
    if (!result.rowCount) return res.status(404).json({ success: false, message: "Notification not found." });
    return res.json({ success: true, data: result.rows[0] });
  } catch (error) { next(error); }
}

export async function markAllNotificationsRead(req, res, next) {
  try {
    const result = await getDatabasePool().query(
      `UPDATE public.user_notifications n SET read_at = now()
        WHERE n.recipient_id = $1::uuid AND n.read_at IS NULL
          AND ${scopeSql(req, "n")}`, [req.user.id]
    );
    return res.json({ success: true, data: { updated: result.rowCount } });
  } catch (error) { next(error); }
}

export async function deleteNotification(req, res, next) {
  try {
    const { notificationId } = req.params;
    if (!validUuid(notificationId)) return res.status(400).json({ success: false, message: "The notification ID is invalid." });
    const result = await getDatabasePool().query(
      `DELETE FROM public.user_notifications n
        WHERE n.id = $1::uuid AND n.recipient_id = $2::uuid
          AND ${scopeSql(req, "n")}
        RETURNING n.id`,
      [notificationId, req.user.id]
    );
    if (!result.rowCount) return res.status(404).json({ success: false, message: "Notification not found." });
    return res.json({ success: true, data: { deleted: 1, id: notificationId } });
  } catch (error) { next(error); }
}

export async function deleteNotifications(req, res, next) {
  try {
    const ids = Array.isArray(req.body?.ids) ? [...new Set(req.body.ids)] : [];
    if (!ids.length || ids.length > 100 || ids.some((id) => !validUuid(id))) {
      return res.status(400).json({ success: false, message: "Provide between 1 and 100 valid notification IDs." });
    }
    const result = await getDatabasePool().query(
      `DELETE FROM public.user_notifications n
        WHERE n.recipient_id = $1::uuid AND n.id = ANY($2::uuid[])
          AND ${scopeSql(req, "n")}
        RETURNING n.id`,
      [req.user.id, ids]
    );
    return res.json({ success: true, data: { deleted: result.rowCount, ids: result.rows.map((row) => row.id) } });
  } catch (error) { next(error); }
}
