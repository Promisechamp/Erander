import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  KeyRound,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  UserPlus,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";

import RecordCollection from "../components/RecordCollection";
import { PERMISSION_DEFAULTS } from "../components/useBusinessPermissions";
import {
  Avatar,
  Badge,
  Btn,
  Card,
  CheckRow,
  Field,
  Notice,
  SectionCard,
  StatusBadge,
  TextInput,
} from "@/components/ui";

import { formatMoney, humanize, personName } from "@/components/ui/utils";
import Select from "@/components/Select";
import CurrencySelect, { DEFAULT_CURRENCY } from "@/components/CurrencySelect";

const cn = (...c) => c.filter(Boolean).join(" ");

/* ───────────────────────────── Constants ───────────────────────────── */

const PERMISSIONS = [
  ["create_errands", "Create errands"],
  ["edit_errands", "Edit errands"],
  ["close_errands", "Close errands"],
  ["delete_errands", "Delete errands"],
  ["fund_errands", "Fund errands"],
  ["view_reports", "View financial reports"],
  ["approve_procurement", "Approve procurement"],
  ["manage_budgets", "Manage budgets and limits"],
  ["manage_approvals", "Manage approvals"],
  ["manage_members", "Manage staff"],
  ["manage_business", "Manage business profile"],
];

const PERIOD_OPTIONS = [
  "weekly",
  "monthly",
  "quarterly",
  "yearly",
  "custom",
].map((v) => ({
  value: v,
  label: humanize(v),
}));

const ROLE_OPTIONS = [
  { value: "admin", label: "Admin", description: "Full access except ownership" },
  { value: "manager", label: "Manager", description: "Runs errands and approvals" },
  { value: "member", label: "Member", description: "Standard access" },
];

const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
  { value: "removed", label: "Removed" },
];

export const EMPTY_POLICY = {
  enabled: true,
  currency_code: DEFAULT_CURRENCY,
  approval_threshold: "0",
  approver_user_ids: [],
  require_approval_for_all_errands: false,
  procurement_amount_threshold: "0",
  procurement_variance_threshold_percent: "0",
};

const EMPTY_BUDGET = {
  name: "",
  amount_limit: "",
  currency_code: DEFAULT_CURRENCY,
  period: "monthly",
  description: "",
};

const EMPTY_LIMIT = {
  user_id: "",
  currency_code: DEFAULT_CURRENCY,
  per_errand_limit: "",
  daily_limit: "",
  weekly_limit: "",
  monthly_limit: "",
};

const EMPTY_INVITE = {
  email: "",
  membership_role: "member",
  permissions: {
    create_errands: true,
    view_reports: true,
  },
};

/* ───────────────────────────── Helpers ───────────────────────────── */

function memberPermission(member, key) {
  if (Object.prototype.hasOwnProperty.call(member.permissions || {}, key)) {
    return member.permissions[key] === true;
  }
  return (
    PERMISSION_DEFAULTS[key] || ["owner", "admin"]
  ).includes(String(member.membership_role || "").toLowerCase());
}

const memberName = (m) =>
  m.display_name || personName(m) || m.email || "Member";

const requestName = (r) => personName(r) || r.display_name || "Member";

const limitText = (v, c) =>
  v == null ? "No limit" : formatMoney(v, c || DEFAULT_CURRENCY);

function countPermissions(member) {
  return PERMISSIONS.filter(([key]) => memberPermission(member, key)).length;
}

/* ───────────────────────────── Small UI ───────────────────────────── */

export function HeroStat({ icon: Icon, value, label }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--erander-inverse-10)] bg-surface-white/[0.09] px-3 py-1.5 text-[11px] font-bold text-[var(--erander-inverse-70)] backdrop-blur-sm">
      <Icon size={12} aria-hidden="true" />
      <span className="tabular-nums text-content-inverse">{value}</span>
      {label}
    </span>
  );
}

function IconTile({ icon: Icon, tone = "neutral" }) {
  return (
    <span
      className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
        tone === "accent" ? "bg-action-soft text-brand" : "bg-surface-muted text-content-muted"
      )}
    >
      <Icon size={16} aria-hidden="true" />
    </span>
  );
}

function Meter({ value, max, label }) {
  const percent = max ? Math.round((value / max) * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-content-muted">{label}</span>
        <span className="font-extrabold tabular-nums text-content">
          {value} / {max}
        </span>
      </div>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
        <span className="block h-full rounded-full bg-action transition-[width] duration-500" style={{ width: `${percent}%` }} />
      </span>
    </div>
  );
}

function Stat({ label, value, hint }) {
  return (
    <div className="min-w-0 rounded-2xl border border-line bg-surface-white p-4 shadow-sm">
      <p className="truncate text-[11px] font-extrabold uppercase tracking-wide text-content-muted">{label}</p>
      <p className="mt-1.5 truncate text-xl font-black tabular-nums text-content">{value}</p>
      {hint ? <p className="mt-0.5 truncate text-[11px] text-content-subtle">{hint}</p> : null}
    </div>
  );
}

function Tile({ label, value }) {
  return (
    <div className="min-w-0 rounded-xl bg-surface-muted px-3 py-2.5">
      <p className="truncate text-[10px] font-bold uppercase tracking-wide text-content-muted">{label}</p>
      <p className="mt-0.5 truncate text-xs font-extrabold text-content">{value}</p>
    </div>
  );
}

function Group({ step, title, hint, children, className = "" }) {
  return (
    <section className={cn("rounded-2xl border border-line-soft p-4", className)}>
      <div className="flex items-start gap-3">
        {step ? (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-[11px] font-black text-content-inverse">
            {step}
          </span>
        ) : null}
        <div className="min-w-0">
          <h4 className="text-[13px] font-extrabold text-content">{title}</h4>
          {hint ? <p className="mt-0.5 text-[11px] leading-5 text-content-muted">{hint}</p> : null}
        </div>
      </div>
      <div className="mt-3.5">{children}</div>
    </section>
  );
}

function AccessRow({ title, description, icon: Icon = Settings2, children, defaultOpen = false }) {
  return (
    <details className="group border-t border-line-soft first:border-t-0" open={defaultOpen || undefined}>
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 transition hover:bg-surface-muted [&::-webkit-details-marker]:hidden">
        <IconTile icon={Icon} />
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-extrabold text-content">{title}</span>
          {description ? <span className="block truncate text-[11px] text-content-muted">{description}</span> : null}
        </span>
        <ChevronDown size={16} className="shrink-0 text-content-muted transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="bg-surface-muted/60 px-4 pb-4 pt-3">{children}</div>
    </details>
  );
}

export function TabPanel({ id, children }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      key={id}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? undefined : { opacity: 0, y: -5 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function RoleCards({ value, onChange, disabled }) {
  return (
    <div role="radiogroup" aria-label="Membership role" className="grid gap-2">
      {ROLE_OPTIONS.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-action disabled:opacity-50",
              active ? "border-brand bg-action-soft" : "border-line bg-surface-white hover:bg-surface-muted"
            )}
          >
            <span
              className={cn(
                "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2",
                active ? "border-brand" : "border-line-strong"
              )}
              aria-hidden="true"
            >
              {active ? <span className="h-2 w-2 rounded-full bg-brand" /> : null}
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-extrabold text-content">{option.label}</span>
              <span className="block text-[11px] text-content-muted">{option.description}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ───────────────────────────── Members ───────────────────────────── */

function MemberCard({ member, busy, passwordDraft, onPasswordDraft, onUpdate }) {
  const isOwner = member.membership_role === "owner";
  const permissionCount = countPermissions(member);

  return (
    <Card as="article" className="overflow-hidden p-0">
      <div className="flex min-w-0 items-start gap-3.5 p-4">
        <Avatar name={memberName(member)} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="max-w-full truncate text-sm font-extrabold text-content">{memberName(member)}</p>
            {isOwner ? <Badge tone="brand">Owner</Badge> : <Badge tone="neutral">{humanize(member.membership_role)}</Badge>}
          </div>
          <p className="mt-0.5 truncate text-xs text-content-muted">{member.email}</p>
          <div className="mt-2.5"><StatusBadge status={member.membership_status} /></div>
        </div>
      </div>

      {isOwner ? (
        <div className="flex items-center gap-2.5 border-t border-line-soft bg-surface-muted px-4 py-3 text-xs text-content-muted">
          <ShieldCheck size={15} className="shrink-0 text-success-dark" aria-hidden="true" />
          Business owner — full access to everything.
        </div>
      ) : (
        <>
          <div className="border-t border-line-soft px-4 py-3">
            <Meter value={permissionCount} max={PERMISSIONS.length} label="Enabled permissions" />
          </div>

          <div className="border-t border-line-soft">
            <AccessRow title="Permissions" description="Choose what this member can do" icon={ShieldCheck}>
              <div className="grid gap-2 sm:grid-cols-2">
                {PERMISSIONS.map(([key, label]) => (
                  <CheckRow
                    key={key}
                    checked={memberPermission(member, key)}
                    disabled={busy}
                    onChange={(checked) =>
                      onUpdate(member, { permissions: { ...(member.permissions || {}), [key]: checked } })
                    }
                  >
                    {label}
                  </CheckRow>
                ))}
              </div>
            </AccessRow>

            <AccessRow title="Role and status" description="Change workspace access level" icon={UserRound}>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Membership role">
                  <Select value={member.membership_role} options={ROLE_OPTIONS} disabled={busy} onChange={(v) => onUpdate(member, { membership_role: v })} />
                </Field>
                <Field label="Membership status">
                  <Select value={member.membership_status} options={STATUS_OPTIONS} disabled={busy} onChange={(v) => onUpdate(member, { membership_status: v })} />
                </Field>
              </div>
            </AccessRow>

            <AccessRow title="Account security" description="Set a new password" icon={KeyRound}>
              <Field label="New member password">
                <TextInput
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  placeholder="At least 8 characters"
                  value={passwordDraft}
                  onChange={(e) => onPasswordDraft(e.target.value)}
                />
              </Field>
              <Btn
                size="sm"
                variant="secondary"
                icon={KeyRound}
                className="mt-2.5"
                disabled={busy || passwordDraft.length < 8}
                onClick={async () => {
                  if (await onUpdate(member, { password: passwordDraft }, "Member password changed.")) {
                    onPasswordDraft("");
                  }
                }}
              >
                Change password
              </Btn>
            </AccessRow>
          </div>
        </>
      )}
    </Card>
  );
}

function InviteForm({ busy, onSubmit }) {
  const [invite, setInvite] = useState(EMPTY_INVITE);
  const updateInvite = (key, value) => setInvite((current) => ({ ...current, [key]: value }));

  return (
    <SectionCard
      title="Invite a member"
      icon={UserPlus}
      description="Add a colleague to your business workspace."
      className="min-w-0 xl:sticky xl:top-24"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(invite);
        }}
        className="space-y-4"
      >
        <Field label="Work email" required>
          <TextInput type="email" required value={invite.email} onChange={(e) => updateInvite("email", e.target.value)} placeholder="name@company.com" />
        </Field>

        <Field label="Membership role">
          <RoleCards value={invite.membership_role} onChange={(v) => updateInvite("membership_role", v)} />
        </Field>

        <div className="overflow-hidden rounded-2xl border border-line-soft">
          <AccessRow title="Custom permissions" description="Fine-tune access for this invitation" icon={SlidersHorizontal}>
            <div className="grid gap-2">
              {PERMISSIONS.map(([key, label]) => (
                <CheckRow
                  key={key}
                  checked={invite.permissions[key] === true}
                  onChange={(checked) =>
                    setInvite((current) => ({ ...current, permissions: { ...current.permissions, [key]: checked } }))
                  }
                >
                  {label}
                </CheckRow>
              ))}
            </div>
          </AccessRow>
        </div>

        <p className="rounded-xl bg-surface-muted px-3.5 py-3 text-[11px] leading-5 text-content-muted">
          The invited member creates their own ERANDER login when opening the invitation. Invitation links expire after seven days.
        </p>

        <Btn type="submit" className="w-full" loading={busy} icon={UserPlus}>
          Create invitation
        </Btn>
      </form>
    </SectionCard>
  );
}

export function MembersTab({ members, busy, passwordDrafts, setPasswordDrafts, onUpdate, onInvite }) {
  const columns = [
    {
      key: "display_name",
      label: "Member",
      sortValue: memberName,
      render: (m) => (
        <span className="flex items-center gap-2.5">
          <Avatar name={memberName(m)} size="sm" />
          <span className="min-w-0">
            <b className="block truncate">{memberName(m)}</b>
            <span className="block truncate text-[11px] text-content-subtle">{m.email}</span>
          </span>
        </span>
      ),
    },
    {
      key: "membership_role",
      label: "Role",
      render: (m) => <Badge tone={m.membership_role === "owner" ? "brand" : "neutral"}>{humanize(m.membership_role)}</Badge>,
    },
    { key: "membership_status", label: "Status", render: (m) => <StatusBadge status={m.membership_status} /> },
  ];

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,.6fr)]">
      <RecordCollection
        className="min-w-0"
        storageKey="business-members"
        title="Team members"
        subtitle={`${members.length} ${members.length === 1 ? "person" : "people"} in this workspace`}
        rows={members}
        columns={columns}
        noun="members"
        getRowId={(m) => m.id}
        searchPlaceholder="Search by name or email"
        getSearchText={(m) => [m.display_name, m.first_name, m.last_name, m.email, m.membership_role, m.membership_status].join(" ")}
        emptyTitle="No business members"
        emptyDescription="Invite your colleagues to work in this business workspace."
        renderCard={(m) => (
          <MemberCard
            member={m}
            busy={busy}
            passwordDraft={passwordDrafts[m.id] || ""}
            onPasswordDraft={(value) => setPasswordDrafts((current) => ({ ...current, [m.id]: value }))}
            onUpdate={onUpdate}
          />
        )}
      />
      <InviteForm busy={busy} onSubmit={onInvite} />
    </div>
  );
}

/* ───────────────────────────── Budgets ───────────────────────────── */

export function BudgetsTab({ budgets, limits, activeMembers, busy, onCreateBudget, onToggleBudget, onSaveLimit }) {
  const [budget, setBudget] = useState(EMPTY_BUDGET);
  const [limit, setLimit] = useState(EMPTY_LIMIT);

  const memberOptions = useMemo(
    () => [{ value: "", label: "Select active member" }, ...activeMembers.map((m) => ({ value: m.user_id, label: m.display_name || m.email }))],
    [activeMembers]
  );

  const summary = useMemo(() => {
    const active = budgets.filter((b) => b.is_active);
    const totals = {};
    active.forEach((b) => {
      const code = b.currency_code || DEFAULT_CURRENCY;
      totals[code] = (totals[code] || 0) + Number(b.amount_limit || 0);
    });
    const text = Object.entries(totals).map(([code, amount]) => formatMoney(amount, code)).join(" · ") || "—";
    return { active: active.length, total: budgets.length, text };
  }, [budgets]);

  const budgetColumns = [
    { key: "name", label: "Budget", render: (row) => <b>{row.name}</b> },
    {
      key: "amount_limit",
      label: "Limit",
      align: "right",
      sortValue: (r) => Number(r.amount_limit || 0),
      render: (row) => <b className="tabular-nums">{formatMoney(row.amount_limit, row.currency_code || DEFAULT_CURRENCY)}</b>,
    },
    { key: "period", label: "Period", render: (row) => humanize(row.period) },
    {
      key: "is_active",
      label: "State",
      render: (row) => <Badge tone={row.is_active ? "success" : "neutral"} dot>{row.is_active ? "Active" : "Inactive"}</Badge>,
    },
    {
      key: "actions",
      label: "",
      sortable: false,
      align: "right",
      render: (row) => (
        <Btn size="xs" variant="secondary" disabled={busy} onClick={(e) => { e.stopPropagation(); onToggleBudget(row); }}>
          {row.is_active ? "Deactivate" : "Reactivate"}
        </Btn>
      ),
    },
  ];

  const limitColumns = [
    { key: "display_name", label: "Member", render: (row) => <b>{memberName(row)}</b> },
    { key: "currency_code", label: "Currency", render: (r) => r.currency_code || DEFAULT_CURRENCY },
    { key: "per_errand_limit", label: "Per errand", render: (r) => limitText(r.per_errand_limit, r.currency_code) },
    { key: "daily_limit", label: "Daily", render: (r) => limitText(r.daily_limit, r.currency_code) },
    { key: "weekly_limit", label: "Weekly", render: (r) => limitText(r.weekly_limit, r.currency_code) },
    { key: "monthly_limit", label: "Monthly", render: (r) => limitText(r.monthly_limit, r.currency_code) },
  ];

  async function submitBudget(e) {
    e.preventDefault();
    if (await onCreateBudget(budget)) setBudget(EMPTY_BUDGET);
  }

  function submitLimit(e) {
    e.preventDefault();
    const payload = { ...limit };
    Object.keys(payload).forEach((key) => {
      if (payload[key] === "") delete payload[key];
    });
    onSaveLimit(payload);
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Active budgets" value={summary.active} hint={`${summary.total} in total`} />
        <Stat label="Active budget total" value={summary.text} />
        <Stat label="Members with limits" value={limits.length} />
        <Stat label="Active members" value={activeMembers.length} />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="min-w-0 space-y-5">
          <SectionCard title="Create business budget" icon={Wallet} description="Set spending limits for accepted business errands.">
            <form onSubmit={submitBudget} className="space-y-3.5">
              <Field label="Budget name" required>
                <TextInput required placeholder="e.g. Raw materials — Q1" value={budget.name} onChange={(e) => setBudget({ ...budget, name: e.target.value })} />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Amount limit" required className="col-span-2">
                  <TextInput type="number" min="0.01" step="0.01" required placeholder="0.00" value={budget.amount_limit} onChange={(e) => setBudget({ ...budget, amount_limit: e.target.value })} />
                </Field>
                <Field label="Currency">
                  <CurrencySelect value={budget.currency_code} onChange={(v) => setBudget({ ...budget, currency_code: v })} />
                </Field>
                <Field label="Period">
                  <Select value={budget.period} options={PERIOD_OPTIONS} onChange={(v) => setBudget({ ...budget, period: v })} />
                </Field>
              </div>

              <Field label="Description">
                <TextInput placeholder="Optional" value={budget.description} onChange={(e) => setBudget({ ...budget, description: e.target.value })} />
              </Field>

              <Btn type="submit" loading={busy} icon={Wallet}>Save budget</Btn>
            </form>
          </SectionCard>

          <RecordCollection
            className="min-w-0"
            storageKey="business-budgets"
            title="Business budgets"
            rows={budgets}
            columns={budgetColumns}
            noun="budgets"
            initialView="table"
            searchPlaceholder="Search budgets"
            getSearchText={(r) => [r.name, r.currency_code, r.period].join(" ")}
            emptyTitle="No budgets configured"
            emptyDescription="Create a budget to control business errand spending."
            renderCard={(b) => (
              <Card as="article" className="overflow-hidden p-0">
                <span aria-hidden="true" className={cn("block h-1", b.is_active ? "bg-action" : "bg-line")} />
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-content">{b.name}</p>
                      <p className="mt-0.5 text-[11px] text-content-muted">{humanize(b.period)} budget</p>
                    </div>
                    <Badge tone={b.is_active ? "success" : "neutral"} dot>{b.is_active ? "Active" : "Inactive"}</Badge>
                  </div>
                  <p className="mt-3 text-2xl font-black tabular-nums text-content">{formatMoney(b.amount_limit, b.currency_code || DEFAULT_CURRENCY)}</p>
                  {b.description ? <p className="mt-1 line-clamp-2 text-xs text-content-muted">{b.description}</p> : null}
                  <Btn size="sm" variant="secondary" className="mt-4 w-full" disabled={busy} onClick={() => onToggleBudget(b)}>
                    {b.is_active ? "Deactivate budget" : "Reactivate budget"}
                  </Btn>
                </div>
              </Card>
            )}
          />
        </div>

        <div className="min-w-0 space-y-5">
          <SectionCard title="Member spending limits" icon={Users} description="Control how much each member can commit to business errands.">
            <form onSubmit={submitLimit} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px]">
                <Field label="Member" required>
                  <Select value={limit.user_id} options={memberOptions} onChange={(v) => setLimit({ ...limit, user_id: v })} />
                </Field>
                <Field label="Currency">
                  <CurrencySelect value={limit.currency_code} onChange={(v) => setLimit({ ...limit, currency_code: v })} />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[["per_errand_limit", "Per errand"], ["daily_limit", "Daily"], ["weekly_limit", "Weekly"], ["monthly_limit", "Monthly"]].map(([key, label]) => (
                  <Field key={key} label={label}>
                    <TextInput type="number" min="0.01" step="0.01" placeholder="No limit" value={limit[key]} onChange={(e) => setLimit({ ...limit, [key]: e.target.value })} />
                  </Field>
                ))}
              </div>

              <Btn type="submit" loading={busy} disabled={!limit.user_id} icon={SlidersHorizontal}>Save spending limits</Btn>
            </form>

            <Notice tone="info" className="mt-4">
              Limits apply to accepted business errand totals in the same currency. They do not convert currencies or create a credit allowance.
            </Notice>
          </SectionCard>

          <RecordCollection
            className="min-w-0"
            storageKey="business-member-spending-limits"
            title="Configured limits"
            rows={limits}
            columns={limitColumns}
            noun="limits"
            initialView="table"
            searchPlaceholder="Search member limits"
            getSearchText={(r) => [r.display_name, r.email, r.currency_code].join(" ")}
            emptyTitle="No member limits configured"
            emptyDescription="Set a limit above to restrict business errand funding by member."
            renderCard={(r) => (
              <Card as="article" className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={memberName(r)} size="sm" />
                    <p className="truncate text-[13px] font-extrabold text-content">{memberName(r)}</p>
                  </div>
                  <Badge tone="neutral">{r.currency_code || DEFAULT_CURRENCY}</Badge>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {[["Per errand", r.per_errand_limit], ["Daily", r.daily_limit], ["Weekly", r.weekly_limit], ["Monthly", r.monthly_limit]].map(([label, value]) => (
                    <Tile key={label} label={label} value={limitText(value, r.currency_code)} />
                  ))}
                </div>
              </Card>
            )}
          />
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────── Approvals ───────────────────────────── */

export function ApprovalsTab({ requests, policy, setPolicy, activeMembers, busy, pendingCount, onSavePolicy, onReview }) {
  const setField = (key) => (e) => setPolicy({ ...policy, [key]: e.target.value });
  const approverIds = policy.approver_user_ids || [];

  const columns = [
    {
      key: "reason",
      label: "Request",
      render: (r) => <b>{r.reason || (r.errand_id ? `Errand ${String(r.errand_id).slice(0, 8)}` : "Business spend")}</b>,
    },
    { key: "requested_by", label: "Requested by", sortValue: requestName, render: requestName },
    {
      key: "amount",
      label: "Amount",
      align: "right",
      sortValue: (r) => Number(r.amount || 0),
      render: (r) => <b className="tabular-nums">{formatMoney(r.amount, r.currency_code || DEFAULT_CURRENCY)}</b>,
    },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "actions",
      label: "",
      sortable: false,
      align: "right",
      render: (r) =>
        r.status === "pending" ? (
          <span className="inline-flex gap-1.5">
            <Btn size="xs" icon={Check} disabled={busy} onClick={(e) => { e.stopPropagation(); onReview(r.id, "approved"); }}>Approve</Btn>
            <Btn size="xs" variant="dangerSoft" icon={X} disabled={busy} onClick={(e) => { e.stopPropagation(); onReview(r.id, "rejected"); }}>Reject</Btn>
          </span>
        ) : null,
    },
  ];

  return (
    <div className="space-y-5">
      {pendingCount ? (
        <div role="status" className="flex items-center gap-3 rounded-2xl border border-[var(--erander-warning-border)] bg-[var(--erander-warning-soft)] px-4 py-3.5 text-[var(--erander-warning-text)]">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-white"><AlertTriangle size={17} aria-hidden="true" /></span>
          <p className="text-sm font-bold">
            {pendingCount} approval {pendingCount === 1 ? "request needs" : "requests need"} your review.
          </p>
        </div>
      ) : null}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)]">
        <SectionCard className="min-w-0" title="Approval policy" icon={ShieldCheck} description="Define when business spending requires authorisation.">
          <form onSubmit={onSavePolicy} className="space-y-3.5">
            <div className="space-y-3 rounded-2xl bg-surface-muted p-4">
              <CheckRow checked={policy.enabled !== false} onChange={(v) => setPolicy({ ...policy, enabled: v })}>
                Enable approvals
              </CheckRow>
              <CheckRow
                checked={policy.require_approval_for_all_errands === true}
                onChange={(v) => setPolicy({ ...policy, require_approval_for_all_errands: v })}
              >
                Require approval for every errand
              </CheckRow>
            </div>

            <Group step="1" title="Funding controls" hint="Funding above the threshold needs an approved request first.">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Policy currency">
                  <CurrencySelect
                    value={policy.currency_code || DEFAULT_CURRENCY}
                    onChange={(v) => setPolicy({ ...policy, currency_code: v })}
                  />
                </Field>
                <Field label="Funding approval threshold">
                  <TextInput type="number" min="0" step="0.01" value={policy.approval_threshold ?? "0"} onChange={setField("approval_threshold")} />
                </Field>
              </div>
            </Group>

            <Group step="2" title="Procurement risk thresholds" hint="Zero disables the corresponding additional check. No currency conversion is performed.">
              <div className="space-y-3">
                <Field label="Item total threshold">
                  <TextInput type="number" min="0" step="0.01" value={policy.procurement_amount_threshold ?? "0"} onChange={setField("procurement_amount_threshold")} />
                </Field>
                <Field label="Price variance threshold (%)">
                  <TextInput type="number" min="0" max="10000" step="0.01" value={policy.procurement_variance_threshold_percent ?? "0"} onChange={setField("procurement_variance_threshold_percent")} />
                </Field>
              </div>
            </Group>

            <Group step="3" title="Authorised approvers" hint="If members are selected, only those members can approve requests covered by this policy.">
              <div className="grid gap-2 sm:grid-cols-2">
                {activeMembers.map((m) => (
                  <CheckRow
                    key={m.user_id}
                    checked={approverIds.includes(m.user_id)}
                    onChange={(checked) =>
                      setPolicy((current) => {
                        const ids = current.approver_user_ids || [];
                        return { ...current, approver_user_ids: checked ? [...ids, m.user_id] : ids.filter((id) => id !== m.user_id) };
                      })
                    }
                  >
                    {memberName(m)}
                  </CheckRow>
                ))}
              </div>
              {!activeMembers.length ? <p className="mt-2 text-xs text-content-muted">No active members are available to select.</p> : null}
            </Group>

            <Btn type="submit" loading={busy} icon={ShieldCheck}>Save approval policy</Btn>
          </form>

          <Notice tone="info" className="mt-4">
            High-value or high-variance procurement items require a member with Manage approvals and, when configured, an authorised approver.
          </Notice>
        </SectionCard>

        <RecordCollection
          className="min-w-0"
          storageKey="business-approval-requests"
          title="Approval requests"
          subtitle={pendingCount ? `${pendingCount} waiting for review` : "Nothing waiting for review"}
          rows={requests}
          columns={columns}
          noun="requests"
          initialView="table"
          searchPlaceholder="Search approval requests"
          getSearchText={(r) => [r.reason, r.status, r.currency_code, r.display_name, r.first_name, r.last_name].join(" ")}
          emptyTitle="No approval requests"
          emptyDescription="Requests will appear here when a funding policy requires review."
          renderCard={(r) => (
            <Card as="article" className="overflow-hidden p-0">
              <span aria-hidden="true" className={cn("block h-1", r.status === "pending" ? "bg-[var(--erander-warning-text)]" : r.status === "approved" ? "bg-action" : "bg-line")} />
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-content">{r.reason || "Business errand funding"}</p>
                    <p className="mt-0.5 text-[11px] text-content-muted">Requested by {requestName(r)}</p>
                  </div>
                  <StatusBadge status={r.status} />
                </div>

                <div className="mt-3.5 flex flex-wrap items-end justify-between gap-3 border-t border-line-soft pt-3.5">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-content-muted">Requested amount</p>
                    <p className="mt-0.5 text-xl font-black tabular-nums text-content">{formatMoney(r.amount, r.currency_code || DEFAULT_CURRENCY)}</p>
                  </div>
                  {r.status === "pending" ? (
                    <div className="flex gap-1.5">
                      <Btn size="sm" icon={Check} disabled={busy} onClick={() => onReview(r.id, "approved")}>Approve</Btn>
                      <Btn size="sm" variant="dangerSoft" icon={X} disabled={busy} onClick={() => onReview(r.id, "rejected")}>Reject</Btn>
                    </div>
                  ) : null}
                </div>
              </div>
            </Card>
          )}
        />
      </div>
    </div>
  );
}

/* ───────────────────────────── Page hero ───────────────────────────── */

export function BusinessHero({ onBack, backLabel = "Back", eyebrow, title, description, meta = null }) {
  const reduce = useReducedMotion();

  return (
    <motion.header
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="page-hero relative mb-5 overflow-hidden"
    >
      <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[var(--erander-action)] opacity-[0.12] blur-3xl" />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-[var(--erander-action)] opacity-[0.12] blur-3xl" />
      <span aria-hidden="true" className="pointer-events-none absolute -right-6 -top-10 h-40 w-40 rounded-full border border-[var(--erander-inverse-10)]" />

      <div className="relative">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="mb-4 inline-flex min-h-9 items-center gap-2 rounded-full bg-[var(--erander-inverse-10)] px-3.5 text-xs font-bold text-content-inverse transition hover:bg-[var(--erander-inverse-16)] active:scale-[0.98]"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            {backLabel}
          </button>
        ) : null}

        {eyebrow ? (
          <p className="inline-flex max-w-full items-center truncate rounded-full bg-[var(--erander-action)] px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-[var(--erander-action-foreground)]">
            {eyebrow}
          </p>
        ) : null}

        <h1 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight text-content-inverse sm:text-3xl">{title}</h1>

        {description ? (
          <p className="mt-2 max-w-2xl text-xs leading-5 text-[var(--erander-inverse-70)] sm:text-sm sm:leading-6">{description}</p>
        ) : null}

        {meta ? <div className="mt-4 flex flex-wrap items-center gap-2">{meta}</div> : null}
      </div>
    </motion.header>
  );
}