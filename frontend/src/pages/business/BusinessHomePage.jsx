
import ActionBanner from "@/components/ActionBanner";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  BriefcaseBusiness,
  CreditCard,
  Heart,
  LifeBuoy,
  MessageCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";

import {
  Badge,
  Btn,
  Card,
  EmptyState,
  Notice,
  Skeleton,
  StatusBadge,
		WorkspacePage,
} from "@/components/ui";

import useBusinessPermissions from "./components/useBusinessPermissions";
import {
  enc,
  formatDate,
  formatMoney,
  humanize,
} from "@/components/ui/utils";

import { getAllBusinessErrands } from "@/services/business/businessErrandsApi";
import { getBusinessFinanceSummary } from "@/services/business/businessWorkspaceApi";

const SHORTCUTS = [
  {
    title: "Business errands",
    description: "Manage requests and tasks",
    to: "/business/errands",
    icon: ClipboardList,
    color: "blue",
  },
  {
    title: "Wallet & expenses",
    description: "Payments and transactions",
    to: "/business/wallet",
    icon: Wallet,
    permission: "view_reports",
    color: "green",
  },
  {
    title: "Reports",
    description: "Spending and insights",
    to: "/business/reports",
    icon: BarChart3,
    permission: "view_reports",
    color: "purple",
  },
  {
    title: "Staff & members",
    description: "Manage your team",
    to: "/business/staff",
    icon: Users,
    anyPermissions: ["manage_members"],
    color: "orange",
  },
  {
    title: "Budgets & limits",
    description: "Control spending",
    to: "/business/budgets",
    icon: CreditCard,
    anyPermissions: ["manage_budgets"],
    color: "purple",
  },
  {
    title: "Approvals",
    description: "Review funding requests",
    to: "/business/approvals",
    icon: ShieldCheck,
    anyPermissions: ["manage_approvals"],
    color: "green",
  },
  {
    title: "Favourite eranders",
    description: "Your trusted people",
    to: "/business/favorites",
    icon: Heart,
    color: "pink",
  },
  {
    title: "Messages",
    description: "Conversations and updates",
    to: "/business/messages",
    icon: MessageCircle,
    color: "cyan",
  },
  {
    title: "Activity centre",
    description: "Everything happening",
    to: "/business/activity",
    icon: Activity,
    color: "indigo",
  },
  {
    title: "Business profile",
    description: "Organisation settings",
    to: "/business/profile",
    icon: UserRound,
    permission: "manage_business",
    color: "slate",
  },
  {
    title: "Support",
    description: "Get help and assistance",
    to: "/business/support",
    icon: LifeBuoy,
    color: "rose",
  },
];

const TIERS = [
  {
    id: "basic",
    name: "Basic",
    promise: "Free forever",
    detail: "Business errands, team roles and approvals, budgets, reports and favourite eranders.",
  },
  {
    id: "smart_erander",
    name: "Smart-erander",
    promise: "Coming soon",
    detail: "Everything in Basic, plus enhanced tools for growing teams. Every feature is included in Basic for now.",
  },
];

const KNOWN_TIERS = TIERS.map((tier) => tier.id);

const COLORS = {
  blue: "bg-info-soft text-info",
  orange: "bg-warning-soft text-warning",
  purple: "bg-info-soft text-info-text",
  green: "bg-success-soft text-success-dark",
  red: "bg-danger-soft text-danger",
  pink: "bg-danger-soft text-danger",
  cyan: "bg-info-soft text-info",
  indigo: "bg-info-soft text-info-text",
  slate: "bg-surface-muted text-content-muted",
  rose: "bg-danger-soft text-danger",
};

const HIDE_SCROLLBAR =
  "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

const statusOf = (row) => String(row?.status || "").toLowerCase();

function SectionHeading({
  title,
  description,
  action,
  onAction,
  className = "",
}) {
  return (
    <div className={`mb-4 flex items-end justify-between gap-3 ${className}`}>
      <div className="min-w-0">
        <h2 className="text-base font-extrabold tracking-tight text-content">
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-xs leading-5 text-content-muted">
            {description}
          </p>
        )}
      </div>

      {action && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex min-h-9 shrink-0 items-center gap-1 text-xs font-bold text-brand transition hover:opacity-75"
        >
          {action}
          <ChevronRight size={15} />
        </button>
      )}
    </div>
  );
}

function StatTile({
  label,
  value,
  icon: Icon,
  color,
  loading,
  onClick,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group min-w-0 rounded-2xl border border-line bg-surface-white p-3.5 text-left transition hover:border-brand/40 hover:shadow-md active:scale-[0.98] sm:p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-xl ${COLORS[color]}`}
        >
          <Icon size={18} />
        </span>
        <ArrowUpRight
          size={16}
          className="text-content-subtle transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
        />
      </div>

      <div className="mt-4">
        {loading ? (
          <Skeleton className="h-7 w-12" />
        ) : (
          <p className="text-2xl font-black tracking-tight text-content tabular-nums">
            {value}
          </p>
        )}

        <p className="mt-1 text-[11px] font-semibold leading-4 text-content-muted sm:text-xs">
          {label}
        </p>
      </div>
    </button>
  );
}

function AttentionItem({ item, onClick }) {
  const Icon = item.icon;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-surface-white p-3.5 text-left transition hover:border-brand/40 hover:shadow-sm active:scale-[0.99]"
    >
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${COLORS[item.color]}`}
      >
        <Icon size={19} />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block text-sm font-extrabold text-content">
          {item.title}
        </span>
        <span className="mt-0.5 block text-[11px] leading-4 text-content-muted">
          {item.hint}
        </span>
      </span>

      <span className="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-xl bg-brand-pale px-2 text-sm font-black text-brand tabular-nums">
        {item.count}
      </span>

      <ChevronRight
        size={16}
        className="shrink-0 text-content-subtle transition group-hover:translate-x-0.5"
      />
    </button>
  );
}

function ShortcutCard({ item, onClick }) {
  const Icon = item.icon;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-surface-white p-3 text-left transition hover:border-brand/40 hover:shadow-sm active:scale-[0.99] sm:p-3.5"
    >
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${COLORS[item.color]}`}
      >
        <Icon size={19} />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-extrabold text-content sm:text-sm">
          {item.title}
        </span>
        <span className="mt-0.5 block truncate text-[10px] text-content-muted sm:text-[11px]">
          {item.description}
        </span>
      </span>

      <ChevronRight
        size={16}
        className="shrink-0 text-content-subtle transition group-hover:translate-x-0.5"
      />
    </button>
  );
}

function RecentErrand({ row, onClick }) {
  const title = row.title || "Untitled business errand";
  const date = formatDate(row.updated_at || row.created_at);
  const value = formatMoney(
    row.accepted_offer?.proposed_total ?? row.estimated_total,
    row.currency_code
  );
  const status = statusOf(row) || "draft";

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full min-w-0 items-center gap-3 p-4 text-left transition hover:bg-surface-muted/60 active:bg-surface-muted"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-info-soft text-info">
        <ClipboardList size={18} />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-extrabold text-content">
          {title}
        </span>
        <span className="mt-1 block truncate text-[11px] text-content-muted">
          {[humanize(row.category), date].filter(Boolean).join(" · ")}
        </span>
      </span>

      <span className="flex shrink-0 flex-col items-end gap-1.5">
        <span className="text-xs font-black text-content tabular-nums">
          {value}
        </span>
        <StatusBadge status={status} />
      </span>

      <ChevronRight
        size={16}
        className="shrink-0 text-content-subtle transition group-hover:translate-x-0.5"
      />
    </button>
  );
}

export default function BusinessHomePage() {
  const navigate = useNavigate();
  const { business, can, verified } = useBusinessPermissions();

  const canViewReports = can("view_reports");
  const canCreate = verified && can(
    "create_errands",
    ["owner", "admin", "manager"]
  );

  const [errands, setErrands] = useState([]);
  const [finance, setFinance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errandError, setErrandError] = useState("");
  const [financeError, setFinanceError] = useState("");

  const shortcuts = useMemo(
    () =>
      SHORTCUTS.filter((item) =>
        item.permission
          ? can(item.permission)
          : item.anyPermissions
            ? item.anyPermissions.some((key) => can(key))
            : true
      ),
    [can]
  );

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrands([]);
    setFinance(null);
    setErrandError("");
    setFinanceError("");

    const [errandResult, financeResult] = await Promise.allSettled([
      getAllBusinessErrands({ pageSize: 100 }),
      canViewReports
        ? getBusinessFinanceSummary()
        : Promise.resolve(null),
    ]);

    if (errandResult.status === "fulfilled") {
      setErrands(errandResult.value?.data?.errands || []);
    } else {
      setErrandError(
        errandResult.reason?.message ||
          "Unable to load business errands."
      );
    }

    if (canViewReports) {
      if (financeResult.status === "fulfilled") {
        setFinance(financeResult.value?.data || null);
      } else {
        setFinanceError(
          financeResult.reason?.message ||
            "Unable to load financial summary."
        );
      }
    }

    setLoading(false);
  }, [canViewReports]);

  useEffect(() => {
    let active = true;

    loadDashboard().catch(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [loadDashboard, business?.business_id]);

  const counts = useMemo(
    () =>
      errands.reduce(
        (acc, errand) => {
          const status = statusOf(errand);
          acc.total += 1;

          if (
            [
              "open",
              "posted",
              "draft",
              "offer_selected",
              "awaiting_funding",
            ].includes(status)
          ) {
            acc.open += 1;
          }

          if (
            [
              "in_progress",
              "funded",
              "underway",
              "completion_submitted",
            ].includes(status)
          ) {
            acc.active += 1;
          }

          if (status === "completed") acc.completed += 1;
          if (status === "disputed") acc.attention += 1;

          return acc;
        },
        {
          total: 0,
          open: 0,
          active: 0,
          completed: 0,
          attention: 0,
        }
      ),
    [errands]
  );

  const todo = useMemo(() => {
    const pendingOffers = errands.filter(
      (row) =>
        statusOf(row) === "open" &&
        row.offers_enabled !== false &&
        Number(row.pending_offers_count || 0) > 0
    );

    return [
      {
        id: "offers",
        count: pendingOffers.length,
        icon: ClipboardList,
        title: "Offers to review",
        hint: "Eranders have responded to your requests.",
        color: "blue",
      },
      {
        id: "funding",
        count: errands.filter(
          (row) => statusOf(row) === "awaiting_funding"
        ).length,
        icon: Wallet,
        title: "Errands to fund",
        hint: "Fund to let the erander start.",
        color: "orange",
      },
      {
        id: "review",
        count: errands.filter(
          (row) => statusOf(row) === "completion_submitted"
        ).length,
        icon: BadgeCheck,
        title: "Work to approve",
        hint: "Review submitted work and release payment.",
        color: "green",
      },
      {
        id: "disputed",
        count: errands.filter(
          (row) => statusOf(row) === "disputed"
        ).length,
        icon: AlertTriangle,
        title: "Open disputes",
        hint: "These errands need a resolution.",
        color: "red",
      },
    ].filter((item) => item.count > 0);
  }, [errands]);

  const recent = useMemo(
    () =>
      [...errands]
        .sort(
          (a, b) =>
            new Date(b.updated_at || b.created_at || 0) -
            new Date(a.updated_at || a.created_at || 0)
        )
        .slice(0, 5),
    [errands]
  );

  const currentTier = KNOWN_TIERS.includes(business?.subscription_tier) ? business.subscription_tier : "basic";
  const summary = finance?.summary || [];

  return (
    <WorkspacePage size="full">
      <div className="mx-auto w-full space-y-7 pb-5">
        <ActionBanner />

        {/* Business welcome area */}
        <section className="relative overflow-hidden rounded-3xl bg-[image:var(--erander-gradient-hero)] p-5 text-content-inverse sm:p-7 lg:p-8">
								
          <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full border-[48px] border-surface-white/[0.05] opacity-5" />
          <div className="pointer-events-none absolute -bottom-36 right-1/3 h-64 w-64 rounded-full bg-surface-white/[0.04] opacity-5" />

          <div className="relative grid gap-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--erander-inverse-16)] bg-[var(--erander-inverse-10)] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--erander-inverse-70)]">
                  <BriefcaseBusiness size={13} />
                  Business workspace
                </span>

                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--erander-inverse-16)] bg-[var(--erander-inverse-10)] px-3 py-1.5 text-[10px] font-bold">
                  {verified ? (
                    <BadgeCheck size={13} />
                  ) : (
                    <ShieldCheck size={13} />
                  )}
                  {verified ? "Verified business" : "Verification pending"}
                </span>
              </div>

              <div className="mt-6 flex items-center gap-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[var(--erander-inverse-16)] bg-[var(--erander-inverse-10)] sm:h-16 sm:w-16">
                  <BriefcaseBusiness size={28} strokeWidth={1.6} />
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--erander-inverse-70)]">
                    Welcome to your workspace
                  </p>
                  <h1 className="mt-1 truncate text-2xl font-black tracking-tight sm:text-3xl">
                    {business?.name || "Your business"}
                  </h1>
                </div>
              </div>

              <p className="mt-4 max-w-xl text-sm leading-6 text-[var(--erander-inverse-70)]">
                Manage your errands, coordinate your team and keep track of business spending.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                <span className="rounded-lg bg-[var(--erander-inverse-10)] px-3 py-1.5 text-[11px] font-bold">
                  {humanize(business?.membership_role, "Member")}
                </span>
                <span className="rounded-lg bg-[var(--erander-inverse-10)] px-3 py-1.5 text-[11px] font-bold">
                  {humanize(currentTier)} plan
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row lg:min-w-[190px] lg:flex-col">
              <Btn
                variant="secondary"
                icon={Plus}
                disabled={!canCreate}
                onClick={() => navigate("/business/errands/new")}
                className="w-full justify-center"
              >
                Create new errand
              </Btn>

              <button
                type="button"
                onClick={() => navigate("/business/errands")}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--erander-inverse-16)] bg-[var(--erander-inverse-10)] px-4 text-sm font-bold text-content-inverse transition hover:bg-[var(--erander-inverse-16)]"
              >
                View all errands
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </section>

        {!verified && (
          <Notice
            tone="warning"
            icon={ShieldCheck}
            title="Awaiting verification"
          >
            Some creation and funding actions remain subject to verification and your assigned permissions.
          </Notice>
        )}

        {errandError && (
          <Notice
            tone="danger"
            action={
              <Btn size="xs" variant="secondary" onClick={loadDashboard}>
                Try again
              </Btn>
            }
          >
            {errandError} Counts are hidden rather than showing an incorrect zero.
          </Notice>
        )}

        {/* Activity overview */}
        <section>
          <SectionHeading
            title="Business overview"
            description="Your errand activity at a glance."
          />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              {
                key: "total",
                label: "Total errands",
                icon: ClipboardList,
                color: "blue",
              },
              {
                key: "open",
                label: "Open requests",
                icon: Plus,
                color: "orange",
              },
              {
                key: "active",
                label: "In progress",
                icon: Activity,
                color: "purple",
              },
              {
                key: "completed",
                label: "Completed",
                icon: CheckCircle2,
                color: "green",
              },
              {
                key: "attention",
                label: "Needs attention",
                icon: AlertTriangle,
                color: "red",
              },
            ].map((item) => (
              <StatTile
                key={item.key}
                {...item}
                value={errandError ? "—" : counts[item.key]}
                loading={loading}
                onClick={() => navigate("/business/errands")}
              />
            ))}
          </div>
        </section>

        {/* Main dashboard layout */}
        <div className="grid min-w-0 gap-7 lg:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.85fr)] lg:items-start">

          {/* Main column */}
          <div className="min-w-0 space-y-7">

            {/* Attention queue */}
            <section>
              <SectionHeading
                title="Needs your attention"
                description="Items that may need action from your team."
                action={todo.length ? "View errands" : undefined}
                onAction={() => navigate("/business/errands")}
              />

              {loading ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Card className="p-4">
                    <Skeleton className="h-12" />
                  </Card>
                  <Card className="p-4">
                    <Skeleton className="h-12" />
                  </Card>
                </div>
              ) : errandError ? (
                <Card className="p-3">
                  <EmptyState
                    compact
                    icon={AlertTriangle}
                    title="Couldn't load tasks"
                    description="Try again to see what needs your attention."
                  />
                </Card>
              ) : todo.length === 0 ? (
                <Card className="p-3">
                  <EmptyState
                    compact
                    icon={BadgeCheck}
                    title="You're all caught up"
                    description="Nothing is waiting on your team right now."
                  />
                </Card>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {todo.map((item) => (
                    <AttentionItem
                      key={item.id}
                      item={item}
                      onClick={() => navigate("/business/errands")}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Recent errands */}
            <section>
              <SectionHeading
                title="Recent errands"
                description="A snapshot of your latest business requests."
                action="See all"
                onAction={() => navigate("/business/errands")}
              />

              <Card className="overflow-hidden p-0">
                {loading ? (
                  <div className="space-y-3 p-4">
                    <Skeleton className="h-12" />
                    <Skeleton className="h-12" />
                    <Skeleton className="h-12" />
                  </div>
                ) : errandError ? (
                  <div className="p-3">
                    <EmptyState
                      compact
                      icon={AlertTriangle}
                      title="Couldn't load errands"
                      description="Try again to see your latest requests."
                    />
                  </div>
                ) : recent.length === 0 ? (
                  <div className="p-3">
                    <EmptyState
                      compact
                      icon={ClipboardList}
                      title="No errands yet"
                      description="Post your first request and eranders will send offers."
                      action={
                        canCreate ? (
                          <Btn
                            size="sm"
                            icon={Plus}
                            onClick={() => navigate("/business/errands/new")}
                          >
                            Create errand
                          </Btn>
                        ) : null
                      }
                    />
                  </div>
                ) : (
                  <div className="divide-y divide-line-soft">
                    {recent.map((row) => {
                      const id = row.id || row.erand_id;

                      return (
                        <RecentErrand
                          key={id}
                          row={row}
                          onClick={() =>
                            navigate(`/business/errands/${enc(id)}`)
                          }
                        />
                      );
                    })}
                  </div>
                )}
              </Card>
            </section>

            {/* Workspace tools */}
            <section>
              <SectionHeading
                title="Workspace tools"
                description="Quick access to your business management tools."
              />

              <div className="grid gap-2 sm:grid-cols-2">
                {shortcuts.map((item) => (
                  <ShortcutCard
                    key={item.to}
                    item={item}
                    onClick={() => navigate(item.to)}
                  />
                ))}
              </div>
            </section>
          </div>

          {/* Side column */}
          <aside className="min-w-0 space-y-7">

            {/* Finance */}
            {canViewReports && (
              <section>
                <SectionHeading
                  title="Financial overview"
                  description="Your confirmed business spending."
                  action="View finances"
                  onAction={() => navigate("/business/wallet")}
                />

                <Card className="overflow-hidden p-0">
                  <div className="bg-success-soft/60 p-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-white text-success-dark">
                        <Wallet size={21} />
                      </span>
                      <div>
                        <p className="text-sm font-extrabold text-content">
                          Payment summary
                        </p>
                        <p className="mt-0.5 text-[11px] text-content-muted">
                          No currency conversion applied
                        </p>
                      </div>
                    </div>
                  </div>

                  {loading ? (
                    <div className="space-y-3 p-4">
                      <Skeleton className="h-14" />
                      <Skeleton className="h-14" />
                    </div>
                  ) : summary.length ? (
                    <div className="divide-y divide-line-soft">
                      {summary.slice(0, 4).map((row) => (
                        <div
                          key={row.currency_code}
                          className="flex items-center justify-between gap-3 p-4"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-content">
                              {row.currency_code} confirmed
                            </p>
                            <p className="mt-1 text-[11px] text-content-muted">
                              {row.confirmed_count || 0} confirmed ·{" "}
                              {row.pending_count || 0} pending
                            </p>
                          </div>

                          <p className="shrink-0 text-sm font-black text-content tabular-nums">
                            {formatMoney(
                              row.confirmed_total,
                              row.currency_code
                            )}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4">
                      <p className="text-xs leading-5 text-content-muted">
                        {financeError ||
                          "No business payment activity yet."}
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => navigate("/business/wallet")}
                    className="flex min-h-11 w-full items-center justify-between border-t border-line-soft px-4 text-xs font-bold text-brand transition hover:bg-surface-muted"
                  >
                    Open business wallet
                    <ArrowRight size={15} />
                  </button>
                </Card>
              </section>
            )}

            {/* Business plans */}
            <section>
              <SectionHeading
                title="Business plans"
                description="Tools that grow with your business."
              />

              <Card className="overflow-hidden p-0">
                <div className="flex items-start gap-3 border-b border-line-soft p-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning">
                    <Sparkles size={21} />
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-extrabold text-content">
                        More power for your business
                      </h3>
                      <Badge tone="success">Free</Badge>
                    </div>
                    <p className="mt-1 text-xs leading-5 text-content-muted">
                      Every business feature is currently included in the free Basic plan.
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-line-soft">
                  {TIERS.map((tier) => {
                    const current = currentTier === tier.id;

                    return (
                      <div
                        key={tier.id}
                        className={`flex items-center justify-between gap-3 p-4 ${
                          current ? "bg-brand-pale/50" : ""
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-extrabold text-content">
                              {tier.name}
                            </p>
                            {current && (
                              <Badge tone="brand">Current plan</Badge>
                            )}
                          </div>

                          <p className="mt-1 text-xs font-bold text-brand">
                            {tier.promise}
                          </p>
                          <p className="mt-1 text-[11px] leading-4 text-content-muted">
                            {tier.detail}
                          </p>
                        </div>

                        {current && (
                          <CheckCircle2
                            size={19}
                            className="shrink-0 text-brand"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>
            </section>

            {/* Workspace identity */}
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-muted/50 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-white text-content-muted">
                <ShieldCheck size={19} />
              </span>
              <div>
                <p className="text-xs font-extrabold text-content">
                  ERANDER Business Workspace
                </p>
                <p className="mt-1 text-[11px] text-content-muted">
                  Your business, organised in one place.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </WorkspacePage>
  );
}
