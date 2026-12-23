import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import Checkbox from "@/components/Checkbox";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowUpRight,
  Bell,
  BellOff,
  BriefcaseBusiness,
  CheckCheck,
  CheckSquare,
  ChevronDown,
  Inbox,
  MailCheck,
  MessageCircle,
  Package,
  RefreshCw,
  Search,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";

import WorkspacePage from "@/components/ui/WorkspacePage";
import { useWorkspace } from "@/workspaces/WorkspaceContext";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  deleteNotification,
  deleteNotifications,
} from "@/services/notifications/notificationsApi";

/* -------------------------------------------------------------------------- */
/*                                   HELPERS                                  */
/* -------------------------------------------------------------------------- */

const PAGE_SIZE = 50;
const TRUNCATE_LENGTH = 135;

const EASE = [0.22, 1, 0.36, 1];

const cn = (...values) => values.filter(Boolean).join(" ");

const isInternalPath = (value) =>
  typeof value === "string" && value.startsWith("/") && !value.startsWith("//");

function relativeTime(value) {
  if (!value) return "Recently";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";

  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;

  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

function fullTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "full",
    timeStyle: "short",
  }).format(date);
}

function dayGroup(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Earlier";

  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86400000);

  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return "This week";
  return "Earlier";
}

function isLongBody(body) {
  if (!body) return false;
  return body.trim().length > TRUNCATE_LENGTH || body.includes("\n");
}

/* Icon + colour per notification type. Unknown types fall back to a bell. */
const TONES = {
  danger: "bg-[var(--erander-danger-soft)] text-[var(--erander-danger-text)]",
  warning: "bg-[var(--erander-warning-soft)] text-[var(--erander-warning-text)]",
  info: "bg-[var(--erander-info-soft)] text-[var(--erander-info-text)]",
  brand: "bg-[var(--erander-action-soft)] text-[var(--erander-brand-text)]",
  success: "bg-[var(--erander-success-soft)] text-[var(--erander-success-dark)]",
  neutral: "bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]",
};

function getKind(item) {
  const key = String(item.type || item.category || item.kind || "").toLowerCase();

  if (/dispute|alert|warning|suspend|pause|reject|declin|fail/.test(key))
    return { cat: "alerts", label: "Alert", icon: AlertCircle, tone: TONES.danger };
  if (/wallet|fund|payment|payout|deposit|escrow|settle|withdraw|approval/.test(key))
    return { cat: "money", label: "Money", icon: Wallet, tone: TONES.warning };
  if (/message|chat/.test(key))
    return { cat: "messages", label: "Message", icon: MessageCircle, tone: TONES.info };
  if (/offer|assign|proposal|negotiat/.test(key))
    return { cat: "offers", label: "Offer", icon: BriefcaseBusiness, tone: TONES.brand };
  if (/errand|erand|order|complet/.test(key))
    return { cat: "errands", label: "Errand", icon: Package, tone: TONES.success };

  return { cat: "other", label: "Update", icon: Bell, tone: TONES.neutral };
}

const CATEGORIES = [
  { value: "all", label: "All activity", icon: Inbox },
  { value: "unread", label: "Unread", icon: Bell },
  { value: "errands", label: "Errands", icon: Package },
  { value: "offers", label: "Offers", icon: BriefcaseBusiness },
  { value: "messages", label: "Messages", icon: MessageCircle },
  { value: "money", label: "Money", icon: Wallet },
  { value: "alerts", label: "Alerts", icon: AlertCircle },
];

/* -------------------------------------------------------------------------- */
/*                                SMALL PIECES                                */
/* -------------------------------------------------------------------------- */

const focusRing =
  "focus:outline-none focus-visible:shadow-[var(--ring-action)] focus-visible:border-[var(--erander-action)]";

function CategoryNav({ value, onChange, counts }) {
  return (
    <>
      {/* Mobile / tablet: scrolling pills */}
      <div role="group" aria-label="Filter notifications" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:hidden">
        {CATEGORIES.map((tab) => {
          const active = value === tab.value;
          const count = counts[tab.value] || 0;
          return (
            <button
              key={tab.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(tab.value)}
              className={cn(
                "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition",
                focusRing,
                active
                  ? "border-[var(--erander-brand)] bg-[var(--erander-brand)] text-white"
                  : "border-[var(--erander-border)] bg-[var(--erander-white)] text-[var(--erander-text-muted)] hover:border-[var(--erander-border-strong)]"
              )}
            >
              {tab.label.replace(" activity", "")}
              {count > 0 ? <span className="tabular-nums opacity-70">{count}</span> : null}
            </button>
          );
        })}
      </div>

      {/* Desktop: vertical rail */}
      <nav aria-label="Filter notifications" className="hidden lg:block">
        <ul className="space-y-1">
          {CATEGORIES.map((tab) => {
            const active = value === tab.value;
            const count = counts[tab.value] || 0;
            const Icon = tab.icon;
            return (
              <li key={tab.value}>
                <button
                  type="button"
                  aria-current={active ? "true" : undefined}
                  onClick={() => onChange(tab.value)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-[13px] font-bold transition",
                    focusRing,
                    active
                      ? "border-[var(--erander-border)] bg-[var(--erander-white)] text-[var(--erander-text)] shadow-[var(--shadow-erander-card)]"
                      : "border-transparent text-[var(--erander-text-muted)] hover:bg-[var(--erander-surface-muted)] hover:text-[var(--erander-text)]"
                  )}
                >
                  <Icon size={16} aria-hidden="true" className={active ? "text-[var(--erander-brand-text)]" : ""} />
                  <span className="flex-1 truncate">{tab.label}</span>
                  {count > 0 ? (
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-black tabular-nums",
                        tab.value === "unread" && !active
                          ? "bg-[var(--erander-action)] text-[#062b21]"
                          : "bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]"
                      )}
                    >
                      {count}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

function NotificationRow({
  item,
  selectMode,
  selected,
  expanded,
  onToggleExpand,
  onOpen,
  onToggle,
  onDelete,
}) {
  const unread = !item.read_at;
  const { icon: Icon, tone, label } = getKind(item);
  const hasLink = isInternalPath(item.action_url);
  const expandable = Boolean(item.body) && isLongBody(item.body);

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, transition: { duration: 0.2, ease: EASE } }}
      transition={{ duration: 0.25, ease: EASE }}
      className={cn(
        "group relative flex items-start gap-2.5 px-3 py-3.5 transition-colors sm:gap-3 sm:px-5",
        selected
          ? "bg-[var(--erander-action-soft)]"
          : "hover:bg-[var(--erander-surface-muted)]"
      )}
    >
      {selectMode ? (
        <span className="mt-2.5 flex shrink-0 items-center">
          <Checkbox
            checked={selected}
            onChange={() => onToggle(item.id)}
            aria-label={`Select ${item.title || "notification"}`}
          />
        </span>
      ) : null}

      <span className="relative mt-0.5 shrink-0">
        <span className={cn("flex h-10 w-10 items-center justify-center rounded-full", unread ? tone : TONES.neutral)}>
          <Icon size={17} aria-hidden="true" />
        </span>
        {unread ? (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-[var(--erander-white)] bg-[var(--erander-action)]"
          />
        ) : null}
      </span>

      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => onOpen(item)}
          className={cn("block w-full rounded-lg border border-transparent text-left", focusRing)}
        >
          <span className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
            <span
              className={cn(
                "line-clamp-2 break-words text-sm leading-5 text-[var(--erander-text)] sm:truncate",
                unread ? "font-extrabold" : "font-semibold"
              )}
            >
              {item.title || "ERANDER update"}
              {unread ? <span className="sr-only"> (unread)</span> : null}
            </span>
            <time
              dateTime={item.created_at}
              title={fullTime(item.created_at)}
              className="order-first shrink-0 text-[11px] font-semibold tabular-nums text-[var(--erander-text-subtle)] sm:order-none"
            >
              {relativeTime(item.created_at)}
            </time>
          </span>
        </button>

        {item.body ? (
          expandable ? (
            <div className="mt-0.5">
              <AnimatePresence initial={false} mode="wait">
                {expanded ? (
                  <motion.p
                    key="expanded"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.28, ease: EASE }}
                    className={cn(
                      "overflow-hidden whitespace-pre-line break-words text-[13px] leading-5",
                      unread ? "text-[var(--erander-text-muted)]" : "text-[var(--erander-text-subtle)]"
                    )}
                  >
                    {item.body}
                  </motion.p>
                ) : (
                  <motion.p
                    key="collapsed"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.16, ease: EASE }}
                    className={cn(
                      "line-clamp-2 break-words text-[13px] leading-5",
                      unread ? "text-[var(--erander-text-muted)]" : "text-[var(--erander-text-subtle)]"
                    )}
                  >
                    {item.body}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <p
              className={cn(
                "mt-0.5 line-clamp-2 break-words text-[13px] leading-5",
                unread ? "text-[var(--erander-text-muted)]" : "text-[var(--erander-text-subtle)]"
              )}
            >
              {item.body}
            </p>
          )
        ) : null}

        <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-[11px] font-bold text-[var(--erander-text-subtle)]">
          <span className="rounded-md bg-[var(--erander-surface-muted)] px-1.5 py-0.5 uppercase tracking-wide">
            {label}
          </span>

          {expandable && !selectMode ? (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => onToggleExpand(item.id)}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[var(--erander-text-muted)] transition hover:bg-[var(--erander-surface-muted)] hover:text-[var(--erander-text)]",
                focusRing
              )}
            >
              {expanded ? "Show less" : "Read more"}
              <motion.span
                animate={{ rotate: expanded ? 180 : 0 }}
                transition={{ duration: 0.22, ease: EASE }}
                className="inline-flex"
              >
                <ChevronDown size={12} aria-hidden="true" />
              </motion.span>
            </button>
          ) : null}

          {hasLink && !selectMode ? (
            <button
              type="button"
              onClick={() => onOpen(item)}
              className={cn(
                "inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-[var(--erander-brand-text)] transition hover:bg-[var(--erander-action-soft)]",
                focusRing
              )}
            >
              View
              <ArrowUpRight size={12} aria-hidden="true" className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          ) : null}
        </div>
      </div>

      {!selectMode ? (
        <button
          type="button"
          onClick={() => onDelete(item.id)}
          aria-label={`Delete ${item.title || "notification"}`}
          className={cn(
            "-mr-1 mt-0 shrink-0 rounded-full border border-transparent p-2.5 text-[var(--erander-text-subtle)] transition hover:bg-[var(--erander-danger-soft)] hover:text-[var(--erander-danger-text)] sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100",
            focusRing
          )}
        >
          <Trash2 size={15} aria-hidden="true" />
        </button>
      ) : null}
    </motion.li>
  );
}

function EmptyState({ filter, searching, onReset }) {
  const unreadView = filter === "unread";
  const filtered = filter !== "all" || searching;

  return (
    <div className="flex flex-col items-center px-6 py-20 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--erander-surface-muted)] text-[var(--erander-text-subtle)]">
        <BellOff size={26} aria-hidden="true" />
      </span>
      <p className="mt-5 text-base font-extrabold text-[var(--erander-text)]">
        {unreadView ? "You're all caught up" : filtered ? "Nothing matches" : "No notifications yet"}
      </p>
      <p className="mt-1.5 max-w-sm text-[13px] leading-5 text-[var(--erander-text-muted)]">
        {unreadView
          ? "Nothing new needs your attention right now."
          : filtered
            ? "Try a different filter or clear your search."
            : "Updates about your errands, offers, messages and wallet will show up here."}
      </p>
      {filtered ? (
        <button
          type="button"
          onClick={onReset}
          className={cn(
            "mt-5 inline-flex h-10 items-center rounded-full border border-[var(--erander-border)] px-4 text-xs font-extrabold text-[var(--erander-text)] transition hover:bg-[var(--erander-surface-muted)]",
            focusRing
          )}
        >
          Show all activity
        </button>
      ) : null}
    </div>
  );
}

function LoadingList() {
  return (
    <div className="divide-y divide-[var(--erander-border-soft)]" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((item) => (
        <div key={item} className="flex gap-3 px-5 py-4">
          <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-[var(--erander-surface-muted)]" />
          <div className="flex-1 space-y-2.5 pt-1">
            <div className="h-3.5 w-2/5 animate-pulse rounded-full bg-[var(--erander-surface-muted)]" />
            <div className="h-3 w-4/5 animate-pulse rounded-full bg-[var(--erander-surface-muted)]" />
          </div>
        </div>
      ))}
    </div>
  );
}

function IconButton({ label, onClick, disabled, children, className }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex h-10 w-10 items-center justify-center rounded-full border border-[var(--erander-border)] bg-[var(--erander-white)] text-[var(--erander-text-muted)] transition hover:border-[var(--erander-border-strong)] hover:text-[var(--erander-text)] disabled:opacity-50",
        focusRing,
        className
      )}
    >
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    PAGE                                    */
/* -------------------------------------------------------------------------- */

export default function NotificationsPage() {
  const navigate = useNavigate();
  const ws = useWorkspace();

  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [markingSelected, setMarkingSelected] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [deleting, setDeleting] = useState(false);
  const [deleteRequest, setDeleteRequest] = useState(null); // { type: "one", id } | { type: "selected" }
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);

    try {
      const data = await getNotifications({ limit: PAGE_SIZE });
      const nextItems = Array.isArray(data?.notifications) ? data.notifications : [];

      setItems(nextItems);
      setHasMore(nextItems.length === PAGE_SIZE);
      setUnreadCount(Number(data?.unreadCount || 0));
      setError("");
    } catch (requestError) {
      setError(requestError?.message || "We couldn't load your notifications.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c = { all: items.length, unread: items.filter((i) => !i.read_at).length };
    items.forEach((i) => {
      const k = getKind(i).cat;
      c[k] = (c[k] || 0) + 1;
    });
    return c;
  }, [items]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === "unread" && item.read_at) return false;
      if (filter !== "all" && filter !== "unread" && getKind(item).cat !== filter) return false;
      if (term && !`${item.title || ""} ${item.body || ""}`.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [items, filter, query]);

  const allVisibleSelected = visible.length > 0 && visible.every((i) => selectedIds.includes(i.id));
  const toggleAllVisible = () => setSelectedIds(allVisibleSelected ? [] : visible.map((i) => i.id));

  /* Group by day, keeping the server's newest-first order. */
  const groups = useMemo(() => {
    const order = [];
    const map = new Map();

    visible.forEach((item) => {
      const name = dayGroup(item.created_at);
      if (!map.has(name)) {
        map.set(name, []);
        order.push(name);
      }
      map.get(name).push(item);
    });

    return order.map((name) => ({ name, items: map.get(name) }));
  }, [visible]);

  function exitSelectMode() {
    setSelectMode(false);
    setSelectedIds([]);
  }

  function toggleSelected(id) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id]
    );
  }

  function toggleExpanded(id) {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function openNotification(item) {
    if (selectMode) {
      toggleSelected(item.id);
      return;
    }

    if (!item.read_at) {
      try {
        await markNotificationRead(item.id);
        const now = new Date().toISOString();

        setItems((current) =>
          current.map((entry) => (entry.id === item.id ? { ...entry, read_at: now } : entry))
        );
        setUnreadCount((count) => Math.max(0, count - 1));
      } catch (requestError) {
        toast.error(requestError?.message || "Unable to update this notification.");
      }
    }

    if (isInternalPath(item.action_url)) {
      navigate(ws.resolvePath(item.action_url));
    } else if (isLongBody(item.body)) {
      toggleExpanded(item.id);
    }
  }

  async function loadMore() {
    if (loadingMore || !hasMore || !items.length) return;
    setLoadingMore(true);

    try {
      const data = await getNotifications({
        limit: PAGE_SIZE,
        before: items[items.length - 1].id,
      });
      const nextItems = Array.isArray(data?.notifications) ? data.notifications : [];

      setItems((current) => {
        const existing = new Set(current.map((item) => item.id));
        return [...current, ...nextItems.filter((item) => !existing.has(item.id))];
      });
      setHasMore(nextItems.length === PAGE_SIZE);
      setUnreadCount(Number(data?.unreadCount ?? unreadCount));
    } catch (requestError) {
      toast.error(requestError?.message || "Unable to load more notifications.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function markAllRead() {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);

    try {
      await markAllNotificationsRead();
      const now = new Date().toISOString();

      setItems((current) => current.map((item) => ({ ...item, read_at: item.read_at || now })));
      setUnreadCount(0);
      toast.success("All notifications marked as read.");
    } catch (requestError) {
      toast.error(requestError?.message || "Unable to mark notifications as read.");
    } finally {
      setMarkingAll(false);
    }
  }

  async function markSelectedRead() {
    const targets = items.filter((item) => selectedIds.includes(item.id) && !item.read_at);
    if (!targets.length || markingSelected) {
      if (!targets.length) toast.message("Selected notifications are already read.");
      return;
    }
    setMarkingSelected(true);

    try {
      await Promise.all(targets.map((item) => markNotificationRead(item.id)));
      const ids = new Set(targets.map((item) => item.id));
      const now = new Date().toISOString();

      setItems((current) => current.map((item) => (ids.has(item.id) ? { ...item, read_at: now } : item)));
      setUnreadCount((count) => Math.max(0, count - targets.length));
      toast.success(`${targets.length} marked as read.`);
    } catch (requestError) {
      toast.error(requestError?.message || "Unable to update selected notifications.");
    } finally {
      setMarkingSelected(false);
    }
  }

  async function removeOne(id) {
    setDeleteRequest(null);
    try {
      await deleteNotification(id);
      setItems((current) => current.filter((item) => item.id !== id));
      setSelectedIds((current) => current.filter((value) => value !== id));
      setExpandedIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
      const removed = items.find((item) => item.id === id);
      if (removed && !removed.read_at) setUnreadCount((count) => Math.max(0, count - 1));
      toast.success("Notification deleted.");
    } catch (requestError) {
      toast.error(requestError?.message || "Unable to delete notification.");
    }
  }

  async function removeSelected() {
    setDeleteRequest(null);
    if (!selectedIds.length || deleting) return;
    setDeleting(true);
    try {
      const selected = new Set(selectedIds);
      const unreadRemoved = items.filter((item) => selected.has(item.id) && !item.read_at).length;
      await deleteNotifications(selectedIds);
      setItems((current) => current.filter((item) => !selected.has(item.id)));
      setExpandedIds((current) => {
        const next = new Set(current);
        selected.forEach((id) => next.delete(id));
        return next;
      });
      setUnreadCount((count) => Math.max(0, count - unreadRemoved));
      exitSelectMode();
      toast.success("Selected notifications deleted.");
    } catch (requestError) {
      toast.error(requestError?.message || "Unable to delete selected notifications.");
    } finally {
      setDeleting(false);
    }
  }

  function resetFilters() {
    setFilter("all");
    setQuery("");
  }

  const subtitle = loading
    ? "Loading your updates…"
    : unreadCount > 0
      ? `${unreadCount} unread ${unreadCount === 1 ? "update" : "updates"}`
      : "You're all caught up";

  return (
    <WorkspacePage size="content" title="Activity centre">
      <div className="space-y-5">
        {/* ------------------------------ Header ------------------------------ */}
        <header className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold tracking-tight text-[var(--erander-text)] sm:text-3xl">
              Activity
            </h1>
            <p className="mt-1 flex items-center gap-2 text-sm text-[var(--erander-text-muted)]">
              {unreadCount > 0 && !loading ? (
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--erander-action)]" />
              ) : null}
              {subtitle}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <IconButton label="Refresh" onClick={() => load(true)} disabled={refreshing || loading}>
              <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
            </IconButton>

            <button
              type="button"
              onClick={markAllRead}
              disabled={!unreadCount || markingAll}
              className={cn(
                "inline-flex h-10 w-10 items-center justify-center gap-2 rounded-full border border-[var(--erander-border)] bg-[var(--erander-white)] text-xs font-extrabold text-[var(--erander-text)] transition hover:border-[var(--erander-border-strong)] disabled:opacity-50 sm:w-auto sm:px-4",
                focusRing
              )}
              aria-label="Mark all read"
              title="Mark all read"
            >
              <CheckCheck size={15} aria-hidden="true" />
              <span className="hidden sm:inline">{markingAll ? "Updating…" : "Mark all read"}</span>
            </button>

            <button
              type="button"
              aria-pressed={selectMode}
              onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
              disabled={!items.length}
              className={cn(
                "inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold transition disabled:opacity-50 sm:gap-2 sm:px-4",
                focusRing,
                selectMode
                  ? "bg-[var(--erander-brand)] text-white"
                  : "bg-[var(--erander-action)] text-[#062b21] hover:bg-[#2fe0aa]"
              )}
            >
              {selectMode ? <X size={15} aria-hidden="true" /> : <CheckSquare size={15} aria-hidden="true" />}
              {selectMode ? "Cancel" : "Select"}
            </button>
          </div>
        </header>

        {/* ------------------------------- Body ------------------------------- */}
        <div className="grid min-w-0 gap-4 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start lg:gap-5">
          <aside className="min-w-0 space-y-3 lg:sticky lg:top-4">
            <div className="relative">
              <Search
                size={15}
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--erander-text-subtle)]"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search activity"
                aria-label="Search activity"
                className="h-11 w-full rounded-full border border-[var(--erander-border)] bg-[var(--erander-white)] pl-10 pr-4 text-sm text-[var(--erander-text)] placeholder:text-[var(--erander-text-subtle)] hover:border-[var(--erander-border-strong)] focus:border-[var(--erander-action)] focus:shadow-[var(--ring-action)] focus:outline-none"
              />
            </div>
            <CategoryNav value={filter} onChange={setFilter} counts={counts} />
          </aside>

          <section className="min-w-0 space-y-4">
            {error ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--erander-danger-border)] bg-[var(--erander-danger-soft)] p-4 text-xs leading-5 text-[var(--erander-danger-text)]"
              >
                <span>{error}</span>
                <button type="button" onClick={() => load()} className="font-extrabold underline underline-offset-2">
                  Try again
                </button>
              </div>
            ) : null}

            {loading ? (
              <div className="overflow-hidden rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-white)] shadow-[var(--shadow-erander-card)]">
                <LoadingList />
              </div>
            ) : groups.length ? (
              groups.map((group) => (
                <div key={group.name}>
                  <h2 className="mb-2 flex items-center gap-2 px-1 text-[11px] font-extrabold uppercase tracking-widest text-[var(--erander-text-subtle)]">
                    {group.name}
                    <span className="h-px flex-1 bg-[var(--erander-border-soft)]" aria-hidden="true" />
                    <span className="tabular-nums">{group.items.length}</span>
                  </h2>
                  <ul className="divide-y divide-[var(--erander-border-soft)] overflow-hidden rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-white)] shadow-[var(--shadow-erander-card)]">
                    <AnimatePresence initial={false}>
                      {group.items.map((item) => (
                        <NotificationRow
                          key={item.id}
                          item={item}
                          selectMode={selectMode}
                          selected={selectedIds.includes(item.id)}
                          expanded={expandedIds.has(item.id)}
                          onToggleExpand={toggleExpanded}
                          onOpen={openNotification}
                          onToggle={toggleSelected}
                          onDelete={(id) => setDeleteRequest({ type: "one", id })}
                        />
                      ))}
                    </AnimatePresence>
                  </ul>
                </div>
              ))
            ) : !error ? (
              <div className="rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-white)] shadow-[var(--shadow-erander-card)]">
                <EmptyState filter={filter} searching={Boolean(query.trim())} onReset={resetFilters} />
              </div>
            ) : null}

            {!loading && hasMore && filter === "all" && !query ? (
              <div className="text-center">
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore}
                  className={cn(
                    "inline-flex h-10 items-center gap-2 rounded-full border border-[var(--erander-border)] bg-[var(--erander-white)] px-5 text-xs font-extrabold text-[var(--erander-text)] transition hover:border-[var(--erander-border-strong)] disabled:opacity-50",
                    focusRing
                  )}
                >
                  <RefreshCw size={13} className={loadingMore ? "animate-spin" : ""} aria-hidden="true" />
                  {loadingMore ? "Loading…" : "Load older activity"}
                </button>
              </div>
            ) : null}
          </section>
        </div>

        {/* ------------------------ Selection action bar ------------------------ */}
        <AnimatePresence>
          {selectMode ? (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.22, ease: EASE }}
              className="sticky bottom-3 z-20 flex justify-center sm:bottom-4"
            >
              <div
                role="toolbar"
                aria-label="Selection actions"
                className="flex w-full max-w-xl items-center gap-1.5 rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-white)] p-2 pl-3 shadow-[var(--shadow-erander-pop)] sm:gap-2 sm:pl-4"
              >
                <p className="mr-auto min-w-0 truncate text-xs font-extrabold text-[var(--erander-text)]" aria-live="polite">
                  {selectedIds.length ? `${selectedIds.length} selected` : "Select items"}
                </p>

                <button
                  type="button"
                  onClick={toggleAllVisible}
                  disabled={!visible.length}
                  className={cn(
                    "h-9 shrink-0 rounded-full px-2.5 text-xs font-extrabold text-[var(--erander-brand-text)] transition hover:bg-[var(--erander-action-soft)] disabled:opacity-40",
                    focusRing
                  )}
                >
                  {allVisibleSelected ? "Clear" : "Select all"}
                </button>

                <button
                  type="button"
                  onClick={markSelectedRead}
                  aria-label="Mark selected as read"
                  disabled={!selectedIds.length || markingSelected}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--erander-border)] px-3 text-xs font-extrabold text-[var(--erander-text)] transition hover:bg-[var(--erander-surface-muted)] disabled:opacity-40",
                    focusRing
                  )}
                >
                  <MailCheck size={14} aria-hidden="true" />
                  <span className="hidden min-[420px]:inline">{markingSelected ? "Updating…" : "Mark read"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDeleteRequest({ type: "selected" })}
                  aria-label="Delete selected"
                  disabled={!selectedIds.length || deleting}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--erander-danger-border)] bg-[var(--erander-danger-soft)] px-3 text-xs font-extrabold text-[var(--erander-danger-text)] transition disabled:opacity-40",
                    focusRing
                  )}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  <span className="hidden min-[420px]:inline">{deleting ? "Deleting…" : "Delete"}</span>
                </button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      <ConfirmDialog
        open={Boolean(deleteRequest)}
        onClose={() => setDeleteRequest(null)}
        onConfirm={() => (deleteRequest?.type === "one" ? removeOne(deleteRequest.id) : removeSelected())}
        loading={deleting}
        tone="danger"
        title={
          deleteRequest?.type === "one"
            ? "Delete this notification?"
            : `Delete ${selectedIds.length} selected notification${selectedIds.length === 1 ? "" : "s"}?`
        }
        confirmLabel="Delete"
      >
        This can't be undone.
      </ConfirmDialog>
    </WorkspacePage>
  );
}
