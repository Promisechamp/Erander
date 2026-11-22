import { apiRequest } from "../api";

export function getAvailableErranders(errandId, filters = {}) {
  if (!errandId) throw new Error("An errand ID is required.");
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") query.set(key, String(value));
  });
  return apiRequest(`/erander-discovery/errands/${encodeURIComponent(errandId)}/available-erranders${query.size ? `?${query}` : ""}`);
}

export function getMyEranderDiscoverySettings() {
  return apiRequest("/erander-discovery/settings");
}

export function updateMyEranderDiscoverySettings(payload) {
  return apiRequest("/erander-discovery/settings", { method: "PUT", body: payload });
}
