import { getChatDetails } from "@/services/chat/chatApi";

export const cn = (...classes) => classes.filter(Boolean).join(" ");

/* -------------------------------------------------------------------------- */
/*                                  FORMATTING                                */
/* -------------------------------------------------------------------------- */

export function formatTime(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

export function formatDay(value) {
  return new Intl.DateTimeFormat(undefined, { weekday: "long", month: "short", day: "numeric" }).format(new Date(value));
}

export function formatShortDate(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

export function formatMonth(value) {
  return new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(new Date(value));
}

export function groupByMonth(items) {
  const groups = [];
  for (const item of items) {
    const d = new Date(item.createdAt);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const last = groups[groups.length - 1];
    if (!last || last.key !== key) groups.push({ key, label: formatMonth(item.createdAt), items: [item] });
    else last.items.push(item);
  }
  return groups;
}

/* -------------------------------------------------------------------------- */
/*                                 ATTACHMENTS                                */
/* -------------------------------------------------------------------------- */

export function attachmentUrl(attachmentId, business = false) {
  const base = business ? "/business/chats" : "/chats";
  return `${import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "")}${base}/attachments/${attachmentId}`;
}

/** Attachments are private (cookie-authenticated), so a plain <a download> will not work. */
export async function downloadAttachment(src, filename = "chat-image") {
  const response = await fetch(src, { credentials: "include", cache: "no-store" });
  if (!response.ok) throw new Error("Image unavailable");
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Turns thread messages into lightbox / grid items (oldest → newest). */
export function buildMediaItems(messages, { userId, otherName, business = false, urlFor } = {}) {
  return messages
    .filter((message) => message.attachment_id)
    .map((message) => {
      const mine = message.sender_id === userId;
      return {
        id: message.id,
        src: typeof urlFor === "function" ? urlFor(message.attachment_id) : attachmentUrl(message.attachment_id, business),
        alt: message.original_filename || "Chat image",
        filename: message.original_filename || "chat-image",
        createdAt: message.created_at,
        mine,
        senderName: mine ? "You" : message.sender_name || otherName || "Participant",
      };
    });
}

/* -------------------------------------------------------------------------- */
/*                                LINK DETECTION                              */
/* -------------------------------------------------------------------------- */

const TLDS = [
  "com", "net", "org", "io", "co", "app", "dev", "me", "ng", "uk", "us", "ai", "info", "biz",
  "xyz", "link", "site", "online", "store", "shop", "edu", "gov", "ca", "de", "fr", "in", "za",
  "ke", "gh", "tv", "ly", "gl", "be", "to", "cc",
].join("|");

const LINK_PATTERN = new RegExp(
  "(https?:\\/\\/[^\\s<>()]+" +
    "|www\\.[^\\s<>()]+" +
    "|[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}" +
    `|\\b(?:[a-z0-9-]+\\.)+(?:${TLDS})\\b(?:\\/[^\\s<>()]*)?)`,
  "gi"
);
const EMAIL_ONLY = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

/**
 * Splits message text into text / url / email tokens.
 * One tokenizer powers both the clickable links in bubbles and the
 * Media & links page, so what you can click is what gets listed.
 */
export function tokenizeMessage(text) {
  const source = String(text || "");
  const tokens = [];
  let last = 0;
  for (const match of source.matchAll(LINK_PATTERN)) {
    const start = match.index ?? 0;
    const value = match[0].replace(/[.,;:!?'"\]}]+$/, "");
    if (!value || start < last) continue;
    if (start > last) tokens.push({ type: "text", value: source.slice(last, start) });
    if (EMAIL_ONLY.test(value)) {
      tokens.push({ type: "email", value, href: `mailto:${value}` });
    } else {
      const href = /^https?:\/\//i.test(value) ? value : `https://${value}`;
      tokens.push({ type: "url", value, href });
    }
    last = start + value.length;
  }
  if (last < source.length) tokens.push({ type: "text", value: source.slice(last) });
  return tokens;
}

export function domainOf(href, fallback = "") {
  try {
    return new URL(href).hostname.replace(/^www\./i, "");
  } catch {
    return fallback;
  }
}

/** All web links (not emails) shared in the thread, newest first. */
export function buildLinkItems(messages, { userId, otherName } = {}) {
  const items = [];
  for (const message of messages) {
    if (!message.body) continue;
    const mine = message.sender_id === userId;
    tokenizeMessage(message.body).forEach((token, index) => {
      if (token.type !== "url") return;
      items.push({
        id: `${message.id}-${index}`,
        messageId: message.id,
        href: token.href,
        display: token.value,
        domain: domainOf(token.href, token.value),
        createdAt: message.created_at,
        mine,
        senderName: mine ? "You" : message.sender_name || otherName || "Participant",
      });
    });
  }
  return items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

/* -------------------------------------------------------------------------- */
/*                               FULL HISTORY LOAD                            */
/* -------------------------------------------------------------------------- */

/**
 * The thread API returns 100 messages per call, so the Media & links page
 * walks backwards with `before` until the whole conversation is loaded.
 */
export async function fetchAllChatMessages(chatId, { pageSize = 100, maxPages = 50, onProgress } = {}) {
  const first = await getChatDetails(chatId, { limit: pageSize });
  const chat = first?.data?.chat;
  if (!chat) throw new Error("This conversation could not be loaded.");

  const byId = new Map();
  let batch = first?.data?.messages || [];
  batch.forEach((message) => byId.set(message.id, message));
  onProgress?.(byId.size);

  let pages = 1;
  while (batch.length === pageSize && pages < maxPages) {
    const oldest = batch.reduce((a, b) => (new Date(a.created_at) <= new Date(b.created_at) ? a : b));
    const next = await getChatDetails(chatId, { before: oldest.created_at, limit: pageSize });
    batch = next?.data?.messages || [];
    const sizeBefore = byId.size;
    batch.forEach((message) => byId.set(message.id, message));
    if (byId.size === sizeBefore) break;
    pages += 1;
    onProgress?.(byId.size);
  }

  const messages = [...byId.values()].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  return { chat, messages };
}

/**
 * Same walk-backwards loader as `fetchAllChatMessages`, but source-agnostic:
 * `fetchPage({ before, limit })` must resolve to an array of messages
 * (oldest → newest) with `id` and `created_at`. Used by the team discussion.
 */
export async function fetchAllPagedMessages(fetchPage, { pageSize = 100, maxPages = 50, onProgress } = {}) {
  const byId = new Map();
  let batch = (await fetchPage({ limit: pageSize })) || [];
  batch.forEach((message) => byId.set(message.id, message));
  onProgress?.(byId.size);

  let pages = 1;
  while (batch.length === pageSize && pages < maxPages) {
    const oldest = batch.reduce((a, b) => (new Date(a.created_at) <= new Date(b.created_at) ? a : b));
    batch = (await fetchPage({ before: oldest.created_at, limit: pageSize })) || [];
    const sizeBefore = byId.size;
    batch.forEach((message) => byId.set(message.id, message));
    if (byId.size === sizeBefore) break;
    pages += 1;
    onProgress?.(byId.size);
  }

  return [...byId.values()].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
}
