import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Bell,
  BellOff,
  BriefcaseBusiness,
  CheckCheck,
  ChevronRight,
  MessageCircle,
  Package,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

import DashboardLayout from "@/components/layout/DashboardLayout";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/services/notifications/notificationsApi";

/* -------------------------------------------------------------------------- */
/*                                   HELPERS                                  */
/* -------------------------------------------------------------------------- */

const PAGE_SIZE = 50;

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

/**
 * Picks an icon and colour from whatever type/category the API provides.
 * Falls back to a plain bell, so unknown types still look right.
 */
function getKind(item) {
  const key = String(item.type || item.category || item.kind || "").toLowerCase();

  if (/dispute|alert|warning|suspend|pause/.test(key))
    return { icon: AlertCircle, tile: "bg-rose-50 text-rose-600" };
  if (/wallet|fund|payment|payout|deposit|escrow|settle/.test(key))
    return { icon: Wallet, tile: "bg-amber-50 text-amber-700" };
  if (/message|chat/.test(key))
    return { icon: MessageCircle, tile: "bg-sky-50 text-sky-700" };
  if (/offer|assign|proposal/.test(key))
    return { icon: BriefcaseBusiness, tile: "bg-violet-50 text-violet-700" };
  if (/errand|erand|order|complet/.test(key))
    return { icon: Package, tile: "bg-brand-pale text-success-dark" };

  return { icon: Bell, tile: "bg-surface-muted text-content-muted" };
}

/* -------------------------------------------------------------------------- */
/*                                SMALL PIECES                                */
/* -------------------------------------------------------------------------- */

function FilterTabs({ value, onChange, unreadCount, total }) {
  const tabs = [
    { value: "all", label: "All", count: total },
    { value: "unread", label: "Unread", count: unreadCount },
  ];

  return (
    <div
      role="group"
      aria-label="Filter notifications"
      className="inline-flex rounded-full border border-line bg-surface-muted p-1"
    >
      {tabs.map((tab) => {
        const active = value === tab.value;
        return (
          <button
            key={tab.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              "inline-flex h-9 items-center gap-2 rounded-full px-4 text-xs font-extrabold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand",
              active
                ? "bg-surface-white text-content shadow-sm"
                : "text-content-muted hover:text-content"
            )}
          >
            {tab.label}
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums",
                active && tab.value === "unread" && tab.count > 0
                  ? "bg-brand-green text-brand-navy"
                  : "bg-line/70 text-content-muted"
              )}
            >
              {tab.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function NotificationRow({ item, onSelect }) {
  const unread = !item.read_at;
  const { icon: Icon, tile } = getKind(item);
  const hasLink = isInternalPath(item.action_url);

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(item)}
        className={cn(
          "group relative flex w-full items-start gap-4 px-5 py-4 text-left transition focus:outline-none focus-visible:bg-surface-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand sm:px-6",
          unread ? "bg-brand-pale/30 hover:bg-brand-pale/50" : "hover:bg-surface-muted/60"
        )}
      >
        {unread && (
          <span
            aria-hidden="true"
            className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-brand-green"
          />
        )}

        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
            unread ? tile : "bg-surface-muted text-content-subtle"
          )}
        >
          <Icon size={18} aria-hidden="true" />
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-3">
            <span
              className={cn(
                "text-sm leading-5 text-content",
                unread ? "font-extrabold" : "font-semibold"
              )}
            >
              {item.title || "ERANDER update"}
            </span>
            <time
              dateTime={item.created_at}
              title={fullTime(item.created_at)}
              className="mt-0.5 shrink-0 text-[11px] font-semibold tabular-nums text-content-subtle"
            >
              {relativeTime(item.created_at)}
            </time>
          </span>

          {item.body && (
            <span
              className={cn(
                "mt-1 line-clamp-2 block text-[13px] leading-5",
                unread ? "text-content-muted" : "text-content-subtle"
              )}
            >
              {item.body}
            </span>
          )}

          {unread && (
            <span className="sr-only">Unread</span>
          )}
        </span>

        {hasLink ? (
          <ChevronRight
            size={16}
            aria-hidden="true"
            className="mt-3 shrink-0 text-content-subtle transition group-hover:translate-x-0.5 group-hover:text-content-muted"
          />
        ) : (
          <span className="w-4 shrink-0" aria-hidden="true" />
        )}
      </button>
    </li>
  );
}

function EmptyState({ filter, onShowAll }) {
  const unreadView = filter === "unread";

  return (
    <div className="flex flex-col items-center px-6 py-20 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-surface-muted text-content-subtle">
        <BellOff size={26} aria-hidden="true" />
      </span>
      <p className="mt-5 text-base font-extrabold text-content">
        {unreadView ? "You're all caught up" : "No notifications yet"}
      </p>
      <p className="mt-1.5 max-w-sm text-[13px] leading-5 text-content-muted">
        {unreadView
          ? "Nothing new needs your attention right now."
          : "Updates about your errands, offers, messages and wallet will show up here."}
      </p>
      {unreadView && (
        <button
          type="button"
          onClick={onShowAll}
          className="mt-5 inline-flex h-10 items-center rounded-full border border-line px-4 text-xs font-extrabold text-brand-navy transition hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          View all notifications
        </button>
      )}
    </div>
  );
}

function LoadingList() {
  return (
    <div className="divide-y divide-line-soft" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((item) => (
        <div key={item} className="flex gap-4 px-5 py-4 sm:px-6">
          <div className="h-11 w-11 shrink-0 animate-pulse rounded-2xl bg-surface-muted" />
          <div className="flex-1 space-y-2.5 pt-1">
            <div className="h-3.5 w-2/5 animate-pulse rounded-full bg-surface-muted" />
            <div className="h-3 w-4/5 animate-pulse rounded-full bg-surface-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    PAGE                                    */
/* -------------------------------------------------------------------------- */

export default function NotificationsPage() {
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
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

  const visible = useMemo(
    () => (filter === "unread" ? items.filter((item) => !item.read_at) : items),
    [items, filter]
  );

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

  async function selectNotification(item) {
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

    if (isInternalPath(item.action_url)) navigate(item.action_url);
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

  return (
    <DashboardLayout title="Activity centre" description="Your ERANDER notifications and updates.">
      <div className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:px-6 lg:py-8">
        {/* HEADER */}
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy sm:text-3xl">
              Activity centre
            </h1>
            <p className="mt-1.5 max-w-md text-sm leading-6 text-content-muted">
              {loading
                ? "Loading your updates…"
                : unreadCount > 0
                  ? `You have ${unreadCount} unread ${unreadCount === 1 ? "update" : "updates"}.`
                  : "You're up to date."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => load(true)}
              disabled={refreshing || loading}
              aria-label="Refresh notifications"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface-white text-content-muted transition hover:bg-surface-muted hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50"
            >
              <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={markAllRead}
              disabled={!unreadCount || markingAll}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-brand-navy px-4 text-xs font-extrabold text-white transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-green focus-visible:ring-offset-2 disabled:opacity-40"
            >
              <CheckCheck size={15} aria-hidden="true" />
              {markingAll ? "Updating…" : "Mark all read"}
            </button>
          </div>
        </header>

        {/* FILTER */}
        <FilterTabs
          value={filter}
          onChange={setFilter}
          unreadCount={unreadCount}
          total={items.length}
        />

        {/* ERROR */}
        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs leading-5 text-rose-800"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => load()}
              className="font-extrabold underline underline-offset-2"
            >
              Try again
            </button>
          </div>
        )}

        {/* LIST */}
        <section className="overflow-hidden rounded-3xl border border-line bg-surface-white shadow-sm">
          {loading ? (
            <LoadingList />
          ) : groups.length ? (
            groups.map((group) => (
              <div key={group.name} className="border-b border-line-soft last:border-b-0">
                <h2 className="bg-surface-muted/60 px-5 py-2.5 text-xs font-extrabold text-content-muted sm:px-6">
                  {group.name}
                </h2>
                <ul className="divide-y divide-line-soft">
                  {group.items.map((item) => (
                    <NotificationRow key={item.id} item={item} onSelect={selectNotification} />
                  ))}
                </ul>
              </div>
            ))
          ) : (
            !error && <EmptyState filter={filter} onShowAll={() => setFilter("all")} />
          )}

          {!loading && hasMore && filter === "all" && (
            <div className="border-t border-line-soft px-5 py-4 text-center">
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-5 text-xs font-extrabold text-brand-navy transition hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50"
              >
                <RefreshCw size={13} className={loadingMore ? "animate-spin" : ""} aria-hidden="true" />
                {loadingMore ? "Loading…" : "Load older notifications"}
              </button>
            </div>
          )}
        </section>

        <p className="text-center text-[11px] leading-5 text-content-subtle">
          Showing the latest {items.length} notifications. The bell in the header also refreshes
          automatically while you use ERANDER.
        </p>
      </div>
    </DashboardLayout>
  );
}
