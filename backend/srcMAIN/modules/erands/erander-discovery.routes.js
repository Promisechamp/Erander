import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireBusinessAuth } from "../../middleware/requireBusinessAuth.js";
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

// Business workspace: same handler, business session + business favourites.
export const businessEranderDiscoveryRoutes = Router();
businessEranderDiscoveryRoutes.use(requireBusinessAuth);
businessEranderDiscoveryRoutes.get("/errands/:id/available-erranders", listAvailableErrandersForCustomer);

export default router;
