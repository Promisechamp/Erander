import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Briefcase,
  Check,
  Copy,
  AlertCircle,
  LifeBuoy,
  Loader2,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import ConfirmDialog from "@/components/ConfirmDialog";
import StatusBadge from "./StatusBadge";

/**
 * Shared design layer for ErrandDetails (customer) and OfferDetails (erander).
 *
 * Both pages use the same components below, so they always look and behave the
 * same; only the copy and the data change with the point of view.
 * Colours, radii, shadows and rings come from the --erander-* tokens (index.css)
 * and the locked .btn-* classes.
 *
 * Place this file next to StatusBadge.jsx (errands/shared).
 */

/* -------------------------------------------------------------------------- */
/*                                   HELPERS                                  */
/* -------------------------------------------------------------------------- */

export const cn = (...classes) => classes.filter(Boolean).join(" ");

export const EASE = [0.22, 1, 0.36, 1];

export const reveal = (i = 0) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.42, delay: 0.035 + i * 0.045, ease: EASE },
});

export const tabMotion = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.25, ease: EASE } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.15, ease: "easeIn" } },
};

const sleep = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

/* -------------------------------------------------------------------------- */
/*                                ACTION BUTTON                               */
/* -------------------------------------------------------------------------- */

const VARIANTS = {
  action: "btn-action",
  green: "btn-green", // main action
  primary: "btn-primary", // deep teal
  secondary: "btn-secondary", // outlined
  danger: "btn-danger-soft",
};

const SIZES = {
  md: "min-h-11",
  sm: "min-h-10 !px-3.5 !py-2 !text-[13px]",
  icon: "!h-10 !w-10 !min-h-0 !p-0",
};

/**
 * Every action in the details pages goes through this button.
 *
 *  - `loading` (controlled): the parent owns the busy state (saving, submitting…)
 *  - If `onClick` returns a promise, the button shows a spinner until it settles,
 *    with no extra state needed in the parent.
 *  - `spinOnClick`: for actions that navigate or open a modal (they finish
 *    instantly), so the click is still acknowledged by a short spinner.
 *  - `confirm`: optional object `{ title, description, confirmLabel, cancelLabel, tone }`
 *    to gate the action behind `ConfirmDialog` without extra modal state in the parent.
 */
export function ActionButton({
  variant = "secondary",
  size = "md",
  icon: Icon,
  trailingIcon: TrailingIcon,
  loading = false,
  loadingLabel,
  spinOnClick = false,
  confirm = null,
  onClick,
  disabled = false,
  className = "",
  children,
  type = "button",
  ...rest
}) {
  const [pending, setPending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const busy = Boolean(loading) || pending;

  async function runAction(event) {
    if (!onClick) return;

    const startedAt = Date.now();
    const result = onClick(event);
    const isPromise = result && typeof result.then === "function";

    if (!isPromise && !spinOnClick) return;

    setPending(true);

    try {
      if (isPromise) await result;
    } catch (error) {
      // The handler is responsible for its own toast; never leave the button stuck.
      console.error("Action failed:", error);
    } finally {
      const minimum = isPromise ? 350 : 900;
      const remaining = Math.max(0, minimum - (Date.now() - startedAt));
      if (remaining) await sleep(remaining);
      if (mounted.current) setPending(false);
    }
  }

  function handleClick(event) {
    if (busy || disabled) return;
    if (confirm) {
      setConfirmOpen(true);
      return;
    }
    return runAction(event);
  }

  const label = busy && loadingLabel ? loadingLabel : children;

  return (
    <>
      <button
        type={type}
        onClick={type === "submit" ? onClick : handleClick}
        disabled={disabled || busy}
        aria-busy={busy}
        className={cn(
          VARIANTS[variant] || VARIANTS.secondary,
          SIZES[size],
          "shrink-0 disabled:!opacity-100",
          disabled && !busy && "!opacity-50",
          busy && "cursor-progress",
          className
        )}
        {...rest}
      >
        {busy ? (
          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
        ) : Icon ? (
          <Icon size={16} aria-hidden="true" />
        ) : null}

        {size === "icon" ? <span className="sr-only">{label}</span> : label}

        {!busy && TrailingIcon ? <TrailingIcon size={15} aria-hidden="true" /> : null}
      </button>

      {confirm ? (
        <ConfirmDialog
          open={confirmOpen}
          tone={confirm.tone}
          title={confirm.title}
          description={confirm.description}
          confirmLabel={confirm.confirmLabel || "Confirm"}
          cancelLabel={confirm.cancelLabel || "Cancel"}
          loading={busy}
          onClose={() => !busy && setConfirmOpen(false)}
          onConfirm={async () => {
            await runAction();
            if (mounted.current) setConfirmOpen(false);
          }}
        >
          {confirm.body}
        </ConfirmDialog>
      ) : null}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    CARDS                                   */
/* -------------------------------------------------------------------------- */

export function Card({ className = "", children, ...rest }) {
  return (
    <section
      className={cn(
        "rounded-[1.25rem] border border-[var(--erander-border-soft)] bg-surface-white shadow-[var(--shadow-erander-card)]",
        className
      )}
      {...rest}
    >
      {children}
    </section>
  );
}

const TONES = {
  success: {
    panel: "bg-[var(--erander-action-soft)]",
    tile: "bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]",
    fg: "text-[var(--erander-success-dark)]",
  },
  attention: {
    panel: "bg-[var(--erander-warning-soft)]",
    tile: "bg-[var(--erander-warning-soft)] text-[var(--erander-warning)]",
    fg: "text-[var(--erander-warning-text)]",
  },
  danger: {
    panel: "bg-[var(--erander-danger-soft)]",
    tile: "bg-[var(--erander-danger-soft)] text-[var(--erander-danger)]",
    fg: "text-[var(--erander-danger-text)]",
  },
  neutral: {
    panel: "bg-[var(--erander-surface-muted)]",
    tile: "bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]",
    fg: "text-[var(--erander-text-muted)]",
  },
};

/** Icon + title + text, with an optional action on the right. */
export function ActionCard({ icon: Icon, tone = "success", title, children, action }) {
  return (
    <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="flex min-w-0 items-start gap-3.5">
        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
            (TONES[tone] || TONES.success).tile
          )}
        >
          <Icon size={20} aria-hidden="true" />
        </span>

        <div className="min-w-0">
          <h2 className="text-base font-extrabold tracking-tight text-[var(--erander-text)]">
            {title}
          </h2>

          <p className="mt-1 max-w-xl text-sm leading-6 text-[var(--erander-text-muted)]">
            {children}
          </p>
        </div>
      </div>

      {action}
    </Card>
  );
}

/**
 * "What should I do now?" — the one strong block on every page.
 * With an action it becomes the deep-teal panel with the lime call to action;
 * without one it is a calm, tone-tinted status card.
 *
 * step: { icon, tone, title, text, action?: { label, icon?, onClick, busy?, busyLabel?, confirm? } }
 */
export function NextStepCard({ step, label = "Next step" }) {
  if (!step) return null;

  const Icon = step.icon;
  const action = step.action;

  if (action) {
    return (
      <section
        aria-label="Next step"
        className="relative isolate overflow-hidden rounded-[1.5rem] bg-[var(--erander-brand)] p-5 text-content-inverse shadow-[var(--shadow-erander-pop)] sm:p-7"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[var(--erander-brand-soft)]"
        />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--erander-inverse-10)] text-[var(--erander-action)]">
              <Icon size={22} aria-hidden="true" />
            </span>

            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--erander-action)]">{label}</p>

              <h2 className="mt-1 text-lg font-extrabold leading-snug tracking-tight sm:text-xl">
                {step.title}
              </h2>

              <p className="mt-1.5 max-w-2xl text-sm leading-6 text-[var(--erander-inverse-70)]">
                {step.text}
              </p>
            </div>
          </div>

          <ActionButton
            variant="action"
            icon={action.icon}
            trailingIcon={ArrowRight}
            loading={action.busy}
            loadingLabel={action.busyLabel}
            confirm={action.confirm}
            spinOnClick={!action.confirm}
            onClick={action.onClick}
            className="w-full sm:w-auto"
          >
            {action.label}
          </ActionButton>
        </div>
      </section>
    );
  }

  const tone = TONES[step.tone] || TONES.neutral;

  return (
    <section
      aria-label="Next step"
      className={cn(
        "flex items-start gap-4 rounded-[1.5rem] border border-[var(--erander-border-soft)] p-5 sm:p-6",
        tone.panel
      )}
    >
      <span
        className={cn(
          "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface-white shadow-sm",
          tone.fg
        )}
      >
        <Icon size={22} aria-hidden="true" />
      </span>

      <div className="min-w-0">
        <p className={cn("text-xs font-bold", tone.fg)}>{label}</p>

        <h2 className="mt-1 text-base font-extrabold leading-snug tracking-tight text-[var(--erander-text)] sm:text-lg">
          {step.title}
        </h2>

        <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--erander-text-muted)]">
          {step.text}
        </p>
      </div>
    </section>
  );
}

export function SoftNotice({
  children,
  suffix = "Some of the latest information may not be available.",
}) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-2xl border border-[var(--erander-warning)]/20 bg-[var(--erander-warning-soft)] px-4 py-3.5"
    >
      <AlertCircle
        size={18}
        className="mt-0.5 shrink-0 text-[var(--erander-warning)]"
        aria-hidden="true"
      />

      <p className="min-w-0 flex-1 text-sm leading-6 text-[var(--erander-warning-text)]">
        {children} {suffix}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   HEADER                                   */
/* -------------------------------------------------------------------------- */

function Stat({ label, value, progress }) {
  return (
    <div className="min-w-0 rounded-2xl border border-[var(--erander-border-soft)] bg-surface-white p-4">
      <dt className="truncate text-xs font-semibold text-[var(--erander-text-muted)]">{label}</dt>

      <dd className="mt-1.5 flex min-h-6 min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-base font-extrabold tabular-nums text-[var(--erander-text)]">
        {value}
      </dd>

      {typeof progress === "number" ? (
        <div
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--erander-surface-muted)]"
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <motion.div
            className="h-full rounded-full bg-[var(--erander-action)]"
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            transition={{ duration: 0.8, ease: EASE, delay: 0.1 }}
          />
        </div>
      ) : null}
    </div>
  );
}

/**
 * viewer: "customer" | "erander" — only changes the small role chip.
 * onRefresh / onCopy / onHelp may be async; the buttons show their own spinner.
 */
export function DetailsHeader({
  viewer = "customer",
  eyebrow,
  errand,
  subtitle,
  stats,
  actions,
  copied,
  refreshing,
  onCopy,
  onRefresh,
  onHelp,
  formatDateTime,
}) {
  const RoleIcon = viewer === "erander" ? Briefcase : UserRound;

  return (
    <header className="overflow-hidden rounded-[1.5rem] border border-line bg-surface-white shadow-[var(--shadow-erander-pop)]">
      <div className="p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--erander-action-soft)] px-3 py-1.5 text-xs font-extrabold text-[var(--erander-success-dark)]">
              <RoleIcon size={13} aria-hidden="true" />
              {eyebrow}
            </span>

            {errand.reference_code ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--erander-surface-muted)] py-1 pl-3 pr-1 text-xs font-bold text-[var(--erander-text-muted)]">
                Ref {errand.reference_code}

                {errand.id ? (
                  <ActionButton
                    variant="secondary"
                    size="icon"
                    icon={copied ? Check : Copy}
                    onClick={onCopy}
                    aria-label="Copy errand ID"
                    title="Copy errand ID"
                    className="!h-7 !w-7 !border-transparent !bg-surface-white"
                  >
                    Copy errand ID
                  </ActionButton>
                ) : null}
              </span>
            ) : null}

            {errand.created_at && formatDateTime ? (
              <span className="text-xs font-medium text-[var(--erander-text-subtle)]">
                Created {formatDateTime(errand.created_at)}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <ActionButton
              size="sm"
              icon={RefreshCw}
              loading={refreshing}
              onClick={onRefresh}
              aria-label="Refresh"
            >
              <span className="hidden sm:inline">Refresh</span>
            </ActionButton>

            <ActionButton
              size="sm"
              icon={LifeBuoy}
              spinOnClick
              onClick={onHelp}
              aria-label="Get help"
            >
              <span className="hidden sm:inline">Get help</span>
            </ActionButton>
          </div>
        </div>

        <div className="mt-6 min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="min-w-0 break-words text-2xl font-extrabold leading-tight tracking-tight text-[var(--erander-text)] sm:text-3xl lg:text-[2.15rem]">
              {errand.title || "Errand details"}
            </h1>

            <StatusBadge status={errand.status} />
          </div>

          {subtitle ? (
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--erander-text-muted)]">
              {subtitle}
            </p>
          ) : null}
        </div>

        {actions ? <div className="mt-5 flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>

      <div className="border-t border-[var(--erander-border-soft)] bg-[var(--erander-surface)] p-3 sm:p-4">
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((stat) => (
            <Stat key={stat.label} {...stat} />
          ))}
        </dl>
      </div>
    </header>
  );
}

/* -------------------------------------------------------------------------- */
/*                             SECURITY DEPOSIT CARD                          */
/* -------------------------------------------------------------------------- */

const DEPOSIT_STATUS = {
  secured: { label: "Secured", tone: "success" },
  processing: { label: "Processing", tone: "attention" },
  unsuccessful: { label: "Unsuccessful", tone: "danger" },
  not_secured: { label: "Not yet secured", tone: "danger" },
  unable_to_verify: { label: "Unable to verify", tone: "neutral" },
};

const humanize = (value) =>
  String(value || "")
    .replaceAll("_", " ")
    .replace(/^\w/, (char) => char.toUpperCase());

const DEPOSIT_COPY = {
  customer: {
    title: "Erander security deposit",
    secured: "The required security deposit for this errand has been confirmed.",
    processing: "The security-deposit reservation is being processed.",
    unsuccessful: "The required security deposit has not been successfully verified.",
    not_secured: "The required security deposit has not yet been secured.",
    fallback: "Security-deposit status is temporarily unavailable. Please refresh to check again.",
  },
  erander: {
    title: "Security deposit",
    secured: "Your full security deposit is reserved for this errand.",
    processing: "Your security-deposit reservation is being processed.",
    unsuccessful: "Your security deposit could not be verified. You can try again.",
    not_secured: "Secure 100% of the accepted offer total before requesting execution-fund release.",
    fallback: "Security-deposit status is temporarily unavailable. Please refresh to check again.",
  },
};

export function SecurityDepositCard({
  role = "customer",
  status,
  requiredLabel,
  onSecure,
  compact = false,
}) {
  const copy = DEPOSIT_COPY[role] || DEPOSIT_COPY.customer;
  const meta = DEPOSIT_STATUS[status] || { label: humanize(status) || "Unknown", tone: "neutral" };
  const tone = TONES[meta.tone];

  return (
    <Card
      className={cn(
        "p-5",
        !compact && "flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:p-6"
      )}
    >
      <div className="flex min-w-0 items-start gap-3.5">
        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
            tone.tile
          )}
        >
          <ShieldCheck size={20} aria-hidden="true" />
        </span>

        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-extrabold text-[var(--erander-text)]">{copy.title}</h3>

          <p className="mt-1 text-xs leading-5 text-[var(--erander-text-muted)]">
            {copy[status] || copy.fallback}
          </p>

          {requiredLabel ? (
            <p className="mt-2 text-sm font-extrabold tabular-nums text-[var(--erander-text)]">
              Required: {requiredLabel}
            </p>
          ) : null}

          <span
            className={cn(
              "mt-2.5 inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold",
              tone.panel,
              tone.fg
            )}
          >
            {meta.label}
          </span>
        </div>
      </div>

      {onSecure ? (
        <ActionButton
          variant="green"
          icon={ShieldCheck}
          spinOnClick
          onClick={onSecure}
          className={compact ? "mt-4 w-full" : "w-full sm:w-auto"}
        >
          Secure errand
        </ActionButton>
      ) : null}
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   SKELETON                                 */
/* -------------------------------------------------------------------------- */

function Pulse({ className = "", rounded = "rounded-lg", soft = false }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse",
        soft ? "bg-[var(--erander-border-soft)]" : "bg-[var(--erander-surface-muted)]",
        rounded,
        className
      )}
    />
  );
}

export function DetailsSkeleton({ label = "Loading details" }) {
  return (
    <div className="space-y-5 p-0" role="status" aria-label={label}>
      <span className="sr-only">{label}…</span>

      <div className="overflow-hidden rounded-[1.5rem] bg-surface-white shadow-[var(--shadow-erander-card)]">
        <div className="space-y-5 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Pulse className="h-7 w-28" rounded="rounded-full" />
              <Pulse className="h-7 w-32" rounded="rounded-full" />
            </div>
            <div className="flex gap-2">
              <Pulse className="h-10 w-10 sm:w-28" rounded="rounded-full" />
              <Pulse className="h-10 w-10 sm:w-28" rounded="rounded-full" />
            </div>
          </div>

          <div className="space-y-3">
            <Pulse className="h-9 w-2/3 max-w-lg" />
            <Pulse className="h-4 w-full max-w-xl" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 bg-[var(--erander-surface)] p-3 sm:p-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-2.5 rounded-2xl bg-surface-white p-4">
              <Pulse className="h-3 w-20" soft />
              <Pulse className="h-5 w-28" soft />
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-4 rounded-[1.5rem] bg-[var(--erander-brand)] p-5 sm:p-7">
        <div className="h-12 w-12 shrink-0 animate-pulse rounded-2xl bg-[var(--erander-inverse-10)]" />
        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="h-3 w-20 animate-pulse rounded bg-[var(--erander-inverse-16)]" />
          <div className="h-5 w-1/2 animate-pulse rounded bg-[var(--erander-inverse-16)]" />
          <div className="h-3 w-3/4 animate-pulse rounded bg-[var(--erander-inverse-10)]" />
        </div>
      </div>

      <div className="rounded-[1.25rem] bg-surface-white p-5 shadow-[var(--shadow-erander-card)] sm:p-6">
        <Pulse className="mb-5 h-4 w-36" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col items-center gap-2">
              <Pulse className="h-10 w-10" rounded="rounded-full" />
              <Pulse className="h-3 w-20" />
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <div className="flex gap-2 overflow-hidden">
            {[0, 1, 2, 3, 4].map((i) => (
              <Pulse key={i} className="h-10 w-24 shrink-0" rounded="rounded-full" />
            ))}
          </div>

          <div className="space-y-4 rounded-[1.25rem] bg-surface-white p-5 shadow-[var(--shadow-erander-card)] sm:p-6">
            <Pulse className="h-5 w-1/3" />
            <Pulse className="h-3 w-full" />
            <Pulse className="h-3 w-11/12" />
            <Pulse className="h-3 w-4/5" />
            <Pulse className="h-3 w-2/3" />
          </div>
        </div>

        <aside className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-3 rounded-[1.25rem] bg-surface-white p-5 shadow-[var(--shadow-erander-card)]">
              <Pulse className="h-4 w-1/2" />
              <Pulse className="h-3 w-3/4" />
              <Pulse className="h-3 w-2/3" />
            </div>
          ))}
        </aside>
      </div>
    </div>
  );
}
