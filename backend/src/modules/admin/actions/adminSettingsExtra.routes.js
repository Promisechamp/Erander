import { Router } from "express";
import { getDatabasePool } from "../../../config/database.js";
import { requireAdminAuth } from "../../../middleware/requireAdminAuth.js";
import { requireCsrf } from "../../../middleware/csrfProtection.js";
import { requireSuperAdmin } from "./adminFeatures.routes.js";

const router = Router();
router.use(requireAdminAuth, requireSuperAdmin);
const run = (fn) => (req, res, next) => fn(req, res, getDatabasePool()).catch(next);
const UNACTIVATED = "NOT EXISTS (SELECT 1 FROM public.platform_configuration_activations a WHERE a.config_version_id = v.id)";

router.get("/", run(async (req, res, db) => {
  const rules = await db.query("SELECT event, role_code FROM public.admin_notification_rules");
  const drafts = await db.query(`SELECT id, config_key, version_number, config, change_reason FROM public.platform_configuration_versions v WHERE ${UNACTIVATED} ORDER BY created_at DESC`);
  res.json({ success: true, data: { rules: rules.rows, drafts: drafts.rows } });
}));
router.post("/rules", requireCsrf, run(async (req, res, db) => {
  const { event, role, enabled } = req.body || {};
  await db.query(enabled
    ? "INSERT INTO public.admin_notification_rules VALUES ($1,$2) ON CONFLICT DO NOTHING"
    : "DELETE FROM public.admin_notification_rules WHERE event=$1 AND role_code=$2", [event, role]);
  res.json({ success: true, message: "Saved." });
}));
router.patch("/drafts/:id", requireCsrf, run(async (req, res, db) => {
  const { config, reason } = req.body || {};
  if (!config || typeof config !== "object") return res.status(400).json({ success: false, message: "The configuration must be a JSON object." });
  const { rowCount } = await db.query(`UPDATE public.platform_configuration_versions v SET config=$2, change_reason=$3 WHERE id=$1 AND ${UNACTIVATED}`, [req.params.id, config, reason]);
  res.status(rowCount ? 200 : 409).json({ success: !!rowCount, message: rowCount ? "Draft saved." : "Only unactivated drafts can be edited." });
}));
router.delete("/drafts/:id", requireCsrf, run(async (req, res, db) => {
  const { rowCount } = await db.query(`DELETE FROM public.platform_configuration_versions v WHERE id=$1 AND ${UNACTIVATED}`, [req.params.id]);
  res.status(rowCount ? 200 : 409).json({ success: !!rowCount, message: rowCount ? "Draft deleted." : "Only unactivated drafts can be deleted." });
}));
export default router;
