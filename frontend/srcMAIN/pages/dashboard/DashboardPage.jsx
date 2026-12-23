import { useCallback, useEffect, useMemo, useState } from "react";
import ActionBanner from "@/components/ActionBanner";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BriefcaseBusiness,
  Check,
  ClipboardList,
  ClipboardCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Eye,
  EyeOff,
  Clock3,
  Compass,
  Heart,
  Inbox,
  MessageCircle,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Wallet,
} from "lucide-react";

import DashboardLayout from "@/components/layout/DashboardLayout";
import { useAuth } from "@/contexts/AuthContext";
import { getMyErrands } from "@/services/errands/errandsApi";
import {
  getMyDirectAssignments,
  getMyErandOffers,
} from "@/services/offers/offersApi";
import { getMyPreferences, getMyProfile } from "@/services/profiles/profilesApi";
import { getWalletOverview } from "@/services/wallet/walletApi";
import { getNotifications } from "@/services/notifications/notificationsApi";
import { getMyEranderDiscoverySettings } from "@/services/errands/eranderDiscoveryApi";
import EranderDiscoveryModal from "@/pages/profile/EranderDiscoverySettingsPage";

const PAGE_SIZE = 100;
const MAX_DASHBOARD_ERRAND_PAGES = 20;
const SUPPORTED_CURRENCIES = ["USD", "NGN", "GBP", "EUR"];
const CURRENCY_LOCALES = {
  USD: "en-US",
  NGN: "en-NG",
  GBP: "en-GB",
  EUR: "de-DE",
};
const ATTENTION_PREVIEW = 5;
const DISCOVERY_PATH = "/dashboard/erander-discovery-settings";

/* -------------------------------------------------------------------------- */
/*  TOKENS                                                                    */
/*  Every color comes from a CSS variable defined in index.css for :root and  */
/*  :root[data-theme="dark"], so nothing here needs a per-theme override.     */
/*                                                                            */
/*  NOTE: --erander-white is the *card surface* (white in light, navy in      */
/*  dark). For text/icons that sit on a brand-colored fill use `onBrand`      */
/*  (--erander-text-inverse), which stays white in both themes.               */
/* -------------------------------------------------------------------------- */

const BRAND = {
  primary: "var(--erander-brand)",
  primaryHover: "var(--erander-brand-soft)",
  action: "var(--erander-action)",
  actionHover: "var(--erander-action-hover)",
  actionSoft: "var(--erander-action-soft)",
  actionSoftRing: "var(--erander-action-ring)",
  success: "var(--erander-success)",
  successDark: "var(--erander-success-dark)",
  attention: "var(--erander-warning)",
  attentionText: "var(--erander-warning-text)",
  attentionSoft: "var(--erander-warning-soft)",
  attentionBorder: "var(--erander-warning-border)",
  danger: "var(--erander-danger)",
  dangerText: "var(--erander-danger-text)",
  dangerSoft: "var(--erander-danger-soft)",
  dangerBorder: "var(--erander-danger-border)",
  info: "var(--erander-info)",
  infoText: "var(--erander-info-text)",
  infoSoft: "var(--erander-info-soft)",
  infoBorder: "var(--erander-info-border)",
  card: "var(--erander-white)",
  surface: "var(--erander-off-white)",
  surfaceMuted: "var(--erander-surface-muted)",
  line: "var(--erander-border)",
  content: "var(--erander-text)",
  contentMuted: "var(--erander-text-muted)",
  contentSubtle: "var(--erander-text-subtle)",
  onBrand: "var(--erander-text-inverse)",
};

const mix = (color, percent) =>
  `color-mix(in srgb, ${color} ${percent}%, transparent)`;

const hoverBg = (idle, active) => ({
  onMouseEnter: (e) => (e.currentTarget.style.backgroundColor = active),
  onMouseLeave: (e) => (e.currentTarget.style.backgroundColor = idle),
});

const CUSTOMER_ACTIVE = new Set([
  "open",
  "offer_selected",
  "assigned",
  "awaiting_funding",
  "funded",
  "in_progress",
  "completion_submitted",
  "disputed",
]);

const ERANDER_ACTIVE = new Set([
  "offer_selected",
  "assigned",
  "awaiting_funding",
  "funded",
  "in_progress",
  "completion_submitted",
  "disputed",
]);

const STATUS_TONE = {
  open: "success",
  completed: "success",
  accepted: "success",
  funded: "info",
  in_progress: "info",
  assigned: "info",
  offer_selected: "info",
  pending: "attention",
  awaiting_funding: "attention",
  completion_submitted: "attention",
  disputed: "danger",
  rejected: "neutral",
  cancelled: "neutral",
  canceled: "neutral",
  expired: "neutral",
  withdrawn: "neutral",
  declined: "neutral",
  superseded: "neutral",
};

const STATUS_STYLE = {
  success: {
    backgroundColor: BRAND.actionSoft,
    color: BRAND.successDark,
    boxShadow: `inset 0 0 0 1px ${BRAND.actionSoftRing}`,
  },
  info: {
    backgroundColor: BRAND.infoSoft,
    color: BRAND.info,
    boxShadow: `inset 0 0 0 1px ${BRAND.infoBorder}`,
  },
  attention: {
    backgroundColor: BRAND.attentionSoft,
    color: BRAND.attentionText,
    boxShadow: `inset 0 0 0 1px ${BRAND.attentionBorder}`,
  },
  danger: {
    backgroundColor: BRAND.dangerSoft,
    color: BRAND.dangerText,
    boxShadow: `inset 0 0 0 1px ${BRAND.dangerBorder}`,
  },
  neutral: {
    backgroundColor: BRAND.surfaceMuted,
    color: BRAND.contentMuted,
    boxShadow: `inset 0 0 0 1px ${BRAND.line}`,
  },
};

const cn = (...values) => values.filter(Boolean).join(" ");
const unwrap = (value) => value?.data ?? value ?? {};
const normalizeStatus = (value) => String(value || "").trim().toLowerCase();

const humanize = (value) =>
  String(value || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

function getErrands(value) {
  const data = unwrap(value);
  return Array.isArray(data.errands) ? data.errands : [];
}
function getOffers(value) {
  const data = unwrap(value);
  return Array.isArray(data.offers) ? data.offers : [];
}
function getProfile(value) {
  const data = unwrap(value);
  return data.profile ?? data.user?.profile ?? data.user ?? {};
}
function getErrandFromOffer(offer) {
  return offer?.errand || offer?.erand || offer?.errands || offer?.erands || {};
}
function getOfferErrandStatus(offer) {
  return normalizeStatus(getErrandFromOffer(offer).status || offer?.errand_status);
}
function resolveCurrency(value) {
  const currency = String(value || "USD").trim().toUpperCase();
  return SUPPORTED_CURRENCIES.includes(currency) ? currency : "USD";
}
function formatMoney(value, currency) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  try {
    return new Intl.NumberFormat(CURRENCY_LOCALES[currency] || "en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}
function formatRelative(value) {
  if (!value) return "Recently";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";
  const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "Just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
  }).format(date);
}
function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}
function getRoles(user, profile) {
  const values = [
    ...(Array.isArray(profile?.user_roles) ? profile.user_roles : []),
    ...(Array.isArray(user?.user_roles) ? user.user_roles : []),
    ...(Array.isArray(user?.app_metadata?.roles) ? user.app_metadata.roles : []),
    ...(Array.isArray(user?.user_metadata?.roles) ? user.user_metadata.roles : []),
    user?.app_metadata?.role,
    user?.user_metadata?.role,
  ];
  return [
    ...new Set(values.filter(Boolean).map((item) => String(item).toLowerCase())),
  ];
}
function isInternalPath(value) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//");
}
function offerStatusLabel(value) {
  const status = normalizeStatus(value);
  return (
    {
      pending: "Awaiting customer",
      accepted: "Accepted",
      rejected: "Not selected",
      withdrawn: "Withdrawn",
      expired: "Expired",
      superseded: "Superseded",
    }[status] ||
    humanize(status) ||
    "Offer"
  );
}

async function getAllCustomerErrands() {
  const first = await getMyErrands({ page: 1, limit: PAGE_SIZE });
  const firstData = unwrap(first);
  const firstPage = getErrands(first);
  const pagination = firstData.pagination || {};
  const totalPages = Math.max(
    1,
    Number(pagination.totalPages ?? pagination.total_pages ?? 1) || 1
  );
  const pagesToLoad = Math.min(totalPages, MAX_DASHBOARD_ERRAND_PAGES);
  if (pagesToLoad <= 1) {
    return {
      errands: firstPage,
      total: Number(pagination.total ?? firstPage.length),
      truncated: totalPages > 1,
    };
  }
  const remaining = await Promise.all(
    Array.from({ length: pagesToLoad - 1 }, (_, index) =>
      getMyErrands({ page: index + 2, limit: PAGE_SIZE })
    )
  );
  const errands = [...firstPage, ...remaining.flatMap(getErrands)];
  return {
    errands,
    total: Number(pagination.total ?? errands.length),
    truncated: totalPages > MAX_DASHBOARD_ERRAND_PAGES,
  };
}

/* -------------------------------------------------------------------------- */
/*                                  COMPONENTS                                */
/* -------------------------------------------------------------------------- */

function Panel({ title, description, action, children, className = "" }) {
  return (
    <section
      className={cn("ui-surface min-w-0 overflow-hidden", className)}
      style={{ borderRadius: 24 }}
    >
      {(title || description || action) && (
        <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            {title && (
              <h2
                className="text-[15px] font-extrabold tracking-tight"
                style={{ color: BRAND.content }}
              >
                {title}
              </h2>
            )}
            {description && (
              <p
                className="mt-1 text-[13px] leading-5"
                style={{ color: BRAND.contentMuted }}
              >
                {description}
              </p>
            )}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

function LinkButton({ children, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-bold transition"
      style={{ color: BRAND.action }}
    >
      {children}
    </button>
  );
}

function StatusPill({ status, label }) {
  const value = normalizeStatus(status);
  const tone = STATUS_TONE[value] || "neutral";
  return (
    <span
      className="inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-extrabold"
      style={STATUS_STYLE[tone]}
    >
      {label || humanize(value) || "Unknown"}
    </span>
  );
}

function Metric({ icon: Icon, label, value, hint, onClick, loading, tone = "action" }) {
  const tones = {
    action: { bg: BRAND.actionSoft, fg: BRAND.actionHover },
    attention: { bg: BRAND.attentionSoft, fg: BRAND.attention },
    info: { bg: BRAND.infoSoft, fg: BRAND.info },
    danger: { bg: BRAND.dangerSoft, fg: BRAND.dangerText },
  };
  const palette = tones[tone] || tones.action;

  return (
    <button
      type="button"
      onClick={onClick}
      className="ui-surface ui-surface-interactive group min-w-0 p-4 text-left sm:p-5"
      style={{ borderRadius: 20 }}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className="flex h-10 w-10 items-center justify-center rounded-[14px]"
          style={{ backgroundColor: palette.bg, color: palette.fg }}
        >
          <Icon size={18} aria-hidden="true" />
        </span>
        <ArrowUpRight
          size={16}
          className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          style={{ color: BRAND.contentSubtle }}
          aria-hidden="true"
        />
      </div>
      <p
        className="mt-5 text-[28px] font-black leading-none tracking-tight tabular-nums"
        style={{ color: BRAND.content }}
      >
        {loading ? "—" : value}
      </p>
      <p className="mt-2 text-[13px] font-extrabold" style={{ color: BRAND.content }}>
        {label}
      </p>
      <p className="mt-1 text-[11px] leading-4" style={{ color: BRAND.contentSubtle }}>
        {hint}
      </p>
    </button>
  );
}

function WorkspaceSwitch({ value, onChange, counts }) {
  const options = [
    { value: "customer", label: "Customer" },
    { value: "erander", label: "Erander" },
  ];
  return (
    <div
      role="group"
      aria-label="Choose workspace"
      className="inline-flex w-full rounded-2xl p-1 sm:w-auto"
      style={{ backgroundColor: BRAND.surfaceMuted, border: `1px solid ${BRAND.line}` }}
    >
      {options.map((option) => {
        const active = value === option.value;
        const count = counts[option.value] || 0;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl px-5 text-sm font-extrabold transition sm:flex-none"
            style={{
              backgroundColor: active ? BRAND.card : "transparent",
              color: active ? BRAND.content : BRAND.contentMuted,
              boxShadow: active ? `0 1px 2px ${mix(BRAND.content, 10)}` : "none",
            }}
          >
            {option.label}
            {count > 0 && (
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-black"
                style={{
                  backgroundColor: BRAND.attentionSoft,
                  color: BRAND.attentionText,
                }}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function AttentionRow({ item, onClick }) {
  const Icon = item.icon || Activity;
  const toneStyle =
    item.tone === "danger"
      ? { bg: BRAND.dangerSoft, fg: BRAND.dangerText }
      : item.tone === "info"
      ? { bg: BRAND.infoSoft, fg: BRAND.info }
      : { bg: BRAND.attentionBorder, fg: BRAND.attentionText };

  return (
    <li style={{ borderColor: BRAND.attentionBorder }}>
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-[72px] w-full items-center gap-3 px-5 py-3 text-left transition sm:px-6"
      >
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px]"
          style={{ backgroundColor: toneStyle.bg, color: toneStyle.fg }}
        >
          <Icon size={18} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className="block break-words text-[13px] font-extrabold"
            style={{ color: BRAND.content }}
          >
            {item.title}
          </span>
          <span
            className="mt-1 block text-xs leading-5"
            style={{ color: BRAND.attentionText, opacity: 0.85 }}
          >
            {item.detail}
          </span>
        </span>
        <span
          className="hidden shrink-0 items-center gap-1 text-xs font-extrabold sm:inline-flex"
          style={{ color: BRAND.attentionText }}
        >
          {item.action || "Open"}
          <ArrowUpRight size={14} />
        </span>
        <ChevronRight
          size={16}
          className="shrink-0 sm:hidden"
          style={{ color: BRAND.attention }}
          aria-hidden="true"
        />
      </button>
    </li>
  );
}

function AttentionPanel({ items, expanded, onToggle, onOpen }) {
  const shown = expanded ? items : items.slice(0, ATTENTION_PREVIEW);
  const hidden = items.length - shown.length;

  return (
    <section
      className="overflow-hidden rounded-[24px] border"
      style={{
        borderColor: BRAND.attentionBorder,
        backgroundColor: BRAND.attentionSoft,
      }}
    >
      <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5 sm:px-6">
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-[14px]"
            style={{ backgroundColor: BRAND.attentionBorder, color: BRAND.attentionText }}
          >
            <AlertCircle size={19} />
          </span>
          <div>
            <h2
              className="text-[15px] font-black tracking-tight"
              style={{ color: BRAND.attentionText }}
            >
              Needs your attention
            </h2>
            <p
              className="mt-0.5 text-xs"
              style={{ color: BRAND.attentionText, opacity: 0.75 }}
            >
              {plural(items.length, "action", "actions")} waiting for you
            </p>
          </div>
        </div>
        <span
          className="flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-xs font-black"
          style={{ backgroundColor: BRAND.attentionBorder, color: BRAND.attentionText }}
        >
          {items.length}
        </span>
      </div>

      <ul>
        {shown.map((item) => (
          <div
            key={item.key}
            className="border-t"
            style={{ borderColor: BRAND.attentionBorder }}
          >
            <AttentionRow item={item} onClick={() => onOpen(item.path)} />
          </div>
        ))}
      </ul>

      {items.length > ATTENTION_PREVIEW && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="flex min-h-12 w-full items-center justify-center gap-2 border-t text-xs font-extrabold"
          style={{
            borderColor: BRAND.attentionBorder,
            color: BRAND.attentionText,
          }}
        >
          {expanded ? "Show fewer" : `Show ${hidden} more`}
          <ChevronDown
            size={15}
            className={cn("transition-transform", expanded && "rotate-180")}
          />
        </button>
      )}
    </section>
  );
}

function AllClear() {
  return (
    <div
      className="flex items-center gap-4 rounded-[24px] border p-5"
      style={{
        borderColor: BRAND.actionSoftRing,
        backgroundColor: BRAND.actionSoft,
      }}
    >
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
        style={{ backgroundColor: BRAND.card, color: BRAND.actionHover }}
      >
        <CheckCircle2 size={21} />
      </span>
      <div>
        <p className="text-sm font-black" style={{ color: BRAND.content }}>
          You're all caught up
        </p>
        <p className="mt-1 text-xs" style={{ color: BRAND.successDark }}>
          Nothing is waiting on you right now.
        </p>
      </div>
      <Check size={20} className="ml-auto" style={{ color: BRAND.action }} aria-hidden="true" />
    </div>
  );
}

const MASK = "••••••";

/* Balance segments use theme-stable scale tokens so they read on both
   the gradient hero card and regular surfaces. */
const SEGMENTS = [
  { key: "availableBalance", label: "Available", color: "var(--erander-action)" },
  { key: "pendingBalance", label: "Pending", color: "var(--erander-amber-400)" },
  { key: "reservedBalance", label: "Reserved", color: "var(--erander-sky-400)" },
];

function BalanceBar({ parts, hidden, track }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const showParts = !hidden && total > 0;

  return (
    <div
      className="flex h-2 w-full gap-[3px] overflow-hidden rounded-full"
      style={{ backgroundColor: track }}
      role="img"
      aria-label={
        showParts
          ? parts
              .map((part) => `${part.label} ${Math.round((part.value / total) * 100)}%`)
              .join(", ")
          : "Balance breakdown hidden"
      }
    >
      {showParts &&
        parts
          .filter((part) => part.value > 0)
          .map((part) => (
            <span
              key={part.key}
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${(part.value / total) * 100}%`,
                backgroundColor: part.color,
              }}
            />
          ))}
    </div>
  );
}

function WalletCard({ wallet, isPrimary, hidden }) {
  const currency = resolveCurrency(wallet.currency);
  const money = (value) => (hidden ? MASK : formatMoney(value, currency));

  const parts = SEGMENTS.map((segment) => ({
    ...segment,
    value: Math.max(0, Number(wallet[segment.key]) || 0),
  }));
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const available = parts[0];

  const muted = isPrimary ? "dash-hero-muted" : "";
  const subtle = isPrimary ? "dash-hero-subtle" : "";
  const mutedStyle = isPrimary ? undefined : { color: BRAND.contentMuted };
  const subtleStyle = isPrimary ? undefined : { color: BRAND.contentSubtle };

  return (
    <article
      className={cn(
        isPrimary
          ? "dash-hero col-span-full rounded-[22px] p-5 sm:p-7"
          : "ui-surface ui-surface-interactive p-5"
      )}
      style={isPrimary ? undefined : { borderRadius: 22 }}
    >
      {isPrimary && (
        <>
          <div className="dash-hero-ring pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full" />
          <div className="dash-hero-ring pointer-events-none absolute -right-4 -top-12 h-40 w-40 rounded-full" />
          <div className="dash-hero-glow pointer-events-none absolute -bottom-24 left-10 h-48 w-48 rounded-full blur-3xl" />
        </>
      )}

      <div className="relative">
        {/* Heading */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px]"
              style={
                isPrimary
                  ? { backgroundColor: "var(--hero-ghost-bg)", color: BRAND.action }
                  : { backgroundColor: BRAND.actionSoft, color: BRAND.actionHover }
              }
            >
              <Wallet size={19} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold">{currency} wallet</p>
              <p className={cn("mt-0.5 text-[11px]", muted)} style={mutedStyle}>
                {isPrimary ? "Primary wallet" : "Additional wallet"}
              </p>
            </div>
          </div>

          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold",
              isPrimary && "dash-hero-ghost"
            )}
            style={
              isPrimary
                ? undefined
                : {
                    backgroundColor: BRAND.surfaceMuted,
                    color: BRAND.contentMuted,
                    boxShadow: `inset 0 0 0 1px ${BRAND.line}`,
                  }
            }
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: BRAND.action }}
            />
            {humanize(wallet.status || "active")}
          </span>
        </div>

        {/* Available balance */}
        <div className={isPrimary ? "mt-7" : "mt-6"}>
          <p className={cn("text-xs font-semibold", muted)} style={mutedStyle}>
            Available balance
          </p>
          <p
            className={cn(
              "mt-1.5 break-words font-black leading-none tracking-tight tabular-nums",
              isPrimary ? "text-[34px] sm:text-[46px]" : "text-[28px]"
            )}
          >
            {money(available.value)}
          </p>
          <p className={cn("mt-2 text-[11px]", subtle)} style={subtleStyle}>
            Total across balances · {money(total)}
          </p>
        </div>

        {/* Breakdown */}
        <div className="mt-6">
          <BalanceBar
            parts={parts}
            hidden={hidden}
            track={isPrimary ? "var(--hero-line)" : BRAND.surfaceMuted}
          />

          <dl
            className={cn(
              "mt-4 grid gap-x-4 gap-y-3",
              isPrimary ? "grid-cols-3" : "grid-cols-3"
            )}
          >
            {parts.map((part) => (
              <div key={part.key} className="min-w-0">
                <dt
                  className={cn(
                    "flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider",
                    subtle
                  )}
                  style={subtleStyle}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: part.color }}
                  />
                  <span className="truncate">{part.label}</span>
                </dt>
                <dd className="mt-1.5 break-words text-[13px] font-extrabold tabular-nums sm:text-sm">
                  {money(part.value)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </article>
  );
}

function WalletStrip({ wallets, loading, onOpen }) {
  // Respect the "Hide wallet balance" setting. Hidden until the preference has loaded.
  const [hideSetting, setHideSetting] = useState(true);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    let active = true;
    getMyPreferences()
      .then((response) => {
        if (active) setHideSetting(Boolean(response?.data?.preferences?.hide_wallet_balance));
      })
      .catch(() => {
        if (active) setHideSetting(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const hidden = hideSetting && !revealed;

  return (
    <Panel
      title="Your wallet"
      description="Your balances, clearly separated by currency."
      action={
        <div className="flex items-center gap-2">
          {hideSetting && (
            <button
              type="button"
              onClick={() => setRevealed((value) => !value)}
              aria-label={revealed ? "Hide balances" : "Show balances"}
              aria-pressed={revealed}
              className="flex h-9 w-9 items-center justify-center rounded-xl transition active:scale-95"
              style={{
                color: BRAND.contentMuted,
                backgroundColor: BRAND.card,
                borderColor: BRAND.line,
              }}
              {...hoverBg(BRAND.card, BRAND.surfaceMuted)}
            >
              {revealed ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          )}
          <LinkButton onClick={onOpen}>
            Full wallet <ArrowUpRight size={14} />
          </LinkButton>
        </div>
      }
    >
      {loading ? (
        <div className="grid gap-4 px-5 pb-5 pt-4 sm:grid-cols-2 sm:px-6">
          <div
            className="col-span-full h-[250px] animate-pulse rounded-[22px]"
            style={{ backgroundColor: BRAND.surfaceMuted }}
          />
          <div
            className="h-[210px] animate-pulse rounded-[22px]"
            style={{ backgroundColor: BRAND.surfaceMuted }}
          />
        </div>
      ) : wallets.length ? (
        <div className="grid gap-4 px-5 pb-5 pt-4 sm:grid-cols-2 sm:px-6">
          {wallets.map((wallet, index) => (
            <WalletCard
              key={wallet.id || wallet.currency || index}
              wallet={wallet}
              isPrimary={index === 0}
              hidden={hidden}
            />
          ))}
        </div>
      ) : (
        <div className="px-5 pb-5 pt-4 sm:px-6">
          <div
            className="rounded-[22px] border border-dashed p-8 text-center"
            style={{ backgroundColor: BRAND.surfaceMuted, borderColor: BRAND.line }}
          >
            <span
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
              style={{ backgroundColor: BRAND.actionSoft, color: BRAND.actionHover }}
            >
              <Wallet size={22} />
            </span>
            <p className="mt-4 text-sm font-extrabold" style={{ color: BRAND.content }}>
              Your wallet is ready
            </p>
            <p
              className="mx-auto mt-1.5 max-w-[260px] text-xs leading-relaxed"
              style={{ color: BRAND.contentMuted }}
            >
              Your balances will appear here when a wallet is available.
            </p>
          </div>
        </div>
      )}
    </Panel>
  );
}

function ActivityRow({ item, onClick }) {
  const Icon =
    item.kind === "notification" ? Bell : item.kind === "offer" ? BriefcaseBusiness : Package;

  const iconStyle =
    item.kind === "notification"
      ? { bg: BRAND.infoSoft, fg: BRAND.info }
      : item.kind === "offer"
      ? { bg: BRAND.infoSoft, fg: BRAND.infoText }
      : { bg: BRAND.actionSoft, fg: BRAND.actionHover };

  return (
    <li style={{ borderColor: BRAND.line }}>
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-[70px] w-full items-center gap-3 px-5 py-3 text-left transition sm:px-6"
        {...hoverBg("transparent", BRAND.surfaceMuted)}
      >
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px]"
          style={{ backgroundColor: iconStyle.bg, color: iconStyle.fg }}
        >
          <Icon size={17} />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className="block truncate text-[13px] font-extrabold"
            style={{ color: BRAND.content }}
          >
            {item.title}
          </span>
          <span className="mt-1 block truncate text-xs" style={{ color: BRAND.contentMuted }}>
            {item.subtitle} · {formatRelative(item.date)}
          </span>
        </span>
        {item.unread && (
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: BRAND.action }}
            aria-label="Unread"
          />
        )}
        {item.status && (
          <span className="hidden shrink-0 sm:block">
            <StatusPill status={item.status} label={item.statusLabel} />
          </span>
        )}
        <ChevronRight size={16} className="shrink-0" style={{ color: BRAND.contentSubtle }} />
      </button>
    </li>
  );
}

function SetupCard({ items, onOpen }) {
  const done = items.filter((item) => item.done).length;
  const missing = items.filter((item) => !item.done);
  const percent = items.length ? Math.round((done / items.length) * 100) : 100;

  return (
    <Panel
      title={missing.length ? "Complete your setup" : "Setup complete"}
      description={
        missing.length
          ? `${done} of ${items.length} steps completed`
          : "Your profile and settings are complete."
      }
      action={
        <span className="text-xs font-black" style={{ color: BRAND.action }}>
          {percent}%
        </span>
      }
    >
      <div className="px-5 pb-5 pt-4 sm:px-6">
        <div
          className="h-2 overflow-hidden rounded-full"
          style={{ backgroundColor: BRAND.surfaceMuted }}
        >
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${percent}%`, backgroundColor: BRAND.action }}
          />
        </div>

        {missing.length ? (
          <ul className="mt-4 space-y-1">
            {missing.map((item) => (
              <li key={item.label}>
                <button
                  type="button"
                  onClick={() => onOpen(item.path)}
                  className="flex min-h-[58px] w-full items-start gap-3 rounded-xl px-2 py-3 text-left transition"
                  {...hoverBg("transparent", BRAND.surfaceMuted)}
                >
                  <span
                    className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                    style={{
                      backgroundColor: BRAND.attentionSoft,
                      color: BRAND.attention,
                    }}
                  >
                    <Clock3 size={14} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className="block text-xs font-extrabold"
                      style={{ color: BRAND.content }}
                    >
                      {item.label}
                    </span>
                    {item.detail && (
                      <span
                        className="mt-1 block text-[11px] leading-4"
                        style={{ color: BRAND.contentMuted }}
                      >
                        {item.detail}
                      </span>
                    )}
                  </span>
                  <ChevronRight
                    size={15}
                    className="mt-1 shrink-0"
                    style={{ color: BRAND.contentSubtle }}
                  />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div
            className="mt-4 flex items-center gap-2 rounded-xl p-3 text-xs font-bold"
            style={{ backgroundColor: BRAND.actionSoft, color: BRAND.successDark }}
          >
            <CheckCircle2 size={16} />
            All setup steps are complete.
          </div>
        )}

        <p className="mt-3 text-[10px] leading-4" style={{ color: BRAND.contentSubtle }}>
          This checklist covers profile and discovery settings only. It isn't identity
          verification or payment-provider approval.
        </p>
      </div>
    </Panel>
  );
}

function DiscoveryCard({ discovery, loading, ready, suspendedUntil, suspended, onManage }) {
  const state = loading
    ? { label: "Loading status", dot: BRAND.contentSubtle, tone: BRAND.surfaceMuted, text: BRAND.contentMuted }
    : suspended
    ? { label: "Temporarily paused", dot: BRAND.danger, tone: BRAND.dangerSoft, text: BRAND.dangerText }
    : ready
    ? { label: "Discoverable", dot: BRAND.action, tone: BRAND.actionSoft, text: BRAND.successDark }
    : { label: "Setup required", dot: BRAND.attention, tone: BRAND.attentionSoft, text: BRAND.attentionText };

  const periods = discovery?.availability?.length || 0;

  return (
    <Panel
      title="Your discoverability"
      description="Manage how customers find and match with you."
      action={
        <LinkButton onClick={onManage}>
          Manage <ArrowUpRight size={14} />
        </LinkButton>
      }
    >
      <div className="space-y-3 px-5 pb-5 pt-4 sm:px-6">
        <div className="rounded-[18px] p-4" style={{ backgroundColor: state.tone }}>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: state.dot }} />
            <p className="text-sm font-black" style={{ color: BRAND.content }}>
              {state.label}
            </p>
          </div>
          <p className="mt-2 text-xs leading-5" style={{ color: state.text, opacity: 0.9 }}>
            {suspended
              ? `Discovery is paused until ${new Date(suspendedUntil).toLocaleString()}.`
              : ready
              ? "Your service categories, service areas, working hours and timezone are configured."
              : "Complete your discovery settings to become eligible for matching."}
          </p>
        </div>

        <div className="rounded-[18px] border p-4" style={{ borderColor: BRAND.line }}>
          <div className="flex items-center gap-2" style={{ color: BRAND.contentSubtle }}>
            <Clock3 size={15} />
            <span className="text-[10px] font-bold uppercase tracking-wider">
              Working timezone
            </span>
          </div>
          <p
            className="mt-2 break-all text-sm font-extrabold"
            style={{ color: BRAND.content }}
          >
            {discovery?.profile?.timezone || "Not confirmed"}
          </p>
          <p className="mt-1 text-xs" style={{ color: BRAND.contentMuted }}>
            {discovery?.profile?.timezone_confirmed
              ? `${plural(periods, "working period", "working periods")} configured.`
              : "Confirm your own local timezone before scheduling can be used."}
          </p>
        </div>

        {!ready && !loading && !suspended && (
          <button
            type="button"
            onClick={onManage}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-extrabold transition"
            style={{ backgroundColor: BRAND.primary, color: BRAND.onBrand }}
            {...hoverBg(BRAND.primary, BRAND.primaryHover)}
          >
            Complete discovery setup
            <ArrowRight size={15} />
          </button>
        )}
      </div>
    </Panel>
  );
}

function Shortcuts({ items, onOpen }) {
  return (
    <Panel title="Quick access">
      <ul className="grid grid-cols-2 gap-2 px-5 pb-5 pt-4 sm:px-6">
        {items.map(({ icon: Icon, label, path }) => (
          <li key={label} className="min-w-0">
            <button
              type="button"
              onClick={() => onOpen(path)}
              className="group flex min-h-[66px] w-full items-center gap-2.5 rounded-[16px] border px-3 text-left transition"
              style={{ borderColor: BRAND.line, backgroundColor: BRAND.card }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = BRAND.actionSoftRing;
                e.currentTarget.style.backgroundColor = BRAND.actionSoft;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = BRAND.line;
                e.currentTarget.style.backgroundColor = BRAND.card;
              }}
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: BRAND.surfaceMuted,
                  color: BRAND.contentMuted,
                }}
              >
                <Icon size={16} />
              </span>
              <span
                className="min-w-0 flex-1 text-[11px] font-extrabold leading-4"
                style={{ color: BRAND.content }}
              >
                {label}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function GoodToKnow({ children }) {
  return (
    <details
      className="group rounded-[22px] border p-5"
      style={{ borderColor: BRAND.line, backgroundColor: BRAND.surfaceMuted }}
    >
      <summary
        className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-3 text-sm font-extrabold [&::-webkit-details-marker]:hidden"
        style={{ color: BRAND.content }}
      >
        <span className="flex items-center gap-2">
          <ShieldCheck size={17} style={{ color: BRAND.action }} />
          Good to know
        </span>
        <ChevronDown
          size={16}
          className="shrink-0 transition-transform group-open:rotate-180"
          style={{ color: BRAND.contentSubtle }}
        />
      </summary>
      <div className="mt-4 space-y-3 text-xs leading-6" style={{ color: BRAND.contentMuted }}>
        {children}
      </div>
    </details>
  );
}

function EmptyActivity() {
  return (
    <div className="px-6 py-10 text-center">
      <span
        className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
        style={{ backgroundColor: BRAND.surfaceMuted, color: BRAND.contentSubtle }}
      >
        <Activity size={21} />
      </span>
      <p className="mt-3 text-sm font-extrabold" style={{ color: BRAND.content }}>
        Nothing to show yet
      </p>
      <p className="mt-1 text-xs" style={{ color: BRAND.contentMuted }}>
        Your errand changes, offers and notifications will appear here.
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    PAGE                                    */
/* -------------------------------------------------------------------------- */

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [profile, setProfile] = useState({});
  const [errands, setErrands] = useState([]);
  const [errandTotal, setErrandTotal] = useState(0);
  const [errandsTruncated, setErrandsTruncated] = useState(false);
  const [offers, setOffers] = useState([]);
  const [directAssignments, setDirectAssignments] = useState([]);
  const [wallets, setWallets] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [notificationUnreadCount, setNotificationUnreadCount] = useState(0);
  const [discovery, setDiscovery] = useState(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errors, setErrors] = useState([]);
  const [activityFilter, setActivityFilter] = useState("all");
  const [workspace, setWorkspace] = useState("customer");
  const [showAllAttention, setShowAllAttention] = useState(false);

  const [discoveryOpen, setDiscoveryOpen] = useState(false);

  const currency = resolveCurrency(
    user?.preferred_currency ||
      profile?.preferred_currency ||
      user?.user_metadata?.preferred_currency
  );

  const firstName =
    profile.first_name ||
    user?.first_name ||
    user?.user_metadata?.first_name ||
    user?.email?.split("@")[0] ||
    "there";

  const roles = useMemo(() => getRoles(user, profile), [user, profile]);
  const hasEranderRole = roles.includes("erander");
  const hasCustomerRole =
    roles.length === 0 ||
    roles.includes("customer") ||
    roles.includes("individual") ||
    roles.includes("business");
  const showCustomer = hasCustomerRole;
  const showErander = hasEranderRole;
  const bothRoles = showCustomer && showErander;
  const activeWorkspace = bothRoles ? workspace : showErander ? "erander" : "customer";
  const isCustomerView = activeWorkspace === "customer";

  const go = useCallback(
    (path) => (path === DISCOVERY_PATH ? setDiscoveryOpen(true) : navigate(path)),
    [navigate]
  );

  /* ---------------------------------------------------------------------- */
  /*                                DATA                                    */
  /* ---------------------------------------------------------------------- */

  const loadDashboard = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);

      const tasks = [
        getAllCustomerErrands(),
        getMyErandOffers(),
        getMyProfile(),
        getWalletOverview({ currency, page: 1, limit: 1 }),
        getNotifications({ limit: 8 }),
      ];
      if (hasEranderRole) {
        tasks.push(getMyDirectAssignments());
        tasks.push(getMyEranderDiscoverySettings());
      }
      const results = await Promise.allSettled(tasks);
      const nextErrors = [];
      let index = 0;

      const errandsResult = results[index++];
      if (errandsResult.status === "fulfilled") {
        setErrands(errandsResult.value.errands || []);
        setErrandTotal(
          Number(errandsResult.value.total ?? errandsResult.value.errands?.length ?? 0)
        );
        setErrandsTruncated(Boolean(errandsResult.value.truncated));
      } else {
        nextErrors.push("Your customer errand overview could not be loaded.");
      }

      const offersResult = results[index++];
      if (offersResult.status === "fulfilled") setOffers(getOffers(offersResult.value));
      else nextErrors.push("Your submitted offers could not be loaded.");

      const profileResult = results[index++];
      if (profileResult.status === "fulfilled") setProfile(getProfile(profileResult.value));
      else nextErrors.push("Some account details could not be loaded.");

      const walletResult = results[index++];
      if (walletResult.status === "fulfilled")
        setWallets(Array.isArray(walletResult.value?.wallets) ? walletResult.value.wallets : []);
      else nextErrors.push("Wallet balances are temporarily unavailable.");

      const notificationResult = results[index++];
      if (notificationResult.status === "fulfilled") {
        const data = unwrap(notificationResult.value);
        setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
        setNotificationUnreadCount(Number(data.unreadCount || 0));
      } else nextErrors.push("Recent notifications are temporarily unavailable.");

      if (hasEranderRole) {
        const assignmentsResult = results[index++];
        if (assignmentsResult.status === "fulfilled") {
          const data = unwrap(assignmentsResult.value);
          setDirectAssignments(Array.isArray(data.assignments) ? data.assignments : []);
        } else nextErrors.push("Direct assignment requests could not be loaded.");

        const discoveryResult = results[index++];
        if (discoveryResult.status === "fulfilled") setDiscovery(unwrap(discoveryResult.value));
        else
          nextErrors.push("Your service-area and availability settings could not be loaded.");
      } else {
        setDirectAssignments([]);
        setDiscovery(null);
      }

      setErrors(nextErrors);
      setLoading(false);
      setRefreshing(false);
    },
    [currency, hasEranderRole]
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  /* ---------------------------------------------------------------------- */
  /*                              SUMMARIES                                 */
  /* ---------------------------------------------------------------------- */

  const customerSummary = useMemo(() => {
    const count = (statuses) =>
      errands.filter((item) => statuses.includes(normalizeStatus(item.status))).length;
    const open = count(["open"]);
    const awaitingFunding = count(["awaiting_funding"]);
    const funded = count(["funded"]);
    const inProgress = count(["in_progress"]);
    const review = count(["completion_submitted"]);
    const disputed = count(["disputed"]);
    const completed = count(["completed"]);
    const active = errands.filter((item) =>
      CUSTOMER_ACTIVE.has(normalizeStatus(item.status))
    ).length;
    const offersWaiting = errands.reduce(
      (sum, item) =>
        sum +
        (normalizeStatus(item.status) === "open"
          ? Math.max(0, Number(item.pending_offers_count || 0))
          : 0),
      0
    );
    return {
      open,
      awaitingFunding,
      funded,
      inProgress,
      review,
      disputed,
      completed,
      active,
      offersWaiting,
    };
  }, [errands]);

  const eranderSummary = useMemo(() => {
    const pendingOffers = offers.filter((offer) => normalizeStatus(offer.status) === "pending");
    const acceptedOffers = offers.filter((offer) => normalizeStatus(offer.status) === "accepted");
    const pendingDirect = directAssignments.filter(
      (item) => normalizeStatus(item.status) === "pending"
    );
    const activeAssignments = acceptedOffers.filter((offer) =>
      ERANDER_ACTIVE.has(getOfferErrandStatus(offer))
    );
    const acceptedDirect = directAssignments.filter(
      (item) =>
        normalizeStatus(item.status) === "accepted" &&
        ERANDER_ACTIVE.has(normalizeStatus(item.errand_status))
    );
    const workInProgress = activeAssignments.filter(
      (offer) => getOfferErrandStatus(offer) === "in_progress"
    );
    const awaitingFunding = activeAssignments.filter((offer) =>
      ["awaiting_funding", "offer_selected", "assigned"].includes(getOfferErrandStatus(offer))
    );
    const funded = activeAssignments.filter((offer) => getOfferErrandStatus(offer) === "funded");
    const completionReview = activeAssignments.filter(
      (offer) => getOfferErrandStatus(offer) === "completion_submitted"
    );
    const activeErrandIds = new Set([
      ...activeAssignments
        .map((offer) => getErrandFromOffer(offer).id || offer.erand_id)
        .filter(Boolean),
      ...acceptedDirect.map((assignment) => assignment.erand_id).filter(Boolean),
    ]);
    return {
      pendingOffers,
      pendingDirect,
      activeAssignmentCount: activeErrandIds.size,
      workInProgress,
      awaitingFunding,
      funded,
      completionReview,
    };
  }, [offers, directAssignments]);

  /* ---------------------------------------------------------------------- */
  /*                             ATTENTION                                  */
  /* ---------------------------------------------------------------------- */

  const attention = useMemo(() => {
    const items = [];

    if (showCustomer) {
      errands.forEach((errand) => {
        const status = normalizeStatus(errand.status);
        const id = errand.id;
        const path = id ? `/dashboard/erands/${encodeURIComponent(id)}` : "/dashboard/erands";
        const title = errand.title || "Your errand";
        const base = { role: "customer" };

        if (status === "completion_submitted") {
          items.push({
            ...base,
            key: `review-${id}`,
            icon: CheckCircle2,
            tone: "attention",
            title,
            detail: "Your erander submitted the work for your review.",
            action: "Review",
            path,
          });
        } else if (status === "awaiting_funding") {
          items.push({
            ...base,
            key: `fund-${id}`,
            icon: Wallet,
            tone: "attention",
            title,
            detail: "Funding is required before the errand can proceed.",
            action: "Fund",
            path,
          });
        } else if (status === "disputed") {
          items.push({
            ...base,
            key: `dispute-${id}`,
            icon: AlertCircle,
            tone: "danger",
            title,
            detail: "This errand is under dispute. Check the latest update.",
            action: "View",
            path,
          });
        } else if (status === "open" && Number(errand.pending_offers_count || 0) > 0) {
          const count = Number(errand.pending_offers_count);
          items.push({
            ...base,
            key: `offers-${id}`,
            icon: Inbox,
            tone: "attention",
            title,
            detail: `${count} proposal${count === 1 ? "" : "s"} still awaiting your decision.`,
            action: "Compare",
            path: id ? `/dashboard/erands/${encodeURIComponent(id)}/offers` : path,
          });
        }
      });
    }

    if (showErander) {
      directAssignments
        .filter((item) => normalizeStatus(item.status) === "pending")
        .forEach((assignment) => {
          items.push({
            role: "erander",
            key: `direct-${assignment.id}`,
            icon: UserCheck,
            tone: "attention",
            title:
              assignment.title || assignment.reference_code || "Direct assignment request",
            detail: "A customer selected you directly. Accept or decline this request.",
            action: "Respond",
            path: "/dashboard/direct-assignments",
          });
        });

      offers
        .filter((offer) => normalizeStatus(offer.status) === "accepted")
        .forEach((offer) => {
          const status = getOfferErrandStatus(offer);
          const errand = getErrandFromOffer(offer);
          const id = offer.id || offer.offer_id;
          const path = id
            ? `/dashboard/my-offers/${encodeURIComponent(id)}`
            : "/dashboard/my-offers";
          const title = errand.title || offer.errand_title || "Your accepted offer";
          const base = { role: "erander" };

          if (status === "funded") {
            items.push({
              ...base,
              key: `start-${id}`,
              icon: BriefcaseBusiness,
              tone: "info",
              title,
              detail:
                "Customer funding is in place. Check the fund-release request status before starting.",
              action: "Open",
              path,
            });
          } else if (status === "in_progress") {
            items.push({
              ...base,
              key: `progress-${id}`,
              icon: Activity,
              tone: "info",
              title,
              detail:
                "This assignment is in progress. Submit completion when the agreed work is done.",
              action: "Open",
              path,
            });
          } else if (status === "completion_submitted") {
            items.push({
              ...base,
              key: `settle-${id}`,
              icon: Clock3,
              tone: "attention",
              title,
              detail:
                "Completion has been submitted. Settlement is pending the errand's final review.",
              action: "View",
              path,
            });
          } else if (status === "disputed") {
            items.push({
              ...base,
              key: `erander-dispute-${id}`,
              icon: AlertCircle,
              tone: "danger",
              title,
              detail: "This assignment is under dispute. Review the latest information.",
              action: "View",
              path,
            });
          }
        });
    }

    return items;
  }, [errands, offers, directAssignments, showCustomer, showErander]);

  const attentionCounts = useMemo(
    () => ({
      customer: attention.filter((item) => item.role === "customer").length,
      erander: attention.filter((item) => item.role === "erander").length,
    }),
    [attention]
  );

  const viewAttention = useMemo(
    () => attention.filter((item) => item.role === activeWorkspace),
    [attention, activeWorkspace]
  );

  /* ---------------------------------------------------------------------- */
  /*                              ACTIVITY                                  */
  /* ---------------------------------------------------------------------- */

  const activity = useMemo(() => {
    const notificationItems = notifications.map((notification) => ({
      id: `notification-${notification.id}`,
      kind: "notification",
      title: notification.title || "ERANDER update",
      subtitle: notification.body || "You have a new account update.",
      date: notification.created_at,
      unread: !notification.read_at,
      path: isInternalPath(notification.action_url) ? notification.action_url : "/dashboard",
    }));

    const offerItems = offers.map((offer) => {
      const errand = getErrandFromOffer(offer);
      const offerId = offer.id || offer.offer_id;
      return {
        id: `offer-${offerId || offer.created_at}`,
        kind: "offer",
        title: errand.title || offer.errand_title || "Your submitted offer",
        subtitle: "Offer you submitted",
        status: offer.status,
        statusLabel: offerStatusLabel(offer.status),
        date: offer.updated_at || offer.created_at,
        path: offerId
          ? `/dashboard/my-offers/${encodeURIComponent(offerId)}`
          : "/dashboard/my-offers",
      };
    });

    const errandItems = errands.map((errand) => ({
      id: `errand-${errand.id}`,
      kind: "errand",
      title: errand.title || "Your errand request",
      subtitle: `Errand ${errand.reference_code || ""} · ${humanize(errand.status)}`.trim(),
      status: errand.status,
      date: errand.updated_at || errand.created_at,
      path: errand.id
        ? `/dashboard/erands/${encodeURIComponent(errand.id)}`
        : "/dashboard/erands",
    }));

    return [...notificationItems, ...offerItems, ...errandItems]
      .filter((item) => item.date)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [notifications, offers, errands]);

  const visibleActivity = activity
    .filter(
      (item) =>
        activityFilter === "all" ||
        (activityFilter === "updates"
          ? item.kind === "notification"
          : item.kind !== "notification")
    )
    .slice(0, 7);

  /* ---------------------------------------------------------------------- */
  /*                              READINESS                                 */
  /* ---------------------------------------------------------------------- */

  const readiness = useMemo(() => {
    const nameReady = Boolean(
      profile.first_name || profile.display_name || user?.user_metadata?.first_name
    );
    const phoneReady = Boolean(profile.phone || user?.phone);
    const profileReady = nameReady && phoneReady;
    const settings = discovery || {};
    const categoriesReady = Array.isArray(settings.categories) && settings.categories.length > 0;
    const areasReady =
      Array.isArray(settings.service_areas) &&
      settings.service_areas.some((area) => area.is_active !== false);
    const hoursReady =
      Array.isArray(settings.availability) &&
      settings.availability.some((slot) => slot.is_available !== false);
    const timezoneReady =
      settings.profile?.timezone_confirmed === true && Boolean(settings.profile?.timezone);

    const customerItems = [
      {
        done: nameReady,
        label: "Add your name",
        detail: "Help other marketplace members recognise your account.",
        path: "/dashboard/profile",
      },
      {
        done: phoneReady,
        label: "Add a contact phone number",
        detail: "Keep your account contact details current.",
        path: "/dashboard/profile",
      },
    ];
    const eranderItems = [
      {
        done: profileReady,
        label: "Complete your personal profile",
        detail: "Add your name and contact details.",
        path: "/dashboard/profile",
      },
      {
        done: categoriesReady,
        label: "Choose your service categories",
        detail: "Tell customers which errands you are prepared to handle.",
        path: "/dashboard/erander-discovery-settings",
      },
      {
        done: areasReady,
        label: "Add your service areas",
        detail: "Set the places where customers can find you. Your home address stays private.",
        path: "/dashboard/erander-discovery-settings",
      },
      {
        done: hoursReady,
        label: "Set your working hours",
        detail: "Availability helps matching and response-time calculations.",
        path: "/dashboard/erander-discovery-settings",
      },
      {
        done: timezoneReady,
        label: "Confirm your local timezone",
        detail: "Use your own IANA timezone, wherever you work in the world.",
        path: "/dashboard/erander-discovery-settings",
      },
    ];
    return {
      customerItems,
      eranderItems,
      categoriesReady,
      areasReady,
      hoursReady,
      timezoneReady,
    };
  }, [profile, user, discovery]);

  const discoverySuspendedUntil = discovery?.profile?.discovery_suspended_until;
  const isDiscoverySuspended =
    discoverySuspendedUntil && new Date(discoverySuspendedUntil).getTime() > Date.now();
  const discoveryReady =
    readiness.categoriesReady &&
    readiness.areasReady &&
    readiness.hoursReady &&
    readiness.timezoneReady;

  /* ---------------------------------------------------------------------- */
  /*                              VIEW CONFIG                               */
  /* ---------------------------------------------------------------------- */

  const customerMetrics = [
    {
      icon: ClipboardList,
      label: "Open requests",
      value: customerSummary.open,
      hint: "Waiting for offers",
      path: "/dashboard/erands",
      tone: "action",
    },
    {
      icon: Inbox,
      label: "Offers to decide",
      value: customerSummary.offersWaiting,
      hint: "Proposals pending",
      path: "/dashboard/erands",
      tone: "attention",
    },
    {
      icon: Wallet,
      label: "Awaiting funding",
      value: customerSummary.awaitingFunding,
      hint: "Funding required",
      path: "/dashboard/erands",
      tone: "attention",
    },
    {
      icon: BriefcaseBusiness,
      label: "Underway",
      value: customerSummary.inProgress + customerSummary.funded,
      hint: "Funded or in progress",
      path: "/dashboard/erands",
      tone: "info",
    },
    {
      icon: ClipboardCheck,
      label: "To review",
      value: customerSummary.review,
      hint: "Check submitted work",
      path: "/dashboard/erands",
      tone: "attention",
    },
    {
      icon: CheckCircle2,
      label: "Completed",
      value: customerSummary.completed,
      hint: "Successfully finished",
      path: "/dashboard/erands",
      tone: "action",
    },
  ];

  const eranderMetrics = [
    {
      icon: Inbox,
      label: "Offers awaiting reply",
      value: eranderSummary.pendingOffers.length,
      hint: "Customer decision pending",
      path: "/dashboard/my-offers",
      tone: "attention",
    },
    {
      icon: UserCheck,
      label: "Direct requests",
      value: eranderSummary.pendingDirect.length,
      hint: "Accept or decline",
      path: "/dashboard/direct-assignments",
      tone: "attention",
    },
    {
      icon: BriefcaseBusiness,
      label: "Active assignments",
      value: eranderSummary.activeAssignmentCount,
      hint: "Accepted work",
      path: "/dashboard/my-offers",
      tone: "info",
    },
    {
      icon: Wallet,
      label: "Agreement / funding",
      value: eranderSummary.awaitingFunding.length,
      hint: "Terms and funding stage",
      path: "/dashboard/my-offers",
      tone: "attention",
    },
    {
      icon: Activity,
      label: "In progress",
      value: eranderSummary.workInProgress.length,
      hint: "Work underway",
      path: "/dashboard/my-offers",
      tone: "info",
    },
    {
      icon: ClipboardCheck,
      label: "Completion submitted",
      value: eranderSummary.completionReview.length,
      hint: "Awaiting finalisation",
      path: "/dashboard/my-offers",
      tone: "action",
    },
  ];

  const metrics = isCustomerView ? customerMetrics : eranderMetrics;
  const roleActive = isCustomerView ? showCustomer : showErander;
  const setupItems = isCustomerView ? readiness.customerItems : readiness.eranderItems;

  const shortcuts = [
    isCustomerView &&
      showCustomer && { icon: Plus, label: "Post an errand", path: "/dashboard/erands/new" },
    isCustomerView &&
      showCustomer && { icon: ClipboardList, label: "My errands", path: "/dashboard/erands" },
    isCustomerView &&
      showCustomer && {
        icon: Heart,
        label: "Favourite eranders",
        path: "/dashboard/favorite-erranders",
      },
    !isCustomerView &&
      showErander && {
        icon: Compass,
        label: "Available errands",
        path: "/dashboard/available-errands",
      },
    !isCustomerView &&
      showErander && { icon: BriefcaseBusiness, label: "My offers", path: "/dashboard/my-offers" },
    !isCustomerView &&
      showErander && {
        icon: UserCheck,
        label: "Direct requests",
        path: "/dashboard/direct-assignments",
      },
    { icon: Wallet, label: "Wallet", path: "/dashboard/wallet" },
    { icon: MessageCircle, label: "Messages", path: "/chat" },
    { icon: Bell, label: "Notifications", path: "/dashboard/notifications" },
    { icon: CircleHelp, label: "Help & support", path: "/dashboard/support" },
  ].filter(Boolean);

  const lead = loading
    ? "Preparing your marketplace workspace."
    : viewAttention.length
    ? `${plural(viewAttention.length, "thing needs", "things need")} your attention.`
    : "Everything is looking good. Here's your marketplace overview.";

  const primaryAction =
    isCustomerView && showCustomer
      ? { label: "Post an errand", icon: Plus, path: "/dashboard/erands/new" }
      : showErander
      ? { label: "Explore errands", icon: Compass, path: "/dashboard/available-errands" }
      : null;

  const filterOptions = [
    { value: "all", label: "All activity" },
    { value: "updates", label: "Notifications" },
    { value: "work", label: "Errands & offers" },
  ];

  /* ---------------------------------------------------------------------- */
  /*                                 RENDER                                 */
  /* ---------------------------------------------------------------------- */

  return (
    <DashboardLayout title="Dashboard" description="Your ERANDER marketplace workspace.">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        <ActionBanner />

        {/* WELCOME HEADER */}
        <header className="dash-hero rounded-[28px] px-5 py-7 sm:px-8 sm:py-9">
          <div className="dash-hero-ring pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full" />
          <div className="dash-hero-ring pointer-events-none absolute -right-8 -top-20 h-56 w-56 rounded-full" />
          <div className="dash-hero-glow pointer-events-none absolute -bottom-32 right-32 h-64 w-64 rounded-full blur-3xl" />

          <div className="relative flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
            <div className="min-w-0">
              <p className="dash-hero-subtle text-[11px] font-extrabold uppercase tracking-[0.16em]">
                {new Intl.DateTimeFormat(undefined, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                }).format(new Date())}
              </p>

              <h1 className="mt-3 break-words text-[28px] font-black tracking-tight sm:text-[36px]">
                {greeting()}, {firstName}
              </h1>

              <p className="dash-hero-muted mt-2 max-w-xl text-sm leading-6" aria-live="polite">
                {lead}
              </p>
            </div>

            <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => loadDashboard({ silent: true })}
                disabled={refreshing || loading}
                aria-label="Refresh dashboard"
                className="dash-hero-ghost inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold disabled:opacity-50"
              >
                <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
                Refresh
              </button>

              {primaryAction && (
                <button
                  type="button"
                  onClick={() => go(primaryAction.path)}
                  className="dash-hero-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-xs font-black"
                >
                  <primaryAction.icon size={16} />
                  {primaryAction.label}
                  <ArrowUpRight size={15} />
                </button>
              )}
            </div>
          </div>

          <div className="dash-hero-divider dash-hero-subtle relative mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-t pt-5 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-2">
              <span className="dash-hero-dot h-2 w-2 rounded-full" />
              ERANDER marketplace
            </span>
            <span className="dash-hero-divider hidden h-3 border-l sm:block" />
            <span>
              {loading
                ? "Updating your overview"
                : `${plural(errandTotal, "customer request", "customer requests")} in your account`}
            </span>
          </div>
        </header>

        {/* WORKSPACE SWITCH */}
        {bothRoles && (
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-black" style={{ color: BRAND.content }}>
                Your workspace
              </p>
              <p className="mt-1 text-xs" style={{ color: BRAND.contentMuted }}>
                Switch between your marketplace roles.
              </p>
            </div>
            <WorkspaceSwitch
              value={activeWorkspace}
              onChange={(value) => {
                setWorkspace(value);
                setShowAllAttention(false);
              }}
              counts={attentionCounts}
            />
          </div>
        )}

        {/* DATA ERRORS */}
        {errors.length > 0 && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between"
            style={{
              borderColor: BRAND.attentionBorder,
              backgroundColor: BRAND.attentionSoft,
            }}
          >
            <div>
              <p className="text-sm font-extrabold" style={{ color: BRAND.attentionText }}>
                Some dashboard information is unavailable
              </p>
              <p
                className="mt-1 text-xs leading-5"
                style={{ color: BRAND.attentionText, opacity: 0.85 }}
              >
                {errors.join(" ")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => loadDashboard({ silent: true })}
              disabled={refreshing}
              className="inline-flex min-h-10 shrink-0 items-center gap-2 text-xs font-extrabold underline underline-offset-2"
              style={{ color: BRAND.attentionText }}
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              Try again
            </button>
          </div>
        )}

        {/* MAIN GRID */}
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_350px]">
          <main className="min-w-0 space-y-6">
            {!loading && viewAttention.length > 0 && (
              <AttentionPanel
                items={viewAttention}
                expanded={showAllAttention}
                onToggle={() => setShowAllAttention((value) => !value)}
                onOpen={go}
              />
            )}

            {!loading && roleActive && viewAttention.length === 0 && errors.length === 0 && (
              <AllClear />
            )}

            {roleActive && (
              <section
                aria-label={isCustomerView ? "My errands overview" : "My work overview"}
                className="space-y-4"
              >
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p
                      className="text-[10px] font-black uppercase tracking-[0.15em]"
                      style={{ color: BRAND.action }}
                    >
                      Overview
                    </p>
                    <h2
                      className="mt-1 text-xl font-black tracking-tight"
                      style={{ color: BRAND.content }}
                    >
                      {isCustomerView ? "Your errands" : "Your work"}
                    </h2>
                    <p className="mt-1 text-xs" style={{ color: BRAND.contentMuted }}>
                      {isCustomerView
                        ? "A snapshot of your customer activity."
                        : "A snapshot of your erander activity."}
                    </p>
                  </div>
                  <LinkButton
                    onClick={() => go(isCustomerView ? "/dashboard/erands" : "/dashboard/my-offers")}
                  >
                    View all <ArrowUpRight size={14} />
                  </LinkButton>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {metrics.map((metric) => (
                    <Metric
                      key={metric.label}
                      {...metric}
                      loading={loading}
                      onClick={() => go(metric.path)}
                    />
                  ))}
                </div>

                <div
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[11px]"
                  style={{ color: BRAND.contentMuted }}
                >
                  {isCustomerView ? (
                    <>
                      <span>{plural(errandTotal, "request", "requests")} in total</span>
                      <span>{customerSummary.active} active</span>
                      {customerSummary.disputed > 0 && (
                        <span className="font-bold" style={{ color: BRAND.danger }}>
                          {customerSummary.disputed} under dispute
                        </span>
                      )}
                      {errandsTruncated && (
                        <span>Showing latest {errands.length.toLocaleString()} requests.</span>
                      )}
                    </>
                  ) : (
                    <>
                      <span>
                        {plural(
                          eranderSummary.activeAssignmentCount,
                          "active assignment",
                          "active assignments"
                        )}
                      </span>
                      <span>{eranderSummary.funded.length} funded</span>
                    </>
                  )}
                </div>
              </section>
            )}

            <WalletStrip wallets={wallets} loading={loading} onOpen={() => go("/dashboard/wallet")} />

            {!isCustomerView && showErander && (
              <DiscoveryCard
                discovery={discovery}
                loading={loading}
                ready={discoveryReady}
                suspended={Boolean(isDiscoverySuspended)}
                suspendedUntil={discoverySuspendedUntil}
                onManage={() => go("/dashboard/erander-discovery-settings")}
              />
            )}

            <Panel
              title="Recent activity"
              description="Keep up with what's happening across your marketplace."
              action={
                <LinkButton onClick={() => go("/dashboard/notifications")}>
                  View all <ArrowUpRight size={14} />
                </LinkButton>
              }
            >
              <div
                role="group"
                aria-label="Filter recent activity"
                className="flex gap-2 overflow-x-auto px-5 pt-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:px-6"
              >
                {filterOptions.map((filter) => {
                  const active = activityFilter === filter.value;
                  return (
                    <button
                      key={filter.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActivityFilter(filter.value)}
                      className="min-h-9 shrink-0 rounded-full border px-3.5 text-[11px] font-extrabold transition"
                      style={{
                        backgroundColor: active ? BRAND.primary : BRAND.card,
                        borderColor: active ? BRAND.primary : BRAND.line,
                        color: active ? BRAND.onBrand : BRAND.contentMuted,
                      }}
                    >
                      {filter.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 border-t" style={{ borderColor: BRAND.line }}>
                {loading ? (
                  <div className="space-y-3 px-5 py-5 sm:px-6">
                    {[0, 1, 2].map((item) => (
                      <div
                        key={item}
                        className="h-14 animate-pulse rounded-xl"
                        style={{ backgroundColor: BRAND.surfaceMuted }}
                      />
                    ))}
                  </div>
                ) : visibleActivity.length ? (
                  <ul>
                    {visibleActivity.map((item, index) => (
                      <div
                        key={item.id}
                        className={index > 0 ? "border-t" : ""}
                        style={{ borderColor: BRAND.line }}
                      >
                        <ActivityRow item={item} onClick={() => go(item.path)} />
                      </div>
                    ))}
                  </ul>
                ) : (
                  <EmptyActivity />
                )}
              </div>
            </Panel>
          </main>

          <aside className="min-w-0 space-y-5">
            {roleActive && <SetupCard items={setupItems} onOpen={go} />}

            <Shortcuts items={shortcuts} onOpen={go} />

            {roleActive && (
              <GoodToKnow>
                {isCustomerView ? (
                  <p>
                    When an erander is assigned, their required security-deposit status is
                    shown on the errand details. Private wallet balances are never shown to
                    customers.
                  </p>
                ) : (
                  <>
                    <p>
                      ERANDER v1 requires a 100% security-deposit reservation for each
                      applicable accepted errand before you can request execution-fund
                      release. The reservation is not a platform fee.
                    </p>
                    <p>
                      Response reliability is a private discovery action, separate from
                      customer ratings. The expectation is a reply within 30 minutes of your
                      declared active availability.
                    </p>
                    <p>
                      Your availability and response windows use the timezone you confirm in
                      your erander settings.
                    </p>
                  </>
                )}
              </GoodToKnow>
            )}

            {/* NOTIFICATIONS CARD */}
            <button
              type="button"
              onClick={() => go("/dashboard/notifications")}
              className="group flex w-full items-center gap-4 rounded-[22px] border p-5 text-left transition"
              style={{ borderColor: BRAND.line, backgroundColor: BRAND.card }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = BRAND.actionSoftRing;
                e.currentTarget.style.boxShadow = `0 4px 16px ${mix(BRAND.content, 8)}`;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = BRAND.line;
                e.currentTarget.style.boxShadow = "none";
              }}
            >
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px]"
                style={{ backgroundColor: BRAND.infoSoft, color: BRAND.info }}
              >
                <Bell size={19} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-extrabold" style={{ color: BRAND.content }}>
                  Notifications
                </span>
                <span className="mt-1 block text-xs" style={{ color: BRAND.contentMuted }}>
                  {notificationUnreadCount > 0
                    ? `${notificationUnreadCount} unread update${notificationUnreadCount === 1 ? "" : "s"}`
                    : "You're up to date"}
                </span>
              </span>
              {notificationUnreadCount > 0 && (
                <span
                  className="flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-[10px] font-black"
                  style={{
                    backgroundColor: BRAND.actionSoft,
                    color: BRAND.actionHover,
                  }}
                >
                  {notificationUnreadCount}
                </span>
              )}
              <ChevronRight
                size={17}
                className="shrink-0 transition group-hover:translate-x-0.5"
                style={{ color: BRAND.contentSubtle }}
              />
            </button>
          </aside>
        </div>

        <footer
          className="flex flex-col items-center justify-between gap-2 border-t pt-5 text-center sm:flex-row sm:text-left"
          style={{ borderColor: BRAND.line }}
        >
          <p className="text-[10px] font-semibold" style={{ color: BRAND.contentSubtle }}>
            ERANDER · Get things done.
          </p>
          <p className="text-[10px]" style={{ color: BRAND.contentSubtle }}>
            Your marketplace workspace
          </p>
        </footer>
      </div>

      <EranderDiscoveryModal
        isOpen={discoveryOpen}
        onClose={() => setDiscoveryOpen(false)}
        onSaved={() => loadDashboard({ silent: true })}
      />
    </DashboardLayout>
  );
}
