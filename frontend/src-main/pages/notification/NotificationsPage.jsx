import { useCallback, useEffect, useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import Checkbox from "@/components/Checkbox";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Bell,
  BellOff,
  BriefcaseBusiness,
  CalendarClock,
  CheckCheck,
  Inbox,
  Search,
  ChevronRight,
  MessageCircle,
  Package,
  RefreshCw,
  Trash2,
  Wallet,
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

  if (/dispute|alert|warning|suspend|pause|reject|declin|fail/.test(key))
    return { cat: "alerts", label: "Alert", icon: AlertCircle, tile: "bg-danger-soft text-danger-text" };
  if (/wallet|fund|payment|payout|deposit|escrow|settle|withdraw|approval/.test(key))
    return { cat: "money", label: "Money", icon: Wallet, tile: "bg-warning-soft text-warning-text" };
  if (/message|chat/.test(key))
    return { cat: "messages", label: "Message", icon: MessageCircle, tile: "bg-info-soft text-info-text" };
  if (/offer|assign|proposal|negotiat/.test(key))
    return { cat: "offers", label: "Offer", icon: BriefcaseBusiness, tile: "bg-action-soft text-brand" };
  if (/errand|erand|order|complet/.test(key))
    return { cat: "errands", label: "Errand", icon: Package, tile: "bg-brand-pale text-success-dark" };

  return { cat: "other", label: "Update", icon: Bell, tile: "bg-surface-muted text-content-muted" };
}

const CATEGORY_TABS = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "errands", label: "Errands" },
  { value: "offers", label: "Offers" },
  { value: "messages", label: "Messages" },
  { value: "money", label: "Money" },
  { value: "alerts", label: "Alerts" },
];

/* -------------------------------------------------------------------------- */
/*                                SMALL PIECES                                */
/* -------------------------------------------------------------------------- */

function StatTile({ label, value, tone = "default", icon: Icon }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-white px-4 py-3 shadow-sm">
      <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", tone === "accent" ? "bg-action-soft text-brand" : "bg-surface-muted text-content-muted")}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-xl font-black leading-6 tabular-nums text-content">{value}</p>
        <p className="truncate text-[11px] font-semibold text-content-muted">{label}</p>
      </div>
    </div>
  );
}

function CategoryTabs({ value, onChange, counts }) {
  return (
    <div role="group" aria-label="Filter notifications" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
      {CATEGORY_TABS.map((tab) => {
        const active = value === tab.value;
        const count = counts[tab.value] || 0;
        return (
          <button
            key={tab.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              "inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-xs font-extrabold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand",
              active ? "border-brand bg-brand text-content-inverse" : "border-line bg-surface-white text-content-muted hover:text-content"
            )}
          >
            {tab.label}
            {count > 0 ? (
              <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums", active ? "bg-[color-mix(in_srgb,var(--erander-surface-white)_25%,transparent)]" : "bg-surface-muted")}>{count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function NotificationRow({ item, onSelect, selected, onToggle, onDelete }) {
  const unread = !item.read_at;
  const { icon: Icon, tile, label } = getKind(item);
  const hasLink = isInternalPath(item.action_url);

  return (
    <li className={cn("group relative flex items-start gap-3 px-4 py-4 transition sm:px-5", unread ? "bg-[color-mix(in_srgb,var(--erander-action-soft)_28%,transparent)]" : "", selected ? "bg-surface-muted" : "hover:bg-[color-mix(in_srgb,var(--erander-surface-muted)_55%,transparent)]")}>
      {unread ? <span aria-hidden="true" className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-action" /> : null}
      <label className="mt-3 flex shrink-0 items-center" aria-label={`Select ${item.title || "notification"}`}>
        <Checkbox  checked={selected} onChange={() => onToggle(item.id)} />
      </label>
      <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl", unread ? tile : "bg-surface-muted text-content-subtle")}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <button type="button" onClick={() => onSelect(item)} className="min-w-0 flex-1 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cn("text-sm leading-5 text-content", unread ? "font-extrabold" : "font-semibold")}>{item.title || "ERANDER update"}</span>
          <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-content-subtle">{label}</span>
          {unread ? <span className="sr-only">Unread</span> : null}
        </span>
        {item.body ? <span className={cn("mt-1 line-clamp-2 block text-[13px] leading-5", unread ? "text-content-muted" : "text-content-subtle")}>{item.body}</span> : null}
        <span className="mt-1.5 flex items-center gap-3 text-[11px] font-semibold text-content-subtle">
          <time dateTime={item.created_at} title={fullTime(item.created_at)} className="tabular-nums">{relativeTime(item.created_at)}</time>
          {hasLink ? <span className="inline-flex items-center gap-0.5 font-extrabold text-brand">Open<ChevronRight size={12} aria-hidden="true" className="transition group-hover:translate-x-0.5" /></span> : null}
        </span>
      </button>
      <button type="button" onClick={() => onDelete(item.id)} aria-label={`Delete ${item.title || "notification"}`} className="mt-1 shrink-0 rounded-full p-2 text-content-subtle opacity-100 transition hover:bg-danger-soft hover:text-danger-text sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100">
        <Trash2 size={15} />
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
  const ws = useWorkspace();

  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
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

  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const c = { all: items.length, unread: items.filter((i) => !i.read_at).length };
    items.forEach((i) => { const k = getKind(i).cat; c[k] = (c[k] || 0) + 1; });
    return c;
  }, [items]);

  const todayCount = useMemo(() => items.filter((i) => dayGroup(i.created_at) === "Today").length, [items]);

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

    if (isInternalPath(item.action_url)) navigate(ws.resolvePath(item.action_url));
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

  function toggleSelected(id) {
    setSelectedIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  async function removeOne(id) {
    setDeleteRequest(null);
    try {
      await deleteNotification(id);
      setItems((current) => current.filter((item) => item.id !== id));
      setSelectedIds((current) => current.filter((value) => value !== id));
      const removed = items.find((item) => item.id === id);
      if (removed && !removed.read_at) setUnreadCount((count) => Math.max(0, count - 1));
      toast.success("Notification deleted.");
    } catch (error) {
      toast.error(error?.message || "Unable to delete notification.");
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
      setUnreadCount((count) => Math.max(0, count - unreadRemoved));
      setSelectedIds([]);
      toast.success("Selected notifications deleted.");
    } catch (error) {
      toast.error(error?.message || "Unable to delete selected notifications.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <WorkspacePage size="content" title="Activity centre">
      <div className="space-y-5">
        <header className="overflow-hidden rounded-3xl border border-line shadow-sm" style={{ background: "var(--erander-gradient-hero)" }}>
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8 sm:py-7">
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-[var(--erander-inverse-70)]">Activity centre</p>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-content-inverse sm:text-3xl">
                {loading ? "Loading your updates…" : unreadCount > 0 ? `${unreadCount} ${unreadCount === 1 ? "update needs" : "updates need"} your attention` : "You're all caught up"}
              </h1>
              <p className="mt-1.5 max-w-md text-sm leading-6 text-[var(--erander-inverse-70)]">Errands, offers, messages and money — everything in one timeline.</p>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => load(true)} disabled={refreshing || loading} aria-label="Refresh notifications" className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--erander-inverse-70)] text-content-inverse transition hover:bg-[color-mix(in_srgb,var(--erander-surface-white)_15%,transparent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-action disabled:opacity-50">
                <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
              </button>
              <button type="button" onClick={markAllRead} disabled={!unreadCount || markingAll} className="inline-flex h-10 items-center gap-2 rounded-full bg-surface-white px-4 text-xs font-extrabold text-brand transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-action disabled:opacity-50">
                <CheckCheck size={15} aria-hidden="true" />{markingAll ? "Updating…" : "Mark all read"}
              </button>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-3 gap-3">
          <StatTile label="Unread" value={unreadCount} tone="accent" icon={Bell} />
          <StatTile label="Today" value={todayCount} icon={CalendarClock} />
          <StatTile label="Loaded" value={items.length} icon={Inbox} />
        </div>

        <div className="space-y-3">
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-content-subtle" aria-hidden="true" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search activity" aria-label="Search activity" className="h-11 w-full rounded-full border border-line bg-surface-white pl-10 pr-4 text-sm text-content placeholder:text-content-subtle focus:outline-none focus:ring-2 focus:ring-brand" />
          </div>
          <CategoryTabs value={filter} onChange={setFilter} counts={counts} />
        </div>

        {selectedIds.length > 0 || visible.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-content-muted">
              <Checkbox  checked={allVisibleSelected} onChange={toggleAllVisible} />
              {selectedIds.length ? `${selectedIds.length} selected` : "Select all"}
            </label>
            {selectedIds.length ? (
              <button type="button" onClick={() => setDeleteRequest({ type: "selected" })} disabled={deleting} className="inline-flex h-9 items-center gap-2 rounded-full border border-danger-border px-4 text-xs font-extrabold text-danger-text transition hover:bg-danger-soft disabled:opacity-40">
                <Trash2 size={14} />{deleting ? "Deleting…" : `Delete (${selectedIds.length})`}
              </button>
            ) : null}
          </div>
        ) : null}

        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger-border bg-danger-soft p-4 text-xs leading-5 text-danger-text">
            <span>{error}</span>
            <button type="button" onClick={() => load()} className="font-extrabold underline underline-offset-2">Try again</button>
          </div>
        )}

        <section className="space-y-4">
          {loading ? (
            <div className="overflow-hidden rounded-3xl border border-line bg-surface-white shadow-sm"><LoadingList /></div>
          ) : groups.length ? (
            groups.map((group) => (
              <div key={group.name} className="overflow-hidden rounded-3xl border border-line bg-surface-white shadow-sm">
                <h2 className="flex items-center justify-between border-b border-line-soft bg-[color-mix(in_srgb,var(--erander-surface-muted)_60%,transparent)] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wide text-content-muted sm:px-6">
                  {group.name}<span className="tabular-nums font-bold normal-case text-content-subtle">{group.items.length}</span>
                </h2>
                <ul className="divide-y divide-line-soft">
                  {group.items.map((item) => (
                    <NotificationRow key={item.id} item={item} onSelect={selectNotification} selected={selectedIds.includes(item.id)} onToggle={toggleSelected} onDelete={(id) => setDeleteRequest({ type: "one", id })} />
                  ))}
                </ul>
              </div>
            ))
          ) : (
            !error && <div className="rounded-3xl border border-line bg-surface-white shadow-sm"><EmptyState filter={filter} onShowAll={() => { setFilter("all"); setQuery(""); }} /></div>
          )}

          {!loading && hasMore && filter === "all" && !query && (
            <div className="text-center">
              <button type="button" onClick={loadMore} disabled={loadingMore} className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface-white px-5 text-xs font-extrabold text-brand transition hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50">
                <RefreshCw size={13} className={loadingMore ? "animate-spin" : ""} aria-hidden="true" />
                {loadingMore ? "Loading…" : "Load older activity"}
              </button>
            </div>
          )}
        </section>
      </div>
      <ConfirmDialog
        open={Boolean(deleteRequest)}
        onClose={() => setDeleteRequest(null)}
        onConfirm={() => (deleteRequest?.type === "one" ? removeOne(deleteRequest.id) : removeSelected())}
        loading={deleting}
        tone="danger"
        title={deleteRequest?.type === "one" ? "Delete this notification?" : `Delete ${selectedIds.length} selected notification${selectedIds.length === 1 ? "" : "s"}?`}
        confirmLabel="Delete"
      >
        This can't be undone.
      </ConfirmDialog>
    </WorkspacePage>
  );
}
