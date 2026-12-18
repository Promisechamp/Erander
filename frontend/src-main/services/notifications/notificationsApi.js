import { apiRequest } from "@/services/api";
import { pick, scopedRequestOptions } from "@/services/workspaceScope";

const defaultBase = () => pick("/notifications", "/business/notifications");

export async function getNotifications({ limit = 20, before = "", basePath = defaultBase() } = {}) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (before) params.set("before", String(before));
  const result = await apiRequest(`${basePath}?${params.toString()}`, scopedRequestOptions());
  return result.data;
}

export async function markNotificationRead(notificationId, basePath = defaultBase()) {
  const result = await apiRequest(`${basePath}/${notificationId}/read`, { method: "PATCH", ...scopedRequestOptions() });
  return result.data;
}

export async function markAllNotificationsRead(basePath = defaultBase()) {
  const result = await apiRequest(`${basePath}/read-all`, { method: "PATCH", ...scopedRequestOptions() });
  return result.data;
}


export async function deleteNotification(notificationId, basePath = defaultBase()) {
  const result = await apiRequest(`${basePath}/${encodeURIComponent(notificationId)}`, { method: "DELETE", ...scopedRequestOptions() });
  return result.data;
}

export async function deleteNotifications(ids, basePath = defaultBase()) {
  const result = await apiRequest(basePath, {
    method: "DELETE",
    ...scopedRequestOptions(),
    body: JSON.stringify({ ids }),
  });
  return result.data;
}
