import { Router } from "express";
import { requireAdminAuth } from "../../../middleware/requireAdminAuth.js";
import {
  getAnalyticsBusinesses, getAnalyticsEranders, getAnalyticsErrands,
  getAnalyticsFinancial, getAnalyticsGeography, getAnalyticsOperations, getAnalyticsOverview,
  getAnalyticsRetention, getAnalyticsTrustSafety, getAnalyticsUsers,
} from "./adminAnalytics.controller.js";
const router = Router();
router.use(requireAdminAuth);
router.get("/overview", getAnalyticsOverview);
router.get("/geography", getAnalyticsGeography);
router.get("/users", getAnalyticsUsers);
router.get("/errands", getAnalyticsErrands);
router.get("/eranders", getAnalyticsEranders);
router.get("/businesses", getAnalyticsBusinesses);
router.get("/financial", getAnalyticsFinancial);
router.get("/trust-safety", getAnalyticsTrustSafety);
router.get("/retention", getAnalyticsRetention);
router.get("/operations", getAnalyticsOperations);
export default router;
