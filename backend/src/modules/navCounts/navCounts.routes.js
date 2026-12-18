import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireBusinessAuth } from "../../middleware/requireBusinessAuth.js";
import { requireAdminAuth } from "../../middleware/requireAdminAuth.js";
import { getAdminNavCounts, getBusinessNavCounts, getPersonalNavCounts } from "./navCounts.controller.js";

export const personalNavCountRoutes = Router();
personalNavCountRoutes.get("/", requireAuth, getPersonalNavCounts);

export const businessNavCountRoutes = Router();
businessNavCountRoutes.get("/", requireBusinessAuth, getBusinessNavCounts);

export const adminNavCountRoutes = Router();
adminNavCountRoutes.get("/", requireAdminAuth, getAdminNavCounts);
