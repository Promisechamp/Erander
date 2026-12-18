import { Router } from "express";
import {
  businessMe,
  loginBusiness,
  logoutBusiness,
  registerBusiness,
  updateBusinessProfile,
  uploadBusinessLogo,
  businessLogoUpload,
} from "./businessAuth.controller.js";
import { requireBusinessAuth } from "../../../middleware/requireBusinessAuth.js";
import { hasBusinessPermission } from "../../../middleware/businessPermissions.js";
import { listMyAddresses, createMyAddress, setMyDefaultAddress, updateMyAddress, deleteMyAddress } from "../../profiles/address.controller.js";
import { getMyPreferences, updateMyPreferences } from "../../profiles/profile.controller.js";
import { loginRateLimit } from "../../../middleware/authRateLimit.js";
import { env } from "../../../config/env.js";
import { issueCsrfToken, requireCsrf } from "../../../middleware/csrfProtection.js";

const router = Router();

function verifyBusinessOrigin(req, res, next) {
  const origin = req.get("origin");
  const allowedOrigin = env.frontendUrl.replace(/\/$/, "");
  if (origin && origin !== allowedOrigin) {
    return res.status(403).json({ success: false, message: "This request is not permitted." });
  }
  return next();
}

router.get("/csrf", issueCsrfToken);
router.post("/register", verifyBusinessOrigin, requireCsrf, registerBusiness);
router.post("/login", verifyBusinessOrigin, requireCsrf, loginRateLimit, loginBusiness);
router.get("/me", requireBusinessAuth, businessMe);
router.patch("/profile", requireBusinessAuth, requireCsrf, updateBusinessProfile);
router.post("/profile/logo", requireBusinessAuth, requireCsrf, businessLogoUpload.single("logo"), uploadBusinessLogo);
// Business addresses reuse the personal address controller, scoped to the active business.
function businessAddressScope(write) {
  return (req, res, next) => {
    if (write && !hasBusinessPermission(req.business, "manage_business", { defaultRoles: ["owner", "admin", "manager"] })) {
      return res.status(403).json({ success: false, message: "Your business membership does not have permission to manage business addresses." });
    }
    req.addressScope = "business";
    return next();
  };
}
// Notification and display settings belong to the signed-in person, in either workspace.
router.get("/preferences", requireBusinessAuth, getMyPreferences);
router.patch("/preferences", requireBusinessAuth, requireCsrf, updateMyPreferences);
router.get("/addresses", requireBusinessAuth, businessAddressScope(false), listMyAddresses);
router.post("/addresses", requireBusinessAuth, requireCsrf, businessAddressScope(true), createMyAddress);
router.patch("/addresses/:id/default", requireBusinessAuth, requireCsrf, businessAddressScope(true), setMyDefaultAddress);
router.patch("/addresses/:id", requireBusinessAuth, requireCsrf, businessAddressScope(true), updateMyAddress);
router.delete("/addresses/:id", requireBusinessAuth, requireCsrf, businessAddressScope(true), deleteMyAddress);
router.post("/logout", verifyBusinessOrigin, requireCsrf, logoutBusiness);

export default router;
