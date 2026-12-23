import { apiRequest } from "../api";

const options = { notifyUnauthenticated: false };

export function openBusinessDiscussion(errandId) {
  if (!errandId) throw new Error("An errand ID is required.");
  return apiRequest(`/business/chats/internal/errands/${encodeURIComponent(errandId)}/open`, {
    method: "POST", body: {}, ...options,
  });
}

export function getBusinessDiscussion(chatId, query = {}) {
  if (!chatId) throw new Error("A discussion ID is required.");
  const params = new URLSearchParams();
  if (query.before) params.set("before", query.before);
  if (query.limit) params.set("limit", String(query.limit));
  return apiRequest(`/business/chats/internal/${encodeURIComponent(chatId)}${params.size ? `?${params}` : ""}`, options);
}

export function sendBusinessDiscussionMessage(chatId, payload) {
  if (!chatId) throw new Error("A discussion ID is required.");
  return apiRequest(`/business/chats/internal/${encodeURIComponent(chatId)}/messages`, {
    method: "POST", body: payload, ...options,
  });
}

export function businessDiscussionAttachmentUrl(attachmentId) {
  return `${import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "")}/business/chats/internal/attachments/${encodeURIComponent(attachmentId)}`;
}
