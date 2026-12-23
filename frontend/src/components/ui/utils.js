/* Shared helpers for the business workspace. */

export const cn = (...values) => values.filter(Boolean).join(" ");

export const enc = (value) => encodeURIComponent(value);

export function humanize(value, fallback = "") {
  const text = String(value ?? "").replaceAll("_", " ").trim();
  if (!text) return fallback;
  return text.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function initials(value, fallback = "B") {
  return (
    String(value || "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || fallback
  );
}

/** Formats a major-unit amount. Pass `minor: true` for amounts stored in kobo/cents. */
export function formatMoney(value, currency = "USD", { minor = false, whole = false, empty = "—" } = {}) {
  if (value === null || value === undefined || value === "") return empty;
  const number = Number(value);
  if (!Number.isFinite(number)) return empty;
  const amount = minor ? number / 100 : number;
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currencyDisplay: "narrowSymbol",
      currency: currency || "USD",
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: whole ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency || ""} ${amount.toLocaleString()}`.trim();
  }
}

export function formatDate(value, empty = "—") {
  if (!value) return empty;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? empty
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

export function formatDateTime(value, empty = "—") {
  if (!value) return empty;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? empty
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function relativeTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 45) return "Just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(value);
}

export function personName(person, fallback = "Member") {
  if (!person) return fallback;
  return (
    person.display_name ||
    [person.first_name, person.last_name].filter(Boolean).join(" ") ||
    person.email ||
    fallback
  );
}
