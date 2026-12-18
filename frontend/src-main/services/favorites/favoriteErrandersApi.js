import { apiRequest } from "../api";
import { pick, scopedRequestOptions } from "../workspaceScope";

const favBase = () => pick("/favorites/erranders", "/business/favorites/erranders");

export async function getFavoriteErranders() {
  const result = await apiRequest(favBase(), scopedRequestOptions());
  const data = result?.data ?? result ?? {};
  return { ...result, data: { ...data, favorites: Array.isArray(data.favorites) ? data.favorites : [] } };
}

export function addFavoriteErander(eranderId) {
  if (!eranderId) throw new Error("An erander account is required.");
  return apiRequest(`${favBase()}/${encodeURIComponent(eranderId)}`, { method: "POST", body: {}, ...scopedRequestOptions() });
}

export function addFavoriteEranderByEmail(email) {
  return apiRequest(`${favBase()}/by-email`, { method: "POST", body: { email }, ...scopedRequestOptions() });
}

export function removeFavoriteErander(eranderId) {
  if (!eranderId) throw new Error("An erander account is required.");
  return apiRequest(`${favBase()}/${encodeURIComponent(eranderId)}`, { method: "DELETE", ...scopedRequestOptions() });
}
