import { useMemo } from "react";
import Select from "@/components/Select";

export const DEFAULT_CURRENCY = "USD";

/**
 * Single source of truth for supported currencies.
 * All supported currencies use 2 decimal places.
 * To add a currency, add one entry here — every export below derives from it.
 */
export const CURRENCY_DETAILS = {
  USD: { code: "USD", name: "US Dollar", symbol: "$", locale: "en-US" },
  NGN: { code: "NGN", name: "Nigerian Naira", symbol: "₦", locale: "en-NG" },
  GBP: { code: "GBP", name: "British Pound", symbol: "£", locale: "en-GB" },
  EUR: { code: "EUR", name: "Euro", symbol: "€", locale: "en-IE" },
};

export const CURRENCY_CODES = Object.keys(CURRENCY_DETAILS);

const pick = (field) =>
  Object.fromEntries(
    CURRENCY_CODES.map((code) => [code, CURRENCY_DETAILS[code][field]])
  );

export const CURRENCY_SYMBOLS = pick("symbol");
export const CURRENCY_NAMES = pick("name");

/** Normalise any input ("ngn", " NGN ", null) to an upper-case code. */
export function normalizeCurrency(currency, fallback = DEFAULT_CURRENCY) {
  const code = String(currency ?? "").trim().toUpperCase();
  return code || fallback;
}

export function isSupportedCurrency(currency) {
  return Object.hasOwn(CURRENCY_DETAILS, normalizeCurrency(currency, ""));
}

/**
 * Option lists for the shared Select.
 * Plain-text lists (kept for other consumers): "NGN (₦) — Nigerian Naira" / "NGN (₦)".
 * CurrencySelect itself uses the rich CURRENCY_SELECT_OPTIONS below.
 */
export const CURRENCY_OPTIONS = CURRENCY_CODES.map((code) => {
  const { symbol, name } = CURRENCY_DETAILS[code];
  return { value: code, label: `${code} (${symbol}) — ${name}` };
});

export const CURRENCY_OPTIONS_COMPACT = CURRENCY_CODES.map((code) => ({
  value: code,
  label: `${code} (${CURRENCY_DETAILS[code].symbol})`,
}));

/**
 * Rich options for the shared Select: a symbol tile (via `icon`), the code as the
 * label and the full name as the description. The trigger shows the tile + code.
 * Icon components are created once per currency so Select never remounts them.
 */
const SYMBOL_ICONS = Object.fromEntries(
  CURRENCY_CODES.map((code) => {
    const symbol = CURRENCY_DETAILS[code].symbol;
    const SymbolIcon = ({ size = 16 }) => (
      <span
        aria-hidden="true"
        className="font-black leading-none"
        style={{ fontSize: Math.round(size * 1.1) }}
      >
        {symbol}
      </span>
    );
    SymbolIcon.displayName = `CurrencySymbol(${code})`;
    return [code, SymbolIcon];
  })
);

export const CURRENCY_SELECT_OPTIONS = CURRENCY_CODES.map((code) => ({
  value: code,
  label: code,
  description: CURRENCY_DETAILS[code].name,
  icon: SYMBOL_ICONS[code],
}));

export const CURRENCY_SELECT_OPTIONS_COMPACT = CURRENCY_SELECT_OPTIONS.map(
  ({ description, ...option }) => option
);

export function getCurrencySymbol(currency = DEFAULT_CURRENCY) {
  const code = normalizeCurrency(currency);
  return CURRENCY_DETAILS[code]?.symbol || code;
}

export function getCurrencyName(currency = DEFAULT_CURRENCY) {
  const code = normalizeCurrency(currency);
  return CURRENCY_DETAILS[code]?.name || code;
}

/* Intl.NumberFormat is expensive to construct; reuse instances. */
const formatterCache = new Map();

function getFormatter(locale, currency, options) {
  const key = `${locale}|${currency}|${JSON.stringify(options)}`;
  let formatter = formatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      ...options,
    });
    formatterCache.set(key, formatter);
  }
  return formatter;
}

/**
 * Format an amount in its own transaction currency.
 *
 *   formatCurrency(1500, "USD")                         // $1,500.00
 *   formatCurrency(1500, "NGN")                         // ₦1,500.00
 *   formatCurrency(1500, "GBP", { maximumFractionDigits: 0, minimumFractionDigits: 0 }) // £1,500
 *   formatCurrency(1_200_000, "NGN", { notation: "compact" }) // ₦1.20M
 */
export function formatCurrency(amount, currency = DEFAULT_CURRENCY, options = {}) {
  const code = normalizeCurrency(currency);
  const details = CURRENCY_DETAILS[code];
  const value = Number(amount);

  if (!Number.isFinite(value)) return `${getCurrencySymbol(code)}0.00`;

  try {
    return getFormatter(
      details?.locale || "en-US",
      details ? code : DEFAULT_CURRENCY,
      options
    ).format(value);
  } catch {
    return `${getCurrencySymbol(code)}${value.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
}

/**
 * CurrencySelect
 *
 *   <CurrencySelect value={currency} onChange={setCurrency} />
 *   <CurrencySelect value={currency} onChange={setCurrency} compact />
 *   <CurrencySelect value={currency} onChange={setCurrency} currencies={["NGN", "USD"]} />
 *
 * `label` is the accessible name (aria-label); wrap in <Field label="…"> for a visible one.
 * `currencies` limits the choices to a subset of supported codes.
 */
export default function CurrencySelect({
  value,
  onChange,
  compact = false,
  currencies,
  options,
  allowAll = false,
  allLabel = "All supported currencies",
  label,
  id,
  disabled = false,
  className,
  ...rest
}) {
  const resolved = allowAll && !value ? "" : normalizeCurrency(value);

  const list = useMemo(() => {
    if (options) return options;
    const base = compact ? CURRENCY_SELECT_OPTIONS_COMPACT : CURRENCY_SELECT_OPTIONS;
    let filtered = base;
    if (currencies?.length) {
      const allowed = new Set(currencies.map((code) => normalizeCurrency(code, "")));
      filtered = base.filter((option) => allowed.has(option.value));
    }
    return allowAll ? [{ value: "", label: allLabel }, ...filtered] : filtered;
  }, [options, compact, currencies, allowAll, allLabel]);

  return (
    <Select
      {...rest}
      id={id}
      aria-label={label || "Currency"}
      value={resolved}
      options={list}
      clearable={false}
      disabled={disabled}
      className={className}
      onChange={(next) => {
        const picked = Array.isArray(next) ? next[0] : next;
        if (allowAll && !picked) {
          onChange?.("");
          return;
        }
        onChange?.(normalizeCurrency(picked));
      }}
    />
  );
}
