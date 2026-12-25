import { Router } from "express";
import { requireAdminAuth } from "../../middleware/requireAdminAuth.js";
import { requireCsrf } from "../../middleware/csrfProtection.js";
import { deleteNotification, deleteNotifications, listNotifications, markAllNotificationsRead, markNotificationRead } from "./notification.controller.js";

const router = Router();
router.use(requireAdminAuth);
router.get("/", listNotifications);
router.patch("/read-all", requireCsrf, markAllNotificationsRead);
router.patch("/:notificationId/read", requireCsrf, markNotificationRead);
router.post("/delete", requireCsrf, deleteNotifications);
router.delete("/:notificationId", requireCsrf, deleteNotification);
export default router;
