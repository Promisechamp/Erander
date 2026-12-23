// Pure display and risk derivation helpers for chat monitoring.
// A chat "has messages" when its last_message_at timestamp is set.
// This is the reliable signal in the admin list payload.
export function chatHasMessages(chat) {
  if (Number(chat?.message_count) > 0) return true;
  return Boolean(chat?.last_message_at);
}

export function formatRelative(value) {
  if (!value) return "—";
  const date = new Date(value);
  const diffMins = Math.floor((new Date() - date) / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

export function dayLabel(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86400000);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Yesterday";
  return date.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}

export function timeOnly(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function initials(name) {
  return String(name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";
}

/* "high" = has open reports, "medium" = flagged content, otherwise "none". */
export function riskLevel(chat) {
  if (Number(chat?.open_reports) > 0) return "high";
  if (chat?.risk_review_required || Number(chat?.flagged_messages) > 0) return "medium";
  return "none";
}
export const RISK_ORDER = { high: 0, medium: 1, none: 2 };

