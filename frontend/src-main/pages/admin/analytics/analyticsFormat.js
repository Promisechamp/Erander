export const fmt = (v) => (v === null || v === undefined || v === "" ? "—" : Number(v).toLocaleString());
export const pct = (v) => (v === null || v === undefined ? "—" : `${Number(v).toFixed(1)}%`);
export const hours = (v) => (v === null || v === undefined ? "—" : `${Number(v).toLocaleString(undefined, { maximumFractionDigits: 1 })} h`);

export function humanize(value) {
  if (value === null || value === undefined || value === "") return "—";
  const text = String(value).replaceAll("_", " ").replaceAll("-", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatMoney(amount, currency) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return "—";
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(n);
  } catch {
    return `${n.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency || ""}`.trim();
  }
}

/** Amount in minor units (kobo, cents) -> formatted major units. */
export const moneyMinor = (minor, currency) => formatMoney(Number(minor) / 100, currency);
/** Amount already in major units. */
export const moneyMajor = (amount, currency) => formatMoney(amount, currency);

export function shortDate(value) {
  if (!value) return "";
  const [y, m, d] = String(value).slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return String(value);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
}

export function monthLabel(value) {
  const [y, m] = String(value || "").split("-").map(Number);
  if (!y || !m) return String(value ?? "");
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(undefined, { month: "short", year: "numeric", timeZone: "UTC" });
}

/** Neutralise spreadsheet formulas (CSV injection) in exported cells. */
export function csvCell(value) {
  let text = value && typeof value === "object" ? JSON.stringify(value) : String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
