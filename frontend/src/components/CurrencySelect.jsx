import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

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








export function WalletCurrencySelect({
  value,
  onChange,
  currencies,
  label = "Wallet currency",
  id = "wallet-currency-select",
  disabled = false,
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const selectedCode = normalizeCurrency(value);
  const selected = CURRENCY_DETAILS[selectedCode] || CURRENCY_DETAILS.USD;

  const list = useMemo(() => {
    const allowed = currencies?.length
      ? new Set(currencies.map((code) => normalizeCurrency(code, "")))
      : null;

    return CURRENCY_CODES.filter((code) => !allowed || allowed.has(code));
  }, [currencies]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 block text-[13px] font-bold tracking-tight"
        >
          {label}
        </label>
      )}

      <button
        id={id}
        type="button"
        aria-label={`${label}: ${selected.code} (${selected.name})`}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="
          flex h-11 min-w-[50px] items-center justify-center
          rounded-[var(--radius-block)] border px-3
          text-lg font-extrabold leading-none
          transition-all duration-200
          hover:bg-[var(--erander-surface-muted)]
          focus:outline-none
          disabled:cursor-not-allowed disabled:opacity-55
        "
        style={{
          backgroundColor: open
            ? "var(--erander-surface)"
            : "var(--erander-action",
          borderColor: open
            ? "var(--erander-action)"
            : "var(--erander-action)",
          color: open
            ? "var(--erander-brand-text)"
            : "var(--erander-text)",
          boxShadow: open
            ? "0 0 10px var(--erander-action)"
            : "0 0 4px var(--erander-brand)",
        }}
      >
        {selected.symbol}
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={label}
          className="
            absolute -left-40 top-full z-50 mt-2
            max-h-64 min-w-[210px] overflow-y-auto
            rounded-[var(--radius-card)] border p-1.5
          "
          style={{
            backgroundColor: "var(--erander-white)",
            borderColor: "var(--erander-border-strong)",
            boxShadow: "var(--shadow-erander-pop)",
          }}
        >
          {list.map((code) => {
            const currency = CURRENCY_DETAILS[code];
            const active = code === selectedCode;

            return (
              <button
                key={code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange?.(code);
                  setOpen(false);
                }}
                className="
                  flex w-full items-center gap-3
                  rounded-[var(--radius-block)] px-3 py-2.5
                  text-left transition-colors duration-150
                  hover:bg-[var(--erander-surface-muted)]
                "
                style={{
                  backgroundColor: active
                    ? "var(--erander-action-soft)"
                    : undefined,
                }}
              >
                <span
                  className="
                    flex h-9 w-9 shrink-0 items-center justify-center
                    rounded-[var(--radius-block)] text-base font-extrabold
                  "
                  style={{
                    backgroundColor: active
                      ? "var(--erander-white)"
                      : "var(--erander-surface-muted)",
                    color: active
                      ? "var(--erander-action)"
                      : "var(--erander-text)",
                    border: active
                      ? "1px solid var(--erander-action-ring)"
                      : "1px solid transparent",
                  }}
                >
                  {currency.symbol}
                </span>

                <span className="flex min-w-0 flex-1 flex-col">
                  <span
                    className="text-sm font-bold leading-tight"
                    style={{
                      color: active
                        ? "var(--erander-brand-text)"
                        : "var(--erander-text)",
                    }}
                  >
                    {currency.code}
                  </span>
                  <span
                    className="truncate text-xs leading-tight"
                    style={{ color: "var(--erander-text-muted)" }}
                  >
                    {currency.name}
                  </span>
                </span>

                {active && (
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                    style={{
                      backgroundColor: "var(--erander-action)",
                      color: "#04211a",
                    }}
                  >
                    <Check size={14} strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
