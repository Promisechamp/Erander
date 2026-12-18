import { apiRequest } from "../api";

export function uploadErrandImage(errandId, file) {
  if (!errandId || !(file instanceof File)) throw new Error("An errand and image file are required.");
  const form = new FormData();
  form.append("image", file);
  return apiRequest(`/erands/${encodeURIComponent(errandId)}/images`, { method: "POST", body: form });
}

export function getErrandImages(errandId) {
  if (!errandId) throw new Error("An errand ID is required.");
  return apiRequest(`/erands/${encodeURIComponent(errandId)}/images`);
}

export function uploadOfferImage(offerId, file) {
  if (!offerId || !(file instanceof File)) throw new Error("An offer and image file are required.");
  const form = new FormData();
  form.append("image", file);
  return apiRequest(`/erand-offers/${encodeURIComponent(offerId)}/images`, { method: "POST", body: form });
}

export function getOfferImages(offerId) {
  if (!offerId) throw new Error("An offer ID is required.");
  return apiRequest(`/erand-offers/${encodeURIComponent(offerId)}/images`);
}
