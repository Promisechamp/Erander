import { randomUUID } from "node:crypto";
import multer from "multer";
import { getDatabasePool } from "../../config/database.js";
import { supabaseAdmin } from "../../config/supabase.js";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const profileImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_BYTES, files: 1 },
  fileFilter(_req, file, callback) {
    if (!ALLOWED_IMAGES.has(file.mimetype)) return callback(Object.assign(new Error("Use a JPEG, PNG or WEBP profile picture."), { status: 400 }));
    callback(null, true);
  },
});

function fail(res, status, message) { return res.status(status).json({ success: false, message }); }
function imageMatches(buffer, mime) {
  if (mime === "image/jpeg") return buffer.length > 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
  if (mime === "image/png") return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if (mime === "image/webp") return buffer.length >= 12 && buffer.toString("ascii",0,4) === "RIFF" && buffer.toString("ascii",8,12) === "WEBP";
  return false;
}

export async function updateMyProfile(req, res) {
  const userId = req.user?.id;
  if (!userId) return fail(res, 401, "Authentication is required.");
  const allowed = new Set(["first_name", "last_name", "other_names", "display_name", "phone", "avatar_url", "user_roles", "preferred_currency"]);
  for (const key of Object.keys(req.body || {})) if (!allowed.has(key)) return fail(res, 400, `The field ${key} is not accepted.`);
  const fields = ["first_name", "last_name", "other_names", "display_name", "phone", "avatar_url", "preferred_currency"];
  const updates = [];
  const values = [userId];
  for (const field of fields) {
    if (!Object.hasOwn(req.body || {}, field)) continue;
    const value = String(req.body[field] ?? "").trim();
    if (value.length > (field === "avatar_url" ? 2000 : 150)) return fail(res, 400, `${field} is too long.`);
    values.push(value || null);
    updates.push(`${field} = $${values.length}`);
  }
  if (Object.hasOwn(req.body || {}, "user_roles")) {
    const roles = req.body.user_roles;
    if (!Array.isArray(roles) || !roles.length || roles.some((r) => !["customer", "erander"].includes(r)) || new Set(roles).size !== roles.length) return fail(res, 400, "Choose customer, erander, or both roles.");
    values.push(JSON.stringify(roles));
    updates.push(`user_roles = $${values.length}::jsonb`);
  }
  if (!updates.length) return fail(res, 400, "There are no profile changes to save.");
  try {
    const result = await getDatabasePool().query(`UPDATE public.profiles SET ${updates.join(", ")}, updated_at = now() WHERE id = $1 RETURNING id, first_name, last_name, other_names, display_name, phone, avatar_url, user_roles, preferred_currency, account_status, created_at`, values);
    if (!result.rowCount) return fail(res, 404, "Profile not found.");
    return res.json({ success: true, data: { profile: result.rows[0] } });
  } catch (error) {
    if (error?.code === "23514") return fail(res, 400, "The selected profile settings are invalid.");
    console.error("Profile update:", error?.message);
    return fail(res, 500, "Unable to update your profile.");
  }
}

export async function getMyPreferences(req, res) {
  try {
    if (req.business?.business_id) {
      const [businessResult, profileResult] = await Promise.all([
        getDatabasePool().query("SELECT preferences FROM public.businesses WHERE id=$1", [req.business.business_id]),
        getDatabasePool().query("SELECT preferences FROM public.profiles WHERE id=$1", [req.user.id]),
      ]);
      if (!businessResult.rowCount) return fail(res, 404, "Business not found.");
      return res.json({ success: true, data: { preferences: { ...(profileResult.rows[0]?.preferences || {}), ...(businessResult.rows[0].preferences || {}) } } });
    }
    const result = await getDatabasePool().query("SELECT preferences FROM public.profiles WHERE id=$1", [req.user.id]);
    if (!result.rowCount) return fail(res, 404, "Profile not found.");
    return res.json({ success: true, data: { preferences: result.rows[0].preferences || {} } });
  } catch (error) { console.error("Profile preferences:", error?.message); return fail(res, 500, "Unable to load preferences. Apply the profile preferences migration if it has not been applied."); }
}

export async function updateMyPreferences(req, res) {
  // Every preference is a simple on/off setting.
  const allowed = new Set(["hide_wallet_balance", "notify_in_app", "notify_email", "theme"]);
  const incoming = req.body?.preferences;
  if (
    !incoming ||
    typeof incoming !== "object" ||
    Array.isArray(incoming) ||
    Object.keys(incoming).length === 0 ||
    Object.entries(incoming).some(([key, value]) => !allowed.has(key) || (key === "theme" ? !["light", "dark", "system"].includes(value) : typeof value !== "boolean"))
  ) return fail(res, 400, "Invalid preferences payload.");
  try {
    // Theme is scoped to the business itself in a business workspace. Other
    // notification/privacy preferences remain attached to the signed-in person.
    if (req.business?.business_id && Object.keys(incoming).every((key) => key === "theme")) {
      const result = await getDatabasePool().query(`UPDATE public.businesses SET preferences = COALESCE(preferences, '{}'::jsonb) || $2::jsonb, updated_at=now() WHERE id=$1 RETURNING preferences`, [req.business.business_id, JSON.stringify(incoming)]);
      if (!result.rowCount) return fail(res, 404, "Business not found.");
      return res.json({ success: true, data: { preferences: result.rows[0].preferences } });
    }
    const personalIncoming = Object.fromEntries(Object.entries(incoming).filter(([key]) => key !== "theme" || !req.business?.business_id));
    if (!Object.keys(personalIncoming).length) return fail(res, 400, "Invalid preferences payload.");
    const result = await getDatabasePool().query(`UPDATE public.profiles SET preferences = COALESCE(preferences, '{}'::jsonb) || $2::jsonb, updated_at=now() WHERE id=$1 RETURNING preferences`, [req.user.id, JSON.stringify(personalIncoming)]);
    if (!result.rowCount) return fail(res, 404, "Profile not found.");
    return res.json({ success: true, data: { preferences: result.rows[0].preferences } });
  } catch (error) { console.error("Update preferences:", error?.message); return fail(res, 500, "Unable to save preferences. Apply the preferences migration if it has not been applied."); }
}

export async function uploadProfileImage(req, res) {
  if (!req.user?.id) return fail(res, 401, "Authentication is required.");
  if (!supabaseAdmin) return fail(res, 503, "Profile image storage is not configured.");
  const file = req.file;
  if (!file || !ALLOWED_IMAGES.has(file.mimetype) || !imageMatches(file.buffer, file.mimetype)) return fail(res, 400, "Choose a valid JPEG, PNG or WEBP image.");
  if (file.size > MAX_AVATAR_BYTES) return fail(res, 413, "Profile pictures must be 5 MB or smaller.");
  const ext = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" })[file.mimetype];
  const path = `${req.user.id}/${randomUUID()}.${ext}`;
  try {
    const { error } = await supabaseAdmin.storage.from("profile-images").upload(path, file.buffer, { contentType: file.mimetype, upsert: false, cacheControl: "3600" });
    if (error) throw error;
    const { data } = supabaseAdmin.storage.from("profile-images").getPublicUrl(path);
    const url = data?.publicUrl;
    if (!url) throw new Error("No public profile image URL was returned.");
    const updated = await getDatabasePool().query("UPDATE public.profiles SET avatar_url=$2, updated_at=now() WHERE id=$1 RETURNING avatar_url", [req.user.id, url]);
    return res.json({ success: true, data: { avatar_url: updated.rows[0].avatar_url } });
  } catch (error) { console.error("Profile image upload:", error?.message); return fail(res, 502, "Unable to upload your profile picture. Check the profile-images storage bucket."); }
}

export async function getPublicProfile(req, res) {
  const id = req.params.id;
  try {
    const profileResult = await getDatabasePool().query(`SELECT id, first_name, last_name, other_names, display_name, avatar_url, user_roles, created_at FROM public.profiles WHERE id=$1 AND account_status='active'`, [id]);
    if (!profileResult.rowCount) return fail(res, 404, "This public profile is unavailable.");
    const [reviews, summary] = await Promise.all([
      getDatabasePool().query(`SELECT r.id, r.rating, r.feedback, r.reviewer_role, r.created_at, e.reference_code FROM public.user_reviews r JOIN public.erands e ON e.id=r.erand_id WHERE r.reviewee_id=$1 AND r.visibility='public' ORDER BY r.created_at DESC LIMIT 30`, [id]),
      getDatabasePool().query(`SELECT count(*)::int AS review_count, round(avg(rating)::numeric,2) AS average_rating, round((count(*) FILTER (WHERE rating >= 4)::numeric / NULLIF(count(*),0))*100,1) AS positive_percent FROM public.user_reviews WHERE reviewee_id=$1 AND visibility='public'`, [id]),
    ]);
    const p = profileResult.rows[0];
    const roles=Array.isArray(p.user_roles)?p.user_roles:[];
    let reliability={timely_responses:0,missed_responses:0};
    if(roles.includes("erander")){
      const r=await getDatabasePool().query(`SELECT count(*) FILTER (WHERE event_type='timely_response')::int AS timely_responses,count(*) FILTER (WHERE event_type='missed_response')::int AS missed_responses FROM public.erander_response_reliability_events WHERE erander_id=$1`,[id]);
      reliability=r.rows[0]||reliability;
    }
    return res.json({ success: true, data: { profile: { ...p, name: p.display_name || [p.first_name,p.other_names,p.last_name].filter(Boolean).join(" ") }, reviews: reviews.rows, rating: summary.rows[0], reliability } });
  } catch (error) { console.error("Public profile:", error?.message); return fail(res, 500, "Unable to load this public profile. Apply the reviews migration if it has not been applied."); }
}


/**
 * GET /profiles/business/:id/public — what the public may see about a business.
 * Never exposes contact details, tax or registration numbers, or members.
 */
export async function getPublicBusinessProfile(req, res) {
  const id = req.params.id;
  if (!/^[0-9a-fA-F-]{36}$/.test(String(id || ""))) return fail(res, 404, "This business profile is unavailable.");
  try {
    const db = getDatabasePool();
    const result = await db.query(
      `SELECT id, name, description, logo_url, website, country_code, industry, business_type,
              company_size, year_established, verification_status, created_at
         FROM public.businesses
        WHERE id = $1 AND account_status = 'active'`,
      [id],
    );
    if (!result.rowCount) return fail(res, 404, "This business profile is unavailable.");
    const [reviews, summary, stats] = await Promise.all([
      db.query(
        `SELECT r.id, r.rating, r.feedback, r.reviewer_role, r.created_at, e.reference_code
           FROM public.user_reviews r JOIN public.erands e ON e.id = r.erand_id
          WHERE e.business_id = $1 AND r.reviewee_role = 'customer' AND r.visibility = 'public'
          ORDER BY r.created_at DESC LIMIT 30`,
        [id],
      ),
      db.query(
        `SELECT count(*)::int AS review_count,
                round(avg(r.rating)::numeric, 2) AS average_rating,
                round((count(*) FILTER (WHERE r.rating >= 4)::numeric / NULLIF(count(*), 0)) * 100, 1) AS positive_percent
           FROM public.user_reviews r JOIN public.erands e ON e.id = r.erand_id
          WHERE e.business_id = $1 AND r.reviewee_role = 'customer' AND r.visibility = 'public'`,
        [id],
      ),
      db.query(
        `SELECT count(*) FILTER (WHERE status = 'completed')::int AS completed_errands,
                count(*)::int AS total_errands
           FROM public.erands WHERE business_id = $1 AND deleted_at IS NULL`,
        [id],
      ),
    ]);
    const b = result.rows[0];
    return res.json({
      success: true,
      data: {
        profile: {
          id: b.id,
          name: b.name,
          avatar_url: b.logo_url,
          description: b.description,
          website: b.website,
          country_code: b.country_code,
          industry: b.industry,
          business_type: b.business_type,
          company_size: b.company_size,
          year_established: b.year_established,
          verified: b.verification_status === "verified",
          created_at: b.created_at,
          user_roles: ["business"],
          kind: "business",
          completed_errands: stats.rows[0]?.completed_errands ?? 0,
          total_errands: stats.rows[0]?.total_errands ?? 0,
        },
        reviews: reviews.rows,
        rating: summary.rows[0],
        reliability: null,
      },
    });
  } catch (error) {
    console.error("Public business profile:", error?.message);
    return fail(res, 500, "Unable to load this business profile.");
  }
}

export async function getMyErrandReview(req,res) {
  try {
    const result=await getDatabasePool().query(`SELECT id,rating,feedback,created_at,updated_at FROM public.user_reviews WHERE erand_id=$1 AND reviewer_id=$2`,[req.params.erandId,req.user.id]);
    return res.json({success:true,data:{review:result.rows[0]||null}});
  } catch(error) { console.error("Get errand review:",error?.message); return fail(res,500,"Unable to load your review. Apply the reviews migration if it has not been applied."); }
}

export async function createUserReview(req, res) {
  const userId = req.user?.id;
  const { erand_id: erandId, rating, feedback = "" } = req.body || {};
  if (!erandId || !Number.isInteger(Number(rating)) || Number(rating) < 1 || Number(rating) > 5 || typeof feedback !== "string" || feedback.length > 2000) return fail(res, 400, "Provide a valid errand, a 1–5 star rating and feedback up to 2,000 characters.");
  const db = getDatabasePool();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const er = await client.query(`SELECT id, requested_by, assigned_erander_id, status FROM public.erands WHERE id=$1 FOR SHARE`, [erandId]);
    const e = er.rows[0];
    if (!e || e.status !== "completed" || !e.assigned_erander_id) { await client.query("ROLLBACK"); return fail(res, 409, "Reviews are available after a completed errand only."); }
    const reviewerRole = e.requested_by === userId ? "customer" : e.assigned_erander_id === userId ? "erander" : null;
    if (!reviewerRole) { await client.query("ROLLBACK"); return fail(res, 403, "Only the customer and assigned erander can review this errand."); }
    const revieweeId = reviewerRole === "customer" ? e.assigned_erander_id : e.requested_by;
    const revieweeRole = reviewerRole === "customer" ? "erander" : "customer";
    const result = await client.query(`INSERT INTO public.user_reviews(erand_id, reviewer_id, reviewee_id, reviewer_role, reviewee_role, rating, feedback) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (erand_id, reviewer_id) DO UPDATE SET rating=EXCLUDED.rating, feedback=EXCLUDED.feedback, updated_at=now() RETURNING *`, [erandId,userId,revieweeId,reviewerRole,revieweeRole,Number(rating),feedback.trim()]);
    await client.query("COMMIT");
    return res.status(201).json({ success: true, data: { review: result.rows[0] } });
  } catch (error) { await client.query("ROLLBACK").catch(()=>{}); console.error("Create review:", error?.message); return fail(res, 500, "Unable to save your review. Apply the reviews migration if it has not been applied."); }
  finally { client.release(); }
}
