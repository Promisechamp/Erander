import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireCsrf } from "../../middleware/csrfProtection.js";
import {
  getMyEranderDiscoverySettings,
  listAvailableErrandersForCustomer,
  updateMyEranderDiscoverySettings,
} from "./erander-discovery.controller.js";

const router = Router();
router.use(requireAuth);
router.get("/settings", getMyEranderDiscoverySettings);
router.put("/settings", requireCsrf, updateMyEranderDiscoverySettings);
router.get("/errands/:id/available-erranders", listAvailableErrandersForCustomer);
export default router;
