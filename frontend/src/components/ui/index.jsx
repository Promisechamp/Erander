import { Children, forwardRef } from "react";
import Select from "@/components/Select";
import {
  AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2, Search, X,
} from "lucide-react";
import { cn, initials } from "./utils";

/* -------------------------------------------------------------------------- */
/*  Design rules for the business workspace                                    */
/*  - one white surface (Card) on the off-white page, hairline border          */
/*  - brand (deep teal) is the primary action; action green is for “go”        */
/*  - 13–14px body, 15px section titles, 24–28px page titles                   */
/*  - status is always a Badge with one of six tones                           */
/* -------------------------------------------------------------------------- */

/* --------------------------------- Buttons -------------------------------- */

const BTN_BASE =
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]";

const BTN_VARIANT = {
  primary: "bg-brand text-content-inverse hover:bg-brand-deep",
  accent: "bg-action text-brand hover:bg-action-hover",
  action: "bg-action text-brand hover:bg-action-hover",
  secondary: "border border-line bg-surface-white text-content hover:bg-surface-muted",
  ghost: "text-content-muted hover:bg-surface-muted hover:text-content",
  danger: "bg-danger text-content-inverse hover:bg-danger-text",
  dangerSoft: "border border-danger-border bg-danger-soft text-danger-text hover:bg-danger-border",
  link: "!rounded-md !px-0 text-brand underline-offset-4 hover:underline",
};

const BTN_SIZE = {
  xs: "h-10 px-3.5 text-xs lg:h-8 lg:px-3",
  sm: "h-11 px-4 text-xs lg:h-9",
  md: "h-11 px-5 text-sm lg:h-10",
  lg: "h-12 px-6 text-sm",
};

export const Btn = forwardRef(function Btn(
  { variant = "primary", size = "md", icon: Icon, iconRight: IconRight, loading = false, className, children, disabled, type = "button", ...rest },
  ref
) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} className={cn(BTN_BASE, BTN_VARIANT[variant], BTN_SIZE[size], className)} {...rest}>
      {loading ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : Icon ? <Icon size={15} aria-hidden="true" /> : null}
      {children}
      {IconRight && !loading ? <IconRight size={15} aria-hidden="true" /> : null}
    </button>
  );
});

export const IconBtn = forwardRef(function IconBtn({ icon: Icon, label, variant = "secondary", loading = false, className, ...rest }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={cn(BTN_BASE, BTN_VARIANT[variant], "h-11 w-11 !px-0 lg:h-10 lg:w-10", className)}
      {...rest}
    >
      {loading ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Icon size={16} aria-hidden="true" />}
    </button>
  );
});

/* --------------------------------- Surfaces ------------------------------- */

export function Card({ className, as: Tag = "div", children, ...rest }) {
  return (
    <Tag className={cn("rounded-3xl border border-line bg-surface-white shadow-erander-card lg:rounded-2xl", className)} {...rest}>
      {children}
    </Tag>
  );
}

/** Titled card: icon chip + title/description on the left, actions on the right. */
export function SectionCard({ title, description, icon: Icon, actions, children, className, bodyClassName = "p-5", footer, id }) {
  return (
    <Card as="section" aria-labelledby={id} className={cn("overflow-hidden", className)}>
      {title || actions ? (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft px-4 py-4 lg:px-5">
          <div className="flex min-w-0 items-center gap-3">
            {Icon ? (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-pale text-brand">
                <Icon size={17} aria-hidden="true" />
              </span>
            ) : null}
            <div className="min-w-0">
              <h2 id={id} className="truncate text-[15px] font-extrabold tracking-tight text-content">{title}</h2>
              {description ? <p className="mt-0.5 text-xs leading-5 text-content-muted">{description}</p> : null}
            </div>
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </header>
      ) : null}
      <div className={bodyClassName}>{children}</div>
      {footer ? <footer className="border-t border-line-soft px-5 py-3">{footer}</footer> : null}
    </Card>
  );
}

const STAT_TONE = {
  default: "bg-brand-pale text-brand",
  success: "bg-success-soft text-success-dark",
  warning: "bg-warning-soft text-warning-text",
  danger: "bg-danger-soft text-danger-text",
  info: "bg-info-soft text-info-text",
};

/** KPI tile. Pass `onClick` to make it a filter shortcut. */
export function StatCard({ label, value, hint, icon: Icon, tone = "default", loading = false, onClick, active = false, className }) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="truncate text-xs font-semibold text-content-muted">{label}</p>
        {Icon ? (
          <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", STAT_TONE[tone])}>
            <Icon size={15} aria-hidden="true" />
          </span>
        ) : null}
      </div>
      <p className="mt-3 truncate text-2xl font-extrabold tracking-tight tabular-nums text-content">
        {loading ? <span className="inline-block h-7 w-16 animate-pulse rounded-md bg-surface-muted align-middle" /> : value}
      </p>
      {hint ? <p className="mt-1 truncate text-[11px] text-content-subtle">{loading ? "" : hint}</p> : null}
    </>
  );
  const shell = cn(
    "block w-full min-w-0 rounded-3xl border bg-surface-white p-4 lg:rounded-2xl text-left shadow-erander-card",
    active ? "border-brand ring-2 ring-brand-pale" : "border-line",
    onClick && "transition hover:border-line-strong hover:shadow-erander-card focus:outline-none focus-visible:ring-2 focus-visible:ring-action",
    className
  );
  return onClick ? <button type="button" onClick={onClick} aria-pressed={active} className={shell}>{body}</button> : <div className={shell}>{body}</div>;
}

/* ---------------------------------- Badges -------------------------------- */

export const BADGE_TONE = {
  neutral: "bg-surface-muted text-content-muted ring-line",
  success: "bg-success-soft text-success-dark ring-action-ring",
  info: "bg-info-soft text-info-text ring-info-border",
  warning: "bg-warning-soft text-warning-text ring-warning-border",
  danger: "bg-danger-soft text-danger-text ring-danger-border",
  brand: "bg-brand text-content-inverse ring-transparent",
};

export function Badge({ tone = "neutral", dot = false, icon: Icon, className, children }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset", BADGE_TONE[tone], className)}>
      {dot ? <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-70" /> : null}
      {Icon ? <Icon size={11} aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

/** Maps any status string used across the business workspace to a tone. */
const STATUS_TONE = {
  success: ["open", "active", "approved", "completed", "confirmed", "verified", "funded", "resolved", "accepted", "eligible", "paid"],
  info: ["offer_selected", "assigned", "in_progress", "in review", "awaiting_user", "invited", "scheduled"],
  warning: ["pending", "draft", "awaiting_funding", "completion_submitted", "pending_review", "suspended", "unverified"],
  danger: ["rejected", "failed", "cancelled", "canceled", "disputed", "reversed", "removed", "declined"],
};

export function statusTone(status) {
  const value = String(status || "").toLowerCase();
  const hit = Object.entries(STATUS_TONE).find(([, list]) => list.includes(value));
  return hit ? hit[0] : "neutral";
}

export function StatusBadge({ status, label, dot = true }) {
  const text = label || String(status || "Unknown").replaceAll("_", " ");
  return <Badge tone={statusTone(status)} dot={dot} className="capitalize">{text}</Badge>;
}

/* ---------------------------------- Notices ------------------------------- */

const NOTICE = {
  info: ["border-info-border bg-info-soft text-info-text", Info],
  success: ["border-action-ring bg-success-soft text-success-dark", CheckCircle2],
  warning: ["border-warning-border bg-warning-soft text-warning-text", AlertTriangle],
  danger: ["border-danger-border bg-danger-soft text-danger-text", AlertCircle],
};

export function Notice({ tone = "info", title, children, action, onDismiss, className, icon }) {
  const [style, DefaultIcon] = NOTICE[tone] || NOTICE.info;
  const Icon = icon || DefaultIcon;
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn("flex items-start gap-3 rounded-2xl border p-4 text-sm leading-6", style, className)}>
      <Icon size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-extrabold">{title}</p> : null}
        {children ? <div className={title ? "mt-0.5 text-[13px]" : "text-[13px]"}>{children}</div> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
      {onDismiss ? (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="shrink-0 rounded-full p-1 opacity-70 hover:opacity-100">
          <X size={15} />
        </button>
      ) : null}
    </div>
  );
}

/* ------------------------------- Empty / loading -------------------------- */

export function EmptyState({ icon: Icon, title, description, action, className, compact = false }) {
  return (
    <div className={cn("flex flex-col items-center text-center", compact ? "px-5 py-10" : "px-6 py-16", className)}>
      {Icon ? (
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted text-content-muted">
          <Icon size={22} aria-hidden="true" />
        </span>
      ) : null}
      <h3 className="mt-4 text-sm font-extrabold text-content">{title}</h3>
      {description ? <p className="mt-1 max-w-sm text-xs leading-5 text-content-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-xl bg-surface-muted", className)} />;
}

export function SkeletonList({ rows = 3, className = "h-16" }) {
  return (
    <div role="status" aria-live="polite" className="space-y-3 p-5">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, index) => <Skeleton key={index} className={className} />)}
    </div>
  );
}

/* ----------------------------------- Tabs --------------------------------- */

export function Tabs({ tabs, value, onChange, label = "Sections", className }) {
  return (
    <div role="tablist" aria-label={label} className={cn("-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 lg:gap-1 lg:border-b lg:border-line lg:pb-0", className)}>
      {tabs.map(({ id, label: text, icon: Icon, count }) => {
        const active = id === value;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(id)}
            className={cn(
              "inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-[13px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-action lg:-mb-px lg:h-auto lg:rounded-none lg:border-b-2 lg:py-3",
              active ? "bg-brand text-content-inverse lg:border-brand lg:bg-transparent lg:text-content" : "bg-surface-white text-content-muted hover:text-content lg:border-transparent lg:bg-transparent"
            )}
          >
            {Icon ? <Icon size={15} aria-hidden="true" /> : null}
            {text}
            {count !== undefined && count !== null ? (
              <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums", active ? "bg-[color-mix(in_srgb,var(--erander-text-inverse)_20%,transparent)] text-content-inverse lg:bg-brand" : "bg-surface-muted text-content-muted")}>{count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** Pill filter chips (single select). */
export function FilterChips({ options, value, onChange, label = "Filter", className }) {
  return (
    <div role="group" aria-label={label} className={cn("-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 [scrollbar-width:none]", className)}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value || "all"}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-action",
              active ? "bg-brand text-content-inverse" : "border border-line bg-surface-white text-content-muted hover:text-content"
            )}
          >
            {option.label}
            {option.count !== undefined ? <span className={cn("tabular-nums", active ? "text-[color-mix(in_srgb,var(--erander-text-inverse)_70%,transparent)]" : "text-content-subtle")}>{option.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/* ----------------------------------- Forms -------------------------------- */

export const inputClass =
  "h-12 w-full rounded-2xl border border-line bg-surface-white px-3 text-base lg:h-10 lg:rounded-xl lg:text-sm text-content outline-none transition placeholder:text-content-subtle focus:border-brand focus:ring-2 focus:ring-brand-pale disabled:cursor-not-allowed disabled:bg-surface-muted";
export const textareaClass =
  "w-full resize-y rounded-2xl border border-line bg-surface-white px-3 py-2.5 text-base lg:rounded-xl lg:text-sm leading-6 text-content outline-none transition placeholder:text-content-subtle focus:border-brand focus:ring-2 focus:ring-brand-pale disabled:bg-surface-muted";

export function Field({ label, hint, error, required, className, children }) {
  return (
    <label className={cn("block", className)}>
      {label ? (
        <span className="mb-1.5 block text-xs font-bold text-content">
          {label}
          {required ? <span className="ml-0.5 text-danger" aria-hidden="true">*</span> : null}
        </span>
      ) : null}
      {children}
      {error ? <span className="mt-1 block text-[11px] font-semibold text-danger-text">{error}</span> : hint ? <span className="mt-1 block text-[11px] leading-4 text-content-subtle">{hint}</span> : null}
    </label>
  );
}

export const TextInput = forwardRef(function TextInput({ className, ...rest }, ref) {
  return <input ref={ref} className={cn(inputClass, className)} {...rest} />;
});

/**
 * Business-kit select. Renders the shared reusable Select (@/components/Select)
 * while keeping the familiar <select> API: <option> children and an
 * onChange that receives an event-like { target: { name, value } }.
 */
export const SelectInput = forwardRef(function SelectInput({ className, children, value, onChange, name, disabled, required, id, placeholder }, ref) {
  const options = [];
  let emptyLabel = placeholder;
  Children.forEach(children, (child) => {
    const list = Array.isArray(child) ? child : [child];
    list.flat().forEach((node) => {
      if (!node || node.type !== "option") return;
      const optionValue = node.props.value ?? "";
      const label = typeof node.props.children === "string" ? node.props.children : Children.toArray(node.props.children).join("");
      if (optionValue === "") { emptyLabel = emptyLabel || label; return; }
      options.push({ value: String(optionValue), label, disabled: node.props.disabled });
    });
  });
  return (
    <span ref={ref} className="block">
      <Select
        id={id}
        name={name}
        className={className}
        options={options}
        value={value === undefined || value === null ? "" : String(value)}
        placeholder={emptyLabel || "Choose an option"}
        disabled={disabled}
        required={required}
        clearable={false}
        searchable={options.length > 8}
        onChange={(next) => onChange?.({ target: { name, value: next ?? "" } })}
      />
    </span>
  );
});

export const TextArea = forwardRef(function TextArea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cn(textareaClass, className)} {...rest} />;
});

export function SearchInput({ value, onChange, placeholder = "Search", inputRef, className }) {
  return (
    <label className={cn("relative block min-w-0", className)}>
      <span className="sr-only">{placeholder}</span>
      <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-content-subtle" />
      <input
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={cn(inputClass, "rounded-full pl-10 pr-9")}
      />
      {value ? (
        <button type="button" onClick={() => onChange("")} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-content-subtle hover:text-content">
          <X size={14} />
        </button>
      ) : null}
    </label>
  );
}

/**
 * Checkbox row. The native input stays in the DOM (visually hidden) so keyboard,
 * screen-reader and form behaviour are unchanged; the box and tick are drawn by CSS.
 * Pass `description` for a quieter second line under the label.
 */
export function CheckRow({ checked, onChange, disabled, children, description, className }) {
  return (
    <label
      className={cn(
        "group relative flex cursor-pointer items-start gap-3 text-xs font-medium text-content",
        disabled && "cursor-not-allowed opacity-50",
        className
      )}
    >
      <input
        type="checkbox"
        checked={!!checked}
        disabled={disabled}
        onChange={(event) => onChange?.(event.target.checked)}
        className="peer sr-only"
      />

      <span
        aria-hidden="true"
        className={cn(
          "mt-px flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border-[1.5px] bg-surface-white transition-all duration-150",
          "border-line-strong group-hover:border-action",
          "peer-checked:border-action peer-checked:bg-action",
          "peer-focus-visible:[box-shadow:var(--ring-action)]",
          "[&>svg]:scale-50 [&>svg]:opacity-0 peer-checked:[&>svg]:scale-100 peer-checked:[&>svg]:opacity-100",
          disabled && "group-hover:border-line-strong"
        )}
      >
        <svg
          viewBox="0 0 16 16"
          className="h-3 w-3 text-content-inverse transition-all duration-150"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3.5 8.5l3 3 6-6.5" />
        </svg>
      </span>

      <span className="min-w-0 select-none leading-5">
        <span className="block">{children}</span>
        {description ? <span className="mt-0.5 block text-[11px] font-normal text-content-muted">{description}</span> : null}
      </span>
    </label>
  );
}

/* ----------------------------------- Misc --------------------------------- */

export function Avatar({ src, name, size = "md", className }) {
  const dimension = size === "sm" ? "h-8 w-8 text-[10px]" : size === "lg" ? "h-14 w-14 text-base" : "h-10 w-10 text-xs";
  if (src) return <img src={src} alt="" className={cn(dimension, "shrink-0 rounded-full border border-line object-cover", className)} />;
  return (
    <span className={cn(dimension, "inline-flex shrink-0 items-center justify-center rounded-full bg-brand-pale font-extrabold text-brand", className)}>
      {initials(name, "?")}
    </span>
  );
}

export function ProgressBar({ value = 0, max = 100, tone = "brand", label, className }) {
  const percent = max > 0 ? Math.min(100, Math.max(0, (Number(value) / Number(max)) * 100)) : 0;
  const color = tone === "warning" ? "bg-warning" : tone === "danger" ? "bg-danger" : tone === "success" ? "bg-action" : "bg-brand";
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} aria-label={label} className={cn("h-2 overflow-hidden rounded-full bg-surface-muted", className)}>
      <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${percent}%` }} />
    </div>
  );
}

/** Label/value pair for detail lists. */
export function DetailItem({ label, children, className }) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="text-[11px] font-semibold text-content-subtle">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-semibold text-content">{children}</dd>
    </div>
  );
}

export { default as WorkspacePage, BackLink, PageHeader, HeroStat } from "./WorkspacePage";
export * from "./utils";
export { default as NavCountBadge } from "./NavCountBadge";
