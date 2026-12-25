import { Router } from "express";
import { getDatabasePool } from "../../config/database.js";

// Public, read-only. Only these policies are exposed; risk settings stay private.
const KEYS = ["finance.commission_policy", "finance.compensation_limits", "finance.expense_policy",
  "funding.release_policy", "wallet.earnings_policy", "security_deposit.policy"];
const router = Router();

router.get("/", async (_req, res, next) => {
  try {
    const { rows } = await getDatabasePool().query(
      `SELECT DISTINCT ON (v.config_key) v.config_key, v.config, a.effective_at
         FROM public.platform_configuration_activations a
         JOIN public.platform_configuration_versions v ON v.id = a.config_version_id
        WHERE v.config_key = ANY($1) AND a.effective_at <= NOW()
          AND (a.superseded_at IS NULL OR a.superseded_at > NOW())
        ORDER BY v.config_key, a.effective_at DESC`, [KEYS]);
    res.set("Cache-Control", "no-store");
    res.json({ success: true, data: Object.fromEntries(rows.map((r) => [r.config_key, r.config])) });
  } catch (error) { next(error); }
});

export default router;
