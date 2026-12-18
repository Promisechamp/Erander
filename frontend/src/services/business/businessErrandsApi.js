import { apiRequest } from "../api";

const BUSINESS_REQUEST_OPTIONS = { notifyUnauthenticated: false };

export function getBusinessErrands(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  });
  const query = params.toString();
  return apiRequest(`/business/erands${query ? `?${query}` : ""}`, BUSINESS_REQUEST_OPTIONS);
}

export async function getAllBusinessErrands({ pageSize = 100 } = {}) {
  const first = await getBusinessErrands({ page: 1, limit: pageSize });
  const firstPayload = first?.data?.data ?? first?.data ?? {};
  const firstRows = Array.isArray(firstPayload.errands) ? firstPayload.errands : [];
  const pagination = firstPayload.pagination || {};
  const totalPages = Math.max(1, Number.parseInt(pagination.totalPages, 10) || 1);
  if (totalPages <= 1) return { ...first, data: { ...firstPayload, errands: firstRows } };

  const rows = [...firstRows];
  for (let start = 2; start <= totalPages; start += 4) {
    const end = Math.min(totalPages, start + 3);
    const batch = await Promise.all(
      Array.from({ length: end - start + 1 }, (_, index) =>
        getBusinessErrands({ page: start + index, limit: pageSize })
      )
    );
    for (const response of batch) {
      const payload = response?.data?.data ?? response?.data ?? {};
      if (Array.isArray(payload.errands)) rows.push(...payload.errands);
    }
  }
  return { ...first, data: { ...firstPayload, errands: rows, pagination: { ...pagination, loadedAll: true } } };
}

export function createBusinessErrand(payload) {
  return apiRequest("/business/erands", {
    method: "POST",
    body: JSON.stringify(payload),
    ...BUSINESS_REQUEST_OPTIONS,
  });
}

export function getBusinessErrandById(errandId) {
  if (!errandId) throw new Error("An errand ID is required.");
  return apiRequest(`/business/erands/${encodeURIComponent(errandId)}`, BUSINESS_REQUEST_OPTIONS);
}

export function getBusinessOffersForErrand(errandId) {
  if (typeof errandId !== "string" || !errandId.trim()) {
    throw new Error("A single errand ID is required to retrieve business offers.");
  }
  return apiRequest(`/business/erands/${encodeURIComponent(errandId.trim())}/offers`, BUSINESS_REQUEST_OPTIONS);
}

export function acceptBusinessErandOffer(errandId, offerId) {
  if (!errandId || !offerId) throw new Error("An errand ID and offer ID are required.");
  return apiRequest(`/business/erands/${encodeURIComponent(errandId)}/offers/${encodeURIComponent(offerId)}/accept`, {
    method: "POST",
    body: {},
    ...BUSINESS_REQUEST_OPTIONS,
  });
}

export function counterBusinessErandOffer(errandId, offerId, terms) {
  if (!errandId || !offerId) {
    throw new Error("An errand ID and offer ID are required.");
  }
  return apiRequest(
    `/business/erands/${encodeURIComponent(errandId)}/offers/${encodeURIComponent(offerId)}/counter`,
    {
      method: "POST",
      body: JSON.stringify({ terms }),
      ...BUSINESS_REQUEST_OPTIONS,
    }
  );
}

export function respondToBusinessOfferNegotiation(errandId, offerId, payload) {
  if (!errandId || !offerId) {
    throw new Error("An errand ID and offer ID are required.");
  }
  return apiRequest(
    `/business/erands/${encodeURIComponent(errandId)}/offers/${encodeURIComponent(offerId)}/negotiation/respond`,
    {
      method: "POST",
      body: JSON.stringify(payload || {}),
      ...BUSINESS_REQUEST_OPTIONS,
    }
  );
}

export function updateBusinessErrand(errandId, payload) {
  if (!errandId) throw new Error("An errand ID is required.");
  return apiRequest(`/business/erands/${encodeURIComponent(errandId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
    ...BUSINESS_REQUEST_OPTIONS,
  });
}

export function closeBusinessErrand(errandId) {
  if (!errandId) throw new Error("An errand ID is required.");
  return apiRequest(`/business/erands/${encodeURIComponent(errandId)}/close`, {
    method: "POST",
    body: {},
    ...BUSINESS_REQUEST_OPTIONS,
  });
}

export function duplicateBusinessErrand(errandId) {
  if (!errandId) throw new Error("An errand ID is required.");
  return apiRequest(`/business/erands/${encodeURIComponent(errandId)}/duplicate`, {
    method: "POST",
    body: {},
    ...BUSINESS_REQUEST_OPTIONS,
  });
}

export function removeBusinessErrand(errandId) {
  if (!errandId) throw new Error("An errand ID is required.");
  return apiRequest(`/business/erands/${encodeURIComponent(errandId)}`, {
    method: "DELETE",
    body: {},
    ...BUSINESS_REQUEST_OPTIONS,
  });
}

export function listBusinessChats({ archived = false, search = "", page = 1 } = {}) {
  const query = new URLSearchParams({ archived: String(archived), search, page: String(page) });
  return apiRequest(`/business/erands/messages?${query.toString()}`, BUSINESS_REQUEST_OPTIONS);
}

export function createBusinessSupportTicket(payload) {
  return apiRequest("/business/erands/support/tickets", { method: "POST", body: payload, ...BUSINESS_REQUEST_OPTIONS });
}

export function listBusinessSupportTickets(options = {}) {
  const query = new URLSearchParams();
  Object.entries(options).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  });
  return apiRequest(`/business/erands/support/tickets${query.size ? `?${query}` : ""}`, BUSINESS_REQUEST_OPTIONS);
}

export function getBusinessSupportTicket(ticketId) {
  return apiRequest(`/business/erands/support/tickets/${encodeURIComponent(ticketId)}`, BUSINESS_REQUEST_OPTIONS);
}

export function replyBusinessSupportTicket(ticketId, payload) {
  return apiRequest(`/business/erands/support/tickets/${encodeURIComponent(ticketId)}/messages`, {
    method: "POST",
    body: payload,
    ...BUSINESS_REQUEST_OPTIONS,
  });
}

export function uploadBusinessErrandImage(errandId, file) {
  if (!errandId || !(file instanceof File)) throw new Error("An errand and image file are required.");
  const form = new FormData();
  form.append("image", file);
  return apiRequest(`/business/erands/${encodeURIComponent(errandId)}/images`, {
    method: "POST",
    body: form,
    ...BUSINESS_REQUEST_OPTIONS,
  });
}

export function getBusinessErrandImages(errandId) {
  if (!errandId) throw new Error("An errand ID is required.");
  return apiRequest(`/business/erands/${encodeURIComponent(errandId)}/images`, BUSINESS_REQUEST_OPTIONS);
}

export function getBusinessActivity({ page = 1, limit = 30 } = {}) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  return apiRequest(`/business/erands/activity?${query}`, BUSINESS_REQUEST_OPTIONS);
}

export function createBusinessDirectEranderAssignment(errandId, payload) {
  if (!errandId) throw new Error("An errand ID is required.");
  return apiRequest(`/business/erands/${encodeURIComponent(errandId)}/direct-assignments`, {
    method: "POST",
    body: payload || {},
    ...BUSINESS_REQUEST_OPTIONS,
  });
}

export function markBusinessActivityRead(notificationId) {
  if (!notificationId) throw new Error("A notification ID is required.");
  return apiRequest(`/business/erands/activity/${encodeURIComponent(notificationId)}/read`, {
    method: "PATCH",
    body: {},
    ...BUSINESS_REQUEST_OPTIONS,
  });
}

export function listBusinessErrandTemplates() {
  return apiRequest("/business/erands/templates", BUSINESS_REQUEST_OPTIONS);
}

export function createBusinessErrandTemplate(payload) {
  return apiRequest("/business/erands/templates", {
    method: "POST",
    body: JSON.stringify(payload),
    ...BUSINESS_REQUEST_OPTIONS,
  });
}

export function deleteBusinessErrandTemplate(templateId) {
  return apiRequest(`/business/erands/templates/${encodeURIComponent(templateId)}`, {
    method: "DELETE",
    body: {},
    ...BUSINESS_REQUEST_OPTIONS,
  });
}

export function listBusinessRecurringErrands() {
  return apiRequest("/business/erands/recurring", BUSINESS_REQUEST_OPTIONS);
}

export function createBusinessRecurringErrand(payload) {
  return apiRequest("/business/erands/recurring", {
    method: "POST",
    body: JSON.stringify(payload),
    ...BUSINESS_REQUEST_OPTIONS,
  });
}

export function deleteBusinessRecurringErrand(scheduleId) {
  return apiRequest(`/business/erands/recurring/${encodeURIComponent(scheduleId)}`, {
    method: "DELETE",
    body: {},
    ...BUSINESS_REQUEST_OPTIONS,
  });
}

export function listBusinessErrandInvitations(errandId) {
  if (!errandId) throw new Error("An errand ID is required.");
  return apiRequest(`/business/erands/${encodeURIComponent(errandId)}/direct-assignments`, { ...BUSINESS_REQUEST_OPTIONS });
}

export function cancelBusinessDirectAssignment(assignmentId) {
  if (!assignmentId) throw new Error("An assignment ID is required.");
  return apiRequest(`/business/erands/direct-assignments/${encodeURIComponent(assignmentId)}/cancel`, {
    method: "POST",
    body: JSON.stringify({}),
    ...BUSINESS_REQUEST_OPTIONS,
  });
}

export function updateBusinessErrandBiddingSettings(errandId, settings) {
  if (!errandId) throw new Error("An errand ID is required.");
  return apiRequest(`/business/erands/${encodeURIComponent(errandId)}/bidding-settings`, {
    method: "PATCH",
    body: JSON.stringify(settings || {}),
    ...BUSINESS_REQUEST_OPTIONS,
  });
}

export function editBusinessLatestProposal(errandId, offerId, terms) {
  if (!errandId || !offerId) throw new Error("An errand ID and offer ID are required.");
  return apiRequest(
    `/business/erands/${encodeURIComponent(errandId)}/offers/${encodeURIComponent(offerId)}/negotiation/edit-latest`,
    { method: "POST", body: JSON.stringify({ terms }), ...BUSINESS_REQUEST_OPTIONS },
  );
}
