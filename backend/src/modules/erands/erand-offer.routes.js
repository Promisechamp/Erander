import { Router } from "express";

import {
  acceptOffer,
  createOffer,
  listErrandOffers,
  listMyOffers,
  rejectOffer,
  withdrawOffer,
} from "./erand-offer.controller.js";

import { requireAuth } from "../../middleware/requireAuth.js";
import { requireCsrf } from "../../middleware/csrfProtection.js";
import { uploadOfferImage, listOfferImages, parseErrandImageUpload } from "./errandMedia.controller.js";
import { createDirectAssignment, listMyDirectAssignments, respondToDirectAssignment } from "./directAssignment.controller.js";

const router = Router();

/*
 * All offer routes require an authenticated user.
 * State-changing routes also require CSRF verification.
 */
router.use(requireAuth);

/*
 * Offers belonging to a particular errand.
 */
router.get("/erands/:erandId/offers", listErrandOffers);
router.get("/direct-assignments/mine", listMyDirectAssignments);
router.post("/erands/:erandId/direct-assignments", requireCsrf, createDirectAssignment);
router.post("/direct-assignments/:assignmentId/respond", requireCsrf, respondToDirectAssignment);

router.post(
  "/erands/:erandId/offers",
  requireCsrf,
  createOffer
);

/*
 * Offers submitted by the current erander.
 */
router.get("/erand-offers/mine", listMyOffers);

/* Private offer images. */
router.get("/erand-offers/:offerId/images", listOfferImages);
router.post("/erand-offers/:offerId/images", requireCsrf, parseErrandImageUpload, uploadOfferImage);

/*
 * Actions on individual offers.
 */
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