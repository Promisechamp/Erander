import { Router } from "express";
import { requireBusinessAuth } from "../../../middleware/requireBusinessAuth.js";
import { requireCsrf } from "../../../middleware/csrfProtection.js";
import { requireBusinessPermission } from "../../../middleware/businessPermissions.js";
import {
  createBusinessErrand,
  listBusinessErrands,
  getMyErand,
  updateMyErand,
  closeMyErand,
  deleteMyErand,
  duplicateErrand,
} from "../../erands/erand.controller.js";
import { listErrandOffers, acceptOffer } from "../../erands/erand-offer.controller.js";
import { counterOffer, editLatestProposal, respondToNegotiation } from "../../erands/offerNegotiation.controller.js";
import { listErrandImages, parseErrandImageUpload, uploadErrandImage } from "../../erands/errandMedia.controller.js";
import { listBusinessMessages, listBusinessActivity, markBusinessActivityRead } from "./businessMessages.controller.js";
import { createTicket, getMyTickets, getTicketDetails, sendTicketMessage } from "../../support/support.controller.js";
import { cancelDirectAssignment, createDirectAssignment, listErrandDirectAssignments, updateBiddingSettings } from "../../erands/directAssignment.controller.js";
import { reviewItemPurchase } from "../../erands/procurement.controller.js";
import {
  listErrandTemplates,
  createErrandTemplate,
  deleteErrandTemplate,
  listRecurringErrands,
  createRecurringErrand,
  deleteRecurringErrand,
} from "./businessErrandTemplates.controller.js";

const router = Router();
router.use(requireBusinessAuth);

router.get("/", listBusinessErrands);
router.get("/templates", listErrandTemplates);
router.post("/templates", requireCsrf, createErrandTemplate);
router.delete("/templates/:templateId", requireCsrf, deleteErrandTemplate);
router.get("/recurring", listRecurringErrands);
router.post("/recurring", requireCsrf, createRecurringErrand);
router.delete("/recurring/:scheduleId", requireCsrf, deleteRecurringErrand);
router.get("/messages", listBusinessMessages);
router.get("/activity", listBusinessActivity);
router.patch("/activity/:notificationId/read", requireCsrf, markBusinessActivityRead);
router.post("/support/tickets", requireCsrf, createTicket);
router.get("/support/tickets", getMyTickets);
router.get("/support/tickets/:ticketId", getTicketDetails);
router.post("/support/tickets/:ticketId/messages", requireCsrf, sendTicketMessage);
router.post(
  "/",
  requireCsrf,
  requireBusinessPermission("create_errands", { defaultRoles: ["owner", "admin", "manager"] }),
  createBusinessErrand,
);

router.get("/:id/offers", listErrandOffers);

router.post(
  "/:id/offers/:offerId/accept",
  requireCsrf,
  requireBusinessPermission("edit_errands", { aliases: ["manage_errands"], defaultRoles: ["owner", "admin", "manager"] }),
  acceptOffer,
);

router.post(
  "/:id/offers/:offerId/counter",
  requireCsrf,
  requireBusinessPermission("edit_errands", { aliases: ["manage_errands"], defaultRoles: ["owner", "admin", "manager"] }),
  counterOffer,
);

router.post(
  "/:id/offers/:offerId/negotiation/respond",
  requireCsrf,
  requireBusinessPermission("edit_errands", { aliases: ["manage_errands"], defaultRoles: ["owner", "admin", "manager"] }),
  respondToNegotiation,
);

router.post(
  "/:id/direct-assignments",
  requireCsrf,
  requireBusinessPermission("create_errands", { defaultRoles: ["owner", "admin", "manager"] }),
  createDirectAssignment,
);
router.get("/:id/direct-assignments", listErrandDirectAssignments);
router.post(
  "/direct-assignments/:assignmentId/cancel",
  requireCsrf,
  requireBusinessPermission("create_errands", { defaultRoles: ["owner", "admin", "manager"] }),
  cancelDirectAssignment,
);
router.patch(
  "/:id/bidding-settings",
  requireCsrf,
  requireBusinessPermission("edit_errands", { aliases: ["manage_errands"], defaultRoles: ["owner", "admin", "manager"] }),
  updateBiddingSettings,
);
router.post(
  "/:id/offers/:offerId/negotiation/edit-latest",
  requireCsrf,
  requireBusinessPermission("edit_errands", { aliases: ["manage_errands"], defaultRoles: ["owner", "admin", "manager"] }),
  editLatestProposal,
);
router.get("/:id/images", listErrandImages);
router.patch(
  "/:id/items/:itemId/procurement-review",
  requireCsrf,
  requireBusinessPermission("approve_procurement", { defaultRoles: ["owner", "admin", "manager"] }),
  reviewItemPurchase,
);
router.post("/:id/images", requireCsrf, parseErrandImageUpload, uploadErrandImage);
router.get("/:id", getMyErand);
router.patch(
  "/:id",
  requireCsrf,
  requireBusinessPermission("edit_errands", { aliases: ["manage_errands"], defaultRoles: ["owner", "admin", "manager"] }),
  updateMyErand,
);
router.post(
  "/:id/close",
  requireCsrf,
  requireBusinessPermission("close_errands", { aliases: ["manage_errands"], defaultRoles: ["owner", "admin", "manager"] }),
  closeMyErand,
);
router.post(
  "/:id/duplicate",
  requireCsrf,
  requireBusinessPermission("create_errands", { aliases: ["manage_errands"], defaultRoles: ["owner", "admin", "manager"] }),
  duplicateErrand,
);
router.delete(
  "/:id",
  requireCsrf,
  requireBusinessPermission("delete_errands", { aliases: ["manage_errands"], defaultRoles: ["owner", "admin", "manager"] }),
  deleteMyErand,
);

export default router;