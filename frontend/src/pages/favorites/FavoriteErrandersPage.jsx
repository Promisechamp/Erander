import { useCallback, useEffect, useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  AlertCircle,
  ChevronRight,
  Heart,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";

import WorkspacePage from "@/components/ui/WorkspacePage";
import { useWorkspace } from "@/workspaces/WorkspaceContext";
import Modal from "@/components/Modal";
import Select from "@/components/Select";
import ProfileLink from "@/components/ProfileLink";
import {
  getFavoriteErranders,
  addFavoriteEranderByEmail,
  removeFavoriteErander,
} from "@/services/favorites/favoriteErrandersApi";

/* -------------------------------------------------------------------------- */
/*                                  CONSTANTS                                 */
/* -------------------------------------------------------------------------- */

const EASE = [0.22, 1, 0.36, 1];

const FILTERS = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "unavailable", label: "Unavailable" },
];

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

const unwrap = (value) => value?.data ?? value ?? {};

function initials(name) {
  return (
    String(name || "E")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "E"
  );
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

function ListSkeleton() {
  return (
    <ul
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="divide-y divide-[var(--erander-border-soft)]"
    >
      <span className="sr-only">Loading your favorite erranders</span>
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="flex items-center gap-4 px-5 py-4 sm:px-6">
          <Pulse className="h-12 w-12 shrink-0" rounded="rounded-full" />
          <div className="min-w-0 flex-1 space-y-2.5">
            <Pulse className="h-4 w-40" />
            <Pulse className="h-3 w-56 max-w-full" />
          </div>
          <Pulse className="h-9 w-24" rounded="rounded-full" />
        </li>
      ))}
    </ul>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading favorites">
      <span className="sr-only">Loading your favorite erranders…</span>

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
          <Pulse className="h-9 w-24" rounded="rounded-full" dark />
        </div>
        <div className="mt-6 space-y-2.5">
          <Pulse className="h-3 w-36" dark />
          <Pulse className="h-8 w-64 max-w-full" dark />
          <Pulse className="h-3.5 w-full max-w-lg" dark />
        </div>
        <div className="mt-6 grid grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-2xl border border-[color:color-mix(in_srgb,var(--erander-white)_10%,transparent)] bg-surface-white/[0.06] p-3">
              <Pulse className="h-2.5 w-14" dark />
              <Pulse className="mt-2 h-5 w-10" dark />
            </div>
          ))}
        </div>
      </section>

      <section className="erander-card overflow-hidden" aria-hidden="true">
        <div className="space-y-3 p-5 sm:p-6">
          <Pulse className="h-4 w-48" />
          <Pulse className="h-3 w-full max-w-md" />
          <div className="flex flex-col gap-2 pt-2 sm:flex-row">
            <Pulse className="h-12 w-full flex-1" rounded="rounded-full" />
            <Pulse className="h-12 w-40" rounded="rounded-full" />
          </div>
        </div>
      </section>

      <section className="erander-card overflow-hidden" aria-hidden="true">
        <div className="space-y-3 border-b border-[var(--erander-border-soft)] p-5 sm:p-6">
          <Pulse className="h-5 w-48" />
          <Pulse className="h-11 w-full" rounded="rounded-full" />
          <div className="flex gap-2">
            {[0, 1, 2].map((i) => (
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

function Chip({ tone = "neutral", icon: Icon, children, title }) {
  return (
    <span
      title={title}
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

function Stat({ label, value, index = 0 }) {
  const icons = [Heart, ShieldCheck, AlertCircle];
  const Icon = icons[index] || Heart;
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
/*                              FAVORITE ROW                                  */
/* -------------------------------------------------------------------------- */

function FavoriteRow({
  favorite,
  onRemove,
  errands = [],
  selectedErrand,
  onSelectErrand,
  onAssign,
  assigning,
}) {
  const name = favorite.name || "ERANDER member";
  const isActive = Boolean(favorite.is_assignable);
  const canAssign = isActive && errands.length > 0;

  const errandOptions = [
    { value: "", label: "Select your open errand" },
    ...errands.map((errand) => ({
      value: String(errand.id),
      label: `${errand.reference_code || "Errand"} — ${errand.title || "Untitled errand"}`,
    })),
  ];

  return (
    <li className="flex flex-col gap-4 px-5 py-4 transition hover:bg-[color-mix(in_srgb,var(--erander-surface-muted)_50%,transparent)] sm:flex-row sm:items-start sm:gap-4 sm:px-6">
      <div className="min-w-0 flex-1 items-start gap-3.5">
						
					  <div className="flex gap-5">
					  <div>
        {favorite.avatar_url ? (
          <img
            src={favorite.avatar_url}
            alt=""
            className="h-12 w-12 shrink-0 rounded-full border p-0.5 border-[var(--erander-border)] object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--erander-brand)] text-sm font-extrabold text-[var(--erander-action)]"
          >
            {initials(name)}
          </span>
        )}
								</div>
								
								<div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-extrabold text-[var(--erander-text)] sm:text-base">
              <ProfileLink profileId={favorite.erander_id}>{name}</ProfileLink>
            </h3>
            {isActive ? (
              <Chip tone="success" icon={ShieldCheck}>
                Active erander
              </Chip>
            ) : (
              <Chip tone="attention" icon={AlertCircle}>
                Currently unavailable
              </Chip>
            )}
          </div>
          </div>

        <div className="min-w-0 flex-1">
										
          <p className="mt-1 text-xs leading-5 text-[var(--erander-text-muted)]">
            {isActive
              ? "Saved to your personal favorites · available for direct selection"
              : "This account can't currently receive new assignments"}
          </p>

          {canAssign ? (
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Select
                id={`assign-errand-${favorite.erander_id}`}
                aria-label={`Choose an errand to assign to ${name}`}
                value={selectedErrand || ""}
                onChange={(e) => onSelectErrand(favorite.erander_id, e.target.value)}
                options={errandOptions}
                className="w-full sm:min-w-[240px]"
              />
              <button
                type="button"
                disabled={!selectedErrand || assigning}
                onClick={() => onAssign(favorite)}
                className="btn-green shrink-0"
              >
                {assigning ? (
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                ) : (
                  <ChevronRight size={14} aria-hidden="true" />
                )}
                {assigning ? "Sending…" : "Request direct assignment"}
              </button>
            </div>
          ) : null}
        </div>

								
								
								
      </div>

      <button
        type="button"
        onClick={() => onRemove(favorite)}
        aria-label={`Remove ${name} from favorites`}
        className="btn-secondary shrink-0 self-start hover:border-[var(--erander-danger-border)] hover:bg-[var(--erander-danger-soft)] hover:text-[var(--erander-danger-text)]"
      >
        <Trash2 size={14} aria-hidden="true" />
        Remove
      </button>
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/*                              STATUS TABS                                   */
/* -------------------------------------------------------------------------- */

function FilterTabs({ value, onChange, tabs }) {
  return (
    <div
      role="tablist"
      aria-label="Filter favorites"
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
                layoutId="favorites-active-tab"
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
/*                              EMPTY / ERROR                                 */
/* -------------------------------------------------------------------------- */

function EmptyState({ hasFavorites, hasFilters, onReset }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]">
        <UserRound size={26} aria-hidden="true" />
      </span>
      <h3 className="mt-5 text-lg font-extrabold tracking-tight text-[var(--erander-text)]">
        {hasFavorites
          ? "No matching erranders"
          : "Your favorites list is empty"}
      </h3>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[var(--erander-text-muted)]">
        {hasFavorites
          ? "Try another name or clear your filters."
          : "Add an erander by email to start your personal list. You can also save an erander from their profile when that option is available."}
      </p>
      {hasFilters && hasFavorites && (
        <button type="button" onClick={onReset} className="btn-secondary mt-6">
          <X size={15} aria-hidden="true" />
          Clear filters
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
        Unable to load your favorites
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
/*                                    PAGE                                    */
/* -------------------------------------------------------------------------- */

export default function FavoriteErrandersPage() {
  const ws = useWorkspace();
  const [favorites, setFavorites] = useState([]);
  const [openErrands, setOpenErrands] = useState([]);
  const [selectedErrands, setSelectedErrands] = useState({});
  const [assigningId, setAssigningId] = useState("");
  const [email, setEmail] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removingId, setRemovingId] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");

  const loadFavorites = useCallback(async ({ quiet = false } = {}) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setLoadError("");
    try {
      const [result, errandResult] = await Promise.all([
        getFavoriteErranders(),
        ws.api.listRawErrands(),
      ]);
      setFavorites(unwrap(result).favorites || []);
      setOpenErrands(
        (unwrap(errandResult).errands || []).filter(
          (errand) =>
            errand.status === "open" &&
            !errand.accepted_offer_id &&
            !errand.assigned_erander_id
        )
      );
    } catch (error) {
      const message = error.message || "Unable to load your favorite erranders.";
      if (quiet) toast.error(message);
      else setLoadError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [ws]);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  const [assignConfirm, setAssignConfirm] = useState(null); // { favorite, errand }

  // Step 1: pick an errand, then confirm before anything is sent.
  const requestDirectAssignment = (favorite) => {
    const errandId = selectedErrands[favorite.erander_id];
    const errand = openErrands.find((item) => String(item.id) === String(errandId));
    if (!errand) {
      toast.error("Select an open errand first.");
      return;
    }
    setAssignConfirm({ favorite, errand });
  };

  // Step 2: send. Several eranders can be invited to the same errand, like
  // asking multiple contractors to bid, so the errand stays selectable.
  const confirmDirectAssignment = async () => {
    if (!assignConfirm) return;
    const { favorite, errand } = assignConfirm;
    setAssigningId(favorite.erander_id);
    try {
      await ws.api.assignErranderDirectly(errand.id, { erander_id: favorite.erander_id });
      toast.success("Invitation sent. The erander can now review it and submit a proposal.");
      setSelectedErrands((current) => ({ ...current, [favorite.erander_id]: "" }));
      setAssignConfirm(null);
    } catch (error) {
      toast.error(error.message || "Unable to send assignment request.");
    } finally {
      setAssigningId("");
    }
  };

  const counts = useMemo(
    () => ({
      total: favorites.length,
      active: favorites.filter((i) => i.is_assignable).length,
      unavailable: favorites.filter((i) => !i.is_assignable).length,
    }),
    [favorites]
  );

  const filteredFavorites = useMemo(() => {
    const query = search.trim().toLowerCase();
    return favorites.filter((item) => {
      if (filter === "active" && !item.is_assignable) return false;
      if (filter === "unavailable" && item.is_assignable) return false;
      return !query || String(item.name || "").toLowerCase().includes(query);
    });
  }, [favorites, search, filter]);

  const hasFilters = Boolean(search) || filter !== "all";

  const handleAddByEmail = async (event) => {
    event.preventDefault();
    const normalized = email.trim().toLowerCase();
    if (!normalized) {
      toast.error("Enter the erander's registered email address.");
      return;
    }
    setAdding(true);
    try {
      const result = await addFavoriteEranderByEmail(normalized);
      toast.success(result?.message || "Erander added to your favorites.");
      setEmail("");
      await loadFavorites({ quiet: true });
    } catch (error) {
      toast.error(
        error.message ||
          "We couldn't add an eligible erander with those details."
      );
    } finally {
      setAdding(false);
    }
  };

  const confirmRemove = async () => {
    if (!removeTarget) return;
    const eranderId = removeTarget.erander_id;
    setRemovingId(eranderId);
    try {
      const result = await removeFavoriteErander(eranderId);
      toast.success(result?.message || "Erander removed from your favorites.");
      setFavorites((current) =>
        current.filter((item) => item.erander_id !== eranderId)
      );
      setRemoveTarget(null);
    } catch (error) {
      toast.error(error.message || "Unable to remove this erander.");
    } finally {
      setRemovingId("");
    }
  };

  const clearFilters = () => {
    setSearch("");
    setFilter("all");
  };

  const removing = Boolean(removingId);

  const stats = [
    { label: "Saved", value: counts.total },
    { label: "Active", value: counts.active },
    { label: "Unavailable", value: counts.unavailable },
  ];

  const tabs = [
    { value: "all", label: "All", count: counts.total },
    { value: "active", label: "Active", count: counts.active },
    { value: "unavailable", label: "Unavailable", count: counts.unavailable },
  ];

  if (loading) {
    return (
      <WorkspacePage size="wide">
        <div className="space-y-5">
          <PageSkeleton />
        </div>
      </WorkspacePage>
    );
  }

  return (
    <WorkspacePage size="wide">
      <div className="space-y-5">
        {/* HERO */}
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
                  Your personal list
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadFavorites({ quiet: true })}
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
                People you trust
              </p>
              <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-content-inverse sm:text-4xl">
                Favorite erranders
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[color:color-mix(in_srgb,var(--erander-text-inverse)_70%,transparent)] sm:text-[15px]">
                Save eranders you know and prefer. Your list is private, and
                saving someone here doesn't assign them to an errand.
              </p>
            </div>

            <dl className="relative mt-8 grid grid-cols-3 gap-3">
              {stats.map((s, i) => (
                <Stat key={s.label} {...s} index={i} />
              ))}
            </dl>
          </div>
        </motion.header>

        {/* ADD BY EMAIL */}
        <motion.section
          {...sectionReveal(1)}
          aria-label="Add an erander"
          className="erander-card overflow-hidden"
        >
          <div className="p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--erander-brand)] text-[var(--erander-action)] shadow-sm">
                <UserPlus size={19} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="section-title">Add an erander by email</h2>
                <p className="section-subtitle">
                  Enter the email the erander uses on ERANDER. You can add someone
                  even if you haven't worked together before.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleAddByEmail}
              className="mt-5 flex flex-col gap-3 sm:flex-row"
            >
              <div className="relative min-w-0 flex-1">
                <label htmlFor="favorite-email" className="sr-only">
                  Erander email address
                </label>
                <Mail
                  size={17}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--erander-text-subtle)]"
                />
                <input
                  id="favorite-email"
                  type="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="erander@example.com"
                  autoComplete="email"
                  disabled={adding}
                  className="input-pill pl-11"
                />
              </div>
              <button
                type="submit"
                disabled={adding || !email.trim()}
                className="btn-green h-[52px] shrink-0 !px-6"
              >
                {adding ? (
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                ) : (
                  <UserPlus size={16} aria-hidden="true" />
                )}
                {adding ? "Checking account" : "Add to favorites"}
              </button>
            </form>

            <p className="mt-3 text-xs leading-5 text-[var(--erander-text-muted)]">
              Only active accounts with an erander role can be added. We don't
              reveal whether an email belongs to another type of account.
            </p>
          </div>
        </motion.section>

        {/* LIST */}
        <motion.section
          {...sectionReveal(2)}
          aria-label="Your saved erranders"
          className="erander-card overflow-hidden"
        >
          <div className="border-b border-[var(--erander-border-soft)] p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="section-title sm:text-xl">Your saved erranders</h2>
                <p className="section-subtitle">
                  Choose from this list when you want to work with someone you
                  already know.
                </p>
              </div>
              {favorites.length > 0 && (
                <span className="text-xs font-semibold text-[var(--erander-text-muted)]">
                  {filteredFavorites.length} of {favorites.length}
                </span>
              )}
            </div>

            {favorites.length > 0 && (
              <div className="mt-4">
                <div className="relative">
                  <label htmlFor="favorite-search" className="sr-only">
                    Search your favorites
                  </label>
                  <Search
                    size={17}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--erander-text-subtle)]"
                  />
                  <input
                    id="favorite-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search your favorites"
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
            )}
          </div>

          {favorites.length > 0 && (
            <div className="border-b border-[var(--erander-border-soft)] px-2 sm:px-3">
              <FilterTabs value={filter} onChange={setFilter} tabs={tabs} />
            </div>
          )}

          {loadError ? (
            <ErrorPanel message={loadError} onRetry={() => loadFavorites()} />
          ) : filteredFavorites.length > 0 ? (
            <>
              <ul className="divide-y divide-[var(--erander-border-soft)]">
                {filteredFavorites.map((favorite) => (
                  <FavoriteRow
                    key={favorite.erander_id}
                    favorite={favorite}
                    onRemove={setRemoveTarget}
                    errands={openErrands}
                    selectedErrand={selectedErrands[favorite.erander_id] || ""}
                    onSelectErrand={(eranderId, errandId) =>
                      setSelectedErrands((current) => ({
                        ...current,
                        [eranderId]: errandId,
                      }))
                    }
                    onAssign={requestDirectAssignment}
                    assigning={assigningId === favorite.erander_id}
                  />
                ))}
              </ul>
              <p className="border-t border-[var(--erander-border-soft)] px-5 py-3.5 text-xs font-semibold tabular-nums text-[var(--erander-text-muted)] sm:px-6">
                Showing {filteredFavorites.length} of {favorites.length}
              </p>
            </>
          ) : (
            <EmptyState
              hasFavorites={favorites.length > 0}
              hasFilters={hasFilters}
              onReset={clearFilters}
            />
          )}
        </motion.section>
      </div>

      {/* REMOVE MODAL */}
      <Modal
        isOpen={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        dismissible={!removing}
        loading={removing}
        icon={Trash2}
        tone="danger"
        title="Remove from favorites?"
        subtitle="Favorite erander"
        size="sm"
        position="bottom"
        resizable={false}
        footer={
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setRemoveTarget(null)}
              disabled={removing}
              className="btn-secondary"
            >
              Keep
            </button>
            <button
              type="button"
              onClick={confirmRemove}
              disabled={removing}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-[var(--erander-danger)] px-4 py-2.5 text-sm font-extrabold text-content-inverse shadow-sm transition hover:brightness-95 disabled:opacity-50"
            >
              {removing ? (
                <>
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  Removing
                </>
              ) : (
                <>
                  <Trash2 size={15} aria-hidden="true" />
                  Remove
                </>
              )}
            </button>
          </div>
        }
      >
        {removeTarget ? (
          <p className="pb-1 text-sm leading-6 text-[var(--erander-text-muted)]">
            <b className="text-[var(--erander-text)]">
              {removeTarget.name || "This erander"}
            </b>{" "}
            will be removed from your personal list. You can add them again by
            email at any time.
          </p>
        ) : null}
      </Modal>
      <ConfirmDialog
        open={Boolean(assignConfirm)}
        onClose={() => setAssignConfirm(null)}
        onConfirm={confirmDirectAssignment}
        loading={Boolean(assigningId)}
        title="Assign this errand?"
        confirmLabel="Send invitation"
      >
        {assignConfirm ? (
          <>
            Invite <strong>{assignConfirm.favorite.name || "this erander"}</strong> to bid on{" "}
            <strong>{assignConfirm.errand.title}</strong>? You can invite more than one erander. They each submit a
            proposal, and you choose the one you want. Nothing is assigned until you accept a proposal.
          </>
        ) : null}
      </ConfirmDialog>
    </WorkspacePage>
  );
}