import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileText,
  Hourglass,
  Inbox,
  Loader2,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Ticket,
  X,
} from "lucide-react";

import DashboardLayout from "@/components/layout/DashboardLayout";
import { listSupportTickets } from "@/services/support/supportApi";

import SupportStatusBadge from "./SupportStatusBadge";
import {
  formatSupportDate,
  getApiErrorMessage,
  getCategoryLabel,
  getPriorityLabel,
  getTicketsFromResponse,
} from "./supportUtils";

/* -------------------------------------------------------------------------- */
/*                                  CONSTANTS                                 */
/* -------------------------------------------------------------------------- */

const EASE = [0.22, 1, 0.36, 1];

const STATUS_FILTERS = [
  { label: "All", value: "" },
  { label: "Open", value: "open" },
  { label: "In progress", value: "in_progress" },
  { label: "Awaiting reply", value: "awaiting_user" },
  { label: "Resolved", value: "resolved" },
  { label: "Closed", value: "closed" },
];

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
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.42, delay: 0.035 + i * 0.045, ease: EASE },
});

const cn = (...classes) => classes.filter(Boolean).join(" ");

/* -------------------------------------------------------------------------- */
/*                          SKELETON — SAME PATTERN                           */
/* -------------------------------------------------------------------------- */

function Pulse({ className = "", rounded = "rounded-lg", dark = false }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse",
        dark ? "bg-white/15" : "bg-[var(--erander-surface-muted)]",
        rounded,
        className
      )}
    />
  );
}

function ListSkeleton() {
  return (
    <ul
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="divide-y divide-[var(--erander-border-soft)]"
    >
      <span className="sr-only">Loading your support tickets</span>
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="flex items-start gap-4 px-5 py-4 sm:px-6">
          <Pulse className="hidden h-10 w-10 shrink-0 sm:block" rounded="rounded-full" />
          <div className="min-w-0 flex-1 space-y-2.5">
            <Pulse className="h-3 w-40" />
            <Pulse className="h-4 w-2/3" />
            <Pulse className="h-3 w-full" />
            <div className="flex gap-2 pt-1">
              <Pulse className="h-6 w-20" rounded="rounded-full" />
              <Pulse className="h-6 w-16" rounded="rounded-full" />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading support tickets">
      <span className="sr-only">Loading your support tickets…</span>

      <div className="relative h-1 w-full overflow-hidden rounded-full bg-[var(--erander-surface-muted)]">
        <motion.div
          className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-[var(--erander-action)]"
          initial={{ x: "-100%" }}
          animate={{ x: "300%" }}
          transition={{ duration: 1.3, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>

      {/* Hero */}
      <section
        aria-hidden="true"
        className="relative overflow-hidden rounded-[1.5rem] bg-[var(--erander-brand)] p-5 sm:p-7 lg:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Pulse className="h-3 w-32" dark />
          <div className="flex gap-2">
            <Pulse className="h-9 w-24" rounded="rounded-full" dark />
            <Pulse className="h-9 w-32" rounded="rounded-full" dark />
          </div>
        </div>
        <div className="mt-6 space-y-2.5">
          <Pulse className="h-3 w-36" dark />
          <Pulse className="h-8 w-64 max-w-full" dark />
          <Pulse className="h-3.5 w-full max-w-lg" dark />
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-white/10 bg-white/[0.06] p-3">
              <Pulse className="h-2.5 w-14" dark />
              <Pulse className="mt-2 h-5 w-10" dark />
            </div>
          ))}
        </div>
      </section>

      {/* List */}
      <section className="erander-card overflow-hidden" aria-hidden="true">
        <div className="space-y-3 border-b border-[var(--erander-border-soft)] p-5 sm:p-6">
          <Pulse className="h-5 w-40" />
          <Pulse className="h-3 w-64 max-w-full" />
          <Pulse className="h-11 w-full" rounded="rounded-full" />
          <div className="flex gap-2 pt-1">
            {[0, 1, 2, 3, 4].map((i) => (
              <Pulse key={i} className="h-8 w-20 shrink-0" rounded="rounded-full" />
            ))}
          </div>
        </div>
        <ListSkeleton />
      </section>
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
        "inline-flex max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-extrabold",
        CHIP_TONE[tone] || CHIP_TONE.neutral
      )}
    >
      {Icon ? <Icon size={12} className="shrink-0" aria-hidden="true" /> : null}
      <span className="truncate">{children}</span>
    </span>
  );
}

function PriorityBadge({ priority }) {
  const tone = PRIORITY_TONE[priority] || "info";
  return <Chip tone={tone}>{getPriorityLabel(priority)}</Chip>;
}

function Stat({ label, value, index = 0 }) {
  const icons = [Inbox, MessageCircle, Hourglass, CheckCircle2];
  const Icon = icons[index] || Inbox;
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3.5 sm:p-4">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[var(--erander-signal)]">
        <Icon size={17} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="truncate text-[11px] font-semibold text-white/65">{label}</dt>
        <dd className="mt-0.5 truncate text-xl font-extrabold tabular-nums text-white sm:text-2xl">
          {value}
        </dd>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              TICKET ROW                                    */
/* -------------------------------------------------------------------------- */

function TicketRow({ ticket, onClick }) {
  const isIssue = ticket.ticket_type === "issue";

  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="group flex w-full items-start gap-4 px-5 py-4 text-left transition hover:bg-[var(--erander-surface-muted)]/60 focus:outline-none focus-visible:bg-[var(--erander-surface-muted)]/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--erander-action)] sm:px-6"
      >
        <span className="mt-0.5 hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--erander-brand)] text-[var(--erander-signal)] sm:flex">
          <Ticket size={17} aria-hidden="true" />
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-[var(--erander-text-muted)]">
            <span className="font-extrabold uppercase tracking-wide">
              {ticket.ticket_number ?? "Support ticket"}
            </span>
            <span>{getCategoryLabel(ticket.category)}</span>
            {isIssue ? (
              <span className="inline-flex items-center gap-1 text-[var(--erander-warning-text)]">
                <AlertCircle size={11} aria-hidden="true" />
                Errand issue
              </span>
            ) : null}
          </span>

          <span className="mt-1 block truncate text-sm font-extrabold text-[var(--erander-text)] sm:text-base">
            {ticket.subject}
          </span>

          <span className="mt-0.5 line-clamp-2 text-sm leading-6 text-[var(--erander-text-muted)]">
            {ticket.description}
          </span>

          <span className="mt-2 flex flex-wrap items-center gap-2">
            <SupportStatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--erander-text-subtle)]">
              <Clock3 size={11} aria-hidden="true" />
              Updated {formatSupportDate(ticket.updated_at ?? ticket.created_at)}
            </span>
          </span>
        </span>

        <span className="mt-2 inline-flex shrink-0 items-center gap-1 text-xs font-extrabold text-[var(--erander-brand)] transition group-hover:text-[var(--erander-success-dark)]">
          <span className="hidden sm:inline">Open</span>
          <ChevronRight
            size={16}
            aria-hidden="true"
            className="transition group-hover:translate-x-0.5"
          />
        </span>
      </button>
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/*                              EMPTY / ERROR                                 */
/* -------------------------------------------------------------------------- */

function EmptyState({ hasFilter, onCreate, onClear }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]">
        <MessageCircle size={26} aria-hidden="true" />
      </span>
      <h3 className="mt-5 text-lg font-extrabold tracking-tight text-[var(--erander-text)]">
        {hasFilter ? "No tickets found" : "You haven't contacted support yet"}
      </h3>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[var(--erander-text-muted)]">
        {hasFilter
          ? "No support tickets match this filter. Try another status or search."
          : "Whenever you need help with your account, payments or errands, we're here."}
      </p>
      {hasFilter ? (
        <button type="button" onClick={onClear} className="btn-secondary mt-6">
          <X size={15} aria-hidden="true" />
          Clear filters
        </button>
      ) : (
        <button type="button" onClick={onCreate} className="btn-primary mt-6">
          <Plus size={15} aria-hidden="true" />
          Create a ticket
        </button>
      )}
    </div>
  );
}

function ErrorPanel({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center px-6 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--erander-danger-soft)] text-[var(--erander-danger)]">
        <AlertCircle size={26} aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-base font-extrabold text-[var(--erander-text)]">
        Unable to load support tickets
      </h3>
      <p className="mt-1 max-w-md break-words text-sm leading-6 text-[var(--erander-text-muted)]">
        {message}
      </p>
      <button type="button" onClick={onRetry} className="btn-secondary mt-5">
        <RefreshCw size={15} aria-hidden="true" />
        Try again
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              STATUS TABS                                   */
/* -------------------------------------------------------------------------- */

function StatusTabs({ value, onChange, tabs }) {
  return (
    <div
      role="tablist"
      aria-label="Filter tickets by status"
      className="-mb-px flex gap-1 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value || "all"}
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
                  ? "bg-[var(--erander-brand)] text-white"
                  : "bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]"
              )}
            >
              {tab.count}
            </span>
            {active && (
              <motion.span
                layoutId="support-active-tab"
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
/*                                    PAGE                                    */
/* -------------------------------------------------------------------------- */

export default function SupportCenter() {
  const navigate = useNavigate();

  const [tickets, setTickets] = useState([]);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadTickets = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const response = await listSupportTickets({ status, page: 1, limit: 50 });
        setTickets(getTicketsFromResponse(response));
      } catch (requestError) {
        const message = getApiErrorMessage(
          requestError,
          "We couldn't load your support tickets."
        );
        setError(message);
        if (silent) toast.error(message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [status]
  );

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const filteredTickets = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return tickets;
    return tickets.filter((ticket) =>
      [ticket.ticket_number, ticket.subject, ticket.description, ticket.category, ticket.status]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [tickets, search]);

  const counts = useMemo(() => {
    const count = (list) =>
      tickets.filter((ticket) => list.includes(ticket.status)).length;
    return {
      total: tickets.length,
      open: count(["open", "in_progress"]),
      waiting: count(["awaiting_user"]),
      done: count(["resolved", "closed"]),
    };
  }, [tickets]);

  const hasFilter = Boolean(search || status);
  const clearFilters = () => {
    setSearch("");
    setStatus("");
  };

  const openTicket = (ticketId) => navigate(`/dashboard/support/${ticketId}`);
  const createTicket = () => navigate("/dashboard/support/new");

  const stats = [
    { label: "All tickets", value: counts.total },
    { label: "Open", value: counts.open },
    { label: "Awaiting reply", value: counts.waiting },
    { label: "Resolved / closed", value: counts.done },
  ];

  const tabs = [
    { value: "", label: "All", count: counts.total },
    { value: "open", label: "Open", count: tickets.filter((t) => t.status === "open").length },
    { value: "in_progress", label: "In progress", count: tickets.filter((t) => t.status === "in_progress").length },
    { value: "awaiting_user", label: "Awaiting reply", count: tickets.filter((t) => t.status === "awaiting_user").length },
    { value: "resolved", label: "Resolved", count: tickets.filter((t) => t.status === "resolved").length },
    { value: "closed", label: "Closed", count: tickets.filter((t) => t.status === "closed").length },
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
        {/* HERO */}
        <motion.header
          {...sectionReveal(0)}
          className="page-hero relative isolate border border-white/10 shadow-[var(--shadow-erander-card)]"
        >
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full border border-white/[0.08]" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-4 -top-12 h-52 w-52 rounded-full border border-white/[0.08]" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-1/4 h-64 w-64 rounded-full bg-[var(--erander-signal)]/[0.06] blur-3xl" />

          <div className="relative">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[var(--erander-signal)] shadow-[0_0_12px_rgba(198,242,78,0.55)]" />
                <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/65">
                  ERANDER support
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadTickets({ silent: true })}
                  disabled={refreshing}
                  aria-busy={refreshing}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/[0.13] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {refreshing ? (
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw size={16} aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">Refresh</span>
                </button>

                <button
                  type="button"
                  onClick={createTicket}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-[var(--erander-signal)] px-4 py-2.5 text-sm font-extrabold text-[var(--erander-brand)] shadow-sm transition hover:bg-[var(--erander-signal-hover)] active:scale-[0.98]"
                >
                  <Plus size={16} aria-hidden="true" />
                  <span className="hidden sm:inline">Create a ticket</span>
                  <span className="sm:hidden">New</span>
                </button>
              </div>
            </div>

            <div className="mt-7 max-w-2xl">
              <p className="mb-2 text-xs font-extrabold uppercase tracking-[0.16em] text-[var(--erander-signal)]">
                We're here to help
              </p>
              <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
                How can we help you?
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/70 sm:text-[15px]">
                Get help with your account, payments and errands, and follow every
                conversation with our team.
              </p>
            </div>

            <dl className="relative mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {stats.map((s, i) => (
                <Stat key={s.label} {...s} index={i} />
              ))}
            </dl>
          </div>
        </motion.header>

        {/* TICKETS */}
        <motion.section
          {...sectionReveal(1)}
          aria-label="My support tickets"
          className="erander-card overflow-hidden"
        >
          <div className="border-b border-[var(--erander-border-soft)] p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="section-title sm:text-xl">My support tickets</h2>
                <p className="section-subtitle">
                  View and manage your conversations with ERANDER support.
                </p>
              </div>
              {!error && filteredTickets.length > 0 && (
                <span className="text-xs font-semibold text-[var(--erander-text-muted)]">
                  Showing {filteredTickets.length} of {tickets.length}
                </span>
              )}
            </div>

            <div className="mt-4">
              <div className="relative">
                <label htmlFor="ticket-search" className="sr-only">
                  Search tickets
                </label>
                <Search
                  size={17}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--erander-text-subtle)]"
                />
                <input
                  id="ticket-search"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search tickets"
                  className="input-pill pl-11"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-[var(--erander-text-subtle)] transition hover:bg-[var(--erander-surface-muted)] hover:text-[var(--erander-text)]"
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="border-b border-[var(--erander-border-soft)] px-2 sm:px-3">
            <StatusTabs value={status} onChange={setStatus} tabs={tabs} />
          </div>

          {error ? (
            <ErrorPanel message={error} onRetry={() => loadTickets()} />
          ) : filteredTickets.length === 0 ? (
            <EmptyState
              hasFilter={hasFilter}
              onCreate={createTicket}
              onClear={clearFilters}
            />
          ) : (
            <>
              <ul className="divide-y divide-[var(--erander-border-soft)]">
                {filteredTickets.map((ticket) => (
                  <TicketRow
                    key={ticket.id}
                    ticket={ticket}
                    onClick={() => openTicket(ticket.id)}
                  />
                ))}
              </ul>
              <p className="border-t border-[var(--erander-border-soft)] px-5 py-3.5 text-xs font-semibold tabular-nums text-[var(--erander-text-muted)] sm:px-6">
                Showing {filteredTickets.length}{" "}
                {filteredTickets.length === 1 ? "ticket" : "tickets"}
              </p>
            </>
          )}
        </motion.section>

        {/* TIP */}
        <motion.section
          {...sectionReveal(2)}
          aria-label="Report an errand issue"
          className="flex items-start gap-4 rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-action-soft)] p-5 sm:p-6"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[var(--erander-success-dark)] shadow-sm">
            <FileText size={19} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="font-extrabold text-[var(--erander-brand)]">
              Need to report an issue with an errand?
            </h3>
            <p className="mt-1 text-sm leading-6 text-[var(--erander-success-dark)]">
              Open the errand and use its report-issue option, so your request is
              linked to the right errand.
            </p>
          </div>
        </motion.section>
      </main>
    </DashboardLayout>
  );
}