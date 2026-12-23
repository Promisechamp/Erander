import { Router } from "express";
import { getDatabasePool } from "../../../config/database.js";
import { requireAdminAuth } from "../../../middleware/requireAdminAuth.js";
import { requireCsrf } from "../../../middleware/csrfProtection.js";

const router = Router();
router.use(requireAdminAuth);
export async function requireSuperAdmin(req, res, next) {
  try {
    const { rows } = await getDatabasePool().query("SELECT 1 FROM public.admin_role_assignments WHERE profile_id=$1::uuid AND role_code='super_admin' AND assignment_status='active' LIMIT 1", [req.user.id]);
    if (!rows.length) return res.status(403).json({ success: false, message: "Super admin access is required." });
    return next();
  } catch (error) { return next(error); }
}
router.use(requireSuperAdmin);

router.get("/", async (req, res, next) => {
  try {
    const { rows } = await getDatabasePool().query("SELECT id, title, how_to FROM public.platform_features ORDER BY title");
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.post("/", requireCsrf, async (req, res, next) => {
  try {
    const title = String(req.body?.title || "").trim();
    const howTo = String(req.body?.howTo || "").trim();
    if (!title || !howTo) return res.status(400).json({ success: false, message: "Add a name and instructions." });
    const { rowCount } = await getDatabasePool().query("INSERT INTO public.platform_features (title, how_to) VALUES ($1,$2) ON CONFLICT (title) DO NOTHING", [title, howTo]);
    if (!rowCount) return res.status(409).json({ success: false, message: "That feature is already listed." });
    res.json({ success: true, message: "Feature added." });
  } catch (error) { next(error); }
});

router.delete("/:id", requireCsrf, async (req, res, next) => {
  try {
    await getDatabasePool().query("DELETE FROM public.platform_features WHERE id=$1", [req.params.id]);
    res.json({ success: true, message: "Feature removed." });
  } catch (error) { next(error); }
});

export default router;
