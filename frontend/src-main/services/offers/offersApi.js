import { apiRequest } from "../api";

function requireId(value, message) {
  if (value === undefined || value === null || String(value).trim() === "") {
    throw new Error(message);
  }

  return encodeURIComponent(String(value));
}

/**
 * Submit an offer for an errand.
 */
export function createErandOffer(erandId, payload) {
  const safeErandId = requireId(
    erandId,
    "An errand ID is required."
  );

  return apiRequest(`/erands/${safeErandId}/offers`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Retrieve offers submitted by the authenticated erander.
 */
export function getMyErandOffers(filters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  });

  const query = params.toString();

  return apiRequest(
    `/erand-offers/mine${query ? `?${query}` : ""}`
  );
}

/**
 * Retrieve offers submitted for a specific errand.
 */
export function getOffersForErrand(erandId) {
  const safeErandId = requireId(
    erandId,
    "An errand ID is required."
  );

  return apiRequest(`/erands/${safeErandId}/offers`);
}

/**
 * Retrieve a single offer (with its errand) submitted by the
 * authenticated erander.
 *
 * Used by the edit-offer flow to pre-fill the offer form.
 */
export function getErandOffer(offerId) {
  const safeOfferId = requireId(
    offerId,
    "An offer ID is required."
  );

  return apiRequest(`/erand-offers/${safeOfferId}`);
}

/**
 * Update a pending offer submitted by the authenticated erander.
 *
 * Only the offer's amounts, item prices, message and (optionally)
 * expires_at may be updated. The backend rejects updates once the
 * offer has been accepted, rejected, withdrawn, expired or superseded,
 * or once the errand has progressed past the offer-comparison stage.
 */
export function updateErandOffer(offerId, payload) {
  const safeOfferId = requireId(
    offerId,
    "An offer ID is required."
  );

  return apiRequest(`/erand-offers/${safeOfferId}`, {
    method: "PATCH",
    body: JSON.stringify(payload ?? {}),
  });
}

/**
 * Withdraw an offer submitted by the authenticated erander.
 */
export function withdrawErandOffer(offerId) {
  const safeOfferId = requireId(
    offerId,
    "An offer ID is required."
  );

  return apiRequest(`/erand-offers/${safeOfferId}/withdraw`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

/**
 * Reject an offer as the customer who owns the errand.
 */
export function rejectErandOffer(offerId) {
  const safeOfferId = requireId(
    offerId,
    "An offer ID is required."
  );

  return apiRequest(`/erand-offers/${safeOfferId}/reject`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

/**
 * Accept an offer as the customer who owns the errand.
 */
export function acceptErandOffer(offerId) {
  const safeOfferId = requireId(
    offerId,
    "An offer ID is required."
  );

  return apiRequest(`/erand-offers/${safeOfferId}/accept`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function createDirectEranderAssignment(erandId, payload) {
  const id = requireId(erandId, "An errand ID is required.");
  return apiRequest(`/erands/${id}/direct-assignments`, { method: "POST", body: JSON.stringify(payload || {}) });
}

export function getMyDirectAssignments() { return apiRequest("/direct-assignments/mine"); }

export function respondToDirectEranderAssignment(assignmentId, decision) {
  const id = requireId(assignmentId, "An assignment ID is required.");
  if (!["accept", "decline", "repropose"].includes(decision)) throw new Error("Choose accept, decline or re-propose.");
  return apiRequest(`/direct-assignments/${id}/respond`, { method: "POST", body: JSON.stringify({ decision }) });
}

export function counterErandOffer(offerId, terms) {
  const id = requireId(offerId, "An offer ID is required.");
  return apiRequest(`/erand-offers/${id}/counter`, { method: "POST", body: { terms } });
}

export function respondToOfferNegotiation(offerId, payload) {
  const id = requireId(offerId, "An offer ID is required.");
  return apiRequest(`/erand-offers/${id}/negotiation/respond`, { method: "POST", body: JSON.stringify(payload || {}) });
}

/** Invited eranders for an errand, plus bidder count and bidding settings. */
export function listErrandInvitations(erandId) {
  const id = requireId(erandId, "An errand ID is required.");
  return apiRequest(`/erands/${id}/direct-assignments`);
}

/** Withdraw an invitation; that erander can no longer bid. */
export function cancelDirectAssignment(assignmentId) {
  const id = requireId(assignmentId, "An assignment ID is required.");
  return apiRequest(`/direct-assignments/${id}/cancel`, { method: "POST", body: JSON.stringify({}) });
}

/** { listed_publicly?, offers_enabled? } */
export function updateErrandBiddingSettings(erandId, settings) {
  const id = requireId(erandId, "An errand ID is required.");
  return apiRequest(`/erands/${id}/bidding-settings`, { method: "PATCH", body: JSON.stringify(settings || {}) });
}

/** Edit your own latest counter proposal (only before the other party replies). */
export function editLatestProposal(offerId, terms) {
  const id = requireId(offerId, "An offer ID is required.");
  return apiRequest(`/erand-offers/${id}/negotiation/edit-latest`, { method: "POST", body: JSON.stringify({ terms }) });
}
