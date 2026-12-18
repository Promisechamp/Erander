import { useCallback, useEffect, useMemo, useState } from "react";
import ProfileLink from "@/components/ProfileLink";
import { useNavigate } from "react-router-dom";
import { getErrandById } from "@/services/errands/errandsApi";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  CheckCircle2,
  ChevronRight,
  Clock3,
  Flag,
  FileText,
  MessageSquare,
  Scale,
  Info,
  Loader2,
  Package,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Tag,
  X,
  XCircle,
} from "lucide-react";

import DashboardLayout from "@/components/layout/DashboardLayout";
import Modal from "@/components/Modal";
import Select from "@/components/Select";
import ActionMenu from "@/components/ActionMenu";
import CreateSupportTicket from "@/pages/support/CreateSupportTicket";
import { useAuth } from "@/contexts/AuthContext";
import { useChat } from "@/contexts/ChatContext";
import { NegotiationHistoryModal, hasNegotiation, getNegotiationRoundCount } from "@/features/negotiation";
import {
  getMyDirectAssignments,
  respondToDirectEranderAssignment,
} from "@/services/offers/offersApi";

/* -------------------------------------------------------------------------- */
/*                                  CONSTANTS                                 */
/* -------------------------------------------------------------------------- */

const EASE = [0.22, 1, 0.36, 1];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "expires_soon", label: "Expiring soon" },
];

const STATUS_META = {
  pending: { label: "Awaiting response", tone: "attention", icon: Clock3 },
  accepted: { label: "Accepted", tone: "success", icon: CheckCircle2 },
  declined: { label: "Declined", tone: "danger", icon: XCircle },
  expired: { label: "Expired", tone: "neutral", icon: Clock3 },
  cancelled: { label: "Cancelled", tone: "neutral", icon: XCircle },
};

/* Use the same CHIP_TONE map MyErrandsPage uses (CSS vars only) */
const CHIP_TONE = {
  success: "bg-[var(--erander-success-soft)] text-[var(--erander-success-dark)]",
  attention:
    "border border-[var(--erander-warning-border)] bg-[var(--erander-warning-soft)] text-[var(--erander-warning-text)]",
  danger: "bg-[var(--erander-danger-soft)] text-[var(--erander-danger-text)]",
  info: "border border-[var(--erander-info-border)] bg-[var(--erander-info-soft)] text-[var(--erander-info-text)]",
  neutral: "bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]",
};

const sectionReveal = (i = 0) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.42, delay: 0.035 + i * 0.045, ease: EASE },
});

const cn = (...classes) => classes.filter(Boolean).join(" ");

/* -------------------------------------------------------------------------- */
/*                                   HELPERS                                  */
/* -------------------------------------------------------------------------- */

const normalizeStatus = (s) => String(s || "").toLowerCase().trim();

function getStatusMeta(status) {
  const key = normalizeStatus(status) || "pending";
  return (
    STATUS_META[key] || {
      label: key.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      tone: "neutral",
      icon: Info,
    }
  );
}

function formatDate(value, includeTime = true) {
  if (!value) return "Not specified";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Not specified";
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(includeTime ? { hour: "numeric", minute: "2-digit" } : {}),
  }).format(d);
}

/* -------------------------------------------------------------------------- */
/*                          SKELETON — SAME PATTERN                           */
/* -------------------------------------------------------------------------- */

function Pulse({ className = "", rounded = "rounded-lg", dark = false }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse",
        dark ? "bg-[color-mix(in_srgb,var(--erander-white)_15%,transparent)]" : "bg-[var(--erander-surface-muted)]",
        rounded,
        className
      )}
    />
  );
}

function AssignmentSkeleton() {
  return (
    <div className="erander-card overflow-hidden" aria-hidden="true">
      <div className="p-5 pb-4 sm:p-6 sm:pb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <Pulse className="h-11 w-11 shrink-0" rounded="rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <Pulse className="h-5 w-24" rounded="rounded-lg" />
                <Pulse className="h-5 w-20" rounded="rounded-lg" />
              </div>
              <Pulse className="h-4 w-3/4 max-w-sm" />
              <Pulse className="h-3 w-40" />
            </div>
          </div>
          <Pulse className="h-8 w-8 shrink-0" rounded="rounded-lg" />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Pulse className="h-6 w-28" rounded="rounded-full" />
        </div>
      </div>
      <div className="border-t border-[var(--erander-border-soft)] px-5 py-4 sm:px-6">
        <Pulse className="h-3 w-24" />
        <Pulse className="mt-2 h-4 w-36" />
      </div>
      <div className="flex items-center justify-between border-t border-[var(--erander-border-soft)] bg-[var(--erander-surface)] px-5 py-3.5 sm:px-6">
        <Pulse className="h-3.5 w-24" />
        <Pulse className="h-8 w-28" rounded="rounded-full" />
      </div>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading your assignments">
      <span className="sr-only">Loading your assignment requests…</span>

      <div className="relative h-1 w-full overflow-hidden rounded-full bg-[var(--erander-surface-muted)]">
        <motion.div
          className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-[var(--erander-action)]"
          initial={{ x: "-100%" }}
          animate={{ x: "300%" }}
          transition={{ duration: 1.3, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>

      <section
        aria-hidden="true"
        className="relative overflow-hidden rounded-[1.5rem] bg-[var(--erander-brand)] p-5 sm:p-7 lg:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Pulse className="h-3 w-32" dark />
          <div className="flex gap-2">
            <Pulse className="h-9 w-24" rounded="rounded-full" dark />
          </div>
        </div>
        <div className="mt-6 space-y-2.5">
          <Pulse className="h-3 w-36" dark />
          <Pulse className="h-8 w-64 max-w-full" dark />
          <Pulse className="h-3.5 w-full max-w-lg" dark />
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-[color:color-mix(in_srgb,var(--erander-white)_10%,transparent)] bg-surface-white/[0.06] p-3">
              <Pulse className="h-2.5 w-14" dark />
              <Pulse className="mt-2 h-5 w-10" dark />
            </div>
          ))}
        </div>
      </section>

      <section className="erander-card overflow-hidden" aria-hidden="true">
        <div className="flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <Pulse className="h-11 w-full lg:max-w-md" rounded="rounded-full" />
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Pulse className="h-10 w-full sm:w-44" rounded="rounded-full" />
          </div>
        </div>
        <div className="flex gap-2 overflow-hidden border-t border-[var(--erander-border-soft)] px-4 py-3.5 sm:px-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Pulse key={i} className="h-8 w-16 shrink-0" rounded="rounded-full" />
          ))}
        </div>
      </section>

      <section className="space-y-4" aria-hidden="true">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-2">
            <Pulse className="h-5 w-40" />
            <Pulse className="h-3 w-56 max-w-full" />
          </div>
          <Pulse className="h-8 w-24" rounded="rounded-full" />
        </div>
        <AssignmentSkeleton />
        <AssignmentSkeleton />
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                SMALL PIECES                                */
/* -------------------------------------------------------------------------- */

function Chip({ config, title }) {
  const Icon = config.icon || Info;
  return (
    <span
      title={title}
      className={cn(
        "inline-flex max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-extrabold",
        CHIP_TONE[config.tone] || CHIP_TONE.neutral
      )}
    >
      <Icon size={12} className="shrink-0" aria-hidden="true" />
      <span className="truncate">{config.label}</span>
    </span>
  );
}

function Stat({ label, value, index = 0 }) {
  const icons = [Package, Clock3, CheckCircle2, XCircle];
  const Icon = icons[index] || Package;
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-[color:color-mix(in_srgb,var(--erander-white)_10%,transparent)] bg-surface-white/[0.06] p-3.5 sm:p-4">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--erander-white)_10%,transparent)] text-[var(--erander-action)]">
        <Icon size={17} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="truncate text-[11px] font-semibold text-[color:color-mix(in_srgb,var(--erander-text-inverse)_65%,transparent)]">{label}</dt>
        <dd className="mt-0.5 truncate text-xl font-extrabold tabular-nums text-content-inverse sm:text-2xl">
          {value}
        </dd>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              ATTENTION RAIL                                */
/* -------------------------------------------------------------------------- */

function AttentionRail({ items, busy, onAccept, onDecline, onRepropose }) {
  if (!items.length) return null;

  return (
    <section
      aria-label="Assignment requests that need your response"
      className="overflow-hidden rounded-2xl border border-[var(--erander-warning-border)] bg-surface-white shadow-[var(--shadow-erander-card)]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[var(--erander-warning-border)] bg-[var(--erander-warning-soft)] px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-white text-[var(--erander-warning)] shadow-sm">
            <Clock3 size={18} aria-hidden="true" />
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface-white bg-[var(--erander-warning)]" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold tracking-tight text-[var(--erander-warning-text)]">
              Awaiting your response
            </h2>
            <p className="mt-0.5 text-xs text-[color-mix(in_srgb,var(--erander-warning-text)_80%,transparent)]">
              {items.length}{" "}
              {items.length === 1 ? "request is" : "requests are"} awaiting an accept or decline
            </p>
          </div>
        </div>
        <span className="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full bg-surface-white px-2 text-xs font-extrabold tabular-nums text-[var(--erander-warning-text)] ring-1 ring-[var(--erander-warning-border)]">
          {items.length}
        </span>
      </div>

      <ul className="divide-y divide-[var(--erander-warning-border)]">
        {items.slice(0, 3).map((item) => (
          <li key={item.id} className="px-5 py-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-[var(--erander-text)]">
                  {item.title || "Untitled errand"}
                </p>
                <p className="mt-0.5 truncate text-xs text-[var(--erander-text-muted)]">
                  Selected by {item.customer_name || "a customer"} · expires{" "}
                  {formatDate(item.expires_at)}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  disabled={busy === item.id}
                  onClick={() => onAccept(item)}
                  className="btn-green min-h-9 px-4 py-2 text-xs"
                >
                  {busy === item.id ? (
                    <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 size={14} aria-hidden="true" />
                  )}
                  Accept
                </button>
                <button
                  type="button"
                  disabled={busy === item.id}
                  onClick={() => onDecline(item)}
                  className="btn-secondary min-h-9 px-4 py-2 text-xs"
                >
                  <XCircle size={14} aria-hidden="true" />
                  Decline
                </button>
                <button type="button" disabled={busy === item.id} onClick={() => onRepropose(item)} className="btn-secondary min-h-9 px-3 py-2 text-xs">Re-propose</button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {items.length > 3 && (
        <div className="border-t border-[var(--erander-warning-border)] bg-[color-mix(in_srgb,var(--erander-warning-soft)_50%,transparent)] px-5 py-3 text-center">
          <span className="text-[11px] font-semibold text-[var(--erander-warning-text)]">
            +{items.length - 3} more in your list below
          </span>
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                                STATUS TABS                                 */
/* -------------------------------------------------------------------------- */

function StatusTabs({ value, onChange, tabs }) {
  return (
    <div
      role="tablist"
      aria-label="Filter assignments by status"
      className="-mb-px flex gap-1 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              "relative shrink-0 whitespace-nowrap px-4 py-4 text-xs font-extrabold transition-colors sm:text-sm",
              active
                ? "text-[var(--erander-brand)]"
                : "text-[var(--erander-text-muted)] hover:text-[var(--erander-text)]"
            )}
          >
            {tab.label}
            <span
              className={cn(
                "ml-1.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums",
                active
                  ? "bg-[var(--erander-brand)] text-content-inverse"
                  : "bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]"
              )}
            >
              {tab.count}
            </span>
            {active && (
              <motion.span
                layoutId="direct-assignments-active-tab"
                aria-hidden="true"
                className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-[var(--erander-action)]"
                transition={{ type: "spring", stiffness: 380, damping: 32, mass: 0.6 }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              EMPTY STATE                                   */
/* -------------------------------------------------------------------------- */

function EmptyState({ hasFilters, onReset }) {
  return (
    <div className="erander-card border-dashed border-[var(--erander-border-strong)] px-6 py-16 text-center">
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]">
        <ShieldCheck size={26} aria-hidden="true" />
      </span>
      <h3 className="mt-5 text-lg font-extrabold tracking-tight text-[var(--erander-text)]">
        {hasFilters ? "No matching requests" : "No direct assignment requests"}
      </h3>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[var(--erander-text-muted)]">
        {hasFilters
          ? "We couldn't find any assignments matching your filters. Try adjusting your search or status."
          : "When a customer directly selects you without accepting a prior offer, their request will appear here."}
      </p>
      {hasFilters && (
        <button type="button" onClick={onReset} className="btn-secondary mt-6">
          <X size={15} aria-hidden="true" />
          Clear filters
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              ASSIGNMENT CARD                               */
/* -------------------------------------------------------------------------- */

const COMPLETABLE = ["funded", "in_progress"];
const fmtMoney = (v, c = "NGN") => {
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  try { return new Intl.NumberFormat("en-NG", { style: "currency", currency: c || "NGN", maximumFractionDigits: 2 }).format(n); } catch { return `${c} ${n.toLocaleString()}`; }
};

function AssignmentCard({ item, busy, onAccept, onDecline, onRepropose, onOpen, onContinue, onViewOffer, onNegotiation, onChat, onReport, openingChat }) {
  const config = getStatusMeta(item.status);
  const isPending = normalizeStatus(item.status) === "pending";
  const isBusy = busy === item.id;
  const [menuOpen, setMenuOpen] = useState(false);
  const hasOffer = Boolean(item.offer_id);
  const offerStatus = String(item.offer_status || "").toLowerCase();
  const rounds = getNegotiationRoundCount(item);
  const awaitingProposal = normalizeStatus(item.status) === "accepted" && !hasOffer;
  const lifecycle = String(item.errand_status || "").toLowerCase();
  const menuItems = useMemo(() => {
    const list = [{ label: "Open errand", icon: FileText, onClick: () => onOpen(item) }];
    if (hasOffer) list.push({ label: "View my offer", icon: FileText, onClick: () => onViewOffer(item) });
    if (hasOffer && hasNegotiation(item)) list.push({ label: "Negotiation history", icon: Scale, onClick: () => onNegotiation(item) });
    if (awaitingProposal) list.push({ label: "Continue my proposal", icon: CheckCircle2, onClick: () => onContinue(item) });
    list.push({ label: "Report an issue", icon: Flag, onClick: () => onReport(item) });
    if (offerStatus === "accepted") {
      list.push({ label: openingChat ? "Opening chat…" : "Chat with customer", icon: MessageSquare, onClick: () => onChat(item), loading: openingChat, disabled: openingChat, closeOnSelect: false });
      if (COMPLETABLE.includes(lifecycle)) list.push({ label: "Mark as completed", icon: CheckCircle2, onClick: () => onViewOffer(item) });
    }
    return list;
  }, [item, hasOffer, offerStatus, awaitingProposal, lifecycle, openingChat, onOpen, onViewOffer, onNegotiation, onContinue, onReport, onChat]);

  return (
    <li className="min-w-0">
      <article className="erander-card group flex h-full flex-col overflow-hidden transition-all duration-300 hover:-translate-y-0.5">
        <header className="p-5 pb-4 sm:p-6 sm:pb-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 flex-1 items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--erander-brand)] text-[var(--erander-action)] shadow-sm">
                <Package size={19} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {item.reference_code && (
                    <span className="inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--erander-action-soft)] px-3 py-1.5 text-[11px] font-extrabold text-[var(--erander-success-dark)]">
                      <span className="truncate">{item.reference_code}</span>
                    </span>
                  )}
                  <span className="inline-flex max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--erander-surface-muted)] px-3 py-1.5 text-[11px] font-bold text-[var(--erander-text-muted)]">
                    <Tag size={10} aria-hidden="true" />
                    Direct selection
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpen(item)}
                  className="mt-2 block max-w-full break-words rounded text-left text-base font-extrabold leading-6 tracking-tight text-[var(--erander-text)] transition hover:text-[var(--erander-success-dark)] sm:text-lg"
                >
                  {item.title || "Untitled errand"}
                </button>
                <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[var(--erander-text-muted)]">
                  <Info size={13} className="shrink-0" aria-hidden="true" />
                  Selected by{" "}
                  <strong className="font-extrabold text-[var(--erander-text)]">
                    <ProfileLink profileId={item.customer_id}>{item.customer_name || "Customer"}</ProfileLink>
                  </strong>
                </p>
              </div>
            </div>
            <div className="shrink-0">
              <ActionMenu open={menuOpen} onOpenChange={setMenuOpen} items={menuItems} align="top-right" placement="top" menuWidth={250} />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Chip config={config} />
            {hasOffer ? <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--erander-surface-muted)] px-3 py-1.5 text-[11px] font-bold capitalize text-[var(--erander-text-muted)]">Your offer: {offerStatus || "sent"}{rounds > 0 ? ` · ${rounds} negotiation ${rounds === 1 ? "round" : "rounds"}` : ""}</span> : null}
          </div>
        </header>

        <div className="border-t border-[var(--erander-border-soft)] px-5 py-5 sm:px-6">
          {item.message ? (
            <figure className="rounded-xl border border-[var(--erander-border)] bg-[color-mix(in_srgb,var(--erander-surface-muted)_60%,transparent)] p-4">
              <figcaption className="text-xs font-extrabold uppercase tracking-wide text-[var(--erander-text-muted)]">
                Message from customer
              </figcaption>
              <p className="mt-1.5 line-clamp-4 whitespace-pre-wrap break-words text-sm leading-6 text-[var(--erander-text-muted)]">
                {item.message}
              </p>
            </figure>
          ) : (
            <p className="text-sm leading-6 text-[var(--erander-text-muted)]">
              {isPending
                ? "This customer trusts you with this errand — you're not obliged to take it. Review it, then accept their item prices and add your fees, appeal the prices and terms with your own, or decline. Anything you change is recorded in the negotiation history, and the errand is assigned only once the customer agrees to your latest proposal."
                : awaitingProposal
                  ? "You responded to this invitation but haven't sent your proposal yet. Continue to set your prices and terms."
                  : hasOffer
                    ? `Your proposal total: ${fmtMoney(item.proposed_total, item.currency_code)}. Use the menu to view the offer or its negotiation history.`
                    : "You have responded to this direct selection."}
            </p>
          )}

          <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-[var(--erander-border-soft)]">
            <div className="min-w-0 bg-[var(--erander-surface)] px-3 py-2.5">
              <dt className="truncate text-[10px] font-semibold uppercase tracking-wide text-[var(--erander-text-subtle)]">
                {isPending ? "Expires" : "Responded"}
              </dt>
              <dd className="mt-1 truncate text-xs font-extrabold text-[var(--erander-text)]">
                {formatDate(
                  isPending
                    ? item.expires_at
                    : item.responded_at || item.updated_at || item.created_at
                )}
              </dd>
            </div>
            <div className="min-w-0 bg-[var(--erander-surface)] px-3 py-2.5">
              <dt className="truncate text-[10px] font-semibold uppercase tracking-wide text-[var(--erander-text-subtle)]">
                Requested
              </dt>
              <dd className="mt-1 truncate text-xs font-extrabold text-[var(--erander-text)]">
                {formatDate(item.created_at)}
              </dd>
            </div>
            <div className="col-span-2 min-w-0 bg-[var(--erander-surface)] px-3 py-2.5">
              <dt className="truncate text-[10px] font-semibold uppercase tracking-wide text-[var(--erander-text-subtle)]">
                Competition
              </dt>
              <dd className="mt-1 truncate text-xs font-extrabold text-[var(--erander-text)]">
                {Number(item.bidders_count) > 0
                  ? `${item.bidders_count} erander${Number(item.bidders_count) === 1 ? "" : "s"} bidding for this errand`
                  : "No other bids yet"}
              </dd>
            </div>
          </div>
        </div>

        <footer className="mt-auto flex flex-col gap-2 border-t border-[var(--erander-border-soft)] bg-[var(--erander-surface)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <button
            type="button"
            onClick={() => onOpen(item)}
            className="inline-flex items-center gap-1.5 self-start rounded-full px-2 py-1 text-sm font-extrabold text-[var(--erander-brand)] transition hover:text-[var(--erander-success-dark)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)]"
          >
            Open errand
            <ChevronRight
              size={15}
              className="transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>

          {awaitingProposal && (
            <button type="button" onClick={() => onContinue(item)} className="btn-green"><CheckCircle2 size={14} aria-hidden="true" />Continue proposal</button>
          )}
          {isPending && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onDecline(item)}
                className="btn-secondary"
              >
                <XCircle size={14} aria-hidden="true" />
                Decline
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onAccept(item)}
                className="btn-green"
              >
                {isBusy ? (
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 size={14} aria-hidden="true" />
                )}
                Accept prices
              </button>
              <button type="button" disabled={isBusy} onClick={() => onRepropose(item)} className="btn-secondary">
                Appeal price / terms
              </button>
            </div>
          )}
        </footer>
      </article>
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/*                              DECLINE MODAL                                 */
/* -------------------------------------------------------------------------- */

function DeclineModal({ item, busy, onClose, onConfirm }) {
  return (
    <Modal
      isOpen={Boolean(item)}
      onClose={onClose}
      dismissible={!busy}
      loading={busy}
      icon={XCircle}
      tone="danger"
      title="Decline this assignment?"
      subtitle="Direct assignment"
      size="sm"
      position="center"
      resizable={false}
      footer={
        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={busy} className="btn-secondary">
            Keep pending
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-[var(--erander-danger)] px-4 py-2.5 text-sm font-extrabold text-content-inverse shadow-sm transition hover:brightness-95 disabled:opacity-50"
          >
            {busy ? (
              <>
                <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                Declining
              </>
            ) : (
              <>
                <XCircle size={15} aria-hidden="true" />
                Decline assignment
              </>
            )}
          </button>
        </div>
      }
    >
      {item ? (
        <p className="text-sm leading-6 text-[var(--erander-text-muted)]">
          You're about to decline the direct selection for{" "}
          <strong className="font-extrabold text-[var(--erander-text)]">
            {item.title || "this errand"}
          </strong>
          . The customer will be notified and may select another erander.
        </p>
      ) : null}
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    PAGE                                    */
/* -------------------------------------------------------------------------- */

export default function DirectAssignmentsPage() {
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("newest");
  const { user } = useAuth();
  const { openChat } = useChat();
  const [openingChatId, setOpeningChatId] = useState("");
  const [negotiationTarget, setNegotiationTarget] = useState(null);
  const [supportContext, setSupportContext] = useState(null);
  const [declineTarget, setDeclineTarget] = useState(null);
  const [declining, setDeclining] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    if (!silent) setError("");
    try {
      const response = await getMyDirectAssignments();
      setItems(response?.data?.assignments || []);
      setError("");
    } catch (e) {
      const message = e?.message || "Unable to load assignment requests.";
      setError(message);
      if (silent) toast.error(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const respond = async (item, decision) => {
    if (!item?.id || busy) return;
    setBusy(item.id);
    try {
      await respondToDirectEranderAssignment(item.id, decision);
      toast.success(
        decision === "accept"
          ? "You accepted the customer's item prices. Add your fees and submit the proposal."
          : decision === "repropose"
            ? "You chose to re-propose. Enter your item prices and fees."
            : "Assignment declined."
      );
      setDeclineTarget(null);
      await load({ silent: true });
      if (decision === "accept") {
        try {
          const response = await getErrandById(item.erand_id);
          const payload = response?.data?.errand ?? response?.data?.erand ?? response?.data ?? response;
          if (payload?.id) navigate(`/dashboard/available-errands/${encodeURIComponent(item.erand_id)}/offer?direct=accept`, { state: { errand: payload } });
          else navigate(`/dashboard/erands/${item.erand_id}`);
        } catch { navigate(`/dashboard/erands/${item.erand_id}`); }
      }
    } catch (e) {
      toast.error(e?.message || "Unable to save your response.");
    } finally {
      setBusy("");
      setDeclining(false);
    }
  };

  const handleAccept = (item) => respond(item, "accept");
  const handleDecline = (item) => setDeclineTarget(item);
  const confirmDecline = async () => {
    if (!declineTarget) return;
    setDeclining(true);
    await respond(declineTarget, "decline");
  };

  const handleRepropose = async (item) => {
    if (!item?.erand_id || !item?.id || busy) return;
    setBusy(item.id);
    try {
      await respondToDirectEranderAssignment(item.id, "repropose");
      const response = await getErrandById(item.erand_id);
      const payload = response?.data?.errand ?? response?.data?.erand ?? response?.data ?? response;
      if (!payload?.id) throw new Error("The errand details could not be loaded.");
      toast.success("Enter your proposed item prices and fees.");
      await load({ silent: true });
      navigate(`/dashboard/available-errands/${encodeURIComponent(item.erand_id)}/offer?direct=repropose`, { state: { errand: payload } });
    } catch (error) {
      toast.error(error?.message || "Unable to open the proposal form.");
    } finally {
      setBusy("");
    }
  };

  const handleViewOffer = (item) => {
    if (!item?.offer_id) return;
    navigate(`/dashboard/my-offers/${encodeURIComponent(item.offer_id)}`);
  };
  const handleContinue = async (item) => {
    try {
      const response = await getErrandById(item.erand_id);
      const payload = response?.data?.errand ?? response?.data?.erand ?? response?.data ?? response;
      const mode = item.response_action === "repropose" ? "repropose" : "accept";
      navigate(`/dashboard/available-errands/${encodeURIComponent(item.erand_id)}/offer?direct=${mode}`, payload?.id ? { state: { errand: payload } } : undefined);
    } catch { navigate(`/dashboard/erands/${item.erand_id}`); }
  };
  const handleReport = (item) => setSupportContext({ errandId: item.erand_id, errand: { id: item.erand_id, title: item.title, reference_code: item.reference_code, status: item.errand_status || "unknown" } });
  const handleChat = async (item) => {
    if (!user?.id || typeof openChat !== "function") { toast.error("Chat is not available right now."); return; }
    setOpeningChatId(item.id);
    try { await openChat({ errandId: item.erand_id, eranderId: user.id }); } finally { setOpeningChatId(""); }
  };

  const handleOpen = (item) => {
    if (!item?.erand_id) {
      toast.error("This assignment has no linked errand yet.");
      return;
    }
    navigate(`/dashboard/erands/${item.erand_id}`);
  };

  const counts = useMemo(() => {
    const byStatus = items.reduce((acc, item) => {
      const s = normalizeStatus(item.status) || "pending";
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    }, {});
    return {
      byStatus,
      total: items.length,
      pending: byStatus.pending || 0,
      accepted: byStatus.accepted || 0,
      declined: byStatus.declined || 0,
    };
  }, [items]);

  const filtered = useMemo(() => {
    const term = search.toLowerCase();
    const list = items.filter((item) => {
      const statusMatch =
        statusFilter === "all" || normalizeStatus(item.status) === statusFilter;
      const haystack = [
        item.reference_code,
        item.title,
        item.customer_name,
        item.status,
        item.message,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return statusMatch && (!term || haystack.includes(term));
    });
    return list.sort((a, b) => {
      switch (sortOrder) {
        case "oldest":
          return (
            new Date(a.created_at || 0).getTime() -
            new Date(b.created_at || 0).getTime()
          );
        case "expires_soon":
          return (
            new Date(a.expires_at || 0).getTime() -
            new Date(b.expires_at || 0).getTime()
          );
        default:
          return (
            new Date(b.created_at || 0).getTime() -
            new Date(a.created_at || 0).getTime()
          );
      }
    });
  }, [items, search, statusFilter, sortOrder]);

  const pendingItems = items.filter(
    (item) => normalizeStatus(item.status) === "pending"
  );
  const hasFilters = Boolean(search) || statusFilter !== "all";

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setStatusFilter("all");
  };

  const tabs = [
    { value: "all", label: "All", count: counts.total },
    { value: "pending", label: "Pending", count: counts.pending },
    { value: "accepted", label: "Accepted", count: counts.accepted },
    { value: "declined", label: "Declined", count: counts.declined },
  ];

  const stats = [
    { label: "Total requests", value: counts.total },
    { label: "Awaiting response", value: counts.pending },
    { label: "Accepted", value: counts.accepted },
    { label: "Declined", value: counts.declined },
  ];

  if (loading) {
    return (
      <DashboardLayout>
        <main className="erander-container space-y-5 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
          <PageSkeleton />
        </main>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <main className="erander-container space-y-5 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
        {/* HERO — uses page-hero class from your CSS */}
        <motion.header
          {...sectionReveal(0)}
          className="page-hero relative isolate border border-[color:color-mix(in_srgb,var(--erander-white)_10%,transparent)] shadow-[var(--shadow-erander-card)]"
        >
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full border border-surface-white/[0.08]" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-4 -top-12 h-52 w-52 rounded-full border border-surface-white/[0.08]" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-1/4 h-64 w-64 rounded-full bg-[var(--erander-action)]/[0.06] blur-3xl" />

          <div className="relative">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[var(--erander-action)] shadow-erander-card" />
                <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[color:color-mix(in_srgb,var(--erander-text-inverse)_65%,transparent)]">
                  Erander workspace
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => load({ silent: true })}
                  disabled={refreshing}
                  aria-busy={refreshing}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-[color:color-mix(in_srgb,var(--erander-white)_15%,transparent)] bg-surface-white/[0.07] px-4 py-2.5 text-sm font-bold text-content-inverse transition hover:bg-surface-white/[0.13] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {refreshing ? (
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw size={16} aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              </div>
            </div>

            <div className="mt-7 max-w-2xl">
              <p className="mb-2 text-xs font-extrabold uppercase tracking-[0.16em] text-[var(--erander-action)]">
                Your activity at a glance
              </p>
              <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-content-inverse sm:text-4xl">
                Direct assignments
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[color:color-mix(in_srgb,var(--erander-text-inverse)_70%,transparent)] sm:text-[15px]">
                Review a customer's direct selection. Accept to keep their item prices and add your fees, or Re-propose with your own prices. The errand is assigned when the latest proposal is accepted.
              </p>
            </div>

            <dl className="relative mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {stats.map((s, i) => (
                <Stat key={s.label} {...s} index={i} />
              ))}
            </dl>
          </div>
        </motion.header>

        {/* ATTENTION RAIL */}
        {!error && pendingItems.length > 0 && (
          <motion.div {...sectionReveal(1)}>
            <AttentionRail
              items={pendingItems}
              busy={busy}
              onAccept={handleAccept}
              onDecline={handleDecline}
              onRepropose={handleRepropose}
            />
          </motion.div>
        )}

        {/* SEARCH + FILTERS */}
        <motion.section
          {...sectionReveal(1)}
          aria-label="Search and filters"
          className="erander-card overflow-hidden"
        >
          <div className="p-4 sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full lg:max-w-md">
                <label htmlFor="assignment-search" className="sr-only">
                  Search assignments
                </label>
                <Search
                  size={17}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--erander-text-subtle)]"
                  aria-hidden="true"
                />
                <input
                  id="assignment-search"
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search reference, errand, or customer…"
                  className="input-pill pl-11"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-[var(--erander-text-subtle)] transition hover:bg-[var(--erander-surface-muted)] hover:text-[var(--erander-text)]"
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:items-center">
                <Select
                  id="assignment-sort"
                  aria-label="Sort assignments"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  options={SORT_OPTIONS}
                  className="w-full sm:min-w-[170px]"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-[var(--erander-border-soft)] px-2 sm:flex-row sm:items-end sm:justify-between sm:px-3">
            <StatusTabs
              value={statusFilter}
              onChange={setStatusFilter}
              tabs={tabs}
            />
            <div className="flex items-center justify-between gap-3 px-2 pb-3 sm:shrink-0 sm:pb-3">
              <p
                className="text-xs font-semibold text-[var(--erander-text-muted)] sm:text-sm"
                aria-live="polite"
                aria-busy={refreshing}
              >
                {refreshing
                  ? "Updating…"
                  : `${filtered.length} ${filtered.length === 1 ? "request" : "requests"}`}
              </p>
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--erander-brand)] underline-offset-4 transition hover:text-[var(--erander-success-dark)] hover:underline sm:text-sm"
                >
                  <X size={13} aria-hidden="true" />
                  Reset
                </button>
              )}
            </div>
          </div>
        </motion.section>

        {/* ASSIGNMENTS WORKSPACE */}
        <motion.section {...sectionReveal(2)} aria-label="Your assignments">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="section-title sm:text-xl">Assignment requests</h2>
                {!error && filtered.length > 0 && (
                  <span className="rounded-full bg-[var(--erander-action-soft)] px-2.5 py-1 text-[10px] font-extrabold tabular-nums text-[var(--erander-success-dark)]">
                    {filtered.length}
                  </span>
                )}
              </div>
              <p className="section-subtitle">
                Filter by status, then accept or decline each request before it expires.
              </p>
            </div>
            {!error && filtered.length > 0 && (
              <span className="text-xs font-semibold text-[var(--erander-text-muted)]">
                Showing {filtered.length} of {items.length}
              </span>
            )}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {error ? (
              <motion.div
                key="error"
                {...sectionReveal(0)}
                className="rounded-2xl border border-[var(--erander-danger-border)] bg-[var(--erander-danger-soft)] p-6"
                role="alert"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-white text-[var(--erander-danger)]">
                    <ShieldAlert size={18} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold text-[var(--erander-danger-text)]">
                      We couldn't load your assignments
                    </p>
                    <p className="mt-1 break-words text-sm leading-6 text-[var(--erander-danger-text)]">
                      {error}
                    </p>
                    <button type="button" onClick={() => load()} className="btn-secondary mt-4">
                      <RefreshCw size={15} aria-hidden="true" />
                      Try again
                    </button>
                  </div>
                </div>
              </motion.div>
            ) : filtered.length === 0 ? (
              <motion.div key="empty" {...sectionReveal(0)}>
                <EmptyState hasFilters={hasFilters} onReset={clearFilters} />
              </motion.div>
            ) : (
              <motion.div key="list" {...sectionReveal(0)}>
                <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {filtered.map((item) => (
                    <AssignmentCard
                      key={item.id}
                      item={item}
                      busy={busy}
                      onAccept={handleAccept}
                      onDecline={handleDecline}
                      onRepropose={handleRepropose}
                      onOpen={handleOpen}
                      onContinue={handleContinue}
                      onViewOffer={handleViewOffer}
                      onNegotiation={setNegotiationTarget}
                      onChat={handleChat}
                      onReport={handleReport}
                      openingChat={openingChatId === item.id}
                    />
                  ))}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.section>
      </main>

      <NegotiationHistoryModal
        offer={negotiationTarget ? { ...negotiationTarget, id: negotiationTarget.offer_id, status: negotiationTarget.offer_status } : null}
        currency={negotiationTarget?.currency_code || "NGN"}
        viewerRole="erander"
        onClose={() => setNegotiationTarget(null)}
      />
      <CreateSupportTicket open={Boolean(supportContext)} onClose={() => setSupportContext(null)} errand={supportContext?.errand} errandId={supportContext?.errandId} />

      <DeclineModal
        item={declineTarget}
        busy={declining}
        onClose={() => setDeclineTarget(null)}
        onConfirm={confirmDecline}
      />
    </DashboardLayout>
  );
}