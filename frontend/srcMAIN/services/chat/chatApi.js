import { apiRequest } from "../api";
import { isBusinessScope, pick, scopedRequestOptions } from "../workspaceScope";

export function getErrandChatTargets(errandId) {
  return apiRequest(`${pick("/chats", "/business/chats")}/errands/${encodeURIComponent(errandId)}/targets`, scopedRequestOptions());
}

export function openErrandChat(errandId, eranderId, serviceLocation = null) {
  return apiRequest(`${pick("/chats", "/business/chats")}/errands/${encodeURIComponent(errandId)}/${encodeURIComponent(eranderId)}/open`, {
    method: "POST",
    body: serviceLocation ? { serviceLocation } : {},
    ...scopedRequestOptions(),
  });
}

export function listChats({ archived = false, search = "", page = 1 } = {}) {
  const query = new URLSearchParams({ archived: String(archived), search, page: String(page) });
  return apiRequest(`${pick("/chats", "/business/erands/messages")}?${query.toString()}`, scopedRequestOptions());
}

export function getChatDetails(chatId, options = {}) {
  const base = (options.business ?? isBusinessScope()) ? "/business/chats" : "/chats";
  const requestOptions = (options.business ?? isBusinessScope()) ? { notifyUnauthenticated: false } : {};
  const query = new URLSearchParams();
  if (options.before) query.set("before", options.before);
  if (options.limit) query.set("limit", String(options.limit));
  return apiRequest(`${base}/${encodeURIComponent(chatId)}${query.size ? `?${query}` : ""}`, requestOptions);
}

export function acceptChatDisclosure(chatId, options = {}) {
  const base = (options.business ?? isBusinessScope()) ? "/business/chats" : "/chats";
  const requestOptions = (options.business ?? isBusinessScope()) ? { notifyUnauthenticated: false } : {};
  return apiRequest(`${base}/${encodeURIComponent(chatId)}/disclosure`, { method: "POST", body: {}, ...requestOptions });
}

export function sendChatMessage(chatId, payload, options = {}) {
  const base = (options.business ?? isBusinessScope()) ? "/business/chats" : "/chats";
  const requestOptions = (options.business ?? isBusinessScope()) ? { notifyUnauthenticated: false } : {};
  return apiRequest(`${base}/${encodeURIComponent(chatId)}/messages`, { method: "POST", body: payload, ...requestOptions });
}

export function reportChat(chatId, payload, options = {}) {
  const base = (options.business ?? isBusinessScope()) ? "/business/chats" : "/chats";
  const requestOptions = (options.business ?? isBusinessScope()) ? { notifyUnauthenticated: false } : {};
  return apiRequest(`${base}/${encodeURIComponent(chatId)}/reports`, { method: "POST", body: payload, ...requestOptions });
}

export function closeChat(chatId, options = {}) {
  const base = (options.business ?? isBusinessScope()) ? "/business/chats" : "/chats";
  const requestOptions = (options.business ?? isBusinessScope()) ? { notifyUnauthenticated: false } : {};
  return apiRequest(`${base}/${encodeURIComponent(chatId)}/close`, { method: "POST", body: {}, ...requestOptions });
}

export function reopenChat(chatId, options = {}) {
  const base = (options.business ?? isBusinessScope()) ? "/business/chats" : "/chats";
  const requestOptions = (options.business ?? isBusinessScope()) ? { notifyUnauthenticated: false } : {};
  return apiRequest(`${base}/${encodeURIComponent(chatId)}/reopen`, { method: "POST", body: {}, ...requestOptions });
}

export function archiveChat(chatId, options = {}) {
  const base = (options.business ?? isBusinessScope()) ? "/business/chats" : "/chats";
  const requestOptions = (options.business ?? isBusinessScope()) ? { notifyUnauthenticated: false } : {};
  return apiRequest(`${base}/${encodeURIComponent(chatId)}/archive`, { method: "POST", body: {}, ...requestOptions });
}

export function unarchiveChat(chatId, options = {}) {
  const base = (options.business ?? isBusinessScope()) ? "/business/chats" : "/chats";
  const requestOptions = (options.business ?? isBusinessScope()) ? { notifyUnauthenticated: false } : {};
  return apiRequest(`${base}/${encodeURIComponent(chatId)}/unarchive`, { method: "POST", body: {}, ...requestOptions });
}

export function hideChat(chatId, options = {}) {
  const base = (options.business ?? isBusinessScope()) ? "/business/chats" : "/chats";
  const requestOptions = (options.business ?? isBusinessScope()) ? { notifyUnauthenticated: false } : {};
  return apiRequest(`${base}/${encodeURIComponent(chatId)}`, { method: "DELETE", body: {}, ...requestOptions });
}

export function updateErrandChatPreference(errandId, allowEranderInitiatedChat) {
  return apiRequest(`/chats/errands/${encodeURIComponent(errandId)}/inbound-preference`, {
    method: "PATCH",
    body: { allowEranderInitiatedChat },
  });
}

export function listAdminChats({ search = "", flagged = false, status = "all", errandId = "", page = 1 } = {}) {
  const query = new URLSearchParams({ search, flagged: String(flagged), status, page: String(page) });
  if (errandId) query.set("errandId", errandId);
  return apiRequest(`/admin/chats?${query.toString()}`);
}

export function getAdminChatDetails(chatId, reason, options = {}) {
  const query = new URLSearchParams({ reason });
  if (options.before) query.set("before", options.before);
  if (options.limit) query.set("limit", String(options.limit));
  return apiRequest(`/admin/chats/${encodeURIComponent(chatId)}?${query.toString()}`);
}

export function listAdminChatReports(status = "active") {
  return apiRequest(`/admin/chats/reports?status=${encodeURIComponent(status)}`);
}

export function updateAdminChatReport(reportId, payload) {
  return apiRequest(`/admin/chats/reports/${encodeURIComponent(reportId)}`, { method: "PATCH", body: payload });
}
