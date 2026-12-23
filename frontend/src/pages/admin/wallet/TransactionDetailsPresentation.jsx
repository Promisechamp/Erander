import { useState } from "react";
import { AlertTriangle, ChevronDown, Copy } from "lucide-react";
import { CopyButton, StatusPill } from "@/components/data-table/RecordsUi";
import { copyText, currencyValue, humanize, shortId } from "@/components/data-table/recordsUtils";
import { formatDate, formatMoneyField, getAmount } from "./transactionDetailsUtils";

/* -------------------------------------------------------------------------- */
/*                                   HELPERS                                  */
/* -------------------------------------------------------------------------- */

const isIdKey = (key) =>
  key === "id" ||
  key.endsWith("_id") ||
  key.includes("reference") ||
  key.endsWith("_code") ||
  key.endsWith("_by");

const isDateKey = (key) => key.endsWith("_at");
const isStatusKey = (key) => key === "status" || key.endsWith("_status");

/* -------------------------------------------------------------------------- */
/*                               SMALL COMPONENTS                             */
/* -------------------------------------------------------------------------- */

export function Value({ field, value, currency }) {
  if (value === null || value === undefined || value === "")
    return <span className="text-content-subtle">—</span>;

  const money = formatMoneyField(field, value, currency);
  if (money) return <span className="font-bold tabular-nums">{money}</span>;

  if (isStatusKey(field)) return <StatusPill value={value} />;
  if (typeof value === "boolean") return <span>{value ? "Yes" : "No"}</span>;
  if (isDateKey(field)) return <span>{formatDate(value)}</span>;

  if (typeof value === "object")
    return (
      <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-surface-white p-3 font-mono text-[11px] leading-5 text-content">
        {JSON.stringify(value, null, 2)}
      </pre>
    );

  if (isIdKey(field))
    return (
      <span className="inline-flex max-w-full items-center gap-1">
        <code className="min-w-0 break-all font-mono text-xs">{String(value)}</code>
        <CopyButton value={value} />
      </span>
    );

  return <span className="break-words">{humanize(String(value)).length < 40 && /^[a-z_]+$/.test(String(value)) ? humanize(String(value)) : String(value)}</span>;
}

export function Fact({ label, field, value, currency, wide = false }) {
  if (value === null || value === undefined || value === "") return null;

  return (
    <div className={`min-w-0 rounded-2xl bg-surface-muted/60 p-3.5 ${wide ? "sm:col-span-2" : ""}`}>
      <p className="text-[11px] font-bold uppercase tracking-wide text-content-muted">
        {label}
      </p>
      <div className="mt-1 text-sm font-semibold text-content">
        <Value field={field} value={value} currency={currency} />
      </div>
    </div>
  );
}

export function Section({ icon: Icon, title, count, children, action }) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-content">
          {Icon ? <Icon size={16} className="text-content-muted" aria-hidden="true" /> : null}
          {title}
          {count !== undefined ? (
            <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-bold text-content-muted">
              {count}
            </span>
          ) : null}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Banner({ tone = "danger", icon: Icon = AlertTriangle, title, children }) {
  const styles =
    tone === "danger"
      ? "border-rose-500 bg-rose-50 text-rose-900"
      : tone === "warning"
        ? "border-amber-400 bg-amber-50 text-amber-900"
        : "border-brand-green bg-brand-pale text-success-dark";

  return (
    <div role={tone === "danger" ? "alert" : "status"} className={`flex items-start gap-3 rounded-r-2xl border-l-4 p-4 ${styles}`}>
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        {title ? <p className="text-sm font-extrabold">{title}</p> : null}
        <div className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-6">{children}</div>
      </div>
    </div>
  );
}

/** One related record: a short header, then its fields on demand. */
export function RecordCard({ row, index, title }) {
  const [open, setOpen] = useState(false);

  const heading =
    row.reference ||
    row.reference_code ||
    row.transaction_type ||
    row.type ||
    row.event_type ||
    row.entry_type ||
    row.id ||
    `${title} ${index + 1}`;

  const amount =
    getAmount(row) ||
    (row.debit_amount != null || row.credit_amount != null
      ? `Dr ${currencyValue(row.debit_amount || 0, row.currency_code)} · Cr ${currencyValue(row.credit_amount || 0, row.currency_code)}`
      : null);

  const status = row.status || row.processing_status;

  const fields = Object.entries(row).filter(
    ([key, value]) =>
      !HIDDEN_KEYS.includes(key) && value !== null && value !== undefined && value !== ""
  );

  return (
    <div className="rounded-2xl border border-line bg-surface-white">
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 rounded-2xl p-3.5 text-left transition hover:bg-surface-muted/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-content">
            {humanize(String(heading)).length < 36 && /^[a-z_]+$/.test(String(heading))
              ? humanize(String(heading))
              : String(heading)}
          </span>
          <span className="mt-0.5 block text-[11px] text-content-muted">
            {row.created_at ? formatDate(row.created_at) : row.id ? shortId(row.id) : ""}
          </span>
        </span>

        {amount ? (
          <span className="hidden shrink-0 text-sm font-extrabold tabular-nums text-content sm:block">
            {amount}
          </span>
        ) : null}

        {status ? <StatusPill value={status} /> : null}

        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`shrink-0 text-content-subtle transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open ? (
        <div className="space-y-3 border-t border-line-soft p-3.5">
          <div className="grid gap-2 sm:grid-cols-2">
            {fields.map(([key, value]) => (
              <Fact
                key={key}
                label={humanize(key)}
                field={key}
                value={value}
                currency={row.currency_code}
                wide={typeof value === "object"}
              />
            ))}
          </div>

          {row.metadata && Object.keys(row.metadata).length ? (
            <details className="rounded-2xl border border-line">
              <summary className="cursor-pointer px-3.5 py-2.5 text-xs font-bold text-content-muted hover:text-content">
                Metadata
              </summary>
              <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words border-t border-line-soft p-3.5 font-mono text-[11px] leading-5">
                {JSON.stringify(row.metadata, null, 2)}
              </pre>
            </details>
          ) : null}

          {row.id ? (
            <button
              type="button"
              onClick={() => copyText(row.id, "Record ID copied")}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold text-content-muted transition hover:text-content"
            >
              <Copy size={12} aria-hidden="true" />
              Copy record ID
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function MoneyFlow({ transaction }) {
  const currency = transaction.currency_code;
  const gross = Number(transaction.amount_minor);
  const fee = Number(transaction.fee_minor || 0);
  const net = Number(transaction.net_amount_minor);

  if (!Number.isFinite(gross) || !Number.isFinite(net) || gross <= 0) return null;

  const feePercent = Math.min(100, Math.max(0, (fee / gross) * 100));

  return (
    <div className="rounded-2xl border border-line p-4">
      <p className="text-xs font-bold text-content-muted">Where the money goes</p>

      <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-surface-muted">
        <span className="h-full bg-emerald-500" style={{ width: `${100 - feePercent}%` }} />
        {fee > 0 ? <span className="h-full bg-amber-400" style={{ width: `${feePercent}%` }} /> : null}
      </div>

      <dl className="mt-3 grid gap-2 sm:grid-cols-3">
        {[
          ["Requested", gross, "bg-content-subtle"],
          ["Fee", fee, "bg-amber-400"],
          ["Sent to bank", net, "bg-emerald-500"],
        ].map(([label, value, dot]) => (
          <div key={label} className="flex items-center justify-between gap-3 sm:block">
            <dt className="inline-flex items-center gap-1.5 text-xs text-content-muted">
              <span aria-hidden="true" className={`h-2 w-2 rounded-full ${dot}`} />
              {label}
            </dt>
            <dd className="text-sm font-extrabold tabular-nums text-content sm:mt-0.5">
              {currencyValue(value, currency, true)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

