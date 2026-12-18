import { Router } from "express";

import {
  acceptOffer,
  createOffer,
  getOffer,
  listErrandOffers,
  listMyOffers,
  rejectOffer,
  updateOffer,
  withdrawOffer,
} from "./erand-offer.controller.js";

import { requireAuth } from "../../middleware/requireAuth.js";
import { requireCsrf } from "../../middleware/csrfProtection.js";
import { uploadOfferImage, listOfferImages, parseErrandImageUpload } from "./errandMedia.controller.js";
import { cancelDirectAssignment, createDirectAssignment, listErrandDirectAssignments, listMyDirectAssignments, respondToDirectAssignment, updateBiddingSettings } from "./directAssignment.controller.js";
import { counterOffer, editLatestProposal, respondToNegotiation } from "./offerNegotiation.controller.js";

const router = Router();

router.use(requireAuth);

router.get("/erands/:erandId/offers", listErrandOffers);
router.get("/direct-assignments/mine", listMyDirectAssignments);
router.post("/erands/:erandId/direct-assignments", requireCsrf, createDirectAssignment);
router.post("/direct-assignments/:assignmentId/respond", requireCsrf, respondToDirectAssignment);
router.post("/direct-assignments/:assignmentId/cancel", requireCsrf, cancelDirectAssignment);
router.get("/erands/:erandId/direct-assignments", listErrandDirectAssignments);
router.patch("/erands/:erandId/bidding-settings", requireCsrf, updateBiddingSettings);
router.post("/erand-offers/:offerId/negotiation/edit-latest", requireCsrf, editLatestProposal);
router.post("/erand-offers/:offerId/negotiation/respond", requireCsrf, respondToNegotiation);

router.post(
  "/erands/:erandId/offers",
  requireCsrf,
  createOffer
);

router.get("/erand-offers/mine", listMyOffers);
router.get("/erand-offers/:offerId", getOffer);
router.patch("/erand-offers/:offerId", requireCsrf, updateOffer);

router.get("/erand-offers/:offerId/images", listOfferImages);
router.post("/erand-offers/:offerId/images", requireCsrf, parseErrandImageUpload, uploadOfferImage);

router.post("/erand-offers/:offerId/counter", requireCsrf, counterOffer);
router.post(
  "/erand-offers/:offerId/withdraw",
  requireCsrf,
  withdrawOffer
);

router.post(
  "/erand-offers/:offerId/reject",
  requireCsrf,
  rejectOffer
);

router.post(
  "/erand-offers/:offerId/accept",
  requireCsrf,
  acceptOffer
);

export default router;