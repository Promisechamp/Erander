import { chatHasMessages, formatRelative, dayLabel, timeOnly, initials, riskLevel, RISK_ORDER } from "./chatMonitoringUtils";
import ViewSwitch from "@/components/data-table/ViewSwitch";
import RecordsExport from "@/components/data-table/RecordsExport";
import useViewPrefs from "@/components/data-table/useViewPrefs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Modal from "@/components/Modal";
import QuickReasons from "@/components/QuickReasons";
import { SelectInput } from "@/components/ui";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Eye,
  Flag,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useSearchParams } from "react-router-dom";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import PrivateChatImage from "@/pages/chat/PrivateChatImage";
import { getAdminChatDetails, listAdminChatReports, listAdminChats, updateAdminChatReport } from "@/services/chat/chatApi";

const ACCESS_REASONS = [
  ["reported_conversation", "Reviewing a reported conversation"],
  ["fraud_prevention", "Fraud prevention / off-platform activity"],
  ["safety_review", "Trust and safety review"],
  ["customer_support", "Customer support case"],
  ["legal_compliance", "Legal or compliance request"],
  ["quality_review", "Authorized quality review"],
];
const REPORT_LABELS = {
  fraud_scam: "Fraud or scam", harassment: "Harassment", abuse: "Abuse",
  unsafe_request: "Unsafe request", off_platform_contact: "Off-platform contact",
  spam: "Spam", other: "Other",
};
const SEVERE_REPORTS = new Set(["fraud_scam", "harassment", "abuse", "unsafe_request"]);

const cn = (...values) => values.filter(Boolean).join(" ");

const focusRing =
  "focus:outline-none focus-visible:border-[var(--erander-action)] focus-visible:shadow-[var(--ring-action)]";

const TONES = {
  danger: "bg-[var(--erander-danger-soft)] text-[var(--erander-danger-text)]",
  warning: "bg-[var(--erander-warning-soft)] text-[var(--erander-warning-text)]",
  success: "bg-[var(--erander-success-soft)] text-[var(--erander-success-dark)]",
  info: "bg-[var(--erander-info-soft)] text-[var(--erander-info-text)]",
  neutral: "bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]",
};

const FLAG_BORDER = "border-[color-mix(in_srgb,var(--erander-warning-text)_45%,transparent)]";

/* ------------------------------- helpers --------------------------------- */

function HighlightedMessage({ text, flags = [] }) {
  if (!text) return null;
  const terms = [...new Set(flags.flatMap((flag) => flag.matches || []).filter(Boolean))];
  const ranges = [];
  for (const term of terms) {
    let start = 0;
    while (start < text.length) {
      const index = text.toLowerCase().indexOf(term.toLowerCase(), start);
      if (index < 0) break;
      ranges.push([index, index + term.length]);
      start = index + Math.max(term.length, 1);
    }
  }
  if (!ranges.length) return text;
  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
  }
  const nodes = [];
  let cursor = 0;
  merged.forEach(([start, end], index) => {
    if (start > cursor) nodes.push(<span key={`plain-${index}`}>{text.slice(cursor, start)}</span>);
    nodes.push(
      <mark
        key={`flag-${index}`}
        className={cn("rounded px-0.5 font-bold ring-1", TONES.warning, "ring-[color-mix(in_srgb,var(--erander-warning-text)_40%,transparent)]")}
      >
        {text.slice(start, end)}
      </mark>
    );
    cursor = end;
  });
  if (cursor < text.length) nodes.push(<span key="plain-tail">{text.slice(cursor)}</span>);
  return nodes;
}

/* ------------------------------ small pieces ----------------------------- */

function Avatar({ name, tone = "neutral", size = "md" }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-extrabold",
        size === "sm" ? "h-7 w-7 text-[10px]" : "h-9 w-9 text-xs",
        tone === "brand" ? "bg-[var(--erander-action-soft)] text-[var(--erander-brand-text)]" : TONES.neutral
      )}
    >
      {initials(name)}
    </span>
  );
}

function StatusPill({ status }) {
  const open = status === "open";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide",
        open ? TONES.success : TONES.neutral
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", open ? "bg-[var(--erander-action)]" : "bg-[var(--erander-text-subtle)]")} />
      {status || "unknown"}
    </span>
  );
}

function StatTile({ label, value, hint, tone = "neutral", icon: Icon, onClick, active, className }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      {...(onClick ? { type: "button", onClick, "aria-pressed": Boolean(active) } : {})}
      className={cn(
        "min-w-0 rounded-2xl border bg-[var(--erander-white)] px-4 py-3.5 text-left transition",
        active ? "border-[var(--erander-action)] shadow-[var(--ring-action)]" : "border-[var(--erander-border)]",
        onClick ? cn("hover:border-[var(--erander-border-strong)]", focusRing) : "",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-xs font-semibold text-[var(--erander-text-muted)]">{label}</p>
        <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg", TONES[tone])}>
          <Icon size={14} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-1.5 truncate text-2xl font-extrabold tracking-tight tabular-nums text-[var(--erander-text)]">{value}</p>
      {hint ? <p className="mt-0.5 truncate text-[11px] text-[var(--erander-text-subtle)]">{hint}</p> : null}
    </Tag>
  );
}

function LoadingRows() {
  return (
    <div className="divide-y divide-[var(--erander-border-soft)]" aria-hidden="true">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 p-4">
          <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-[var(--erander-surface-muted)]" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-3.5 w-2/5 animate-pulse rounded-full bg-[var(--erander-surface-muted)]" />
            <div className="h-3 w-3/5 animate-pulse rounded-full bg-[var(--erander-surface-muted)]" />
            <div className="h-3 w-1/3 animate-pulse rounded-full bg-[var(--erander-surface-muted)]" />
          </div>
          <div className="hidden h-9 w-28 shrink-0 animate-pulse rounded-full bg-[var(--erander-surface-muted)] sm:block" />
        </div>
      ))}
    </div>
  );
}

function EmptyState({ icon: Icon, title, text }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <span className={cn("flex h-14 w-14 items-center justify-center rounded-full", TONES.neutral)}>
        <Icon size={24} aria-hidden="true" />
      </span>
      <div>
        <p className="text-sm font-extrabold text-[var(--erander-text)]">{title}</p>
        <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-[var(--erander-text-muted)]">{text}</p>
      </div>
    </div>
  );
}

function Chip({ active, onClick, children, icon: Icon }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition",
        focusRing,
        active
          ? "border-[var(--erander-brand)] bg-[var(--erander-brand)] text-white"
          : "border-[var(--erander-border)] bg-[var(--erander-white)] text-[var(--erander-text-muted)] hover:border-[var(--erander-border-strong)] hover:text-[var(--erander-text)]"
      )}
    >
      {Icon ? <Icon size={13} aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

function ConversationRow({ chat, onReview, layout = "list" }) {
  const risk = riskLevel(chat);
  const flaggedCount = Number(chat.flagged_messages) || 0;
  const reportCount = Number(chat.open_reports) || 0;

  return (
    <li className={layout === "cards" ? "min-w-0" : "group relative"}>
      {risk !== "none" && layout !== "cards" ? (
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-y-3 left-0 w-1 rounded-r-full",
            risk === "high" ? "bg-[var(--erander-danger-text)]" : "bg-[var(--erander-warning-text)]"
          )}
        />
      ) : null}

      <div className={cn(
        "group flex gap-3 transition",
        layout === "cards"
          ? "h-full flex-col rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-white)] p-4 shadow-[var(--shadow-erander-card)] hover:border-[var(--erander-border-strong)] hover:shadow-md"
          : "flex-col px-4 py-4 hover:bg-[var(--erander-surface-muted)] sm:flex-row sm:items-center sm:gap-4 sm:px-5"
      )} style={layout === "cards" && risk !== "none" ? { borderTopWidth: 3, borderTopColor: risk === "high" ? "var(--erander-danger-text)" : "var(--erander-warning-text)" } : undefined}>
        {/* participants */}
        <div className="flex shrink-0 items-center -space-x-2" aria-hidden="true">
          <span className="rounded-full ring-2 ring-[var(--erander-white)]"><Avatar name={chat.customer_name} /></span>
          <span className="rounded-full ring-2 ring-[var(--erander-white)]"><Avatar name={chat.erander_name} tone="brand" /></span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="truncate text-sm font-extrabold text-[var(--erander-text)]">{chat.errand_title || "Untitled errand"}</p>
            {chat.reference_code ? (
              <span className="rounded-md bg-[var(--erander-surface-muted)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--erander-text-muted)]">
                {chat.reference_code}
              </span>
            ) : null}
            <StatusPill status={chat.status} />
          </div>

          <p className="mt-1 truncate text-xs text-[var(--erander-text-muted)]">
            <span className="font-semibold text-[var(--erander-text)]">{chat.customer_name}</span>
            <span className="mx-1.5 text-[var(--erander-text-subtle)]">with</span>
            <span className="font-semibold text-[var(--erander-text)]">{chat.erander_name}</span>
          </p>

          {chat.last_message_body || chat.last_message_at ? (
            <p className="mt-1.5 line-clamp-1 rounded-lg bg-[var(--erander-surface-muted)] px-2.5 py-1.5 text-xs text-[var(--erander-text-muted)] group-hover:bg-[var(--erander-white)]">
              {chat.last_message_body || "Attachment"}
            </p>
          ) : null}

          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            {reportCount > 0 ? (
              <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5", TONES.danger)}>
                <ShieldAlert size={11} aria-hidden="true" />
                {reportCount} open report{reportCount === 1 ? "" : "s"}
              </span>
            ) : null}
            {flaggedCount > 0 || chat.risk_review_required ? (
              <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5", TONES.warning)}>
                <AlertTriangle size={11} aria-hidden="true" />
                {flaggedCount > 0 ? `${flaggedCount} flagged message${flaggedCount === 1 ? "" : "s"}` : "Needs review"}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1 text-[var(--erander-text-subtle)]">
              <Clock size={11} aria-hidden="true" />
              {formatRelative(chat.last_message_at)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onReview(chat)}
          className={cn(
            "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full px-4 text-xs font-extrabold transition",
            focusRing,
            risk === "none"
              ? "border border-[var(--erander-border)] text-[var(--erander-text)] hover:border-[var(--erander-border-strong)] hover:bg-[var(--erander-white)]"
              : "bg-[var(--erander-action)] text-[#062b21] hover:bg-[#2fe0aa]"
          )}
        >
          <Eye size={14} aria-hidden="true" /> Review
        </button>
      </div>
    </li>
  );
}

function ReportRow({ report, onOpen }) {
  const severe = SEVERE_REPORTS.has(report.reason_code);
  return (
    <li className="flex flex-col gap-3 px-4 py-4 transition hover:bg-[var(--erander-surface-muted)] sm:flex-row sm:items-center sm:gap-4 sm:px-5">
      <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", severe ? TONES.danger : TONES.warning)}>
        <Flag size={16} aria-hidden="true" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide", severe ? TONES.danger : TONES.warning)}>
            {REPORT_LABELS[report.reason_code] || report.reason_code}
          </span>
          <span className="text-[11px] font-semibold text-[var(--erander-text-subtle)]" title={new Date(report.created_at).toLocaleString()}>
            {formatRelative(report.created_at)}
          </span>
        </div>
        <p className="mt-1.5 truncate text-sm font-extrabold text-[var(--erander-text)]">
          {report.errand_title}
          {report.reference_code ? <span className="ml-2 font-mono text-[11px] font-bold text-[var(--erander-text-subtle)]">{report.reference_code}</span> : null}
        </p>
        <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-[var(--erander-text-muted)]">
          Reported by <span className="font-semibold text-[var(--erander-text)]">{report.reporter_name}</span>
          {report.description ? ` — ${report.description}` : ""}
        </p>
      </div>

      <button
        type="button"
        onClick={() => onOpen(report)}
        className={cn(
          "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--erander-action)] px-4 text-xs font-extrabold text-[#062b21] transition hover:bg-[#2fe0aa]",
          focusRing
        )}
      >
        Open chat <ArrowRight size={14} aria-hidden="true" />
      </button>
    </li>
  );
}

const fieldClass =
  "w-full rounded-xl border border-[var(--erander-border)] bg-[var(--erander-white)] text-[var(--erander-text)] placeholder:text-[var(--erander-text-subtle)] hover:border-[var(--erander-border-strong)] focus:border-[var(--erander-action)] focus:shadow-[var(--ring-action)] focus:outline-none";

/* -------------------------------- page ----------------------------------- */

const COLUMNS = [
  ["reference_code", "Reference"], ["errand_title", "Errand"], ["customer_name", "Customer"], ["erander_name", "Erander"],
  ["status", "Status"], ["open_reports", "Open reports"], ["flagged_messages", "Flagged"], ["last_message_at", "Last message"],
];

function ChatTable({ chats, onReview }) {
  return (
    <div className="max-h-[70vh] overflow-auto">
      <table className="w-full min-w-max border-separate border-spacing-0 text-left text-xs text-content">
        <thead>
          <tr className="bg-surface-muted">
            {COLUMNS.map(([key, label]) => (
              <th key={key} scope="col" className="sticky top-0 z-10 whitespace-nowrap border-b border-line px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider text-content-muted">
                {label}
              </th>
            ))}
            <th scope="col" className="sticky top-0 z-10 border-b border-line bg-surface-muted px-4 py-3"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {chats.map((chat) => (
            <tr key={chat.id} className="group transition hover:bg-surface-muted">
              {COLUMNS.map(([key]) => (
                <td key={key} className="whitespace-nowrap border-b border-line-soft px-4 py-3 text-content">
                  {key === "last_message_at" && chat[key] ? new Date(chat[key]).toLocaleString() : chat[key] ?? "—"}
                </td>
              ))}
              <td className="border-b border-line-soft px-4 py-3 text-right">
                <button type="button" onClick={() => onReview(chat)} className="rounded-full px-3 py-1.5 text-xs font-extrabold text-brand transition hover:bg-brand-pale focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">Review</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AdminChatsPage() {
  const { admin } = useAdminAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const errandIdFilter = searchParams.get("errandId") || "";
  const canManage = admin?.permissions?.includes("*") || admin?.permissions?.includes("chats:manage");
  const [tab, setTab] = useState("conversations");
  const [chats, setChats] = useState([]);
  const viewPrefs = useViewPrefs("chats", "conversations");
  const view = viewPrefs.view;
  const [reports, setReports] = useState([]);
  const [search, setSearch] = useState("");
  const [flagged, setFlagged] = useState(false);
  const [status, setStatus] = useState("all");
  const [sortBy, setSortBy] = useState("recent");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 50, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [accessReason, setAccessReason] = useState("reported_conversation");
  const [accessPromptOpen, setAccessPromptOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [loadingOlderMessages, setLoadingOlderMessages] = useState(false);
  const [hasOlderMessages, setHasOlderMessages] = useState(false);
  const [resolution, setResolution] = useState("");
  const [reportStatus, setReportStatus] = useState("under_review");
  const [updatingReport, setUpdatingReport] = useState(false);
  const bottomRef = useRef(null);
  const scrolledFor = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [chatResult, reportResult] = await Promise.all([
        listAdminChats({ search, flagged, status, errandId: errandIdFilter, page }),
        listAdminChatReports("active"),
      ]);
      // Only list conversations that actually contain at least one message.
      const rawChats = chatResult?.data?.chats || [];
      const conversationsWithMessages = rawChats.filter(chatHasMessages);
      setChats(conversationsWithMessages);
      setPagination(chatResult?.data?.pagination || { page, pageSize: 50, total: 0, totalPages: 1 });
      setReports(reportResult?.data?.reports || []);
    } catch (error) {
      toast.error(error?.message || "Unable to load chat monitoring records.");
    } finally { setLoading(false); }
  }, [search, flagged, status, errandIdFilter, page]);

  useEffect(() => { const timer = setTimeout(load, 180); return () => clearTimeout(timer); }, [load]);
  useEffect(() => { setPage(1); }, [search, flagged, status, errandIdFilter]);

  /* Jump to the latest message the first time a conversation opens. */
  useEffect(() => {
    const id = detail?.chat?.id;
    if (!id || scrolledFor.current === id) return;
    scrolledFor.current = id;
    window.requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ block: "end" }));
  }, [detail]);

  const openDetail = async (chat, reason = null) => {
    setSelected(chat);
    setDetail(null);
    setReportStatus("under_review");
    setResolution("");
    if (!reason) {
      setAccessPromptOpen(true);
      return;
    }
    setAccessReason(reason);
    setAccessPromptOpen(false);
    setDetailLoading(true);
    try {
      const result = await getAdminChatDetails(chat.id || chat.chat_id, reason, { limit: 100 });
      setDetail(result?.data || null);
      setHasOlderMessages((result?.data?.messages || []).length === 100);
    } catch (error) {
      toast.error(error?.message || "Unable to open this conversation.");
      setSelected(null);
    } finally { setDetailLoading(false); }
  };

  const closeDetail = () => {
    setSelected(null);
    setDetail(null);
    setAccessPromptOpen(false);
    scrolledFor.current = null;
  };

  const confirmPrivateAccess = async () => {
    if (!selected) return;
    await openDetail(selected, accessReason);
  };

  const loadEarlierAdminMessages = async () => {
    if (!selected || !detail?.messages?.length || loadingOlderMessages || !hasOlderMessages) return;
    setLoadingOlderMessages(true);
    try {
      const result = await getAdminChatDetails(selected.id || selected.chat_id, accessReason, {
        before: detail.messages[0].created_at,
        limit: 100,
      });
      const older = result?.data?.messages || [];
      setDetail((current) => {
        const merged = new Map((current?.messages || []).map((message) => [message.id, message]));
        older.forEach((message) => merged.set(message.id, message));
        return { ...current, ...result.data, messages: [...merged.values()].sort((a, b) => new Date(a.created_at) - new Date(b.created_at)) };
      });
      setHasOlderMessages(older.length === 100);
    } catch (error) {
      toast.error(error?.message || "Unable to load earlier messages.");
    } finally { setLoadingOlderMessages(false); }
  };

  const updateReport = async (report) => {
    if (!canManage) return;
    if (["resolved", "dismissed"].includes(reportStatus) && !resolution.trim()) {
      toast.error("Add a resolution note before closing this report.");
      return;
    }
    setUpdatingReport(true);
    try {
      await updateAdminChatReport(report.id, { status: reportStatus, resolutionNote: resolution });
      toast.success("Report updated.");
      setResolution("");
      await load();
      if (selected) await openDetail(selected, accessReason);
    } catch (error) { toast.error(error?.message || "Unable to update the report."); }
    finally { setUpdatingReport(false); }
  };

  const currentReport = detail?.reports?.find((report) => report.status === "open" || report.status === "under_review");

  /* ----- at-a-glance numbers (derived from what's loaded) ----- */
  const summary = useMemo(() => ({
    open: chats.filter((chat) => chat.status === "open").length,
    flaggedChats: chats.filter((chat) => riskLevel(chat) !== "none").length,
    flaggedMessages: chats.reduce((sum, chat) => sum + (Number(chat.flagged_messages) || 0), 0),
  }), [chats]);

  const sortedChats = useMemo(() => {
    if (sortBy !== "risk") return chats;
    return [...chats].sort((a, b) => {
      const byRisk = RISK_ORDER[riskLevel(a)] - RISK_ORDER[riskLevel(b)];
      if (byRisk) return byRisk;
      return new Date(b.last_message_at || 0) - new Date(a.last_message_at || 0);
    });
  }, [chats, sortBy]);

  const hasFilters = Boolean(search || flagged || status !== "all");
  const clearFilters = () => { setSearch(""); setFlagged(false); setStatus("all"); };

  /* detail-modal derived values */
  const detailStats = useMemo(() => {
    const messages = detail?.messages || [];
    return {
      total: messages.length,
      flagged: messages.filter((message) => message.risk_review_required).length,
      reports: detail?.reports?.length || 0,
    };
  }, [detail]);

  return (
    <div className="space-y-6">
      {/* ------------------------------ Header ------------------------------ */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-success">ERANDER administration</p>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-brand sm:text-3xl">Chat monitoring</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-content-muted">
            Review errand conversations, reported content, and messages flagged for possible off-platform contact. Every private chat access is audited.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[11px] font-extrabold", TONES.warning)}>
            <ShieldCheck size={14} aria-hidden="true" />
            Authorized access only
          </span>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            aria-label="Refresh"
            title="Refresh"
            className={cn("inline-flex h-10 items-center justify-center gap-2 rounded-full border border-line bg-surface-white px-3.5 text-xs font-bold text-content-muted transition hover:border-line-strong hover:text-content disabled:opacity-50", focusRing)}
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      {/* ------------------------------ At a glance ------------------------------ */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile
          className="col-span-2 lg:col-span-1"
          label="Conversations"
          value={loading ? "—" : Number(pagination.total || 0).toLocaleString()}
          hint={hasFilters ? "Filters applied" : "All with messages"}
          icon={MessageCircle}
          tone="info"
        />
        <StatTile
          label="Open now"
          value={loading ? "—" : summary.open}
          hint="On this page"
          icon={Clock}
          tone="success"
          active={status === "open"}
          onClick={() => { setTab("conversations"); setStatus((value) => (value === "open" ? "all" : "open")); }}
        />
        <StatTile
          label="Flagged chats"
          value={loading ? "—" : summary.flaggedChats}
          hint={loading ? "" : `${summary.flaggedMessages} flagged message${summary.flaggedMessages === 1 ? "" : "s"}`}
          icon={AlertTriangle}
          tone={summary.flaggedChats ? "warning" : "neutral"}
          active={flagged}
          onClick={() => { setTab("conversations"); setFlagged((value) => !value); }}
        />
        <StatTile
          label="Open reports"
          value={loading ? "—" : reports.length}
          hint={reports.length ? "Needs a decision" : "Nothing waiting"}
          icon={ShieldAlert}
          tone={reports.length ? "danger" : "neutral"}
          active={tab === "reports"}
          onClick={() => setTab("reports")}
        />
      </div>

      {/* --------------------------- Errand filter -------------------------- */}
      {errandIdFilter ? (
        <div className={cn("flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs", TONES.info)}>
          <span className="min-w-0 break-all">
            Showing conversations linked to errand <strong>{errandIdFilter}</strong>
          </span>
          <button
            type="button"
            onClick={() => {
              const next = new URLSearchParams(searchParams);
              next.delete("errandId");
              setSearchParams(next);
            }}
            className="shrink-0 font-extrabold underline underline-offset-2"
          >
            Clear errand filter
          </button>
        </div>
      ) : null}

      {/* ------------------------------ Tabs -------------------------------- */}
      <div role="tablist" aria-label="Chat monitoring sections" className="inline-flex gap-1 rounded-full bg-[var(--erander-surface-muted)] p-1">
        {[
          { value: "conversations", label: "Conversations", icon: MessageCircle, count: null },
          { value: "reports", label: "Reports", icon: Flag, count: reports.length },
        ].map(({ value, label, icon: Icon, count }) => {
          const active = tab === value;
          return (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(value)}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-full border border-transparent px-4 text-[13px] font-bold transition",
                focusRing,
                active
                  ? "bg-[var(--erander-white)] text-[var(--erander-text)] shadow-[var(--shadow-erander-card)]"
                  : "text-[var(--erander-text-muted)] hover:text-[var(--erander-text)]"
              )}
            >
              <Icon size={14} aria-hidden="true" />
              {label}
              {count ? (
                <span className="rounded-full bg-[var(--erander-danger-text)] px-1.5 py-0.5 text-[10px] font-black tabular-nums text-[var(--erander-white)]">{count}</span>
              ) : null}
            </button>
          );
        })}
      </div>

      {tab === "conversations" ? (
        <section className="overflow-hidden rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-white)] shadow-[var(--shadow-erander-card)]">
          {/* Toolbar */}
          <div className="space-y-3 border-b border-[var(--erander-border-soft)] p-4">
            <div className="relative min-w-0">
              <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--erander-text-subtle)]" aria-hidden="true" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search errand, reference, customer, erander"
                aria-label="Search conversations"
                className={cn(fieldClass, "h-11 rounded-full pl-10 pr-10 text-sm")}
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--erander-text-subtle)] hover:text-[var(--erander-text)]"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5">
              {[["all", "All"], ["open", "Open"], ["closed", "Closed"]].map(([value, label]) => (
                <Chip key={value} active={status === value} onClick={() => setStatus(value)}>{label}</Chip>
              ))}
              <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-[var(--erander-border)]" />
              <Chip active={flagged} onClick={() => setFlagged((value) => !value)} icon={AlertTriangle}>Flagged only</Chip>
              <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-[var(--erander-border)]" />
              <Chip active={sortBy === "risk"} onClick={() => setSortBy((value) => (value === "risk" ? "recent" : "risk"))} icon={ShieldAlert}>
                Highest risk first
              </Chip>
              {hasFilters ? (
                <button type="button" onClick={clearFilters} className="ml-1 shrink-0 text-xs font-extrabold text-[var(--erander-brand-text)] underline underline-offset-2">
                  Reset
                </button>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 p-3">
            <ViewSwitch value={view} onChange={viewPrefs.setView} label="Conversation view" />
            <RecordsExport
              rows={sortedChats}
              page={page}
              columns={COLUMNS.map(([key]) => key)}
              section="chats"
              dataset="conversations"
              noun="conversations"
              disabled={loading || !sortedChats.length}
            />
          </div>
          {loading ? (
            <LoadingRows />
          ) : sortedChats.length === 0 ? (
            <EmptyState
              icon={MessageCircle}
              title={hasFilters ? "No conversations match" : "No conversations with messages"}
              text={hasFilters ? "Try different filters or clear the search." : "Only conversations that contain at least one message are shown here."}
            />
          ) : (
            view === "table" ? (
              <ChatTable chats={sortedChats} onReview={openDetail} />
            ) : (
              <ul className={view === "cards" ? "grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3" : "divide-y divide-[var(--erander-border-soft)]"}>
                {sortedChats.map((chat) => (
                  <ConversationRow key={chat.id} chat={chat} onReview={openDetail} layout={view} />
                ))}
              </ul>
            )
          )}

          {pagination.totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--erander-border-soft)] bg-[var(--erander-surface-muted)] px-4 py-3">
              <p className="text-xs text-[var(--erander-text-muted)]">
                Showing <span className="font-semibold text-[var(--erander-text)]">{Math.min((page - 1) * pagination.pageSize + 1, pagination.total)}</span>
                {"–"}
                <span className="font-semibold text-[var(--erander-text)]">{Math.min(page * pagination.pageSize, pagination.total)}</span>
                {" of "}
                <span className="font-semibold text-[var(--erander-text)]">{pagination.total}</span> conversations
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  className={cn("h-9 rounded-full border border-[var(--erander-border)] bg-[var(--erander-white)] px-4 text-xs font-extrabold text-[var(--erander-text)] transition hover:border-[var(--erander-border-strong)] disabled:opacity-40", focusRing)}
                >
                  Previous
                </button>
                <span className="text-xs font-semibold text-[var(--erander-text-muted)]">
                  {page} / {pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages || loading}
                  onClick={() => setPage((value) => Math.min(pagination.totalPages, value + 1))}
                  className={cn("h-9 rounded-full border border-[var(--erander-border)] bg-[var(--erander-white)] px-4 text-xs font-extrabold text-[var(--erander-text)] transition hover:border-[var(--erander-border-strong)] disabled:opacity-40", focusRing)}
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </section>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-white)] shadow-[var(--shadow-erander-card)]">
          <div className="border-b border-[var(--erander-border-soft)] p-4 sm:px-5">
            <h2 className="font-extrabold text-[var(--erander-text)]">Open chat reports</h2>
            <p className="mt-1 text-xs leading-5 text-[var(--erander-text-muted)]">
              Reports remain available even if a participant hides or deletes the conversation from their own list.
            </p>
          </div>
          {loading ? (
            <LoadingRows />
          ) : reports.length === 0 ? (
            <EmptyState icon={ShieldCheck} title="No open reports" text="There are no open reports at the moment." />
          ) : (
            <ul className="divide-y divide-[var(--erander-border-soft)]">
              {reports.map((report) => (
                <ReportRow
                  key={report.id}
                  report={report}
                  onOpen={(item) => {
                    setTab("conversations");
                    openDetail({ id: item.chat_id }, "reported_conversation");
                  }}
                />
              ))}
            </ul>
          )}
        </section>
      )}

      {/* ------------------------------ Detail modal ------------------------------ */}
      {selected ? (
        <Modal
          isOpen
          onClose={closeDetail}
          icon={ShieldCheck}
          subtitle="Private conversation review"
          title={detail?.chat?.errand_title || "Conversation details"}
          description={`${detail?.chat?.reference_code || ""} · Access reason: ${ACCESS_REASONS.find(([v]) => v === accessReason)?.[1] || ""}`}
          size="xl"
        >
          {accessPromptOpen ? (
            <div className="mx-auto w-full max-w-lg p-6 sm:p-10">
              <span className={cn("mx-auto flex h-14 w-14 items-center justify-center rounded-full", TONES.warning)}>
                <ShieldCheck size={25} aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-center text-lg font-extrabold text-[var(--erander-text)]">Why do you need to view this chat?</h3>
              <p className="mt-2 text-center text-sm leading-6 text-[var(--erander-text-muted)]">
                Private conversations are only opened for an authorized purpose. Your reason and access time will be recorded in the audit history.
              </p>
              <label className="mt-5 block text-xs font-bold text-[var(--erander-text)]">
                Access reason
                <SelectInput
                  value={accessReason}
                  onChange={(event) => setAccessReason(event.target.value)}
                >
                  {ACCESS_REASONS.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </SelectInput>
              </label>
              <button
                type="button"
                onClick={confirmPrivateAccess}
                className={cn("mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--erander-action)] px-4 text-sm font-extrabold text-[#062b21] transition hover:bg-[#2fe0aa]", focusRing)}
              >
                Continue to conversation <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          ) : detailLoading ? (
            <div role="status" className="flex flex-col items-center gap-3 p-12 text-center text-sm text-[var(--erander-text-muted)]">
              <RefreshCw size={20} className="animate-spin text-[var(--erander-action)]" aria-hidden="true" />
              Loading conversation and recording access…
            </div>
          ) : detail ? (
            <div className="min-h-0 flex-1 overflow-y-auto">
              {/* Participants + counts */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--erander-border-soft)] p-4 sm:px-5">
                <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={detail.chat.customer_name} />
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold uppercase tracking-wide text-[var(--erander-text-subtle)]">Customer</p>
                      <p className="truncate text-sm font-extrabold text-[var(--erander-text)]">{detail.chat.customer_name}</p>
                    </div>
                  </div>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={detail.chat.erander_name} tone="brand" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold uppercase tracking-wide text-[var(--erander-text-subtle)]">Erander</p>
                      <p className="truncate text-sm font-extrabold text-[var(--erander-text)]">{detail.chat.erander_name}</p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
                  <span className={cn("rounded-full px-2.5 py-1", TONES.neutral)}>{detailStats.total} messages</span>
                  {detailStats.flagged ? <span className={cn("rounded-full px-2.5 py-1", TONES.warning)}>{detailStats.flagged} flagged</span> : null}
                  {detailStats.reports ? <span className={cn("rounded-full px-2.5 py-1", TONES.danger)}>{detailStats.reports} report{detailStats.reports === 1 ? "" : "s"}</span> : null}
                </div>
              </div>

              <div className="grid min-h-[400px] lg:grid-cols-[minmax(0,1fr)_320px]">
                {/* Transcript */}
                <section className="min-w-0 space-y-3 border-b border-[var(--erander-border-soft)] p-4 sm:p-5 lg:border-b-0 lg:border-r">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-[var(--erander-text)]">Transcript</h3>
                    <span className="text-[11px] text-[var(--erander-text-subtle)]">Read-only · immutable history</span>
                  </div>

                  {hasOlderMessages ? (
                    <div className="flex justify-center">
                      <button
                        type="button"
                        onClick={loadEarlierAdminMessages}
                        disabled={loadingOlderMessages}
                        className={cn("h-9 rounded-full border border-[var(--erander-border)] bg-[var(--erander-white)] px-4 text-[11px] font-extrabold text-[var(--erander-text-muted)] hover:border-[var(--erander-border-strong)] disabled:opacity-50", focusRing)}
                      >
                        {loadingOlderMessages ? "Loading…" : "Load earlier messages"}
                      </button>
                    </div>
                  ) : null}

                  {(detail.messages || []).map((message, index, list) => {
                    const fromCustomer = message.sender_id === detail.chat.customer_id;
                    const previous = list[index - 1];
                    const newDay = !previous || new Date(previous.created_at).toDateString() !== new Date(message.created_at).toDateString();
                    const reported = detail.reports?.some((report) => report.message_id === message.id);

                    return (
                      <div key={message.id} className="space-y-3">
                        {newDay ? (
                          <div className="flex items-center gap-3 pt-1" role="separator">
                            <span className="h-px flex-1 bg-[var(--erander-border-soft)]" />
                            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[var(--erander-text-subtle)]">{dayLabel(message.created_at)}</span>
                            <span className="h-px flex-1 bg-[var(--erander-border-soft)]" />
                          </div>
                        ) : null}

                        <article className={cn("flex", fromCustomer ? "justify-start" : "justify-end")}>
                          <div
                            className={cn(
                              "min-w-0 max-w-[92%] rounded-2xl border px-3.5 py-2.5 sm:max-w-[85%]",
                              fromCustomer
                                ? "rounded-tl-md border-[var(--erander-border)] bg-[var(--erander-surface-muted)]"
                                : "rounded-tr-md border-[var(--erander-action-ring)] bg-[var(--erander-action-soft)]",
                              message.risk_review_required ? FLAG_BORDER : ""
                            )}
                          >
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <p className="text-xs font-extrabold text-[var(--erander-text)]">{message.sender_name}</p>
                              <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--erander-text-subtle)]">
                                {fromCustomer ? "Customer" : "Erander"}
                              </span>
                              {reported ? (
                                <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-extrabold", TONES.danger)}>Reported</span>
                              ) : null}
                            </div>

                            {message.body ? (
                              <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-[var(--erander-text)]">
                                <HighlightedMessage text={message.body} flags={message.risk_flags || []} />
                              </p>
                            ) : null}

                            {message.attachment_id ? (
                              <PrivateChatImage
                                src={`${import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "")}/admin/chats/attachments/${message.attachment_id}?reason=${accessReason}`}
                                alt={message.original_filename || "Chat attachment"}
                                className="mt-2 max-h-64 rounded-xl object-contain"
                              />
                            ) : null}

                            {message.risk_review_required ? (
                              <div className={cn("mt-2.5 rounded-xl p-2.5", TONES.warning)}>
                                <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wide">
                                  <AlertTriangle size={12} aria-hidden="true" /> Flagged for review
                                </p>
                                {(message.risk_flags || []).map((flag) => (
                                  <p key={flag.type} className="mt-1 text-xs">
                                    <strong className="capitalize">{flag.type.replaceAll("_", " ")}:</strong> {(flag.matches || []).join(" · ")}
                                  </p>
                                ))}
                              </div>
                            ) : null}

                            <time dateTime={message.created_at} title={new Date(message.created_at).toLocaleString()} className="mt-1.5 block text-right text-[10px] font-semibold text-[var(--erander-text-subtle)]">
                              {timeOnly(message.created_at)}
                            </time>
                          </div>
                        </article>
                      </div>
                    );
                  })}
                  <div ref={bottomRef} />
                </section>

                {/* Case panel */}
                <aside className="min-w-0 space-y-4 bg-[var(--erander-surface-muted)] p-4 sm:p-5">
                  <div>
                    <h3 className="text-sm font-extrabold text-[var(--erander-text)]">Reports</h3>
                    {detail.reports?.length ? (
                      detail.reports.map((report) => (
                        <div key={report.id} className="mt-2 rounded-xl border border-[var(--erander-border)] bg-[var(--erander-white)] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-extrabold", SEVERE_REPORTS.has(report.reason_code) ? TONES.danger : TONES.warning)}>
                              {REPORT_LABELS[report.reason_code] || report.reason_code}
                            </span>
                            <span className="text-[10px] font-extrabold uppercase tracking-wide text-[var(--erander-text-subtle)]">{String(report.status || "").replaceAll("_", " ")}</span>
                          </div>
                          <p className="mt-2 text-xs leading-5 text-[var(--erander-text-muted)]">{report.description || "No additional details."}</p>
                          <p className="mt-1 text-[10px] text-[var(--erander-text-subtle)]">Reported by {report.reporter_name}</p>
                          {report.resolution_note ? (
                            <p className="mt-2 rounded-lg bg-[var(--erander-surface-muted)] p-2 text-[11px] leading-4 text-[var(--erander-text-muted)]">
                              <strong className="text-[var(--erander-text)]">Resolution:</strong> {report.resolution_note}
                            </p>
                          ) : null}
                        </div>
                      ))
                    ) : (
                      <p className="mt-2 text-xs text-[var(--erander-text-muted)]">No reports submitted.</p>
                    )}
                  </div>

                  {currentReport && canManage ? (
                    <div className="rounded-xl border border-[var(--erander-border)] bg-[var(--erander-white)] p-3">
                      <h3 className="text-sm font-extrabold text-[var(--erander-text)]">Resolve report</h3>
                      <SelectInput
                        value={reportStatus}
                        onChange={(event) => setReportStatus(event.target.value)}
                        className={cn(fieldClass, "mt-3 px-2.5 py-2 text-xs")}
                      >
                        <option value="under_review">Under review</option>
                        <option value="resolved">Resolved</option>
                        <option value="dismissed">Dismissed</option>
                      </SelectInput>
                      <textarea
                        value={resolution}
                        onChange={(event) => setResolution(event.target.value)}
                        rows={3}
                        placeholder="Resolution note"
                        className={cn(fieldClass, "mt-2 px-2.5 py-2 text-xs")}
                      />
                      <QuickReasons className="mt-2" context="chat-report" value={resolution} onPick={setResolution} disabled={updatingReport} />
                      <button
                        type="button"
                        disabled={updatingReport}
                        onClick={() => updateReport(currentReport)}
                        className={cn("mt-2 inline-flex h-10 w-full items-center justify-center rounded-full bg-[var(--erander-action)] px-3 text-xs font-extrabold text-[#062b21] transition hover:bg-[#2fe0aa] disabled:opacity-50", focusRing)}
                      >
                        {updatingReport ? "Saving…" : "Update report"}
                      </button>
                    </div>
                  ) : null}

                  <details className="group rounded-xl border border-[var(--erander-border)] bg-[var(--erander-white)]">
                    <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-sm font-extrabold text-[var(--erander-text)] [&::-webkit-details-marker]:hidden">
                      Conversation events
                      <span className="rounded-full bg-[var(--erander-surface-muted)] px-2 py-0.5 text-[10px] font-black tabular-nums text-[var(--erander-text-muted)]">{(detail.events || []).length}</span>
                    </summary>
                    <ul className="space-y-1.5 border-t border-[var(--erander-border-soft)] px-3 py-2.5">
                      {(detail.events || []).length ? (detail.events || []).map((event) => (
                        <li key={event.id} className="text-[11px] text-[var(--erander-text-muted)]">
                          <span className="font-bold capitalize text-[var(--erander-text)]">{event.event_type.replaceAll("_", " ")}</span>
                          <span className="block text-[10px] text-[var(--erander-text-subtle)]">{new Date(event.created_at).toLocaleString()}</span>
                        </li>
                      )) : <li className="text-[11px] text-[var(--erander-text-subtle)]">No events recorded.</li>}
                    </ul>
                  </details>

                  <details className="group rounded-xl border border-[var(--erander-border)] bg-[var(--erander-white)]">
                    <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-sm font-extrabold text-[var(--erander-text)] [&::-webkit-details-marker]:hidden">
                      Admin access history
                      <span className="rounded-full bg-[var(--erander-surface-muted)] px-2 py-0.5 text-[10px] font-black tabular-nums text-[var(--erander-text-muted)]">{(detail.accessLogs || []).length}</span>
                    </summary>
                    <ul className="space-y-1.5 border-t border-[var(--erander-border-soft)] px-3 py-2.5">
                      {(detail.accessLogs || []).length ? (detail.accessLogs || []).map((log) => (
                        <li key={log.id} className="text-[11px] text-[var(--erander-text-muted)]">
                          <span className="font-bold text-[var(--erander-text)]">{log.admin_name}</span>
                          <span className="block text-[10px] capitalize text-[var(--erander-text-subtle)]">
                            {log.access_reason.replaceAll("_", " ")} · {new Date(log.accessed_at).toLocaleString()}
                          </span>
                        </li>
                      )) : <li className="text-[11px] text-[var(--erander-text-subtle)]">No access recorded.</li>}
                    </ul>
                  </details>
                </aside>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-[var(--erander-text-muted)]">Conversation could not be loaded.</div>
          )}
        </Modal>
      ) : null}
    </div>
  );
}
