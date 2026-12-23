import { currencyValue, humanize } from "@/components/data-table/recordsUtils";

const MONEY_MINOR = [
  "amount_minor",
  "fee_minor",
  "net_amount_minor",
  "requested_amount_minor",
  "approved_amount_minor",
];
const MONEY_MAJOR = ["amount", "verified_amount", "debit_amount", "credit_amount"];

export function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function formatRelative(value) {
  const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000);
  if (!Number.isFinite(seconds)) return "";
  const abs = Math.abs(seconds);
  const unit = abs < 60 ? `${abs}s` : abs < 3600 ? `${Math.round(abs / 60)}m` : abs < 86400 ? `${Math.round(abs / 3600)}h` : `${Math.round(abs / 86400)}d`;
  return abs < 10 ? "just now" : seconds >= 0 ? `${unit} ago` : `in ${unit}`;
}

export function formatMoneyField(key, value, currency) {
  if (value === null || value === undefined || value === "") return null;
  if (MONEY_MINOR.includes(key)) return currencyValue(value, currency, true);
  if (MONEY_MAJOR.includes(key)) return currencyValue(value, currency, false);
  return null;
}

export function getAmount(transaction) {
  if (!transaction) return null;
  if (transaction.amount_minor !== undefined && transaction.amount_minor !== null) return currencyValue(transaction.amount_minor, transaction.currency_code, true);
  if (transaction.amount !== undefined && transaction.amount !== null) return currencyValue(transaction.amount, transaction.currency_code, false);
  return null;
}

export function directionOf(transaction) {
  const value = String(transaction?.direction || "").toLowerCase();
  if (value === "credit") return { label: "Money in", sign: "+", tone: "text-success-dark" };
  if (value === "debit") return { label: "Money out", sign: "−", tone: "text-content" };
  if (value === "reserved") return { label: "Held in reserve", sign: "", tone: "text-amber-700" };
  return null;
}

/** Build the concise, plain-language summary shown at the top of transaction details. */
export function buildSummary(kind, transaction, details) {
  if (!transaction) return "";
  const amount = getAmount(transaction);
  const status = humanize(transaction.status || transaction.processing_status || "unknown").toLowerCase();
  const when = transaction.created_at ? ` on ${formatDate(transaction.created_at)}` : "";
  const errand = details?.errand?.reference_code ? ` It is linked to errand ${details.errand.reference_code}.` : "";
  if (kind === "withdrawal") {
    const bank = transaction.bank_name_snapshot ? ` to ${transaction.bank_name_snapshot}${transaction.account_number_last4_snapshot ? ` (•••• ${transaction.account_number_last4_snapshot})` : ""}` : "";
    return `A withdrawal${amount ? ` of ${amount}` : ""} was requested${bank}${when}. It is currently ${status}.`;
  }
  const direction = directionOf(transaction);
  const flow = direction ? `${direction.label.toLowerCase()} ` : "";
  const type = humanize(transaction.type || transaction.transaction_type || transaction.payment_type || kind).toLowerCase();
  return `A ${flow}${type} transaction${amount ? ` of ${amount}` : ""} was recorded${when}. It is ${status}.${errand}`;
}
