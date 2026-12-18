import { getDatabasePool } from "../../../config/database.js";

function normalizeRoles(value) {
  if (Array.isArray(value)) return value.map((role) => String(role).trim().toLowerCase());
  if (typeof value === "string") {
    try { const parsed = JSON.parse(value); if (Array.isArray(parsed)) return parsed.map((role) => String(role).trim().toLowerCase()); } catch { return value.split(/[;,]/).map((role) => role.trim().toLowerCase()).filter(Boolean); }
  }
  return [];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function sendError(res, error) {
  if (error?.code === "23505") return res.status(409).json({ success: false, message: "This erander is already in your business favourites." });
  if (error?.code === "23503") return res.status(400).json({ success: false, message: "This favourite could not be saved." });
  console.error("Business favourites error:", error?.message || error);
  return res.status(500).json({ success: false, message: "We couldn't process business favourites right now." });
}

export async function listBusinessFavoriteErranders(req, res) {
  try {
    const businessId = req.business?.business_id;
    if (!businessId) return res.status(401).json({ success: false, message: "A business session is required." });
    const result = await getDatabasePool().query(
      `SELECT f.id AS favorite_id, f.created_at AS favorited_at,
              p.id AS erander_id, p.first_name, p.last_name, p.display_name,
              p.avatar_url, p.account_status, p.user_roles, p.created_at AS member_since,
              review_stats.average_rating::numeric(4,2) AS rating,
              COALESCE(review_stats.review_count, 0)::int AS review_count,
              COALESCE(completed_stats.completed_errands, 0)::int AS completed_errands,
              COALESCE(category_stats.categories, ARRAY[]::text[]) AS categories
         FROM public.business_favorite_erranders f
         JOIN public.profiles p ON p.id = f.erander_id
         LEFT JOIN LATERAL (
           SELECT round(avg(r.rating)::numeric, 2) AS average_rating, count(*)::int AS review_count
             FROM public.user_reviews r
            WHERE r.reviewee_id = p.id AND r.reviewee_role = 'erander' AND r.visibility = 'public'
         ) review_stats ON true
         LEFT JOIN LATERAL (
           SELECT count(*)::int AS completed_errands
             FROM public.erands e
            WHERE e.assigned_erander_id = p.id AND e.status = 'completed' AND e.deleted_at IS NULL
         ) completed_stats ON true
         LEFT JOIN LATERAL (
           SELECT array_agg(sc.category ORDER BY sc.category) AS categories
             FROM public.erander_service_categories sc WHERE sc.erander_id = p.id
         ) category_stats ON true
        WHERE f.business_id = $1
        ORDER BY f.created_at DESC`, [businessId]
    );
    const favorites = result.rows.map((row) => ({
      id: row.favorite_id, erander_id: row.erander_id,
      name: row.display_name || [row.first_name, row.last_name].filter(Boolean).join(" ") || "ERANDER member",
      avatar_url: row.avatar_url || null, account_status: row.account_status,
      is_assignable: row.account_status === "active" && normalizeRoles(row.user_roles).includes("erander"),
      rating: row.rating === null || row.rating === undefined ? null : Number(row.rating),
      review_count: Number(row.review_count || 0),
      completed_errands: Number(row.completed_errands || 0),
      categories: Array.isArray(row.categories) ? row.categories : [],
      favorited_at: row.favorited_at,
      member_since: row.member_since,
    }));
    return res.json({ success: true, data: { favorites } });
  } catch (error) { return sendError(res, error); }
}

export async function addBusinessFavoriteErander(req, res) {
  try {
    const businessId = req.business?.business_id;
    const userId = req.user?.id;
    const eranderId = String(req.params.eranderId || "");
    if (!businessId || !userId) return res.status(401).json({ success: false, message: "A business session is required." });
    if (!UUID.test(eranderId)) return res.status(400).json({ success: false, message: "A valid erander account is required." });
    if (eranderId === userId) return res.status(400).json({ success: false, message: "You cannot favourite your own account." });
    const pool = getDatabasePool();
    const profile = await pool.query(`SELECT id, account_status, user_roles FROM public.profiles WHERE id = $1`, [eranderId]);
    const row = profile.rows[0];
    const roles = normalizeRoles(row?.user_roles);
    if (!row || row.account_status !== "active" || !roles.includes("erander")) {
      return res.status(404).json({ success: false, message: "This account is not an active erander." });
    }
    const inserted = await pool.query(
      `INSERT INTO public.business_favorite_erranders (business_id, erander_id, created_by)
       VALUES ($1, $2, $3) RETURNING id, created_at`, [businessId, eranderId, userId]
    );
    return res.status(201).json({ success: true, message: "Erander added to business favourites.", data: { favorite: inserted.rows[0] } });
  } catch (error) { return sendError(res, error); }
}

export async function removeBusinessFavoriteErander(req, res) {
  try {
    const businessId = req.business?.business_id;
    const eranderId = String(req.params.eranderId || "");
    if (!businessId) return res.status(401).json({ success: false, message: "A business session is required." });
    if (!UUID.test(eranderId)) return res.status(400).json({ success: false, message: "A valid erander account is required." });
    const result = await getDatabasePool().query(
      `DELETE FROM public.business_favorite_erranders WHERE business_id = $1 AND erander_id = $2 RETURNING id`, [businessId, eranderId]
    );
    if (!result.rowCount) return res.status(404).json({ success: false, message: "This erander is not in your business favourites." });
    return res.json({ success: true, message: "Erander removed from business favourites." });
  } catch (error) { return sendError(res, error); }
}

export async function addBusinessFavoriteEranderByEmail(req, res) {
  try {
    const businessId = req.business?.business_id;
    const userId = req.user?.id;
    if (!businessId || !userId) return res.status(401).json({ success: false, message: "A business session is required." });
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: "Enter a valid email address." });
    }
    // One generic answer for unknown, inactive and non-erander accounts (no account enumeration).
    const account = await getDatabasePool().query(
      `SELECT p.id, p.user_roles, p.account_status
         FROM auth.users u JOIN public.profiles p ON p.id = u.id
        WHERE lower(u.email) = $1 LIMIT 1`, [email]);
    const row = account.rows[0];
    if (!row || row.id === userId || row.account_status !== "active" || !normalizeRoles(row.user_roles).includes("erander")) {
      return res.status(404).json({ success: false, message: "We couldn't add an eligible erander with those details. Check the email address and try again." });
    }
    const inserted = await getDatabasePool().query(
      `INSERT INTO public.business_favorite_erranders (business_id, erander_id, created_by)
       VALUES ($1, $2, $3) ON CONFLICT (business_id, erander_id) DO NOTHING RETURNING id`, [businessId, row.id, userId]);
    if (!inserted.rows.length) return res.status(409).json({ success: false, message: "This erander is already in your favorites." });
    return res.status(201).json({ success: true, message: "Erander added to your favorites." });
  } catch (error) { return sendError(res, error); }
}
