import { useCallback, useEffect, useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  ClipboardList,
  Clock3,
  Copy,
  Eye,
  Handshake,
  Flag,
  Inbox,
  Info,
  LayoutGrid,
  Rows3,
  Table2,
  Loader2,
  Lock,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Tag,
  Trash2,
  Truck,
  Wallet,
  X,
  XCircle,
} from "lucide-react";

import { WorkspacePage, PageHeader, HeroStat } from "@/components/ui";
import { useWorkspace, useWorkspacePlugins } from "@/workspaces/WorkspaceContext";
import { NegotiationHistoryModal, pickNegotiationOffers } from "@/features/negotiation";
import ErrandsTableView from "./ErrandsTableView";
import ViewSwitch from "@/components/data-table/ViewSwitch";
import ActionMenu from "@/components/ActionMenu";
import FundErrandModal from "@/components/FundErrandModal";
import { getErrandFundingSummary, initializePayment } from "@/services/payments/paymentsApi";
import Modal from "@/components/Modal";
import Select from "@/components/Select";
import CreateSupportTicket from "@/pages/support/CreateSupportTicket";
import { ENDED_STATUSES, getEditLockReason } from "@/features/errands/shared/errandEditRules";

/* -------------------------------------------------------------------------- */
/*                                  CONSTANTS                                 */
/* -------------------------------------------------------------------------- */

const PAGE_SIZE = 9;
const VIEW_STORAGE_KEY = "erander.workspace.customer-errands.view";
const EASE = [0.22, 1, 0.36, 1];

const FILTERS = [
  { label: "All", value: "all" },
  { label: "Open", value: "open" },
  { label: "Awaiting funding", value: "awaiting_funding" },
  { label: "In progress", value: "in_progress" },
  { label: "Completed", value: "completed" },
  { label: "Cancelled", value: "cancelled" },
  { label: "Disputed", value: "disputed" },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "budget_high", label: "Highest budget" },
  { value: "budget_low", label: "Lowest budget" },
];

const CATEGORY_FILTERS = [
  { value: "all", label: "All categories" },
  { value: "shopping", label: "Shopping and groceries" },
  { value: "delivery", label: "Item pickup and delivery" },
  { value: "confidential", label: "Confidential documents" },
  { value: "home_help", label: "Home and everyday tasks" },
  { value: "business_support", label: "Business errands" },
  { value: "pickup", label: "Legacy pickup" },
  { value: "personal_assistance", label: "Personal assistance (legacy)" },
  { value: "other", label: "Other errands" },
];


const STAGES = ["Posted", "Matched", "Funded", "Underway", "Done"];

const STATUS_META = {
  draft: { label: "Draft", icon: ClipboardList, tone: "neutral" },
  open: { label: "Open", icon: CircleDot, tone: "success" },
  offer_selected: { label: "Offer selected", icon: CheckCircle2, tone: "info" },
  assigned: { label: "Erander assigned", icon: CheckCircle2, tone: "info" },
  awaiting_funding: { label: "Awaiting funding", icon: Clock3, tone: "attention" },
  funded: { label: "Funded", icon: Wallet, tone: "success" },
  in_progress: { label: "In progress", icon: Truck, tone: "info" },
  completion_submitted: { label: "Awaiting review", icon: Clock3, tone: "attention" },
  completed: { label: "Completed", icon: CheckCircle2, tone: "success" },
  cancelled: { label: "Cancelled", icon: XCircle, tone: "neutral" },
  disputed: { label: "Disputed", icon: ShieldAlert, tone: "danger" },
  expired: { label: "Expired", icon: Clock3, tone: "neutral" },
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
};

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
  attention: "border border-[var(--erander-warning-border)] bg-[var(--erander-warning-soft)] text-[var(--erander-warning-text)]",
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

function getStatus(e) {
  return String(e?.status || "").toLowerCase().trim();
}
function getId(e) {
  return e?.id || e?.erand_id || null;
}
function getTitle(e) {
  return e?.title || "Untitled errand";
}
function getReference(e) {
  return e?.reference_code || e?.reference || "Reference pending";
}
function getDate(e) {
  return e?.created_at || e?.createdAt || e?.scheduled_for || null;
}
function getBudget(e) {
  const raw = e?.estimated_total;
  if (raw === null || raw === undefined || raw === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function formatCurrency(amount, currency = "USD") {
  const value = Number(amount);
  if (amount == null || !Number.isFinite(value)) return "Not set";
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString("en-NG")}`;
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

function getCategory(e) {
  return (
    CATEGORY_LABELS[e?.category] ||
    e?.category?.replaceAll("_", " ") ||
    "General errand"
  );
}

function getStatusMeta(status) {
  return (
    STATUS_META[status] || {
      label: String(status || "Unknown")
        .replaceAll("_", " ")
        .replace(/\b\w/g, (c) => c.toUpperCase()),
      icon: CircleDot,
      tone: "neutral",
    }
  );
}

function getOfferCount(e) {
  const values = [
    e?.offers_count, e?.offersCount, e?.offer_count, e?.offerCount,
    e?.total_offers, e?.totalOffers, e?.proposals_count, e?.proposalsCount,
  ];
  for (const value of values) {
    if (value == null) continue;
    const count = Number(value);
    if (Number.isFinite(count) && count >= 0) return Math.floor(count);
  }
  if (Array.isArray(e?.offers)) return e.offers.length;
  if (Array.isArray(e?.proposals)) return e.proposals.length;
  return 0;
}

function getAttention(e) {
  switch (getStatus(e)) {
    case "awaiting_funding":
      return { message: "Fund so your erander can start.", action: "Fund" };
    case "completion_submitted":
      return { message: "Work submitted for review.", action: "Review" };
    case "disputed":
      return { message: "Dispute is open.", action: "View" };
    default:
      return null;
  }
}

function getStageIndex(status) {
  if (status === "completed") return 4;
  if (["in_progress", "completion_submitted"].includes(status)) return 3;
  if (["funded", "disputed"].includes(status)) return 2;
  if (["offer_selected", "assigned", "awaiting_funding"].includes(status)) return 1;
  return 0;
}

async function copyErrandId(errand) {
  const reference = getReference(errand);
  if (!reference || reference === "Reference pending") {
    toast.error("This errand doesn't have a reference ID yet.");
    return;
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(reference);
    } else {
      throw new Error("Clipboard API unavailable");
    }
    toast.success("Errand ID copied.");
  } catch {
    let textarea;
    try {
      textarea = document.createElement("textarea");
      textarea.value = reference;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      textarea.setSelectionRange(0, textarea.value.length);
      if (!document.execCommand("copy")) throw new Error("Copy failed");
      toast.success("Errand ID copied.");
    } catch {
      toast.error("Unable to copy errand ID.");
    } finally {
      if (textarea?.parentNode) textarea.parentNode.removeChild(textarea);
    }
  }
}

/* -------------------------------------------------------------------------- */
/*                         LOADING — REFINED, LIGHTER                         */
/* -------------------------------------------------------------------------- */

function Pulse({ className = "", rounded = "rounded-lg", dark = false }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse",
        dark ? "bg-[var(--erander-inverse-16)]" : "bg-[var(--erander-surface-muted)]",
        rounded,
        className
      )}
    />
  );
}

function ErrandCardSkeleton() {
  return (
    <div className={cn(CARD, "overflow-hidden")} aria-hidden="true">
      <div className="p-5 pb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <Pulse className="h-11 w-11 shrink-0" rounded="rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex gap-2">
                <Pulse className="h-5 w-20" rounded="rounded-full" />
                <Pulse className="h-5 w-24" rounded="rounded-full" />
              </div>
              <Pulse className="h-4 w-3/4 max-w-sm" />
              <Pulse className="h-3 w-28" />
            </div>
          </div>
          <Pulse className="h-8 w-8 shrink-0" rounded="rounded-lg" />
        </div>
        <div className="mt-4 flex gap-2">
          <Pulse className="h-6 w-24" rounded="rounded-full" />
          <Pulse className="h-6 w-20" rounded="rounded-full" />
        </div>
      </div>

      <div className="border-t border-[var(--erander-border-soft)] px-5 py-4">
        <Pulse className="h-3 w-24" />
        <Pulse className="mt-2 h-7 w-36" rounded="rounded-md" />
        <Pulse className="mt-4 h-1 w-full" rounded="rounded-full" />
      </div>

      <div className="flex items-center justify-between border-t border-[var(--erander-border-soft)] bg-[var(--erander-surface)] px-5 py-3.5">
        <Pulse className="h-3.5 w-24" />
        <Pulse className="h-7 w-16" rounded="rounded-full" />
      </div>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div
      className="space-y-5"
      role="status"
      aria-label="Loading your errands"
    >
      <span className="sr-only">Loading your errands…</span>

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
              className="rounded-2xl border border-[var(--erander-inverse-10)] bg-surface-white/[0.06] p-3"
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
            <Pulse key={i} className="h-8 w-16 shrink-0" rounded="rounded-full" />
          ))}
        </div>
      </section>

      <section aria-hidden="true">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div className="space-y-2">
            <Pulse className="h-5 w-32" />
            <Pulse className="h-3 w-56 max-w-full" />
          </div>
          <Pulse className="h-8 w-24" rounded="rounded-full" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <ErrandCardSkeleton key={i} />
          ))}
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                SMALL PIECES                                */
/* -------------------------------------------------------------------------- */

function Chip({ config, title }) {
  const Icon = config.icon;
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
  const icons = [ClipboardList, CircleDot, Truck, CheckCircle2];
  const Icon = icons[index] || ClipboardList;
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-[var(--erander-inverse-10)] bg-surface-white/[0.06] p-3.5 sm:p-4">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--erander-inverse-10)] text-[var(--erander-action)]">
        <Icon size={17} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="truncate text-[11px] font-semibold text-[var(--erander-inverse-70)]">{label}</dt>
        <dd className="mt-0.5 truncate text-xl font-extrabold tabular-nums text-content-inverse sm:text-2xl">
          {value}
        </dd>
      </div>
    </div>
  );
}

function StatusChip({ status }) {
  return <Chip config={getStatusMeta(status)} />;
}

function StageRail({ status }) {
  const ended = ENDED_STATUSES.includes(status);
  const index = getStageIndex(status);
  const fill =
    status === "disputed"
      ? "bg-[var(--erander-danger)]"
      : ended
        ? "bg-[var(--erander-border-strong)]"
        : "bg-[var(--erander-action)]";

  return (
    <div className="w-full">
      <div
        className="flex items-center gap-1"
        role="img"
        aria-label={
          ended ? "Ended before completion" : `Stage ${index + 1} of 5: ${STAGES[index]}`
        }
      >
        {STAGES.map((_, i) => (
          <span
            key={i}
            className={cn(
              "h-1 flex-1 rounded-full transition-colors",
              !ended && i <= index ? fill : "bg-[var(--erander-surface-muted)]"
            )}
          />
        ))}
      </div>
      <p className="mt-1.5 text-[10px] font-extrabold uppercase tracking-wide text-[var(--erander-text-subtle)]">
        {ended ? "Ended" : STAGES[index]}
      </p>
    </div>
  );
}

function OffersChip({ count, onClick, title }) {
  const active = count > 0;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={active ? `View ${count} offers for ${title}` : `View offers for ${title}`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold transition",
        active
          ? "border border-[var(--erander-info-border)] bg-[var(--erander-info-soft)] text-[var(--erander-info-text)] hover:brightness-[0.98]"
          : "border border-[var(--erander-border)] bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)] hover:bg-surface-white"
      )}
    >
      <Inbox size={11} aria-hidden="true" />
      {active ? `${count} ${count === 1 ? "offer" : "offers"}` : "No offers"}
      <ChevronRight size={10} aria-hidden="true" />
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*                                STATUS TABS                                 */
/* -------------------------------------------------------------------------- */

function StatusTabs({ value, onChange, tabs }) {
  return (
    <div
      role="tablist"
      aria-label="Filter errands by status"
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
                layoutId="my-errands-active-tab"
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
/*                             ATTENTION RAIL                                 */
/* -------------------------------------------------------------------------- */

function AttentionRail({ errands, onView, onFund }) {
  const items = errands
    .map((errand) => ({ errand, attention: getAttention(errand) }))
    .filter((item) => item.attention);

  if (!items.length) return null;

  return (
    <section
      aria-label="Errands that need your attention"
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
              Needs your attention
            </h2>
            <p className="mt-0.5 text-xs text-[color-mix(in_srgb,var(--erander-warning-text)_80%,transparent)]">
              {items.length} {items.length === 1 ? "errand needs" : "errands need"} a next step
            </p>
          </div>
        </div>
        <span className="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full bg-surface-white px-2 text-xs font-extrabold tabular-nums text-[var(--erander-warning-text)] ring-1 ring-[var(--erander-warning-border)]">
          {items.length}
        </span>
      </div>

      <ul className="divide-y divide-[var(--erander-warning-border)]">
        {items.slice(0, 3).map(({ errand, attention }) => (
          <li key={getId(errand) || errand.reference_code}>
            <button
              type="button"
              onClick={() => (getStatus(errand) === "awaiting_funding" ? onFund(errand) : onView(getId(errand)))}
              className="group flex w-full items-center gap-3 px-5 py-4 text-left transition hover:bg-[color-mix(in_srgb,var(--erander-warning-soft)_50%,transparent)]"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-[var(--erander-text)]">
                  {getTitle(errand)}
                </p>
                <p className="mt-0.5 truncate text-xs text-[var(--erander-text-muted)]">
                  {attention.message}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--erander-brand)] px-3.5 py-2 text-[11px] font-extrabold text-content-inverse transition group-hover:bg-[var(--erander-brand-deep)]">
                {attention.action}
                <ArrowRight
                  size={12}
                  aria-hidden="true"
                  className="transition-transform group-hover:translate-x-0.5"
                />
              </span>
            </button>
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
/*                                MENU BUILDER                                */
/* -------------------------------------------------------------------------- */

function buildMenuItems({
  errand,
  busy,           // { id, action } | null
  permissions,
  extraItems = [],
  onView,
  onViewOffers,
  onViewNegotiation,
  onFund,
  onEdit,
  onReport,
  onClose,
  onDelete,
  onDuplicate,
}) {
  const id = getId(errand);
  const status = getStatus(errand);
  const locked = Boolean(getEditLockReason(errand));
  const offerCount = getOfferCount(errand);
  const showOffers = offerCount > 0 || status === "open";
  const reasons = permissions?.reasons || {};
  const closable =
    status === "open" &&
    Boolean(id) &&
    !errand.accepted_offer_id &&
    !errand.assigned_erander_id;
  const hasNegotiation = offerCount > 0 || Boolean(errand.accepted_offer_id);

  // Per-item busy check — only the item whose action is currently running
  // will get `loading: true` and a disabled state.
  const isBusy = (action) =>
    Boolean(id) && busy && String(busy.id) === String(id) && busy.action === action;

  // Any busy action on this errand blocks other menu actions that would
  // conflict with it, but doesn't visually spin them.
  const anyBusy = Boolean(id) && busy && String(busy.id) === String(id);

  return [
    { id: "view", label: "View details", icon: Eye, disabled: !id, onClick: () => onView(id) },
    {
      id: "offers",
      label: offerCount ? `View ${offerCount} offers` : "View offers",
      icon: Inbox,
      disabled: !id,
      hidden: !showOffers || !id,
      onClick: () => onViewOffers(errand),
    },
    {
      id: "negotiation",
      label: "Negotiation history",
      icon: Handshake,
      disabled: !id || anyBusy,
      loading: isBusy("negotiation"),
      closeOnSelect: true,
      hidden: !hasNegotiation || !id,
      onClick: () => onViewNegotiation(errand),
    },
    {
      id: "fund",
      label: "Fund errand",
      icon: Wallet,
      disabled: !id || anyBusy,
      hidden: status !== "awaiting_funding" || !id,
      onClick: () => onFund(errand),
    },
    {
      id: "duplicate",
      label: "Duplicate errand",
      icon: Copy,
      disabled: !id || anyBusy,
      loading: isBusy("duplicate"),
      closeOnSelect: true,
      hidden: !id || !permissions?.canCreate,
      onClick: () => onDuplicate(errand),
    },
    ...extraItems,
    {
      id: "edit",
      label: "Edit errand",
      icon: Pencil,
      disabled: locked || !id || !permissions?.canEdit,
      hidden: locked || !id,
      onClick: () => onEdit(errand),
    },
    { id: "report", label: "Report an issue", icon: Flag, disabled: !id, onClick: () => onReport(id) },
    { id: "divider", divider: true },
    ...(status === "open" && id
      ? [{
          id: "close",
          label: "Close request",
          icon: XCircle,
          danger: true,
          disabled: !closable || !permissions?.canClose || anyBusy,
          loading: isBusy("close"),
          onClick: () => onClose(errand),
        }]
      : []),
    {
      id: "delete",
      label: "Remove errand",
      icon: Trash2,
      danger: true,
      disabled: locked || !id || !permissions?.canDelete || anyBusy,
      hidden: locked || !id,
      loading: isBusy("delete"),
      onClick: () => onDelete(errand),
    },
  ];
}

function BudgetValue({ errand }) {
  const accepted = errand?.accepted_offer?.proposed_total;
  const approved = Boolean(getEditLockReason(errand)) && accepted != null;

  if (approved) {
    return (
      <div className="leading-tight">
        <p className="text-sm font-extrabold tabular-nums text-[var(--erander-success-dark)]">
          {formatCurrency(accepted, errand.accepted_offer.currency_code || errand.currency_code || "USD")}
        </p>
        <p className="mt-0.5 text-[11px] tabular-nums text-[var(--erander-text-subtle)] line-through">
          {formatCurrency(getBudget(errand), errand.currency_code || "USD")}
        </p>
      </div>
    );
  }

  return (
    <p className="text-sm font-extrabold tabular-nums text-[var(--erander-text)]">
      {formatCurrency(getBudget(errand), errand.currency_code || "USD")}
    </p>
  );
}

/* -------------------------------------------------------------------------- */
/*                              EMPTY STATE                                   */
/* -------------------------------------------------------------------------- */

function EmptyState({ hasFilters, onClear, onCreate }) {
  return (
    <div
      className={cn(
        CARD,
        "border-dashed border-[var(--erander-border-strong)] px-6 py-16 text-center"
      )}
    >
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]">
        <Package size={26} aria-hidden="true" />
      </span>
      <h3 className="mt-5 text-lg font-extrabold tracking-tight text-[var(--erander-text)]">
        {hasFilters ? "No matching errands" : "Your errand workspace is ready"}
      </h3>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[var(--erander-text-muted)]">
        {hasFilters
          ? "We couldn't find any errands matching your filters. Try adjusting your search or status."
          : "Post your first errand and connect with a trusted erander. Your requests, their stages, and next steps will all appear here."}
      </p>
      <button
        type="button"
        onClick={hasFilters ? onClear : onCreate}
        className={`${hasFilters ? BTN_GHOST : BTN_GREEN} mt-6`}
      >
        {hasFilters ? (
          <><X size={15} aria-hidden="true" />Clear filters</>
        ) : (
          <><Plus size={15} aria-hidden="true" />Post an errand</>
        )}
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                ERRAND CARD                                 */
/* -------------------------------------------------------------------------- */

function ErrandCard({ errand, onView, onViewOffers, onFund, getMenuItems }) {
  const id = getId(errand);
  const status = getStatus(errand);
  const lockReason = getEditLockReason(errand);
  const locked = Boolean(lockReason);
  const offerCount = getOfferCount(errand);
  const showOffers = offerCount > 0 || status === "open";
  const reference = getReference(errand);
  const title = getTitle(errand);
  const acceptedTotal = errand?.accepted_offer?.proposed_total;
  const approved = locked && acceptedTotal != null;

  const menuItems = getMenuItems(errand);

  const CategoryIcon =
    errand?.category === "delivery" ||
    errand?.category === "confidential" ||
    errand?.category === "pickup"
      ? Truck
      : errand?.category === "business_support"
        ? BriefcaseBusiness
        : Package;

  return (
    <li className="min-w-0">
      <article
        className={cn(
          CARD,
          "group flex h-full flex-col overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--erander-border-strong)] hover:shadow-[var(--shadow-erander-card-hover)]"
        )}
      >
        <header className="p-5 pb-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 flex-1 items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--erander-brand)] text-[var(--erander-action)] shadow-sm">
                <CategoryIcon size={19} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyErrandId(errand)}
                    title="Copy errand ID"
                    className="inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--erander-action-soft)] px-3 py-1.5 text-[11px] font-extrabold text-[var(--erander-success-dark)] transition hover:brightness-[0.98]"
                  >
                    <span className="truncate">{reference}</span>
                    <Copy size={11} className="shrink-0" aria-hidden="true" />
                  </button>
                  <span className="inline-flex max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--erander-surface-muted)] px-3 py-1.5 text-[11px] font-bold capitalize text-[var(--erander-text-muted)]">
                    <Tag size={10} aria-hidden="true" />
                    <span className="truncate">{getCategory(errand)}</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onView(id)}
                  disabled={!id}
                  className="mt-2 block max-w-full break-words rounded text-left text-base font-extrabold leading-6 tracking-tight text-[var(--erander-text)] transition hover:text-[var(--erander-success-dark)] disabled:cursor-default sm:text-lg"
                >
                  {title}
                </button>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[var(--erander-text-muted)]">
                  <CalendarDays size={13} className="shrink-0" aria-hidden="true" />
                  <span>{formatDate(getDate(errand))}</span>
                  {locked && !ENDED_STATUSES.includes(status) && (
                    <span
                      className="ml-1 inline-flex items-center gap-1 rounded-full bg-[var(--erander-surface-muted)] px-2 py-1 text-[10px] font-bold text-[var(--erander-text-subtle)]"
                      title={lockReason}
                    >
                      <Lock size={10} aria-hidden="true" />
                      Protected
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="shrink-0">
              <ActionMenu
                items={menuItems}
                ariaLabel={`Actions for ${title}`}
                menuWidth={272}
                placement="top"
                align="top-right"
              />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <StatusChip status={status} />
            {showOffers && !approved && (
              <OffersChip count={offerCount} title={title} onClick={() => onViewOffers(errand)} />
            )}
          </div>
        </header>

        <div className="border-t border-[var(--erander-border-soft)] px-5 py-5">
          {approved ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0 rounded-xl bg-[var(--erander-surface-muted)] p-3">
                <p className="text-xs font-medium text-[var(--erander-text-muted)]">Original estimate</p>
                <p className="mt-1 break-words text-sm font-bold tabular-nums text-[var(--erander-text-muted)] line-through decoration-[var(--erander-text-subtle)]">
                  {formatCurrency(getBudget(errand), errand.currency_code || "USD")}
                </p>
              </div>
              <div className="min-w-0 rounded-xl bg-[var(--erander-action-soft)] p-3">
                <p className="text-xs font-extrabold text-[var(--erander-success-dark)]">Approved total</p>
                <p className="mt-1 break-words text-xl font-extrabold tabular-nums tracking-tight text-[var(--erander-success-dark)]">
                  {formatCurrency(acceptedTotal, errand.accepted_offer.currency_code || errand.currency_code || "USD")}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-xs font-semibold text-[var(--erander-text-muted)]">
                  <Wallet size={14} aria-hidden="true" />
                  Estimated budget
                </p>
                <p className="mt-1.5 break-words text-2xl font-extrabold tracking-tight tabular-nums text-[var(--erander-text)] sm:text-3xl">
                  {formatCurrency(getBudget(errand), errand.currency_code || "USD")}
                </p>
              </div>
            </div>
          )}
        </div>

        <footer className="mt-auto flex items-end justify-between gap-3 border-t border-[var(--erander-border-soft)] bg-[var(--erander-surface)] px-5 py-4">
          <div className="min-w-0 flex-1">
            <StageRail status={status} />
          </div>
          {status === "awaiting_funding" ? (
            <button
              type="button"
              onClick={() => onFund(errand)}
              className="inline-flex items-center gap-1.5 self-start rounded-full bg-[var(--erander-brand)] px-3.5 py-2 text-xs font-extrabold text-content-inverse transition hover:bg-[var(--erander-brand-deep)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)]"
            >
              <Wallet size={13} aria-hidden="true" />
              Fund
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => onView(id)}
            disabled={!id}
            aria-label={`Open ${title}`}
            className="inline-flex items-center gap-1.5 self-start rounded-full px-2 py-1 text-sm font-extrabold text-[var(--erander-brand)] transition hover:text-[var(--erander-success-dark)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Open
            <ChevronRight size={15} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </button>
        </footer>
      </article>
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/*                                ERRAND LIST                                 */
/* -------------------------------------------------------------------------- */

function ErrandList({ errands = [], getMenuItems, onView, onFund }) {
  return (
    <ul className="divide-y divide-[var(--erander-border-soft)] rounded-2xl border border-[var(--erander-border)] bg-surface-white shadow-[var(--shadow-erander-card)]">
      {errands.map((errand, index) => {
        const id = getId(errand);
        const title = getTitle(errand);
        const reference = getReference(errand);
        const meta = getStatusMeta(getStatus(errand));

        return (
          <li
            key={`${id || errand.reference_code || "errand"}-${index}`}
            className="flex flex-col gap-3 px-4 py-4 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-[var(--erander-surface)] sm:flex-row sm:items-center sm:gap-4 sm:px-5"
          >
            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => onView(id)}
                disabled={!id}
                className="block max-w-full truncate text-left text-sm font-extrabold text-[var(--erander-text)] transition hover:text-[var(--erander-success-dark)] disabled:cursor-default"
              >
                {title}
              </button>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--erander-text-muted)]">
                <span className="capitalize">{getCategory(errand)}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono font-bold">
                  {reference}
                  {reference !== "Reference pending" && (
                    <button
                      type="button"
                      onClick={() => copyErrandId(errand)}
                      aria-label={`Copy errand ID ${reference}`}
                      title="Copy errand ID"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--erander-text-subtle)] transition hover:bg-[var(--erander-action-soft)] hover:text-[var(--erander-success-dark)]"
                    >
                      <Copy size={11} aria-hidden="true" />
                    </button>
                  )}
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatDate(getDate(errand))}</span>
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 sm:justify-end sm:gap-5">
              <span className="text-sm font-extrabold text-[var(--erander-text)]">
                <BudgetValue errand={errand} />
              </span>
              <Chip config={meta} />
              {getStatus(errand) === "awaiting_funding" ? (
                <button
                  type="button"
                  onClick={() => onFund(errand)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--erander-brand)] px-3.5 py-2 text-xs font-extrabold text-content-inverse transition hover:bg-[var(--erander-brand-deep)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)]"
                >
                  <Wallet size={13} aria-hidden="true" />
                  Fund
                </button>
              ) : null}
              <ActionMenu
                items={getMenuItems(errand)}
                ariaLabel={`Actions for ${title}`}
                menuWidth={272}
                placement="top"
                align="top-right"
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    PAGE                                    */
/* -------------------------------------------------------------------------- */

export default function ErrandsListPage() {
  const navigate = useNavigate();
  const ws = useWorkspace();
  const permissions = ws.usePermissions();
  const plugins = useWorkspacePlugins("errandsList", {});
  const [fundTarget, setFundTarget] = useState(null);
  const [negotiationOffer, setNegotiationOffer] = useState(null);

  const [errands, setErrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [activeFilter, setActiveFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("newest");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [recordView, setRecordView] = useState(() => {
    try {
      const saved = localStorage.getItem(VIEW_STORAGE_KEY);
      if (saved === "list" || saved === "table" || saved === "cards") return saved;
      return "cards";
    } catch {
      return "cards";
    }
  });

  const changeRecordView = (value) => {
    if (!["cards", "list", "table"].includes(value)) return;
    setRecordView(value);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, value);
    } catch {
      // ignore
    }
  };

  // Single source of truth for "something is busy".
  // Shape: { id: string|number, action: "negotiation"|"duplicate"|"close"|"delete" } | null
  const [busy, setBusy] = useState(null);

  const [dialog, setDialog] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [supportErrand, setSupportErrand] = useState(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setVisibleCount(PAGE_SIZE);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchErrands = useCallback(async ({ silent = false } = {}) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    if (!silent) setError("");
    try {
      setErrands(await ws.api.listErrands());
      setError("");
    } catch (err) {
      const message = err?.message || "We couldn't load your errands. Please try again.";
      setError(message);
      if (silent) toast.error(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [ws]);

  useEffect(() => {
    fetchErrands();
  }, [fetchErrands]);

  const counts = useMemo(() => {
    const byStatus = errands.reduce((acc, errand) => {
      const status = getStatus(errand);
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {});
    return {
      byStatus,
      total: errands.length,
      active: errands.filter((errand) =>
        ["funded", "in_progress", "completion_submitted"].includes(getStatus(errand))
      ).length,
    };
  }, [errands]);

  const filteredErrands = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = errands.filter((errand) => {
      const statusMatch = activeFilter === "all" || getStatus(errand) === activeFilter;
      const categoryMatch = categoryFilter === "all" || String(errand.category || "") === categoryFilter;
      const haystack = [
        errand.title, errand.reference_code, errand.reference,
        errand.description, errand.category, errand.status,
      ].filter(Boolean).join(" ").toLowerCase();
      return statusMatch && categoryMatch && (!term || haystack.includes(term));
    });

    return filtered.sort((a, b) => {
      switch (sortOrder) {
        case "oldest":
          return new Date(getDate(a) || 0).getTime() - new Date(getDate(b) || 0).getTime();
        case "budget_high":
          return (getBudget(b) ?? -1) - (getBudget(a) ?? -1);
        case "budget_low":
          return (getBudget(a) ?? Infinity) - (getBudget(b) ?? Infinity);
        default:
          return new Date(getDate(b) || 0).getTime() - new Date(getDate(a) || 0).getTime();
      }
    });
  }, [errands, activeFilter, categoryFilter, search, sortOrder]);

  const shownErrands = filteredErrands.slice(0, visibleCount);
  const remaining = filteredErrands.length - shownErrands.length;

  /* ------------------------------------------------------------------------ */
  /*                                  HANDLERS                                */
  /* ------------------------------------------------------------------------ */

  const handleView = useCallback((id) => {
    if (!id) {
      toast.error("This errand doesn't have a valid ID yet.");
      return;
    }
    navigate(ws.routes.errand(id));
  }, [navigate, ws]);

  const handleViewOffers = useCallback((errand) => {
    const id = getId(errand);
    if (!id) {
      toast.error("This errand doesn't have a valid ID yet.");
      return;
    }
    navigate(ws.routes.offers(id));
  }, [navigate, ws]);

  const handleEdit = useCallback((errand) => {
    const id = getId(errand);
    if (!id) {
      toast.error("This errand doesn't have a valid ID yet.");
      return;
    }
    const reason = getEditLockReason(errand);
    if (reason) {
      toast.error(reason);
      return;
    }
    navigate(ws.routes.editErrand(id));
  }, [navigate, ws]);

  const handleReport = useCallback((id) => {
    if (!id) {
      toast.error("This errand doesn't have a valid ID yet.");
      return;
    }
    const selected = errands.find((item) => String(item.id || item.erand_id) === String(id));
    if (!selected) {
      toast.error("We couldn't find the selected errand.");
      return;
    }
    setSupportErrand(selected);
    setSupportOpen(true);
  }, [errands]);

  const requestClose = useCallback((errand) => setDialog({ type: "close", errand }), []);

  const requestDelete = useCallback((errand) => {
    const reason = getEditLockReason(errand);
    if (reason) {
      toast.error(reason);
      return;
    }
    setDialog({ type: "delete", errand });
  }, []);

  const cancelDialog = useCallback(() => setDialog(null), []);

  const confirmDialog = async () => {
    if (!dialog || busy) return;
    const id = getId(dialog.errand);
    if (!id) {
      toast.error("We couldn't identify this errand.");
      return;
    }
    const action = dialog.type === "delete" ? ws.api.removeErrand : ws.api.closeErrand;
    const actionName = dialog.type === "delete" ? "delete" : "close";
    setBusy({ id, action: actionName });
    try {
      await action(id);
      toast.success(
        dialog.type === "delete"
          ? "Your errand has been removed."
          : "Your errand request has been closed."
      );
      setDialog(null);
      await fetchErrands({ silent: true });
    } catch (err) {
      toast.error(
        err?.response?.data?.message || err?.message ||
        (dialog.type === "delete"
          ? "Unable to remove this errand."
          : "Unable to close this errand.")
      );
    } finally {
      setBusy(null);
    }
  };

  const handleViewNegotiation = useCallback(async (errand) => {
    const id = getId(errand);
    if (!id) {
      toast.error("This errand doesn't have a valid ID yet.");
      return;
    }
    setBusy({ id, action: "negotiation" });
    try {
      const response = await ws.api.getOffers(id);
      const offers = Array.isArray(response?.data?.offers)
        ? response.data.offers
        : Array.isArray(response?.data)
          ? response.data
          : Array.isArray(response?.offers)
            ? response.offers
            : [];
      const [first] = pickNegotiationOffers(offers);
      if (!first) {
        toast.info("No offers have been negotiated on this errand yet.");
        return;
      }
      setNegotiationOffer({ offer: first, currency: errand.currency_code });
    } catch (err) {
      toast.error(err?.message || "We couldn't load the negotiation history.");
    } finally {
      setBusy(null);
    }
  }, [ws]);

  const handleDuplicate = useCallback(async (errand) => {
    const id = getId(errand);
    if (!id || busy) return;
    setBusy({ id, action: "duplicate" });
    try {
      const response = await ws.api.duplicateErrand(id);
      toast.success(response?.message || "Errand duplicated.");
      await fetchErrands({ silent: true });
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Unable to duplicate this errand.");
    } finally {
      setBusy(null);
    }
  }, [busy, ws, fetchErrands]);

  const getMenuItems = useCallback(
    (errand) =>
      buildMenuItems({
        errand,
        busy,
        permissions,
        extraItems: plugins.rowMenuItems.flatMap((build) => build(errand)),
        onView: handleView,
        onViewOffers: handleViewOffers,
        onViewNegotiation: handleViewNegotiation,
        onFund: setFundTarget,
        onEdit: handleEdit,
        onReport: handleReport,
        onClose: requestClose,
        onDelete: requestDelete,
        onDuplicate: handleDuplicate,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [busy, permissions, plugins.rowMenuItems, handleView, handleViewOffers, handleViewNegotiation, handleEdit, handleReport, requestClose, requestDelete, handleDuplicate]
  );

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setActiveFilter("all");
    setCategoryFilter("all");
    setVisibleCount(PAGE_SIZE);
  };

  /* ------------------------------------------------------------------------ */
  /*                                  DERIVED                                 */
  /* ------------------------------------------------------------------------ */

  const hasFilters = Boolean(search) || activeFilter !== "all" || categoryFilter !== "all";
  const tabs = FILTERS.map((filter) => ({
    ...filter,
    count: filter.value === "all" ? counts.total : counts.byStatus[filter.value] || 0,
  }));
  const isDelete = dialog?.type === "delete";
  const stats = [
    { label: "Total errands", value: counts.total },
    { label: "Open", value: counts.byStatus.open || 0 },
    { label: "Active", value: counts.active },
    { label: "Completed", value: counts.byStatus.completed || 0 },
  ];

  if (loading) {
    return (
      <WorkspacePage size="full">
        <PageSkeleton />
      </WorkspacePage>
    );
  }

  return (
    <WorkspacePage size="full">
      <>
        {/* HERO */}
        <motion.div {...sectionReveal(0)}>
          <PageHeader
            eyebrow={ws.isBusiness ? "Business workspace" : "Your activity at a glance"}
            title={ws.isBusiness ? "Business errands" : "My errands"}
            description="Every request, its stage, and next step — in one place. Post an errand, track its progress, and stay on top of what needs your attention."
            actions={
              <>
                <button
                  type="button"
                  onClick={() => fetchErrands({ silent: true })}
                  disabled={refreshing}
                  aria-busy={refreshing}
                  aria-label="Refresh errands"
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-[var(--erander-inverse-16)] bg-[var(--erander-inverse-10)] px-4 py-2.5 text-sm font-bold text-content-inverse transition hover:bg-[var(--erander-inverse-16)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {refreshing ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <RefreshCw size={16} aria-hidden="true" />}
                  <span className="hidden sm:inline">Refresh</span>
                </button>
                <button
                  type="button"
                  disabled={!permissions.canCreate}
                  title={!permissions.canCreate ? permissions.reasons?.create : undefined}
                  onClick={() => navigate(ws.routes.newErrand)}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-action px-4 py-2.5 text-sm font-extrabold text-[var(--erander-action-foreground)] shadow-sm transition hover:bg-action-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus size={16} aria-hidden="true" />
                  <span className="hidden sm:inline">Post errand</span>
                  <span className="sm:hidden">New</span>
                </button>
              </>
            }
            stats={stats.map((stat) => (
              <HeroStat key={stat.label} label={stat.label} value={stat.value} />
            ))}
          />
        </motion.div>

        {plugins.sections}

        {/* ATTENTION RAIL */}
        {!error && errands.length > 0 && (
          <motion.div {...sectionReveal(1)}>
            <AttentionRail errands={errands} onView={handleView} onFund={setFundTarget} />
          </motion.div>
        )}



        {recordView === "table" ? (
          <ErrandsTableView
            errands={errands}
            loading={loading}
            scope={ws.key}
            getMenuItems={getMenuItems}
            onOpen={(row) => handleView(getId(row))}
            onCreate={() => navigate(ws.routes.newErrand)}
            canCreate={permissions.canCreate}
            showViewSwitch={false}
            onSwitchToCards={() => changeRecordView("cards")}
          />
        ) : (
        <>
        {/* SEARCH + FILTERS */}
        <motion.section
          {...sectionReveal(1)}
          aria-label="Search and filters"
          className={cn(CARD, "overflow-hidden")}
        >
          <div className="p-4 sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full lg:max-w-md">
                <label htmlFor="errand-search" className="sr-only">Search errands</label>
                <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--erander-text-subtle)]" aria-hidden="true" />
                <input
                  id="errand-search"
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search by title, reference, category…"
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
                  id="errand-category"
                  aria-label="Category"
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  options={CATEGORY_FILTERS}
                  className="w-full sm:min-w-[190px]"
                />

                <Select
                  id="errand-sort"
                  aria-label="Sort"
                  value={sortOrder}
                  onChange={(e) => {
                    setSortOrder(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  options={SORT_OPTIONS}
                  className="w-full sm:min-w-[160px]"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-[var(--erander-border-soft)] px-2 sm:flex-row sm:items-end sm:justify-between sm:px-3">
            <StatusTabs
              value={activeFilter}
              onChange={(value) => {
                setActiveFilter(value);
                setVisibleCount(PAGE_SIZE);
              }}
              tabs={tabs}
            />
            <div className="flex items-center justify-between gap-3 px-2 pb-3 sm:shrink-0 sm:pb-3">
              <p className="text-xs font-semibold text-[var(--erander-text-muted)] sm:text-sm" aria-live="polite" aria-busy={refreshing}>
                {refreshing ? "Updating…" : `${filteredErrands.length} ${filteredErrands.length === 1 ? "errand" : "errands"}`}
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

        {/* ERRANDS WORKSPACE */}
        <motion.section {...sectionReveal(2)} aria-label="Your errands">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold tracking-tight text-[var(--erander-text)] sm:text-xl">
                  All errands
                </h2>
                {!error && filteredErrands.length > 0 && (
                  <span className="rounded-full bg-[var(--erander-action-soft)] px-2.5 py-1 text-[10px] font-extrabold tabular-nums text-[var(--erander-success-dark)]">
                    {filteredErrands.length}
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm leading-6 text-[var(--erander-text-muted)]">
                Filter by status and category, then open an errand to see what needs doing next.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {!error && filteredErrands.length > 0 && (
                <span className="hidden text-xs font-semibold text-[var(--erander-text-muted)] sm:inline">
                  Showing {shownErrands.length} of {filteredErrands.length}
                </span>
              )}
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--erander-border)] bg-surface-white px-3.5 py-2 text-xs font-extrabold text-[var(--erander-text-muted)] transition hover:border-[var(--erander-border-strong)] hover:bg-[var(--erander-surface-muted)] hover:text-[var(--erander-text)]"
              >
                <Info size={13} aria-hidden="true" />
                Rules
              </button>
														
													{/* VIEW SWITCH */}
              <div className="flex justify-end">
                <ViewSwitch value={recordView} onChange={changeRecordView} label="Errand view" />
              </div>
            </div>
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
                    <AlertCircle size={18} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold text-[var(--erander-danger-text)]">
                      We couldn't load your errands
                    </p>
                    <p className="mt-1 break-words text-sm leading-6 text-[var(--erander-danger-text)]">
                      {error}
                    </p>
                    <button type="button" onClick={() => fetchErrands()} className={`${BTN_GHOST} mt-4`}>
                      <RefreshCw size={15} aria-hidden="true" />
                      Try again
                    </button>
                  </div>
                </div>
              </motion.div>
            ) : filteredErrands.length === 0 ? (
              <motion.div key="empty" {...sectionReveal(0)}>
                <EmptyState
                  hasFilters={hasFilters}
                  onClear={clearFilters}
                  onCreate={() => navigate(ws.routes.newErrand)}
                />
              </motion.div>
            ) : (
              <motion.div key={`${activeFilter}-${categoryFilter}-${sortOrder}-${recordView}`} {...sectionReveal(0)}>
                {recordView === "cards" ? (
                  <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {shownErrands.map((errand, index) => (
                      <ErrandCard
                        key={getId(errand) || errand.reference_code || index}
                        errand={errand}
                        onView={handleView}
                        onViewOffers={handleViewOffers}
                        onFund={setFundTarget}
                        getMenuItems={getMenuItems}
                      />
                    ))}
                  </ul>
                ) : (
                  <ErrandList
                    errands={shownErrands}
                    getMenuItems={getMenuItems}
                    onView={handleView}
                    onFund={setFundTarget}
                  />
                )}

                {remaining > 0 && (
                  <nav aria-label="Errands pagination" className="mt-6 flex flex-col gap-3 border-t border-[var(--erander-border)] pt-5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-[var(--erander-text-muted)]">
                      Showing{" "}
                      <span className="font-extrabold text-[var(--erander-text)]">{shownErrands.length}</span>{" "}
                      of{" "}
                      <span className="font-extrabold text-[var(--erander-text)]">{filteredErrands.length}</span>
                    </p>
                    <button type="button" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)} className={BTN_NAVY}>
                      Show {Math.min(PAGE_SIZE, remaining)} more
                      <ChevronRight size={14} aria-hidden="true" />
                    </button>
                  </nav>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.section>
        </>
        )}
      </>

      {/* RULES MODAL */}
      <Modal
        isOpen={helpOpen}
        onClose={() => setHelpOpen(false)}
        icon={Info}
        tone="info"
        title="Editing and removing errands"
        subtitle="Guide"
        description="What you can change, and when."
        size="sm"
        position="bottom"
        footer={
          <div className="flex justify-end">
            <button type="button" onClick={() => setHelpOpen(false)} className={BTN_NAVY}>
              Got it
            </button>
          </div>
        }
      >
        <ul className="space-y-2.5 pb-1">
          {[
            {
              icon: Pencil,
              title: "Before an offer is accepted",
              text: "Edit or remove freely. Pending offers stay in history; eranders can withdraw their own proposals.",
            },
            {
              icon: Lock,
              title: "After an agreement or funding begins",
              text: "The errand is protected. You can no longer edit or remove it while the agreement is active or funding is underway.",
            },
            {
              icon: XCircle,
              title: "Close instead of remove",
              text: "Close a request to stop accepting new offers without removing it from your active errands.",
            },
          ].map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3 rounded-xl border border-[var(--erander-border-soft)] bg-[var(--erander-surface)] p-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-white text-[var(--erander-brand)] shadow-sm">
                <Icon size={15} aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-sm font-extrabold text-[var(--erander-text)]">{title}</h3>
                <p className="mt-1 text-[13px] leading-5 text-[var(--erander-text-muted)]">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Modal>

      {/* CONFIRM DIALOG */}
      <ConfirmDialog
        open={Boolean(dialog)}
        onClose={cancelDialog}
        onConfirm={confirmDialog}
        loading={Boolean(busy)}
        tone="danger"
        icon={isDelete ? Trash2 : XCircle}
        title={isDelete ? "Remove this errand?" : "Close this errand request?"}
        confirmLabel={isDelete ? "Remove errand" : "Yes, close request"}
        cancelLabel="Keep errand"
      >
        {dialog ? (
          <>
            <strong className="font-extrabold text-[var(--erander-text)]">{getTitle(dialog.errand)}</strong>{" "}
            {isDelete
              ? "will be removed from your active errands. Offers already submitted are preserved, and eranders can withdraw their own pending proposals. This can't be undone."
              : "will stop accepting offers. You may not be able to reopen it, and any cancellation rules are enforced by the server."}
          </>
        ) : null}
      </ConfirmDialog>

      {/* SUPPORT TICKET */}
      <CreateSupportTicket
        open={supportOpen}
        onClose={() => {
          setSupportOpen(false);
          setSupportErrand(null);
        }}
        errand={supportErrand}
        onCreated={() => {
          setSupportOpen(false);
          setSupportErrand(null);
        }}
      />

      {plugins.overlays}

      <FundErrandModal
        open={Boolean(fundTarget)}
        errand={fundTarget}
        onClose={() => setFundTarget(null)}
        onGetFundingSummary={getErrandFundingSummary}
        onInitializePayment={initializePayment}
        onFunded={() => fetchErrands({ silent: true })}
      />

      <NegotiationHistoryModal
        offer={negotiationOffer?.offer || null}
        currency={negotiationOffer?.currency || "NGN"}
        viewerRole="customer"
        onClose={() => setNegotiationOffer(null)}
      />
    </WorkspacePage>
  );
}