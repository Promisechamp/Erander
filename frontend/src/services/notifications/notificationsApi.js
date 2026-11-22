import { apiRequest } from "@/services/api";

export async function getNotifications({ limit = 20, before = "", basePath = "/notifications" } = {}) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (before) params.set("before", String(before));
  const result = await apiRequest(`${basePath}?${params.toString()}`);
  return result.data;
}

export async function markNotificationRead(notificationId, basePath = "/notifications") {
  const result = await apiRequest(`${basePath}/${notificationId}/read`, { method: "PATCH" });
  return result.data;
}

export async function markAllNotificationsRead(basePath = "/notifications") {
  const result = await apiRequest(`${basePath}/read-all`, { method: "PATCH" });
  return result.data;
}
