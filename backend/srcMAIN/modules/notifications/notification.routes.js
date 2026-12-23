import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireBusinessAuth } from "../../middleware/requireBusinessAuth.js";
import { requireCsrf } from "../../middleware/csrfProtection.js";
import { deleteNotification, deleteNotifications, listNotifications, markAllNotificationsRead, markNotificationRead } from "./notification.controller.js";

function buildNotificationRouter(auth) {
  const router = Router();
  router.use(auth);
  router.get("/", listNotifications);
  router.patch("/read-all", requireCsrf, markAllNotificationsRead);
  router.delete("/", requireCsrf, deleteNotifications);
  router.delete("/:notificationId", requireCsrf, deleteNotification);
  router.patch("/:notificationId/read", requireCsrf, markNotificationRead);
  return router;
}

export const businessNotificationRoutes = buildNotificationRouter(requireBusinessAuth);
export default buildNotificationRouter(requireAuth);
