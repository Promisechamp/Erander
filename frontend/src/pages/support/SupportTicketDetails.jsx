import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Info,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
  ShieldCheck,
  Tag,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import WorkspacePage from "@/components/ui/WorkspacePage";


import { useWorkspace } from "@/workspaces/WorkspaceContext";
import {
  getSupportTicketDetails,
  sendSupportTicketMessage,
} from "@/services/support/supportApi";

import SupportStatusBadge from "./SupportStatusBadge";
import {
  formatSupportDate,
  getApiErrorMessage,
  getCategoryLabel,
  getMessagesFromResponse,
  getPriorityLabel,
  getTicketFromResponse,
} from "./supportUtils";

/* -------------------------------------------------------------------------- */
/*                                  CONSTANTS                                 */
/* -------------------------------------------------------------------------- */

const EASE = [0.22, 1, 0.36, 1];
const MAX_LENGTH = 5000;
const COUNTER_THRESHOLD = 4000;
const REQUEST_PREVIEW_LIMIT = 140;

const CHIP_TONE = {
  success: "bg-[var(--erander-success-soft)] text-[var(--erander-success-dark)]",
  attention:
    "border border-[var(--erander-warning-border)] bg-[var(--erander-warning-soft)] text-[var(--erander-warning-text)]",
  danger: "bg-[var(--erander-danger-soft)] text-[var(--erander-danger-text)]",
  info: "border border-[var(--erander-info-border)] bg-[var(--erander-info-soft)] text-[var(--erander-info-text)]",
  neutral: "bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]",
};

const PRIORITY_TONE = {
  low: "neutral",
  normal: "info",
  high: "attention",
  urgent: "danger",
};

const sectionReveal = (i = 0) => ({
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.38, delay: 0.03 + i * 0.04, ease: EASE },
});

const cn = (...classes) => classes.filter(Boolean).join(" ");

/* -------------------------------------------------------------------------- */
/*                                   HELPERS                                  */
/* -------------------------------------------------------------------------- */

function timeOnly(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(date);
}

function dayLabel(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86400000);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Yesterday";
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  }).format(date);
}

const dayKey = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "unknown"
    : `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};

/* -------------------------------------------------------------------------- */
/*                          SKELETON — SAME PATTERN                           */
/* -------------------------------------------------------------------------- */

function Pulse({ className = "", rounded = "rounded-lg" }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse bg-[var(--erander-surface-muted)]", rounded, className)}
    />
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading support conversation">
      <span className="sr-only">Loading support conversation…</span>

      <div className="relative h-1 w-full overflow-hidden rounded-full bg-[var(--erander-surface-muted)]">
        <motion.div
          className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-[var(--erander-action)]"
          initial={{ x: "-100%" }}
          animate={{ x: "300%" }}
          transition={{ duration: 1.3, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>

      {/* Compact header */}
      <div className="space-y-3">
        <Pulse className="h-4 w-40" />
        <Pulse className="h-7 w-2/3 max-w-md" />
        <div className="flex gap-2">
          <Pulse className="h-6 w-20" rounded="rounded-full" />
          <Pulse className="h-6 w-24" rounded="rounded-full" />
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="overflow-hidden rounded-2xl border border-[var(--erander-border)] bg-surface-white">
          <div className="flex items-center gap-3 border-b border-[var(--erander-border-soft)] px-5 py-3.5 sm:px-6">
            <Pulse className="h-9 w-9" rounded="rounded-xl" />
            <div className="flex-1 space-y-1.5">
              <Pulse className="h-3.5 w-28" />
              <Pulse className="h-2.5 w-40" />
            </div>
            <Pulse className="h-6 w-16" rounded="rounded-full" />
          </div>
          <div className="space-y-3 bg-[color-mix(in_srgb,var(--erander-surface)_40%,transparent)] p-5">
            {[0, 1, 2].map((i) => (
              <div key={i} className={cn("flex gap-2", i % 2 ? "justify-end" : "")}>
                <Pulse className="h-8 w-8 shrink-0" rounded="rounded-full" />
                <Pulse className="h-16 w-3/5" rounded="rounded-2xl" />
              </div>
            ))}
          </div>
          <div className="border-t border-[var(--erander-border-soft)] p-4">
            <Pulse className="h-16 w-full" rounded="rounded-3xl" />
          </div>
        </section>

        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="space-y-3 rounded-2xl border border-[var(--erander-border)] bg-surface-white p-5"
            >
              <Pulse className="h-4 w-32" />
              <Pulse className="h-3 w-full" />
              <Pulse className="h-3 w-2/3" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                SMALL PIECES                                */
/* -------------------------------------------------------------------------- */

function Chip({ tone = "neutral", icon: Icon, children }) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-extrabold",
        CHIP_TONE[tone] || CHIP_TONE.neutral
      )}
    >
      {Icon ? <Icon size={11} className="shrink-0" aria-hidden="true" /> : null}
      <span className="truncate">{children}</span>
    </span>
  );
}

function PriorityBadge({ priority }) {
  const tone = PRIORITY_TONE[priority] || "info";
  return <Chip tone={tone}>{getPriorityLabel(priority)} priority</Chip>;
}

function DetailRow({ icon: Icon, label, children }) {
  return (
    <div className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]">
        <Icon size={14} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <dt className="text-[11px] font-semibold text-[var(--erander-text-muted)]">{label}</dt>
        <dd className="break-words text-[13px] font-bold leading-5 text-[var(--erander-text)]">{children}</dd>
      </div>
    </div>
  );
}

function TicketDetails({ ticket }) {
  return (
    <section className="rounded-2xl border border-[var(--erander-border)] bg-surface-white p-4 shadow-[var(--shadow-erander-card)]">
      <h2 className="mb-3 text-[13px] font-extrabold text-[var(--erander-text)]">Ticket details</h2>
      <dl className="divide-y divide-[var(--erander-border-soft)]">
        <DetailRow icon={Tag} label="Category">
          {getCategoryLabel(ticket.category)}
        </DetailRow>
        <DetailRow icon={ShieldCheck} label="Request type">
          {ticket.ticket_type === "issue" ? "Errand issue" : "General support"}
        </DetailRow>
        <DetailRow icon={CalendarDays} label="Created">
          {formatSupportDate(ticket.created_at, true)}
        </DetailRow>
        <DetailRow icon={Clock3} label="Last updated">
          {formatSupportDate(ticket.updated_at, true)}
        </DetailRow>
      </dl>
    </section>
  );
}

/* Phones and tablets: the request and details fold away above the chat. */
function MobileInfo({ ticket }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2.5 rounded-2xl border border-[var(--erander-border)] bg-surface-white px-3.5 py-2.5 text-left shadow-[var(--shadow-erander-card)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)]"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]">
          <Info size={14} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-extrabold text-[var(--erander-text)]">Request &amp; ticket details</span>
          <span className="block truncate text-[11px] text-[var(--erander-text-muted)]">
            {getCategoryLabel(ticket.category)} · Created {formatSupportDate(ticket.created_at)}
          </span>
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={cn("shrink-0 text-[var(--erander-text-muted)] transition-transform", open && "rotate-180")}
        />
      </button>

      {open ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <CollapsibleRequest description={ticket.description} />
          <TicketDetails ticket={ticket} />
        </div>
      ) : null}
    </div>
  );
}

function DaySeparator({ value }) {
  return (
    <li
      role="separator"
      className="flex items-center gap-3 py-2"
      aria-label={dayLabel(value)}
    >
      <span className="h-px flex-1 bg-[var(--erander-border-soft)]" />
      <span className="rounded-full bg-surface-white px-3 py-1 text-[11px] font-bold text-[var(--erander-text-muted)] ring-1 ring-inset ring-[var(--erander-border)]">
        {dayLabel(value)}
      </span>
      <span className="h-px flex-1 bg-[var(--erander-border-soft)]" />
    </li>
  );
}

function MessageBubble({ message, isOwnMessage, showName, showAvatar }) {
  const isAdmin = message.sender_type === "admin";
  const sender = isOwnMessage
    ? "You"
    : isAdmin
      ? "ERANDER Support"
      : message.sender_name || "Support participant";

  return (
    <li className={cn("flex items-end gap-2", isOwnMessage ? "flex-row-reverse" : "flex-row")}>
      <span className="h-7 w-7 shrink-0" aria-hidden="true">
        {showAvatar && (
          <span
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-full",
              isAdmin
                ? "bg-[var(--erander-brand)] text-[var(--erander-action)]"
                : isOwnMessage
                  ? "bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]"
                  : "bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]"
            )}
          >
            {isAdmin ? <ShieldCheck size={14} /> : <UserRound size={14} />}
          </span>
        )}
      </span>

      <div
        className={cn(
          "flex min-w-0 max-w-[82%] flex-col sm:max-w-[70%]",
          isOwnMessage ? "items-end" : "items-start"
        )}
      >
        {showName && (
          <span className="mb-1 px-1 text-xs font-extrabold text-[var(--erander-text)]">
            {sender}
          </span>
        )}

        <div
          className={cn(
            "rounded-2xl px-3.5 py-2 text-[13.5px] leading-6",
            isOwnMessage
              ? "rounded-br-md bg-[var(--erander-brand)] text-content-inverse"
              : isAdmin
                ? "rounded-bl-md border border-[var(--erander-border)] bg-[var(--erander-action-soft)] text-[var(--erander-brand)]"
                : "rounded-bl-md border border-[var(--erander-border)] bg-surface-white text-[var(--erander-text)]"
          )}
        >
          <p className="whitespace-pre-wrap break-words">{message.message}</p>
        </div>

        {showAvatar && (
          <time
            dateTime={message.created_at}
            title={formatSupportDate(message.created_at, true)}
            className="mt-1 px-1 text-[11px] tabular-nums text-[var(--erander-text-subtle)]"
          >
            {timeOnly(message.created_at)}
          </time>
        )}
      </div>
    </li>
  );
}

function ConversationEmptyState() {
  return (
    <div className="flex h-full flex-col items-center justify-center px-5 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]">
        <MessageCircle size={24} aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-base font-extrabold text-[var(--erander-text)]">No replies yet</h3>
      <p className="mt-1 max-w-sm text-sm leading-6 text-[var(--erander-text-muted)]">
        Add more detail or ask a question below. The support team will reply here.
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                        COLLAPSIBLE "YOUR REQUEST"                          */
/* -------------------------------------------------------------------------- */

function CollapsibleRequest({ description }) {
  const [expanded, setExpanded] = useState(false);

  const text = String(description || "").trim();
  const isLong = text.length > REQUEST_PREVIEW_LIMIT;
  const preview = isLong ? `${text.slice(0, REQUEST_PREVIEW_LIMIT).trimEnd()}…` : text;

  return (
    <section className="rounded-2xl border border-[var(--erander-border)] bg-surface-white p-4 shadow-[var(--shadow-erander-card)]">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] focus-visible:ring-offset-2 rounded-lg"
      >
        <span className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]">
            <MessageCircle size={14} aria-hidden="true" />
          </span>
          <span className="text-[13px] font-extrabold text-[var(--erander-text)]">
            Your request
          </span>
        </span>

        {isLong && (
          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--erander-brand)]">
            {expanded ? "Show less" : "Show more"}
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={cn("transition-transform", expanded && "rotate-180")}
            />
          </span>
        )}
      </button>

      <p
        className={cn(
          "mt-2.5 whitespace-pre-wrap break-words text-[13px] leading-6 text-[var(--erander-text-muted)]",
          expanded ? "max-h-96 overflow-y-auto pr-1" : ""
        )}
      >
        {expanded ? text : preview}
      </p>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    PAGE                                    */
/* -------------------------------------------------------------------------- */

export default function SupportTicketDetails({ activeRole = "customer" }) {
  const { ticketId } = useParams();
  const navigate = useNavigate();
  const ws = useWorkspace();
  const scrollRef = useRef(null);
  const textareaRef = useRef(null);

  const [ticket, setTicket] = useState(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const isClosed = ["resolved", "closed"].includes(ticket?.status);

  const loadTicket = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const response = await getSupportTicketDetails(ticketId);
        const ticketData = getTicketFromResponse(response);
        setTicket(ticketData);
        setMessages(getMessagesFromResponse(response, ticketData));
      } catch (requestError) {
        const text = getApiErrorMessage(requestError, "We couldn't load this support ticket.");
        if (silent) toast.error(text);
        else setError(text);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [ticketId]
  );

  useEffect(() => {
    loadTicket();
  }, [loadTicket]);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    const node = textareaRef.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${Math.min(node.scrollHeight, 160)}px`;
  }, [message]);

  const timeline = useMemo(() => {
    return messages.map((item, index) => {
      const previous = messages[index - 1];
      const next = messages[index + 1];
      const sameDayAsPrevious = previous && dayKey(previous.created_at) === dayKey(item.created_at);
      const sameDayAsNext = next && dayKey(next.created_at) === dayKey(item.created_at);
      const samePrevious = sameDayAsPrevious && previous.sender_type === item.sender_type;
      const sameNext = sameDayAsNext && next.sender_type === item.sender_type;
      return {
        item,
        showDay: !sameDayAsPrevious,
        showName: !samePrevious,
        showAvatar: !sameNext,
      };
    });
  }, [messages]);

  const sendMessage = async () => {
    const trimmed = message.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      const response = await sendSupportTicketMessage(ticketId, {
        message: trimmed,
        sender_type: activeRole === "erander" ? "erander" : "customer",
      });
      const result = response?.data ?? response;
      const newMessage = result?.message ?? result?.data?.message ?? result?.data;
      if (newMessage && typeof newMessage === "object" && newMessage.id) {
        setMessages((current) => [...current, newMessage]);
      } else {
        await loadTicket({ silent: true });
      }
      setMessage("");
      textareaRef.current?.focus();
    } catch (requestError) {
      toast.error(
        getApiErrorMessage(requestError, "Your message couldn't be sent. Please try again.")
      );
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage();
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      sendMessage();
    }
  };

  if (loading) {
    return (
      <WorkspacePage size="full">
        <main className="erander-container space-y-5 px-0 pb-5 sm:px-2 lg:px-4 lg:pb-8">
          <PageSkeleton />
        </main>
      </WorkspacePage>
    );
  }

  if (error || !ticket) {
    return (
      <WorkspacePage size="full">
        <main className="erander-container space-y-5 px-0 py-5 sm:px-6 lg:px-8 lg:py-8">
          <div
            role="alert"
            className="mx-auto flex max-w-xl flex-col items-center rounded-2xl border border-doted bg-[var(--erander-surface-muted)] px-6 py-12 text-center"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-white text-[var(--erander-danger)]">
              <AlertCircle size={26} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-extrabold text-[var(--erander-danger-text)]">
              Unable to open this ticket
            </h2>
            <p className="mt-1 max-w-md break-words text-sm leading-6 text-[var(--erander-danger-text)]">
              {error || "This support ticket could not be found."}
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={() => loadTicket()} className="btn-secondary">
                <RefreshCw size={15} aria-hidden="true" />
                Try again
              </button>
              <button
                type="button"
                onClick={() => navigate(ws.routes.support)}
                className="btn-primary"
              >
                Back to support centre
              </button>
            </div>
          </div>
        </main>
      </WorkspacePage>
    );
  }

  return (
    <WorkspacePage size="full">
      <main className="erander-container space-y-4 px-0 pb-5 sm:px-2 lg:px-4 lg:pb-8">
        {/* HEADER */}
        <motion.header {...sectionReveal(0)} className="space-y-3">


          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[var(--erander-success-dark)]">
                {ticket.ticket_number ?? "Support ticket"}
              </p>
              <h1 className="mt-0.5 line-clamp-2 break-words text-lg font-extrabold leading-snug tracking-tight text-[var(--erander-brand)] sm:text-2xl">
                {ticket.subject}
              </h1>
            </div>

            <button
              type="button"
              onClick={() => loadTicket({ silent: true })}
              disabled={refreshing}
              aria-label="Refresh conversation"
              title="Refresh"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--erander-border)] bg-surface-white text-[var(--erander-text-muted)] transition hover:bg-[var(--erander-surface-muted)] hover:text-[var(--erander-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] disabled:opacity-60"
            >
              <RefreshCw size={14} aria-hidden="true" className={refreshing ? "animate-spin" : ""} />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <SupportStatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
            <Chip icon={Tag}>{getCategoryLabel(ticket.category)}</Chip>
            <span className="hidden items-center gap-1.5 px-1 text-[11px] font-semibold text-[var(--erander-text-muted)] sm:inline-flex">
              <CalendarDays size={12} aria-hidden="true" />
              Created {formatSupportDate(ticket.created_at)}
            </span>
          </div>
        </motion.header>

        <motion.div {...sectionReveal(1)}>
          <MobileInfo ticket={ticket} />
        </motion.div>

        <motion.div
          {...sectionReveal(2)}
          className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-5"
        >
          {/* CONVERSATION */}
          <section
            aria-label="Support conversation"
            className="flex h-[min(74dvh,720px)] min-h-[420px] min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--erander-border)] bg-surface-white shadow-[var(--shadow-erander-card)]"
          >
            <div className="flex shrink-0 items-center gap-2.5 border-b border-[var(--erander-border-soft)] px-4 py-3 sm:px-5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--erander-brand)] text-[var(--erander-action)]">
                <MessageCircle size={15} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[13px] font-extrabold leading-4 text-[var(--erander-text)]">Conversation</h2>
                <p className="truncate text-[11px] text-[var(--erander-text-muted)]">With the ERANDER support team</p>
              </div>
              <span className="shrink-0 rounded-full bg-[var(--erander-action-soft)] px-2.5 py-1 text-[11px] font-extrabold tabular-nums text-[var(--erander-success-dark)]">
                {messages.length} {messages.length === 1 ? "message" : "messages"}
              </span>
            </div>

            <div
              ref={scrollRef}
              aria-live="polite"
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[color-mix(in_srgb,var(--erander-surface)_40%,transparent)] px-3 py-4 sm:px-5"
            >
              {messages.length === 0 ? (
                <ConversationEmptyState />
              ) : (
                <ul className="space-y-1.5">
                  {timeline.map(({ item, showDay, showName, showAvatar }) => (
                    <Fragment key={item.id}>
                      {showDay && <DaySeparator value={item.created_at} />}
                      <div className={showName ? "pt-2.5" : ""}>
                        <MessageBubble
                          message={item}
                          isOwnMessage={item.sender_type !== "admin"}
                          showName={showName}
                          showAvatar={showAvatar}
                        />
                      </div>
                    </Fragment>
                  ))}
                </ul>
              )}
            </div>

            {isClosed ? (
              <div className="shrink-0 border-t border-[var(--erander-border-soft)] p-3 sm:p-4">
                <div className="flex flex-col gap-3 rounded-2xl bg-[var(--erander-surface-muted)] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2
                      size={18}
                      className="mt-0.5 shrink-0 text-[var(--erander-success-dark)]"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-[13px] font-extrabold capitalize text-[var(--erander-text)]">
                        This ticket is {ticket.status}.
                      </p>
                      <p className="mt-0.5 text-xs leading-5 text-[var(--erander-text-muted)]">
                        It no longer accepts messages. If you need more help, create a new ticket.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(ws.routes.newSupportTicket)}
                    className="btn-green shrink-0"
                  >
                    Create a new ticket
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="shrink-0 border-t border-[var(--erander-border-soft)] p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:p-3"
              >
                <label htmlFor="support-message" className="sr-only">
                  Your message
                </label>

                <div className="flex items-end gap-2 rounded-3xl border border-[var(--erander-border)] bg-surface-white p-1.5 pl-4 transition focus-within:border-[var(--erander-action)] focus-within:shadow-[var(--ring-action)]">
                  <textarea
                    id="support-message"
                    ref={textareaRef}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    onKeyDown={handleKeyDown}
                    rows={1}
                    maxLength={MAX_LENGTH}
                    disabled={sending}
                    placeholder="Write your message"
                    className="max-h-40 min-h-10 flex-1 resize-none bg-transparent py-2 text-sm leading-6 text-[var(--erander-text)] outline-none placeholder:text-[var(--erander-text-subtle)] disabled:opacity-60"
                  />

                  <button
                    type="submit"
                    disabled={!message.trim() || sending}
                    aria-label={sending ? "Sending message" : "Send message"}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--erander-action)] text-[var(--erander-brand)] transition hover:bg-[var(--erander-action-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {sending ? (
                      <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Send size={15} aria-hidden="true" />
                    )}
                  </button>
                </div>

                {(
                  <p className="mt-1.5 flex items-center justify-between px-3 text-[11px] tabular-nums text-[var(--erander-text-subtle)]">
                    <span className="hidden sm:inline">Ctrl + Enter to send</span>
                    {message.length >= COUNTER_THRESHOLD ? (
                      <span className="ml-auto">
                        {message.length}/{MAX_LENGTH}
                      </span>
                    ) : null}
                  </p>
                )}
              </form>
            )}
          </section>

          {/* SIDEBAR — large screens only; phones use the fold-away panel above the chat */}
          <aside className="hidden space-y-4 lg:sticky lg:top-4 lg:block">
            <CollapsibleRequest description={ticket.description} />
            <TicketDetails ticket={ticket} />
          </aside>
        </motion.div>
      </main>
    </WorkspacePage>
  );
}
