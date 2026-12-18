import { randomUUID } from "node:crypto";
import { getDatabasePool } from "../../../config/database.js";
import { hasBusinessPermission } from "../../../middleware/businessPermissions.js";

const MAX_TEMPLATES = 50;
const MAX_RECURRING = 50;
const FREQUENCIES = new Set(["weekly", "biweekly", "monthly", "quarterly"]);
const ALLOWED_CURRENCIES = new Set(["USD", "NGN", "GBP", "EUR"]);
const ALLOWED_ERRAND_CATEGORIES = new Set(["shopping", "delivery", "confidential", "pickup", "home_help", "personal_assistance", "business_support", "other"]);

function fail(res, status, message) {
  return res.status(status).json({ success: false, message });
}
function businessId(req) { return req.business?.business_id; }
function canManage(req) {
  const b = req.business || {};
  const role = String(b.membership_role || "").toLowerCase();
  const p = b.permissions || {};
  return hasBusinessPermission(b, "create_errands", { defaultRoles: ["owner", "admin", "manager"] }) || hasBusinessPermission(b, "edit_errands", { aliases: ["manage_errands"], defaultRoles: ["owner", "admin", "manager"] });
}
function cleanPayload(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("A valid errand template is required.");
  const currency = String(input.currency_code || "USD").toUpperCase();
  if (!ALLOWED_CURRENCIES.has(currency)) throw new Error("Template currency must be USD, NGN, GBP or EUR.");
  const title = String(input.title || "").trim();
  if (title.length < 3 || title.length > 120) throw new Error("Template title must contain 3–120 characters.");
  const items = Array.isArray(input.items) ? input.items.slice(0, 100).map((item, index) => ({
    item_name: String(item.item_name || "").trim().slice(0, 160),
    description: item.description ? String(item.description).slice(0, 1000) : "",
    quantity: String(item.quantity ?? "1"),
    unit: item.unit ? String(item.unit).slice(0, 40) : "item",
    estimated_unit_price: item.estimated_unit_price === "" || item.estimated_unit_price == null ? "" : String(item.estimated_unit_price),
    pricing_type: item.pricing_type || "fixed",
    item_url: item.item_url || "",
    customer_notes: item.customer_notes || "",
    sort_order: Number.isInteger(Number(item.sort_order)) ? Number(item.sort_order) : index,
  })) : [];
  if (items.some((item) => !item.item_name)) throw new Error("Every template item must have a name.");
  const category = String(input.category || input.form?.category || "business_support").trim().toLowerCase();
  if (!ALLOWED_ERRAND_CATEGORIES.has(category)) throw new Error("Choose a supported errand category.");
  return {
    title,
    description: input.description ? String(input.description).slice(0, 5000) : "",
    category,
    currency_code: currency,
    category_details: input.category_details && typeof input.category_details === "object" ? input.category_details : {},
    estimated_total: input.estimated_total == null || input.estimated_total === "" ? null : String(input.estimated_total),
    max_erander_offers: Math.min(100, Math.max(1, Number(input.max_erander_offers) || 20)),
    customer_notes: input.customer_notes ? String(input.customer_notes).slice(0, 5000) : "",
    items,
    stops: Array.isArray(input.stops) ? input.stops.slice(0, 20) : [],
    // Deliberately omit destination IDs, scheduled dates, expiry dates, media,
    // funding, assignment and all prior execution/procurement state.
  };
}
async function readArray(pool, column, id) {
  const result = await pool.query(`SELECT ${column} FROM public.businesses WHERE id=$1`, [id]);
  if (!result.rowCount) throw new Error("Business account not found.");
  return Array.isArray(result.rows[0][column]) ? result.rows[0][column] : [];
}

export async function listErrandTemplates(req, res) {
  try { const rows = await readArray(getDatabasePool(), "errand_templates", businessId(req)); return res.json({ success: true, data: { templates: rows } }); }
  catch (e) { return fail(res, 404, e.message); }
}
export async function createErrandTemplate(req, res) {
  if (!canManage(req)) return fail(res, 403, "Your membership cannot manage errand templates.");
  const name = String(req.body?.name || "").trim();
  if (name.length < 2 || name.length > 80) return fail(res, 400, "Template name must contain 2–80 characters.");
  let payload;
  try { payload = cleanPayload(req.body?.payload); } catch (e) { return fail(res, 400, e.message); }
  const pool = getDatabasePool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query("SELECT errand_templates FROM public.businesses WHERE id=$1 FOR UPDATE", [businessId(req)]);
    if (!result.rowCount) { await client.query("ROLLBACK"); return fail(res, 404, "Business account not found."); }
    const templates = Array.isArray(result.rows[0].errand_templates) ? result.rows[0].errand_templates : [];
    if (templates.length >= MAX_TEMPLATES) { await client.query("ROLLBACK"); return fail(res, 409, `A business can save up to ${MAX_TEMPLATES} templates.`); }
    const template = { id: randomUUID(), name, payload, created_by: req.user.id, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    templates.push(template);
    await client.query("UPDATE public.businesses SET errand_templates=$2::jsonb, updated_at=NOW() WHERE id=$1", [businessId(req), JSON.stringify(templates)]);
    await client.query("COMMIT");
    return res.status(201).json({ success: true, data: { template } });
  } catch (e) { await client.query("ROLLBACK"); return fail(res, 500, "Could not save the errand template."); }
  finally { client.release(); }
}
export async function deleteErrandTemplate(req, res) {
  if (!canManage(req)) return fail(res, 403, "Your membership cannot manage errand templates.");
  try {
    const pool = getDatabasePool(); const templates = await readArray(pool, "errand_templates", businessId(req));
    const next = templates.filter((x) => x.id !== req.params.templateId);
    if (next.length === templates.length) return fail(res, 404, "Template not found.");
    await pool.query("UPDATE public.businesses SET errand_templates=$2::jsonb, updated_at=NOW() WHERE id=$1", [businessId(req), JSON.stringify(next)]);
    return res.json({ success: true, data: { templates: next } });
  } catch (e) { return fail(res, 500, e.message); }
}
export async function listRecurringErrands(req, res) {
  try { const rows = await readArray(getDatabasePool(), "recurring_errands", businessId(req)); return res.json({ success: true, data: { schedules: rows } }); }
  catch (e) { return fail(res, 404, e.message); }
}
export async function createRecurringErrand(req, res) {
  if (!canManage(req)) return fail(res, 403, "Your membership cannot manage recurring errands.");
  const name = String(req.body?.name || "").trim();
  const frequency = String(req.body?.frequency || "").toLowerCase();
  if (name.length < 2 || name.length > 80 || !FREQUENCIES.has(frequency)) return fail(res, 400, "Provide a valid schedule name and frequency (weekly, biweekly, monthly or quarterly).");
  let payload;
  try { payload = cleanPayload(req.body?.payload); } catch (e) { return fail(res, 400, e.message); }
  const nextRun = new Date(req.body?.next_run_at);
  if (!Number.isFinite(nextRun.getTime()) || nextRun.getTime() < Date.now() - 60000) return fail(res, 400, "Choose a future first run date.");
  const pool = getDatabasePool(); const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const r = await client.query("SELECT recurring_errands FROM public.businesses WHERE id=$1 FOR UPDATE", [businessId(req)]);
    if (!r.rowCount) { await client.query("ROLLBACK"); return fail(res, 404, "Business account not found."); }
    const schedules = Array.isArray(r.rows[0].recurring_errands) ? r.rows[0].recurring_errands : [];
    if (schedules.length >= MAX_RECURRING) { await client.query("ROLLBACK"); return fail(res, 409, `A business can save up to ${MAX_RECURRING} recurring schedules.`); }
    const schedule = { id: randomUUID(), name, frequency, next_run_at: nextRun.toISOString(), active: true, payload, created_by: req.user.id, created_at: new Date().toISOString() };
    schedules.push(schedule);
    await client.query("UPDATE public.businesses SET recurring_errands=$2::jsonb, updated_at=NOW() WHERE id=$1", [businessId(req), JSON.stringify(schedules)]);
    await client.query("COMMIT");
    return res.status(201).json({ success: true, data: { schedule } });
  } catch (e) { await client.query("ROLLBACK"); return fail(res, 500, "Could not save the recurring schedule."); }
  finally { client.release(); }
}
export async function deleteRecurringErrand(req, res) {
  if (!canManage(req)) return fail(res, 403, "Your membership cannot manage recurring errands.");
  try {
    const pool = getDatabasePool(); const schedules = await readArray(pool, "recurring_errands", businessId(req));
    const next = schedules.filter((x) => x.id !== req.params.scheduleId);
    if (next.length === schedules.length) return fail(res, 404, "Recurring schedule not found.");
    await pool.query("UPDATE public.businesses SET recurring_errands=$2::jsonb, updated_at=NOW() WHERE id=$1", [businessId(req), JSON.stringify(next)]);
    return res.json({ success: true, data: { schedules: next } });
  } catch (e) { return fail(res, 500, e.message); }
}
