import { Router } from "express";

import authRoutes from "../modules/auth/auth.routes.js";
import adminAuthRoutes from "../modules/admin/auth/adminAuth.routes.js";
import businessAuthRoutes from "../modules/business/auth/businessAuth.routes.js";
import businessErrandRoutes from "../modules/business/errands/businessErrands.routes.js";
import businessFavoriteErranderRoutes from "../modules/business/favorites/businessFavoriteErranders.routes.js";
import businessOperationsRoutes from "../modules/business/operations/businessOperations.routes.js";
import businessChatRoutes from "../modules/business/errands/businessChats.routes.js";
import { personalNavCountRoutes, businessNavCountRoutes, adminNavCountRoutes } from "../modules/navCounts/navCounts.routes.js";
import adminDashboardRoutes from "../modules/admin/dashboard/adminDashboard.routes.js";
import adminAnalyticsRoutes from "../modules/admin/analytics/adminAnalytics.routes.js";
import adminRecordsRoutes from "../modules/admin/records/adminRecords.routes.js";
import adminActionsRoutes from "../modules/admin/actions/adminActions.routes.js";
import adminConfigurationRoutes from "../modules/admin/configuration/adminConfiguration.routes.js";
import profileRoutes from "../modules/profiles/profile.routes.js";
import erandRoutes from "../modules/erands/erand.routes.js";
import chatRoutes, { adminChatRouter } from "../modules/chats/chat.routes.js";
import availableErandRoutes from "../modules/erands/available-erands.routes.js";
import eranderDiscoveryRoutes, { businessEranderDiscoveryRoutes } from "../modules/erands/erander-discovery.routes.js";
import erandOfferRoutes from "../modules/erands/erand-offer.routes.js";
import paymentRoutes, { businessPaymentRoutes } from "../modules/payments/payment.routes.js";
import walletRoutes, { walletAdminRoutes, businessWalletRoutes } from "../modules/wallets/wallet.routes.js";
import supportRoutes from "../modules/support/support.routes.js";
import favoriteErranderRoutes from "../modules/favorites/favoriteErranders.routes.js";
import notificationRoutes, { businessNotificationRoutes } from "../modules/notifications/notification.routes.js";
import adminNotificationRoutes from "../modules/notifications/notification.admin.routes.js";


import broadcastRoutes, { maintenanceGuard } from "../modules/broadcasts/broadcasts.routes.js";

import adminFeaturesRoutes from "../modules/admin/actions/adminFeatures.routes.js";

import adminSettingsExtraRoutes from "../modules/admin/actions/adminSettingsExtra.routes.js";

import platformInfoRoutes from "../modules/platform/platformInfo.routes.js";

const router = Router();

router.get("/", (req, res) => {
  res.status(200).json({ success: true, message: "Welcome to the ERANDER API.", version: "1.0.0" });
});

router.use("/platform-info", platformInfoRoutes);
router.use(maintenanceGuard);
router.use(broadcastRoutes);
router.use("/auth", authRoutes);
router.use("/auth/admin", adminAuthRoutes);
router.use("/auth/business", businessAuthRoutes);
router.use("/business/erands", businessErrandRoutes);
router.use("/business/chats", businessChatRoutes);
router.use("/business/favorites/erranders", businessFavoriteErranderRoutes);
router.use("/business/operations", businessOperationsRoutes);
router.use("/business/wallets", businessWalletRoutes);
router.use("/business/payments", businessPaymentRoutes);
router.use("/business/notifications", businessNotificationRoutes);
router.use("/business/nav-counts", businessNavCountRoutes);
router.use("/admin/nav-counts", adminNavCountRoutes);
router.use("/nav-counts", personalNavCountRoutes);
router.use("/business/erander-discovery", businessEranderDiscoveryRoutes);
router.use("/profiles", profileRoutes);
router.use("/favorites/erranders", favoriteErranderRoutes);
router.use("/notifications", notificationRoutes);
router.use("/admin/notifications", adminNotificationRoutes);

// Admin routes use the separate admin session. They MUST be mounted before any
// router that applies the personal requireAuth to every path it receives
// (erandOfferRoutes is mounted at "/"), otherwise an admin request without a
// personal cookie is rejected with "Your session has expired" by the wrong guard.
router.use("/admin/dashboard", adminDashboardRoutes);
router.use("/admin/analytics", adminAnalyticsRoutes);
router.use("/admin/records", adminRecordsRoutes);
router.use("/admin/actions", adminActionsRoutes);
router.use("/admin/features", adminFeaturesRoutes);
router.use("/admin/settings-extra", adminSettingsExtraRoutes);
router.use("/admin/configuration", adminConfigurationRoutes);
router.use("/admin/wallets", walletAdminRoutes);
router.use("/admin/chats", adminChatRouter);

router.use("/erands/available", availableErandRoutes);
router.use("/erander-discovery", eranderDiscoveryRoutes);
router.use("/erands", erandRoutes);
router.use("/chats", chatRoutes);
router.use("/", erandOfferRoutes);
router.use("/payments", paymentRoutes);
router.use("/wallets", walletRoutes);
router.use("/support", supportRoutes);




export default router;
