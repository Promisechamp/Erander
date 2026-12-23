import { Router } from "express";

import {
  createErrand,
  listMyErands,
  getMyErand,
  updateMyErand,
		deleteMyErand,
  closeMyErand,
  duplicateErrand,
} from "./erand.controller.js";

import { requireAuth } from "../../middleware/requireAuth.js";
import {
  startErrandExecution,
  submitErrandCompletion,
  confirmErrandCompletion,
} from "./errandExecution.controller.js";
import { requireCsrf } from "../../middleware/csrfProtection.js";
import { submitItemPurchase } from "./procurement.controller.js";
import { uploadErrandImage, listErrandImages, parseErrandImageUpload } from "./errandMedia.controller.js";

const router = Router();

// Every errand route requires an authenticated session.
router.use(requireAuth);

// Private errand images are uploaded separately after errand creation.
router.get("/:id/images", listErrandImages);
router.post("/:id/images", requireCsrf, parseErrandImageUpload, uploadErrandImage);

// Create an errand and its optional shopping-list items.
router.post("/", requireCsrf, createErrand);

// List the authenticated customer's errands.
router.get("/", listMyErands);

// Retrieve one of the authenticated customer's errands.
router.get("/:id", getMyErand);

// Update an eligible request.
router.patch("/:id", requireCsrf, updateMyErand);
router.delete("/:id", requireCsrf, deleteMyErand);

// Execution and completion lifecycle.
router.post("/:id/start", requireCsrf, startErrandExecution);
router.post("/:id/submit-completion", requireCsrf, submitErrandCompletion);
router.post("/:id/confirm-completion", requireCsrf, confirmErrandCompletion);
router.patch("/:id/items/:itemId/purchase", requireCsrf, submitItemPurchase);

// Stop accepting new offers.
router.post("/:id/close", requireCsrf, closeMyErand);
router.post("/:id/duplicate", requireCsrf, duplicateErrand);

export default router;