
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileText,
  Flag,
  HandCoins,
  Info,
  Loader2,
  MessageSquare,
  Package,
  Pencil,
  RefreshCw,
  Scale,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Truck,
  Wallet,
  X,
  XCircle,
} from "lucide-react";

import { PersonalShell } from "@/workspaces/shells";
import Modal from "@/components/Modal";
import ActionMenu from "@/components/ActionMenu";
import Select from "@/components/Select";
import { NegotiationHistoryModal, hasNegotiation } from "@/features/negotiation";
import CreateSupportTicket from "@/pages/support/CreateSupportTicket";
import { useAuth } from "@/contexts/AuthContext";
import { useChat } from "@/contexts/ChatContext";

import {
  getMyErandOffers,
  withdrawErandOffer,
} from "@/services/offers/offersApi";

/* -------------------------------------------------------------------------- */
/*                                  CONSTANTS                                 */
/* -------------------------------------------------------------------------- */

const PAGE_SIZE = 10;
const FALLBACK_CURRENCY = "USD";
const EASE = [0.22, 1, 0, 1];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "total_high", label: "Highest total" },
  { value: "total_low", label: "Lowest total" },
];

const STATUS_STYLES = {
  pending: { label: "Awaiting response", tone: "attention", icon: Clock3 },
  accepted: { label: "Accepted", tone: "success", icon: CheckCircle2 },
  rejected: { label: "Not selected", tone: "danger", icon: XCircle },
  withdrawn: { label: "Withdrawn", tone: "neutral", icon: ArrowDownRight },
  expired: { label: "Expired", tone: "neutral", icon: Clock3 },
  superseded: { label: "Superseded", tone: "info", icon: ArrowUpRight },
};

const ERRAND_STATUS_STYLES = {
  awaiting_funding: { label: "Awaiting funding", tone: "attention", icon: Clock3 },
  funded: { label: "Funded", tone: "success", icon: Wallet },
  in_progress: { label: "In progress", tone: "info", icon: Truck },
  completion_submitted: { label: "Completion review", tone: "attention", icon: FileText },
  completed: { label: "Completed", tone: "success", icon: CheckCircle2 },
  disputed: { label: "Disputed", tone: "danger", icon: ShieldAlert },
  cancelled: { label: "Cancelled", tone: "neutral", icon: XCircle },
  expired: { label: "Expired", tone: "neutral", icon: Clock3 },
};

const CATEGORY_LABELS = {
  shopping: "Shopping",
  delivery: "Delivery",
  confidential: "Confidential docs",
  pickup: "Legacy pickup",
  home_help: "Home help",
  personal_assistance: "Personal assistance",
  business_support: "Business support",
  other: "Other errands",
  groceries: "Shopping & groceries",
  documents: "Documents & office",
  gifts: "Gifts & special requests",
};

const FUNDED_OR_LATER = ["funded", "in_progress", "completion_submitted", "completed"];
const COMPLETABLE_ERRAND_STATUSES = ["funded", "in_progress"];

/* -------------------------------------------------------------------------- */
/*                              DESIGN TOKENS                                 */
/* -------------------------------------------------------------------------- */

const CARD =
  "rounded-2xl border border-[var(--erander-border)] bg-surface-white shadow-[var(--shadow-erander-card)]";

const BTN =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-extrabold transition-all duration-200 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

const BTN_GREEN = `${BTN} bg-[var(--erander-action)] text-[var(--erander-brand)] shadow-sm hover:bg-[var(--erander-action-hover)]`;
const BTN_NAVY = `${BTN} bg-[var(--erander-brand)] text-content-inverse shadow-sm hover:bg-[var(--erander-brand-deep)]`;
const BTN_GHOST = `${BTN} border border-[var(--erander-border)] bg-surface-white text-[var(--erander-text-muted)] hover:border-[var(--erander-border-strong)] hover:bg-[var(--erander-surface-muted)] hover:text-[var(--erander-text)]`;
const BTN_DANGER = `${BTN} bg-[var(--erander-danger)] text-content-inverse shadow-sm hover:brightness-95`;

const EYEBROW = "text-[11px] font-extrabold uppercase tracking-[0.16em]";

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

function formatMoney(value, currency = FALLBACK_CURRENCY) {
  const resolvedCurrency = currency || FALLBACK_CURRENCY;
  const amount = Number(value);
  if (value === null || value === undefined || value === "") return "Not set";
  if (!Number.isFinite(amount)) return "Not set";

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: resolvedCurrency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${resolvedCurrency} ${amount.toLocaleString("en-NG", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
}

function formatDate(value, includeTime = false) {
  if (!value) return "Not specified";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not specified";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(includeTime ? { hour: "numeric", minute: "2-digit" } : {}),
  }).format(date);
}

const normalizeStatus = (status) => String(status || "").toLowerCase().trim();

function getOfferStatus(status) {
  const normalized = normalizeStatus(status) || "pending";

  return (
    STATUS_STYLES[normalized] || {
      label: normalized.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      tone: "neutral",
      icon: Info,
    }
  );
}

function getErrandFromOffer(offer) {
  return (
    offer?.errand ||
    offer?.erand ||
    offer?.errands ||
    offer?.erands ||
    offer?.request ||
    offer?.errand_request ||
    offer?.erand_request ||
    {}
  );
}

function firstString(candidates) {
  return candidates.find((v) => typeof v === "string" && v.trim().length > 0) || "";
}

const getOfferId = (offer) =>
  firstString([offer?.id, offer?.offer_id, offer?.offerId]);

function getErrandId(offer) {
  const errand = getErrandFromOffer(offer);

  return firstString([
    offer?.erand_id,
    offer?.errand_id,
    offer?.request_id,
    offer?.errandId,
    offer?.erandId,
    errand?.id,
    errand?.erand_id,
    errand?.errand_id,
    errand?.request_id,
    errand?.errandId,
    errand?.erandId,
  ]);
}

const getErrandTitle = (offer) => {
  const errand = getErrandFromOffer(offer);

  return (
    errand?.title ||
    offer?.errand_title ||
    offer?.erand_title ||
    offer?.request_title ||
    "Untitled errand"
  );
};

const getErrandReference = (offer) => {
  const errand = getErrandFromOffer(offer);

  return (
    errand?.reference_code ||
    offer?.reference_code ||
    offer?.errand_reference ||
    offer?.erand_reference ||
    ""
  );
};

function getCurrency(offer, fallback = FALLBACK_CURRENCY) {
  const errand = getErrandFromOffer(offer);

  return (
    offer?.currency_code ||
    offer?.currency ||
    errand?.currency_code ||
    errand?.currency ||
    fallback ||
    FALLBACK_CURRENCY
  );
}

function getAmount(offer, field) {
  const value = offer?.[field];
  if (value === undefined || value === null || value === "") return 0;

  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

function getProposedTotal(offer) {
  const proposedTotal = offer?.proposed_total;

  if (
    proposedTotal !== undefined &&
    proposedTotal !== null &&
    proposedTotal !== "" &&
    Number.isFinite(Number(proposedTotal))
  ) {
    return Number(proposedTotal);
  }

  return (
    getAmount(offer, "proposed_item_total") +
    getAmount(offer, "proposed_service_fee") +
    getAmount(offer, "proposed_delivery_fee") +
    getAmount(offer, "proposed_other_fees")
  );
}

function getItemCount(offer) {
  const items =
    offer?.items || offer?.offer_items || offer?.erand_offer_items || [];

  return Array.isArray(items) ? items.length : 0;
}

const getCreatedAt = (offer) => offer?.created_at || offer?.submitted_at || null;
const getOfferMessage = (offer) => offer?.offer_message || offer?.message || "";

function isErrandDeleted(offer) {
  const errand = getErrandFromOffer(offer);

  return Boolean(
    errand?.deleted_at ||
      errand?.deletedAt ||
      errand?.is_deleted === true ||
      errand?.isDeleted === true ||
      offer?.errand_deleted_at ||
      offer?.erand_deleted_at ||
      offer?.is_errand_deleted === true ||
      offer?.is_erand_deleted === true
  );
}

function getErrandLifecycleStatus(offer) {
  const errand = getErrandFromOffer(offer);

  const status = normalizeStatus(
    errand?.status ||
      offer?.errand_status ||
      offer?.erand_status ||
      offer?.request_status
  );

  if (ERRAND_STATUS_STYLES[status]) return status;

  const fundingStatus = normalizeStatus(
    errand?.funding_status ||
      errand?.fundingStatus ||
      offer?.funding_status ||
      offer?.fundingStatus
  );

  if (["funded", "fully_funded"].includes(fundingStatus)) return "funded";
  if (["awaiting_funding", "unfunded", "not_funded"].includes(fundingStatus))
    return "awaiting_funding";

  return "";
}

function normalizeOffersResponse(result) {
  const data = result?.data ?? result ?? {};
  let offers = [];

  if (Array.isArray(data)) offers = data;
  else if (Array.isArray(data.offers)) offers = data.offers;
  else if (Array.isArray(data.myOffers)) offers = data.myOffers;
  else if (Array.isArray(data.results)) offers = data.results;
  else if (Array.isArray(data.items)) offers = data.items;

  const pagination = data.pagination || {};
  const total = Number(pagination.total);
  const totalPages = Number(pagination.totalPages);

  return {
    offers,
    pagination: {
      page: Number(pagination.page) || 1,
      limit: Number(pagination.limit) || PAGE_SIZE,
      total:
        Number.isFinite(total) && total >= 0 ? total : offers.length,
      totalPages:
        Number.isFinite(totalPages) && totalPages >= 0 ? totalPages : 1,
      hasNextPage:
        typeof pagination.hasNextPage === "boolean"
          ? pagination.hasNextPage
          : false,
      hasPreviousPage:
        typeof pagination.hasPreviousPage === "boolean"
          ? pagination.hasPreviousPage
          : false,
    },
  };
}

const canWithdraw = (offer) => normalizeStatus(offer?.status) === "pending";

/**
 * An offer can be edited while it is still pending and the errand
 * hasn't been deleted or progressed beyond the point where offers
 * are being compared.
 */
function canEditOffer(offer) {
  if (!offer) return false;

  const status = normalizeStatus(offer.status);
  if (status !== "pending") return false;
  if (isErrandDeleted(offer)) return false;

  const lifecycle = getErrandLifecycleStatus(offer);

  if (
    [
      "funded",
      "in_progress",
      "completion_submitted",
      "completed",
      "cancelled",
      "expired",
      "disputed",
    ].includes(lifecycle)
  ) {
    return false;
  }

  return true;
}

function acceptedMessage(lifecycle) {
  if (FUNDED_OR_LATER.includes(lifecycle))
    return "The errand is funded or further along. Open the offer details to see the current stage and next steps.";

  if (lifecycle === "awaiting_funding")
    return "The errand is awaiting funding. Don't start work until the required funding and next steps are confirmed.";

  if (lifecycle)
    return "Review the current errand status and next steps in the offer details.";

  return "Open the offer details to check the errand's funding status and next steps.";
}

/* -------------------------------------------------------------------------- */
/*                                  SKELETON                                  */
/* -------------------------------------------------------------------------- */

function Pulse({ className = "", rounded = "rounded-lg", dark = false }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse",
        dark
          ? "bg-[color-mix(in_srgb,var(--erander-white)_15%,transparent)]"
          : "bg-[var(--erander-surface-muted)]",
        rounded,
        className
      )}
    />
  );
}

function OfferSkeleton() {
  return (
    <div className={cn(CARD, "overflow-hidden")} aria-hidden="true">
      <div className="p-5 pb-4 sm:p-6 sm:pb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <Pulse className="h-11 w-11 shrink-0" rounded="rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <Pulse className="h-5 w-20" rounded="rounded-lg" />
                <Pulse className="h-5 w-24" rounded="rounded-lg" />
              </div>
              <Pulse className="h-4 w-3/4 max-w-sm" />
              <Pulse className="h-3 w-40" />
            </div>
          </div>
          <Pulse className="h-8 w-8 shrink-0" rounded="rounded-lg" />
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <Pulse className="h-6 w-28" rounded="rounded-full" />
          <Pulse className="h-6 w-20" rounded="rounded-full" />
        </div>
      </div>

      <div className="border-t border-[var(--erander-border-soft)] px-5 py-4 sm:px-6">
        <Pulse className="h-3 w-24" />
        <Pulse className="mt-2 h-7 w-36" rounded="rounded-md" />

        <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-[var(--erander-border-soft)] sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="space-y-1.5 bg-[var(--erander-surface)] px-3 py-2.5"
            >
              <Pulse className="h-2.5 w-12" />
              <Pulse className="h-3.5 w-16" />
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[var(--erander-border-soft)] bg-[var(--erander-surface)] px-5 py-3.5 sm:px-6">
        <Pulse className="h-3.5 w-24" />
        <Pulse className="h-7 w-20" rounded="rounded-full" />
      </div>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading your offers">
      <span className="sr-only">Loading your offers…</span>

      <div className="relative h-1 w-full overflow-hidden rounded-full bg-[var(--erander-surface-muted)]">
        <motion.div
          className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-[var(--erander-action)]"
          initial={{ x: "-100%" }}
          animate={{ x: "300%" }}
          transition={{
            duration: 1.3,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
      </div>

      <section
        aria-hidden="true"
        className="relative overflow-hidden rounded-[1.5rem] bg-[image:var(--erander-gradient-hero)] p-5 sm:p-7 lg:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Pulse className="h-3 w-32" dark />
          <div className="flex gap-2">
            <Pulse className="h-9 w-20" rounded="rounded-full" dark />
            <Pulse className="h-9 w-28" rounded="rounded-full" dark />
          </div>
        </div>

        <div className="mt-6 space-y-2.5">
          <Pulse className="h-3 w-36" dark />
          <Pulse className="h-8 w-48" dark />
          <Pulse className="h-3.5 w-full max-w-lg" dark />
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-2xl border border-[color:color-mix(in_srgb,var(--erander-white)_10%,transparent)] bg-surface-white/[0.06] p-3"
            >
              <Pulse className="h-2.5 w-14" dark />
              <Pulse className="mt-2 h-5 w-10" dark />
            </div>
          ))}
        </div>
      </section>

      <section className={cn(CARD, "overflow-hidden")} aria-hidden="true">
        <div className="flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <Pulse className="h-11 w-full lg:max-w-md" rounded="rounded-full" />
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Pulse className="h-10 w-full sm:w-44" rounded="rounded-full" />
            <Pulse className="h-10 w-full sm:w-36" rounded="rounded-full" />
          </div>
        </div>

        <div className="flex gap-2 overflow-hidden border-t border-[var(--erander-border-soft)] px-4 py-3.5 sm:px-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Pulse
              key={i}
              className="h-8 w-16 shrink-0"
              rounded="rounded-full"
            />
          ))}
        </div>
      </section>

      <section className="space-y-4" aria-hidden="true">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-2">
            <Pulse className="h-5 w-32" />
            <Pulse className="h-3 w-56 max-w-full" />
          </div>
          <Pulse className="h-8 w-24" rounded="rounded-full" />
        </div>

        <OfferSkeleton />
        <OfferSkeleton />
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
  const icons = [FileText, Clock3, CheckCircle2, Package];
  const Icon = icons[index] || FileText;

  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-[color:color-mix(in_srgb,var(--erander-white)_10%,transparent)] bg-surface-white/[0.06] p-3.5 sm:p-4">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--erander-white)_10%,transparent)] text-[var(--erander-action)]">
        <Icon size={17} aria-hidden="true" />
      </span>

      <div className="min-w-0">
        <dt className="truncate text-[11px] font-semibold text-[color:color-mix(in_srgb,var(--erander-text-inverse)_65%,transparent)]">
          {label}
        </dt>
        <dd className="mt-0.5 truncate text-xl font-extrabold tabular-nums text-content-inverse sm:text-2xl">
          {value}
        </dd>
      </div>
    </div>
  );
}

function Notice({ tone = "info", icon: Icon = Info, title, children }) {
  const styles = {
    danger:
      "border-[var(--erander-danger-border)] bg-[var(--erander-danger-soft)] text-[var(--erander-danger-text)]",
    success:
      "border-[var(--erander-border)] bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]",
    info:
      "border-[var(--erander-info-border)] bg-[var(--erander-info-soft)] text-[var(--erander-info-text)]",
    attention:
      "border-[var(--erander-warning-border)] bg-[var(--erander-warning-soft)] text-[var(--erander-warning-text)]",
  };

  const iconStyles = {
    danger: "text-[var(--erander-danger)]",
    success: "text-[var(--erander-success-dark)]",
    info: "text-[var(--erander-info-text)]",
    attention: "text-[var(--erander-warning)]",
  };

  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-xl border p-4",
        styles[tone] || styles.info
      )}
    >
      <Icon
        size={18}
        className={cn("mt-0.5 shrink-0", iconStyles[tone] || iconStyles.info)}
        aria-hidden="true"
      />

      <div className="min-w-0 flex-1">
        {title ? <p className="text-sm font-extrabold">{title}</p> : null}
        <div className={cn("text-sm leading-6 opacity-90", title && "mt-1")}>
          {children}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                EMPTY STATE                                 */
/* -------------------------------------------------------------------------- */

function EmptyState({ hasFilters, onReset, onBrowse }) {
  return (
    <div
      className={cn(
        CARD,
        "border-dashed border-[var(--erander-border-strong)] px-6 py-16 text-center"
      )}
    >
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]">
        <Send size={26} aria-hidden="true" />
      </span>

      <h3 className="mt-5 text-lg font-extrabold tracking-tight text-[var(--erander-text)]">
        {hasFilters ? "No matching offers" : "Your offers will appear here"}
      </h3>

      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[var(--erander-text-muted)]">
        {hasFilters
          ? "We couldn't find any offers matching your filters. Try adjusting your search or status."
          : "When you submit an offer on an available errand, you can track its status, pricing and customer response here."}
      </p>

      <button
        type="button"
        onClick={hasFilters ? onReset : onBrowse}
        className={`${hasFilters ? BTN_GHOST : BTN_GREEN} mt-6`}
      >
        {hasFilters ? (
          <>
            <X size={15} aria-hidden="true" />
            Clear filters
          </>
        ) : (
          <>
            <Search size={15} aria-hidden="true" />
            Browse errands
          </>
        )}
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                STATUS TABS                                 */
/* -------------------------------------------------------------------------- */

function StatusTabs({ value, onChange, tabs }) {
  return (
    <div
      role="tablist"
      aria-label="Filter offers by status"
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
                layoutId="my-offers-active-tab"
                aria-hidden="true"
                className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-[var(--erander-action)]"
                transition={{
                  type: "spring",
                  stiffness: 380,
                  damping: 32,
                  mass: 0.6,
                }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                OFFER CARD                                  */
/* -------------------------------------------------------------------------- */

function OfferCard({
  offer,
  onOpen,
  onEdit,
  onWithdraw,
  onNegotiation,
  onReportIssue,
  onChatCustomer,
  onMarkCompleted,
  markCompletedEnabled,
  openingChat,
  fallbackCurrency = FALLBACK_CURRENCY,
}) {
  const offerId = getOfferId(offer);
  const errandId = getErrandId(offer);
  const title = getErrandTitle(offer);
  const reference = getErrandReference(offer);
  const currency = getCurrency(offer, fallbackCurrency);
  const status = normalizeStatus(offer.status);

  const itemTotal = getAmount(offer, "proposed_item_total");
  const serviceFee = getAmount(offer, "proposed_service_fee");
  const deliveryFee = getAmount(offer, "proposed_delivery_fee");
  const otherFees = getAmount(offer, "proposed_other_fees");
  const total = getProposedTotal(offer);

  const category = getErrandFromOffer(offer)?.category || offer?.category || "";
  const itemCount = getItemCount(offer);
  const submittedAt = getCreatedAt(offer);
  const message = getOfferMessage(offer);
  const lifecycle = getErrandLifecycleStatus(offer);
  const deleted = isErrandDeleted(offer);
  const config = getOfferStatus(status);
  const editable = canEditOffer(offer);

  const CategoryIcon =
    category === "delivery" || category === "confidential" || category === "pickup"
      ? Truck
      : category === "business_support"
        ? BriefcaseBusiness
        : Package;

  const categoryLabel = CATEGORY_LABELS[category] || category.replaceAll("_", " ");

  const [menuOpen, setMenuOpen] = useState(false);

  const handleChatSelect = useCallback(async () => {
    try {
      await onChatCustomer(offer);
    } finally {
      setMenuOpen(false);
    }
  }, [offer, onChatCustomer]);

  const menuItems = useMemo(() => {
    const items = [
      {
        label: "View offer details",
        icon: FileText,
        onClick: () => onOpen(offer),
        disabled: !offerId,
      },
    ];

    if (hasNegotiation(offer)) {
      items.push({
        label: "Negotiation history",
        icon: Scale,
        onClick: () => onNegotiation(offer),
        disabled: !offerId,
      });
    }

    if (editable) {
      items.push({
        label: "Edit offer",
        icon: Pencil,
        onClick: () => onEdit(offer),
        disabled: !offerId,
      });
    }

    if (canWithdraw(offer)) {
      items.push({
        label: "Withdraw this Offer",
        icon: X,
        onClick: () => onWithdraw(offer),
      });
    }

    if (!deleted) {
      items.push({
        label: "Report an issue",
        icon: Flag,
        onClick: () => onReportIssue(offer),
        disabled: !errandId,
      });
    }

    if (status === "accepted" && !deleted) {
      items.push({
        label: openingChat ? "Opening chat…" : "Chat with customer",
        icon: MessageSquare,
        onClick: handleChatSelect,
        loading: openingChat,
        disabled: openingChat || !errandId,
        closeOnSelect: false,
      });
    }

    if (
      status === "accepted" &&
      !deleted &&
      COMPLETABLE_ERRAND_STATUSES.includes(lifecycle)
    ) {
      items.push({
        label: "Mark as completed",
        icon: CheckCircle2,
        onClick: () => onMarkCompleted(offer),
        disabled: markCompletedEnabled === false || openingChat,
      });
    }

    return items;
  }, [
    deleted,
    editable,
    status,
    lifecycle,
    offer,
    offerId,
    errandId,
    openingChat,
    onOpen,
    onEdit,
    onWithdraw,
    onNegotiation,
    onReportIssue,
    handleChatSelect,
    onMarkCompleted,
    markCompletedEnabled,
  ]);

  const breakdown = [
    ["Items", itemTotal],
    ["Service fee", serviceFee],
    ["Delivery fee", deliveryFee],
    ["Other fees", otherFees],
  ];

  const hasNotices =
    deleted ||
    status === "accepted" ||
    Boolean(message) ||
    (status === "pending" && !deleted);

  return (
    <li className="min-w-0">
      <article
        className={cn(
          CARD,
          "group flex h-full flex-col overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--erander-border-strong)] hover:shadow-[var(--shadow-erander-card-hover)]"
        )}
      >
        <header className="p-5 pb-4 sm:p-6 sm:pb-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 flex-1 items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--erander-brand)] text-[var(--erander-action)] shadow-sm">
                <CategoryIcon size={19} aria-hidden="true" />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {reference ? (
                    <span className="inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--erander-action-soft)] px-3 py-1.5 text-[11px] font-extrabold text-[var(--erander-success-dark)]">
                      <span className="truncate">{reference}</span>
                    </span>
                  ) : null}

                  {category ? (
                    <span className="inline-flex max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--erander-surface-muted)] px-3 py-1.5 text-[11px] font-bold capitalize text-[var(--erander-text-muted)]">
                      <Tag size={10} aria-hidden="true" />
                      <span className="truncate">{categoryLabel}</span>
                    </span>
                  ) : null}
                </div>

                <h3 className="mt-2 break-words text-base font-extrabold leading-6 tracking-tight text-[var(--erander-text)] sm:text-lg">
                  {title}
                </h3>

                {submittedAt ? (
                  <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[var(--erander-text-muted)]">
                    <CalendarDays size={13} className="shrink-0" aria-hidden="true" />
                    Submitted {formatDate(submittedAt, true)}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="shrink-0">
              <ActionMenu
                open={menuOpen}
                onOpenChange={setMenuOpen}
                items={menuItems}
                align="top-right"
                placement="top"
                menuWidth={250}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Chip config={config} />

            {deleted ? (
              <Chip
                config={{
                  label: "Errand removed",
                  tone: "danger",
                  icon: XCircle,
                }}
              />
            ) : status === "accepted" && lifecycle ? (
              <Chip
                config={ERRAND_STATUS_STYLES[lifecycle]}
                title="Current errand status"
              />
            ) : null}
          </div>
        </header>

        <div className="border-t border-[var(--erander-border-soft)] px-5 py-5 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-xs font-semibold text-[var(--erander-text-muted)]">
                <Wallet size={14} aria-hidden="true" />
                Your proposed total
              </p>

              <p className="mt-1.5 break-words text-2xl font-extrabold tracking-tight tabular-nums text-[var(--erander-text)] sm:text-3xl">
                {formatMoney(total, currency)}
              </p>
            </div>

            {itemCount > 0 ? (
              <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[var(--erander-surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--erander-text-muted)]">
                <Package size={13} aria-hidden="true" />
                {itemCount} priced {itemCount === 1 ? "item" : "items"}
              </span>
            ) : null}
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-[var(--erander-border-soft)] sm:grid-cols-4">
            {breakdown.map(([label, value]) => (
              <div
                key={label}
                className="min-w-0 bg-[var(--erander-surface)] px-3 py-2.5"
              >
                <dt className="truncate text-[10px] font-semibold uppercase tracking-wide text-[var(--erander-text-subtle)]">
                  {label}
                </dt>

                <dd className="mt-1 truncate text-sm font-extrabold tabular-nums text-[var(--erander-text)]">
                  {formatMoney(value, currency)}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {hasNotices ? (
          <div className="space-y-3 border-t border-[var(--erander-border-soft)] px-5 py-5 sm:px-6">
            {deleted ? (
              <Notice tone="info" icon={Info} title="The customer removed this errand">
                {status === "pending"
                  ? "Your offer stays in your history, but the customer can no longer accept it. You can withdraw it if you don't want it listed."
                  : "This errand was removed from the customer's active errands. Your offer record and its history are preserved."}
              </Notice>
            ) : null}

            {status === "accepted" ? (
              <Notice
                tone="success"
                icon={ShieldCheck}
                title="Your offer was accepted"
              >
                {acceptedMessage(lifecycle)}
              </Notice>
            ) : null}

            {status === "pending" && !deleted ? (
              <Notice
                tone="attention"
                icon={Clock3}
                title="Waiting for the customer"
              >
                Keep your prices and availability in mind while you wait.
                {editable
                  ? " You can still edit your offer until the customer responds."
                  : ""}
              </Notice>
            ) : null}

            {message ? (
              <figure className="rounded-xl border border-[var(--erander-border)] bg-[color-mix(in_srgb,var(--erander-surface-muted)_60%,transparent)] p-4">
                <figcaption className="text-xs font-extrabold uppercase tracking-wide text-[var(--erander-text-muted)]">
                  Your message to the customer
                </figcaption>

                <p className="mt-1.5 line-clamp-4 whitespace-pre-wrap break-words text-sm leading-6 text-[var(--erander-text-muted)]">
                  {message}
                </p>
              </figure>
            ) : null}
          </div>
        ) : null}

        <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-[var(--erander-border-soft)] bg-[var(--erander-surface)] px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={() => onOpen(offer)}
            disabled={!offerId}
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-extrabold text-[var(--erander-brand)] transition hover:text-[var(--erander-success-dark)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            View details
            <ChevronRight
              size={15}
              className="transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>

          <div className="flex items-center gap-2">
            {editable ? (
              <button
                type="button"
                onClick={() => onEdit(offer)}
                className={BTN_GHOST}
              >
                <Pencil size={14} aria-hidden="true" />
                Edit
              </button>
            ) : null}

            {canWithdraw(offer) ? (
              <button
                type="button"
                onClick={() => onWithdraw(offer)}
                className={BTN_GHOST}
              >
                <X size={15} aria-hidden="true" />
                Withdraw
              </button>
            ) : null}
          </div>
        </footer>
      </article>
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/*                               WITHDRAW MODAL                               */
/* -------------------------------------------------------------------------- */

function WithdrawModal({ offer, busy, onClose, onConfirm }) {
  const deleted = offer ? isErrandDeleted(offer) : false;

  return (
    <Modal
      isOpen={Boolean(offer)}
      onClose={onClose}
      dismissible={!busy}
      loading={busy}
      icon={XCircle}
      tone="danger"
      title="Withdraw this offer?"
      subtitle="Offer"
      size="sm"
      position="bottom"
      resizable={false}
      footer={
        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className={BTN_GHOST}
          >
            Keep offer
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={BTN_DANGER}
          >
            {busy ? (
              <>
                <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                Withdrawing
              </>
            ) : (
              <>
                <XCircle size={15} aria-hidden="true" />
                Withdraw offer
              </>
            )}
          </button>
        </div>
      }
    >
      {offer ? (
        <div className="space-y-4 pb-1">
          <p className="text-sm leading-6 text-[var(--erander-text-muted)]">
            You're about to withdraw your offer for{" "}
            <strong className="font-extrabold text-[var(--erander-text)]">
              {getErrandTitle(offer)}
            </strong>
            . It will remain in your history, marked as withdrawn.
          </p>

          {deleted ? (
            <Notice tone="info" icon={Info} title="The customer already removed this errand">
              Your pending offer can no longer be accepted.
            </Notice>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    PAGE                                    */
/* -------------------------------------------------------------------------- */

export default function MyOffersPage({ onMarkCompleted }) {
  const navigate = useNavigate();
  const { openChat } = useChat();
  const { user } = useAuth();

  const [offers, setOffers] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("newest");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [withdrawTarget, setWithdrawTarget] = useState(null);
  const [negotiationTarget, setNegotiationTarget] = useState(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const [supportContext, setSupportContext] = useState(null);
  const [openingChatOfferId, setOpeningChatOfferId] = useState(null);

  const defaultCurrency = user?.preferred_currency || FALLBACK_CURRENCY;

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const loadOffers = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);

      if (!silent) setError("");

      try {
        const filters = { page, limit: PAGE_SIZE };

        if (search) filters.search = search;
        if (statusFilter !== "all") filters.status = statusFilter;

        const result = await getMyErandOffers(filters);
        const normalized = normalizeOffersResponse(result);

        setOffers(normalized.offers);
        setPagination(normalized.pagination);
        setError("");
      } catch (requestError) {
        const message =
          requestError?.message ||
          "We could not load your offers. Please try again.";

        setError(message);

        if (silent) toast.error(message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [page, search, statusFilter]
  );

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  const multiplePages = pagination.totalPages > 1;

  const counts = useMemo(() => {
    const byStatus = offers.reduce((acc, offer) => {
      const status = normalizeStatus(offer.status) || "pending";
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {});

    const closed = ["rejected", "withdrawn", "expired", "superseded"].reduce(
      (sum, status) => sum + (byStatus[status] || 0),
      0
    );

    return {
      byStatus,
      total: pagination.total,
      pending: byStatus.pending || 0,
      accepted: byStatus.accepted || 0,
      closed,
    };
  }, [offers, pagination.total]);

  const sortedOffers = useMemo(() => {
    const list = [...offers];

    list.sort((a, b) => {
      switch (sortOrder) {
        case "oldest":
          return (
            new Date(getCreatedAt(a) || 0).getTime() -
            new Date(getCreatedAt(b) || 0).getTime()
          );

        case "total_high":
          return getProposedTotal(b) - getProposedTotal(a);

        case "total_low":
          return getProposedTotal(a) - getProposedTotal(b);

        default:
          return (
            new Date(getCreatedAt(b) || 0).getTime() -
            new Date(getCreatedAt(a) || 0).getTime()
          );
      }
    });

    return list;
  }, [offers, sortOrder]);

  const handleWithdraw = async () => {
    if (!withdrawTarget || withdrawing) return;

    const offerId = getOfferId(withdrawTarget);

    if (!offerId) {
      toast.error("We could not identify this offer.");
      return;
    }

    setWithdrawing(true);

    try {
      await withdrawErandOffer(offerId);
      toast.success("Your offer has been withdrawn.");
      setWithdrawTarget(null);
      await loadOffers({ silent: true });
    } catch (requestError) {
      toast.error(
        requestError?.message ||
          "We could not withdraw this offer. Please try again."
      );
    } finally {
      setWithdrawing(false);
    }
  };

  /**
   * Navigate the erander to the offer edit page. The route is expected to
   * load the existing offer, pre-fill the amount/message fields, and submit
   * a PATCH to the existing offer. If the route doesn't exist yet, fall back
   * to the offer detail page so the erander isn't stuck.
   */
  const handleEditOffer = (offer) => {
    const offerId = getOfferId(offer);

    if (!offerId) {
      toast.error("We could not identify this offer. Please refresh and try again.");
      return;
    }

    if (!canEditOffer(offer)) {
      toast.error("This offer can no longer be edited.");
      return;
    }

    navigate(`/dashboard/my-offers/${encodeURIComponent(offerId)}/edit`);
  };

  const handleReportIssue = (offer) => {
    const errand = getErrandFromOffer(offer);
    const errandId = getErrandId(offer);

    setSupportContext({
      errandId,
      errand: Object.keys(errand).length
        ? errand
        : {
            id: errandId,
            title: getErrandTitle(offer),
            reference_code: getErrandReference(offer),
            status: getErrandLifecycleStatus(offer) || "unknown",
          },
    });
  };

  const handleChatCustomer = async (offer) => {
    const errandId = getErrandId(offer);
    const offerId = getOfferId(offer);

    if (!errandId) {
      toast.error("We couldn't identify the errand for this offer.");
      return;
    }

    const eranderId = user?.id;

    if (!eranderId) {
      toast.error("We couldn't identify your account. Please sign in again.");
      return;
    }

    if (typeof openChat !== "function") {
      toast.error("Chat is not available right now.");
      return;
    }

    if (openingChatOfferId === offerId) return;

    setOpeningChatOfferId(offerId);

    try {
      await openChat({ errandId, eranderId });
    } finally {
      setOpeningChatOfferId(null);
    }
  };

  const handleMarkCompleted = async (offer) => {
    if (typeof onMarkCompleted === "function") {
      try {
        await onMarkCompleted(offer);
        toast.success("Your completion has been submitted for customer review.");
        await loadOffers({ silent: true });
      } catch (requestError) {
        toast.error(
          requestError?.message ||
            "We could not submit completion. Please try again."
        );
      }

      return;
    }

    const offerId = getOfferId(offer);

    if (offerId) {
      toast.info("Open the offer details page to submit your completion for review.");
      navigate(`/dashboard/my-offers/${encodeURIComponent(offerId)}`);
    } else {
      toast.info("Completion submission is not connected on this page yet.");
    }
  };

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setStatusFilter("all");
    setPage(1);
  };

  const goToOfferDetails = (offer) => {
    const offerId = getOfferId(offer);

    if (!offerId) {
      toast.error("We could not identify this offer. Please refresh your offers and try again.");
      return;
    }

    navigate(`/dashboard/my-offers/${encodeURIComponent(offerId)}`);
  };

  const goToAvailableErrands = () => navigate("/dashboard/available-errands");

  const hasFilters = Boolean(search || statusFilter !== "all");
  const showEmptyState = !loading && !error && offers.length === 0;

  const tabs = [
    { value: "all", label: "All", count: counts.total },
    { value: "pending", label: "Pending", count: counts.pending },
    { value: "accepted", label: "Accepted", count: counts.accepted },
    {
      value: "rejected",
      label: "Not selected",
      count: counts.byStatus.rejected || 0,
    },
    {
      value: "withdrawn",
      label: "Withdrawn",
      count: counts.byStatus.withdrawn || 0,
    },
    {
      value: "expired",
      label: "Expired",
      count: counts.byStatus.expired || 0,
    },
    {
      value: "superseded",
      label: "Superseded",
      count: counts.byStatus.superseded || 0,
    },
  ];

  const stats = [
    { label: "Total offers", value: counts.total },
    { label: "Awaiting response", value: counts.pending },
    { label: "Accepted", value: counts.accepted },
    { label: "Closed", value: counts.closed },
  ];

  if (loading) {
    return (
      <PersonalShell title="My Offers">
        <main className="mx-auto w-full max-w-[var(--container-erander)] space-y-5 px-0 pb-5 sm:px-2 lg:px-4 lg:pb-8">
          <PageSkeleton />
        </main>
      </PersonalShell>
    );
  }

  return (
    <PersonalShell title="My Offers">
      <main className="mx-auto w-full max-w-[var(--container-erander)] space-y-5 px-0 pb-5 sm:px-4 lg:px-4 lg:pb-8">
        {/* HERO */}
        <motion.header
          {...sectionReveal(0)}
          className="relative isolate overflow-hidden rounded-[1.5rem] border border-[color:color-mix(in_srgb,var(--erander-white)_10%,transparent)] bg-[image:var(--erander-gradient-hero)] p-5 shadow-[var(--shadow-erander-card)] sm:p-7 lg:p-8"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full border border-surface-white/[0.08]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-4 -top-12 h-52 w-52 rounded-full border border-surface-white/[0.08]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 right-1/4 h-64 w-64 rounded-full bg-[var(--erander-action)]/[0.06] blur-3xl"
          />

          <div className="relative">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[var(--erander-action)] shadow-erander-card" />
                <p className={`${EYEBROW} text-[color:color-mix(in_srgb,var(--erander-text-inverse)_65%,transparent)]`}>
                  Erander workspace
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadOffers({ silent: true })}
                  disabled={refreshing}
                  aria-busy={refreshing}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-[color:color-mix(in_srgb,var(--erander-white)_15%,transparent)] bg-surface-white/[0.07] px-4 py-2.5 text-sm font-bold text-content-inverse transition hover:bg-surface-white/[0.13] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {refreshing ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <RefreshCw size={16} />
                  )}
                  <span className="hidden sm:inline">Refresh</span>
                </button>

                <button
                  type="button"
                  onClick={goToAvailableErrands}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-[var(--erander-action)] px-4 py-2.5 text-sm font-extrabold text-[var(--erander-action-foreground)] shadow-sm transition hover:bg-[var(--erander-action-hover)] active:scale-[0.98]"
                >
                  <Search size={16} />
                  <span className="hidden sm:inline">Find errands</span>
                  <span className="sm:hidden">Browse</span>
                </button>
              </div>
            </div>

            <div className="mt-7 max-w-2xl">
              <p className="mb-2 text-xs font-extrabold uppercase tracking-[0.16em] text-[var(--erander-action)]">
                Your activity at a glance
              </p>

              <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-content-inverse sm:text-4xl">
                My offers
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-6 text-[color:color-mix(in_srgb,var(--erander-text-inverse)_70%,transparent)] sm:text-[15px]">
                Keep track of the errands you've made offers on, monitor customer
                responses, and manage your submissions.
              </p>
            </div>

            <dl className="relative mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {stats.map((stat, index) => (
                <Stat key={stat.label} {...stat} index={index} />
              ))}
            </dl>
          </div>
        </motion.header>

        {/* GUIDANCE RAIL */}
        <motion.div {...sectionReveal(1)}>
          <section
            aria-label="Guidance"
            className="overflow-hidden rounded-2xl border border-[var(--erander-warning-border)] bg-surface-white shadow-[var(--shadow-erander-card)]"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--erander-warning-border)] bg-[var(--erander-warning-soft)] px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-white text-[var(--erander-warning)] shadow-sm">
                  <HandCoins size={18} aria-hidden="true" />
                </span>

                <div className="min-w-0">
                  <h2 className="text-sm font-extrabold tracking-tight text-[var(--erander-warning-text)]">
                    Keep your offers transparent
                  </h2>
                  <p className="mt-0.5 text-xs text-[color-mix(in_srgb,var(--erander-warning-text)_80%,transparent)]">
                    Item prices and fees should reflect what you intend to charge.
                  </p>
                </div>
              </div>
            </div>

            <div className="px-5 py-4 text-sm leading-6 text-[var(--erander-text-muted)]">
              Changes to an errand's scope or cost should go through ERANDER's agreed
              workflow. Offers stay in your history even when a customer removes an errand.
            </div>
          </section>
        </motion.div>

        {/* SEARCH + FILTERS */}
        <motion.section
          {...sectionReveal(1)}
          aria-label="Search and filters"
          className={cn(CARD, "overflow-hidden")}
        >
          <div className="p-4 sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full lg:max-w-md">
                <label htmlFor="offer-search" className="sr-only">
                  Search offers
                </label>

                <Search
                  size={17}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--erander-text-subtle)]"
                  aria-hidden="true"
                />

                <input
                  id="offer-search"
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search by errand title or reference…"
                  className="h-[48px] w-full rounded-full border border-[var(--erander-border)] bg-[var(--erander-surface-muted)] pl-11 pr-11 text-sm text-[var(--erander-text)] outline-none transition placeholder:text-[var(--erander-text-subtle)] focus:border-[var(--erander-action)] focus:bg-surface-white focus:shadow-[var(--ring-action)]"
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
                  id="offer-sort"
                  aria-label="Sort offers"
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value)}
                  options={SORT_OPTIONS}
                  className="w-full sm:min-w-[160px]"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-[var(--erander-border-soft)] px-2 sm:flex-row sm:items-end sm:justify-between sm:px-3">
            <StatusTabs
              value={statusFilter}
              onChange={(value) => {
                setStatusFilter(value);
                setPage(1);
              }}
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
                  : `${pagination.total} ${pagination.total === 1 ? "offer" : "offers"}`}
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

        {/* OFFERS WORKSPACE */}
        <motion.section {...sectionReveal(2)} aria-label="Your offers">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold tracking-tight text-[var(--erander-text)] sm:text-xl">
                  Your submissions
                </h2>

                {!error && offers.length > 0 && (
                  <span className="rounded-full bg-[var(--erander-action-soft)] px-2.5 py-1 text-[10px] font-extrabold tabular-nums text-[var(--erander-success-dark)]">
                    {pagination.total}
                  </span>
                )}
              </div>

              <p className="mt-1 text-sm leading-6 text-[var(--erander-text-muted)]">
                Review your proposed prices and each offer's progress.
              </p>
            </div>

            {!error && !showEmptyState && offers.length > 0 && (
              <span className="text-xs font-semibold text-[var(--erander-text-muted)]">
                Showing {offers.length} of {pagination.total}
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
                    <Info size={18} aria-hidden="true" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold text-[var(--erander-danger-text)]">
                      We couldn't load your offers
                    </p>

                    <p className="mt-1 break-words text-sm leading-6 text-[var(--erander-danger-text)]">
                      {error}
                    </p>

                    <button
                      type="button"
                      onClick={() => loadOffers()}
                      className={`${BTN_GHOST} mt-4`}
                    >
                      <RefreshCw size={15} aria-hidden="true" />
                      Try again
                    </button>
                  </div>
                </div>
              </motion.div>
            ) : showEmptyState ? (
              <motion.div key="empty" {...sectionReveal(0)}>
                <EmptyState
                  hasFilters={hasFilters}
                  onReset={clearFilters}
                  onBrowse={goToAvailableErrands}
                />
              </motion.div>
            ) : (
              <motion.div key="offers" {...sectionReveal(0)}>
                <ul className="space-y-4">
                  {sortedOffers.map((offer, index) => {
                    const offerId = getOfferId(offer);

                    return (
                      <OfferCard
                        key={offerId || index}
                        offer={offer}
                        onOpen={goToOfferDetails}
                        onEdit={handleEditOffer}
                        onWithdraw={setWithdrawTarget}
                        onNegotiation={setNegotiationTarget}
                        onReportIssue={handleReportIssue}
                        onChatCustomer={handleChatCustomer}
                        onMarkCompleted={handleMarkCompleted}
                        markCompletedEnabled={Boolean(onMarkCompleted)}
                        openingChat={
                          Boolean(offerId) && openingChatOfferId === offerId
                        }
                        fallbackCurrency={defaultCurrency}
                      />
                    );
                  })}
                </ul>

                {multiplePages && (
                  <nav
                    aria-label="Offers pagination"
                    className="mt-6 flex flex-col gap-3 border-t border-[var(--erander-border)] pt-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <p className="text-sm text-[var(--erander-text-muted)]">
                      Page{" "}
                      <span className="font-extrabold text-[var(--erander-text)]">
                        {page}
                      </span>{" "}
                      of{" "}
                      <span className="font-extrabold text-[var(--erander-text)]">
                        {pagination.totalPages}
                      </span>
                    </p>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPage((current) => Math.max(1, current - 1))}
                        disabled={page <= 1}
                        className={BTN_GHOST}
                      >
                        <ArrowLeft size={14} aria-hidden="true" />
                        Previous
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setPage((current) =>
                            Math.min(pagination.totalPages, current + 1)
                          )
                        }
                        disabled={page >= pagination.totalPages}
                        className={BTN_NAVY}
                      >
                        Next
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </nav>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.section>
      </main>

      <NegotiationHistoryModal
        offer={negotiationTarget}
        currency={
          negotiationTarget
            ? getCurrency(negotiationTarget, defaultCurrency)
            : defaultCurrency
        }
        viewerRole="erander"
        onClose={() => setNegotiationTarget(null)}
      />

      <WithdrawModal
        offer={withdrawTarget}
        busy={withdrawing}
        onClose={() => setWithdrawTarget(null)}
        onConfirm={handleWithdraw}
      />

      <CreateSupportTicket
        open={Boolean(supportContext)}
        onClose={() => setSupportContext(null)}
        errand={supportContext?.errand}
        errandId={supportContext?.errandId}
      />
    </PersonalShell>
  );
}
