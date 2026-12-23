// Pure dashboard formatting and status helpers. Keep data fetching in DashboardPage.
const numberFormat = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });

export const formatNumber = (value) => numberFormat.format(Number(value || 0));

export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatAgo(value) {
  if (!value) return "";
  const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000);

  if (!Number.isFinite(seconds) || seconds < 10) return "just now";
  if (seconds < 60) return `${seconds}s ago`;

  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  return `${Math.round(hours / 24)}d ago`;
}

export function formatMoney(value, currencyCode, minor = false) {
  const numeric = Number(value || 0) / (minor ? 100 : 1);

  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currencyDisplay: "narrowSymbol",
      currency: currencyCode || "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(numeric);
  } catch {
    return `${currencyCode || ""} ${numeric.toFixed(2)}`.trim();
  }
}

export function formatCompactMoney(value, currencyCode, minor = false) {
  const numeric = Number(value || 0) / (minor ? 100 : 1);

  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currencyDisplay: "narrowSymbol",
      currency: currencyCode || "USD",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(numeric);
  } catch {
    return formatMoney(value, currencyCode, minor);
  }
}

export const humanize = (value) =>
  String(value ?? "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export function statusTone(value) {
  const status = String(value || "").toLowerCase();

  if (
    [
      "confirmed",
      "successful",
      "completed",
      "active",
      "resolved",
      "paid",
      "released",
      "settled",
      "verified",
    ].includes(status)
  )
    return "success";

  if (["pending", "submitted", "approved", "investigating", "processing", "open", "medium"].includes(status))
    return "attention";

  if (["failed", "reversed", "disputed", "critical", "high", "rejected", "cancelled"].includes(status))
    return "danger";

  return "neutral";
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

