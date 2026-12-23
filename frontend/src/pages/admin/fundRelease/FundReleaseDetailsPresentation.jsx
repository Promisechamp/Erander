import { AlertTriangle, Check, XCircle } from "lucide-react";
import { formatMoney, getFundReleaseStatusLabel } from "./fundReleaseUtils";

const STATUS_TONE = {
  pending: "attention",
  approved: "info",
  processing: "info",
  released: "success",
  rejected: "danger",
  failed: "danger",
};

const PILL = {
  success: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  attention: "bg-amber-50 text-amber-700 ring-amber-100",
  info: "bg-sky-50 text-sky-700 ring-sky-100",
  danger: "bg-rose-50 text-rose-700 ring-rose-100",
  neutral: "bg-surface-muted text-content-muted ring-line",
};



export function StatusPill({ status }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${
        PILL[STATUS_TONE[status] || "neutral"]
      }`}
    >
      {getFundReleaseStatusLabel(status)}
    </span>
  );
}

export function Section({ title, hint, children }) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-extrabold text-content">{title}</h3>
        {hint ? <p className="text-[11px] text-content-subtle">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function Rows({ children }) {
  return (
    <dl className="divide-y divide-line-soft rounded-2xl bg-surface-muted/50 px-4">
      {children}
    </dl>
  );
}

export function Row({ label, value, strong = false }) {
  return (
    <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <dt className="shrink-0 text-sm text-content-muted">{label}</dt>
      <dd
        className={`min-w-0 break-words text-sm text-content sm:text-right ${
          strong ? "font-extrabold tabular-nums" : "font-semibold"
        }`}
      >
        {value || "—"}
      </dd>
    </div>
  );
}

export function Notice({ tone = "danger", icon: Icon = AlertTriangle, title, children }) {
  const styles =
    tone === "danger"
      ? "border-rose-200 bg-rose-50 text-rose-950"
      : tone === "warning"
        ? "border-amber-200 bg-amber-50 text-amber-950"
        : "border-line bg-surface-muted/60 text-content";

  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-2xl border p-4 ${styles}`}
    >
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-extrabold">{title}</p>
        <div className="mt-0.5 break-words text-sm leading-6 opacity-90">{children}</div>
      </div>
    </div>
  );
}

function Bone({ className = "" }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-full bg-line ${className}`} />;
}

export function DetailSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="space-y-5">
      <span className="sr-only">Loading request details</span>

      <div className="space-y-3 rounded-3xl border border-line p-5">
        <Bone className="h-3 w-40" />
        <Bone className="h-9 w-56" />
        <Bone className="h-3 w-2/3" />
      </div>

      <div className="flex gap-3 border-b border-line pb-3">
        {[0, 1, 2, 3, 4].map((item) => (
          <Bone key={item} className="h-5 w-20" />
        ))}
      </div>

      {[0, 1].map((item) => (
        <div key={item} className="space-y-3 rounded-2xl border border-line p-4">
          <Bone className="h-4 w-36" />
          <Bone className="h-3.5 w-full" />
          <Bone className="h-3.5 w-5/6" />
          <Bone className="h-3.5 w-2/3" />
        </div>
      ))}
    </div>
  );
}

export function CheckItem({ check }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
          check.ok ? "bg-brand-pale text-success-dark" : "bg-rose-50 text-rose-600"
        }`}
      >
        {check.ok ? (
          <Check size={13} strokeWidth={3} aria-hidden="true" />
        ) : (
          <XCircle size={14} aria-hidden="true" />
        )}
        <span className="sr-only">{check.ok ? "Passed" : "Failed"}</span>
      </span>

      <span className="min-w-0 flex-1 text-sm text-content">{check.label}</span>

      <span
        className={`max-w-[45%] truncate text-right text-xs font-bold ${
          check.ok ? "text-success-dark" : "text-rose-700"
        }`}
        title={check.value}
      >
        {check.value}
      </span>
    </li>
  );
}

export function MoneyLine({ label, amount, currency, tone = "default" }) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-sm ${
        tone === "danger" ? "bg-rose-50 text-rose-800" : "bg-surface-muted/60 text-content"
      }`}
    >
      <span className="font-semibold">{label}</span>
      <span className="font-extrabold tabular-nums">{formatMoney(amount, currency)}</span>
    </div>
  );
}

