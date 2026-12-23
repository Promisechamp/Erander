import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  FileClock,
  History,
  LockKeyhole,
  Plus,
  RefreshCw,
  Save,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Wallet,
  X,
} from "lucide-react";
import NotificationSettings from "./NotificationSettings";
import { HelpGuide } from "@/components/OnboardingTour";
import PasswordForm from "@/components/PasswordForm";
import Modal from "@/components/Modal";
import ThemeSettings from "@/components/ThemeSettings";
import {
  activatePlatformConfiguration,
  createPlatformConfigurationDraft,
  getPlatformConfiguration,
  getPlatformConfigurationHistory,
} from "@/services/admin/adminConfigurationApi";

const SECTIONS = [
  {
    key: "finance.commission_policy",
    label: "Commission policy",
    group: "Financial rules",
    description: "Controls commission on all compensation retained by an erander.",
    icon: Wallet,
  },
  {
    key: "finance.compensation_limits",
    label: "Compensation limits",
    group: "Financial rules",
    description: "Controls additional labour, handling and other compensation proposals.",
    icon: SlidersHorizontal,
  },
  {
    key: "finance.expense_policy",
    label: "Reimbursable expenses",
    group: "Financial rules",
    description: "Defines which genuine operating expenses may be excluded from commission.",
    icon: CheckCircle2,
  },
  {
    key: "funding.release_policy",
    label: "Funding & release",
    group: "Transaction lifecycle",
    description: "Controls customer funding and release of errand execution funds.",
    icon: ArrowRight,
  },
  {
    key: "wallet.earnings_policy",
    label: "Wallet earnings",
    group: "Transaction lifecycle",
    description: "Controls when erander earnings become pending and available.",
    icon: Wallet,
  },
  {
    key: "security_deposit.policy",
    label: "Security deposits",
    group: "Trust & safety",
    description: "Controls the reservation requirement and authorized waivers.",
    icon: ShieldCheck,
  },
  {
    key: "platform.risk_policy",
    label: "Risk & chat safety",
    group: "Trust & safety",
    description: "Controls mandatory risk review and chat transparency safeguards.",
    icon: LockKeyhole,
  },
];

const FINANCE_EDITABLE_ROOTS = new Set([
  "default_rate_percent",
  "category_overrides",
  "country_overrides",
  "business_plan_overrides",
]);

function labelize(value) {
  return String(value)
    .replaceAll("_", " ")
    .replaceAll(".", " / ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function statusTone(status) {
  if (status === "active") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "scheduled") return "border-blue-200 bg-blue-50 text-blue-700";
  if (status === "draft") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-line bg-surface-muted text-content-subtle";
}

function updateAtPath(source, path, nextValue) {
  if (!path.length) return nextValue;
  const [head, ...tail] = path;
  const copy = Array.isArray(source) ? [...source] : { ...source };
  copy[head] = updateAtPath(source?.[head], tail, nextValue);
  return copy;
}

function isEditablePath(path, permissions, configKey) {
  if (permissions.canManageAll) return true;
  if (!permissions.canManageCommission || configKey !== "finance.commission_policy") return false;
  if (path.length === 1 && FINANCE_EDITABLE_ROOTS.has(path[0])) return true;
  return path.length === 2 && FINANCE_EDITABLE_ROOTS.has(path[0]) && path[0] !== "default_rate_percent";
}

function ConfigFields({ value, path = [], onChange, permissions, configKey }) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const entries = Object.entries(value);
    return (
      <div
        className={
          path.length
            ? "mt-3 space-y-3 rounded-xl border border-line bg-surface-muted/70 p-3 sm:p-4"
            : "space-y-4"
        }
      >
        {path.length > 0 ? (
          <div className="text-[11px] font-extrabold uppercase tracking-[.13em] text-content-muted">
            {labelize(path[path.length - 1])}
          </div>
        ) : null}
        <div className={path.length === 0 ? "grid gap-3 xl:grid-cols-2" : "grid gap-3 lg:grid-cols-2"}>
          {entries.map(([key, child]) => (
            <div
              key={[...path, key].join(".")}
              className={child && typeof child === "object" ? "min-w-0 xl:col-span-2" : "min-w-0"}
            >
              <ConfigFields
                value={child}
                path={[...path, key]}
                onChange={(next) => onChange(updateAtPath(value, [key], next))}
                permissions={permissions}
                configKey={configKey}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const fieldKey = path[path.length - 1] || "value";
  const editable = isEditablePath(path, permissions, configKey);
  const commonLabel = (
    <label className="mb-1.5 block text-xs font-bold text-content-muted">
      {labelize(fieldKey)}
    </label>
  );

  if (typeof value === "boolean") {
    return (
      <div className="flex min-h-[62px] items-center justify-between gap-3 rounded-xl border border-line bg-surface-white px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="text-xs font-bold text-content">{labelize(fieldKey)}</p>
          <p className="mt-0.5 text-[11px] text-content-subtle">{value ? "Enabled" : "Disabled"}</p>
        </div>
        <button
          type="button"
          disabled={!editable}
          onClick={() => onChange(!value)}
          aria-pressed={value}
          className={`relative h-7 w-12 shrink-0 rounded-full transition ${
            value ? "bg-emerald-600" : "bg-slate-300"
          } ${!editable ? "cursor-not-allowed opacity-60" : ""}`}
        >
          <span
            className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${
              value ? "left-6" : "left-1"
            }`}
          />
        </button>
      </div>
    );
  }

  if (Array.isArray(value)) {
    return (
      <div className="rounded-xl border border-line bg-surface-white p-3.5">
        {commonLabel}
        <textarea
          rows={Math.min(5, Math.max(2, value.length))}
          disabled={!editable}
          value={value.join(", ")}
          onChange={(event) =>
            onChange(
              event.target.value
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean)
            )
          }
          className="w-full resize-y rounded-lg border border-line bg-surface-muted/60 px-3 py-2 text-xs text-content outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:cursor-not-allowed disabled:opacity-60"
        />
        <p className="mt-1.5 text-[10px] text-content-subtle">Separate entries with commas.</p>
      </div>
    );
  }

  if (typeof value === "number" || value === null) {
    const percent = fieldKey.includes("percent") || fieldKey.includes("rate");
    const money = fieldKey.includes("minor");
    return (
      <div className="rounded-xl border border-line bg-surface-white p-3.5">
        {commonLabel}
        <div className="relative">
          <input
            type="number"
            min="0"
            max={percent ? "100" : undefined}
            step={percent ? "0.1" : "1"}
            disabled={!editable}
            value={value ?? ""}
            placeholder={value === null ? "Not configured — review required" : "0"}
            onChange={(event) =>
              onChange(event.target.value === "" ? null : Number(event.target.value))
            }
            className="w-full rounded-lg border border-line bg-surface-muted/60 px-3 py-2.5 pr-14 text-sm font-semibold text-content outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:cursor-not-allowed disabled:opacity-60"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold uppercase text-content-subtle">
            {percent ? "%" : money ? "minor" : ""}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-surface-white p-3.5">
      {commonLabel}
      <input
        type="text"
        disabled={!editable}
        value={String(value ?? "")}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-line bg-surface-muted/60 px-3 py-2.5 text-sm text-content outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:cursor-not-allowed disabled:opacity-60"
      />
    </div>
  );
}

function Metric({ label, value, tone = "navy" }) {
  const tones =
    tone === "mint"
      ? "bg-emerald-50 text-emerald-700"
      : tone === "amber"
      ? "bg-amber-50 text-amber-800"
      : "bg-surface-muted text-content";
  return (
    <div className="rounded-xl border border-line bg-surface-white p-3.5">
      <p className="text-[10px] font-extrabold uppercase tracking-wider text-content-subtle">
        {label}
      </p>
      <p className={`mt-2 inline-flex rounded-lg px-2.5 py-1 text-sm font-extrabold ${tones}`}>
        {value}
      </p>
    </div>
  );
}

export default function AdminSettingsPage() {
  const [groups, setGroups] = useState([]);
  const [auditRows, setAuditRows] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [permissions, setPermissions] = useState({
    canRead: false,
    canManageAll: false,
    canManageCommission: false,
  });
  const [selectedKey, setSelectedKey] = useState(SECTIONS[0].key);
  const [draftConfig, setDraftConfig] = useState(null);
  const [reason, setReason] = useState("");
  const [effectiveAt, setEffectiveAt] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activating, setActivating] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getPlatformConfiguration();
      if (!response?.success) {
        throw new Error(response?.message || "System configuration could not be loaded.");
      }
      setGroups(response.data?.groups || []);
      setPermissions(response.data?.permissions || {});
    } catch (requestError) {
      setError(requestError?.message || "Unable to load system configuration.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    setHistoryLoading(true);
    getPlatformConfigurationHistory(selectedKey)
      .then((response) => {
        if (!cancelled) setAuditRows(response?.data?.audit || []);
      })
      .catch(() => {
        if (!cancelled) setAuditRows([]);
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedKey, groups]);

  const selectedSection =
    SECTIONS.find((section) => section.key === selectedKey) || SECTIONS[0];
  const selectedGroup = groups.find((group) => group.key === selectedKey);
  const activeVersion = selectedGroup?.active || null;
  const drafts = selectedGroup?.drafts || [];
  const scheduled = selectedGroup?.scheduled || null;
  const canEditSelected =
    permissions.canManageAll ||
    (selectedKey === "finance.commission_policy" && permissions.canManageCommission);

  useEffect(() => {
    setDraftConfig(activeVersion?.config ? structuredClone(activeVersion.config) : null);
    setReason("");
    setNotice("");
    setError("");
  }, [selectedKey, activeVersion?.id]);

  const activeCount = useMemo(
    () => groups.filter((group) => group.active).length,
    [groups]
  );
  const draftCount = useMemo(
    () => groups.reduce((total, group) => total + (group.drafts?.length || 0), 0),
    [groups]
  );

  const saveDraft = async () => {
    if (!canEditSelected || !draftConfig) return;
    if (reason.trim().length < 10) {
      setError("Add a reason of at least 10 characters before saving this draft.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await createPlatformConfigurationDraft(selectedKey, {
        config: draftConfig,
        reason: reason.trim(),
      });
      if (!response?.success) {
        throw new Error(response?.message || "The configuration draft could not be saved.");
      }
      toast.success("Draft saved. It is not live until it is activated.");
      setReason("");
      await load();
    } catch (requestError) {
      setError(requestError?.message || "Unable to save this configuration draft.");
    } finally {
      setSaving(false);
    }
  };

  const activateDraft = async (version) => {
    if (!canEditSelected || !version) return;
    if (reason.trim().length < 10) {
      setError("Add a reason of at least 10 characters before activation.");
      return;
    }
    setActivating(true);
    setError("");
    setNotice("");
    try {
      const payload = { versionId: version.id, reason: reason.trim() };
      if (effectiveAt) payload.effectiveAt = new Date(effectiveAt).toISOString();
      const response = await activatePlatformConfiguration(selectedKey, payload);
      if (!response?.success) {
        throw new Error(response?.message || "The configuration could not be activated.");
      }
      toast.success(response.message || "Configuration updated.");
      setReason("");
      setEffectiveAt("");
      await load();
    } catch (requestError) {
      setError(requestError?.message || "Unable to activate this configuration.");
    } finally {
      setActivating(false);
    }
  };

  const resetDraft = () => {
    setDraftConfig(activeVersion?.config ? structuredClone(activeVersion.config) : null);
    setReason("");
    setError("");
    setNotice("Editor reset to the currently active version.");
  };

  const renderPolicyGroup = (groupName) => (
    <div key={groupName} className="space-y-2">
      <p className="px-1 text-[10px] font-extrabold uppercase tracking-[.16em] text-content-subtle">
        {groupName}
      </p>
      <div className="space-y-1.5">
        {SECTIONS.filter((section) => section.group === groupName).map((section) => {
          const Icon = section.icon;
          const group = groups.find((item) => item.key === section.key);
          const isCurrent = selectedKey === section.key && editorOpen;
          return (
            <button
              key={section.key}
              type="button"
              onClick={() => {
                setSelectedKey(section.key);
                setError("");
                setNotice("");
                setEditorOpen(true);
              }}
              className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition ${
                isCurrent
                  ? "border-brand bg-brand-pale/60 text-content"
                  : "border-line bg-surface-white text-content hover:border-brand/40 hover:bg-surface-muted/60"
              }`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-content-muted">
                <Icon size={17} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-extrabold">{section.label}</span>
                <span className="mt-0.5 block text-[11px] text-content-subtle">
                  {group?.active ? `v${group.active.version_number} active` : "Not initialized"}
                </span>
              </span>
              <ChevronDown
                size={15}
                aria-hidden="true"
                className="-rotate-90 shrink-0 text-content-subtle"
              />
            </button>
          );
        })}
      </div>
    </div>
  );

  if (loading && !groups.length) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-white px-5 py-4 text-sm font-semibold text-content-muted">
          <RefreshCw className="animate-spin" size={17} aria-hidden="true" />
          Loading system configuration…
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10 text-content">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-line bg-surface-white p-6 shadow-sm">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-brand-pale px-3 py-1 text-[10px] font-extrabold uppercase tracking-[.14em] text-brand">
            <Settings2 size={13} aria-hidden="true" />
            Administration
          </div>
          <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">
            System configuration
          </h1>
          <p className="mt-1.5 text-sm leading-6 text-content-muted">
            Manage ERANDER&apos;s financial, funding, wallet, and safety policies through
            versioned drafts. Changes stay inactive until explicitly activated.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-line bg-surface-white px-4 text-xs font-extrabold text-content transition hover:bg-surface-muted"
        >
          <RefreshCw size={14} aria-hidden="true" />
          Refresh
        </button>
      </header>

      <div >
        <ThemeSettings />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Policy groups" value={String(SECTIONS.length)} />
        <Metric
          label="Active policies"
          value={`${activeCount} / ${SECTIONS.length}`}
          tone="mint"
        />
        <Metric
          label="Unactivated drafts"
          value={String(draftCount)}
          tone={draftCount ? "amber" : "navy"}
        />
      </div>

      {error && !editorOpen ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <AlertTriangle className="mt-0.5 shrink-0" size={17} aria-hidden="true" />
          <p className="flex-1">{error}</p>
          <button type="button" onClick={() => setError("")} aria-label="Dismiss error">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <section className="rounded-2xl border border-line bg-surface-white p-5 shadow-sm sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div>
            <h2 className="text-base font-extrabold text-content">Policy library</h2>
            <p className="text-xs text-content-muted">
              Open a policy group to inspect versions, save drafts, or review audit logs.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-muted px-3 py-1.5 text-[11px] font-bold text-content-muted">
            <LockKeyhole size={12} aria-hidden="true" />
            Controlled access
          </span>
        </div>

        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {renderPolicyGroup("Financial rules")}
          {renderPolicyGroup("Transaction lifecycle")}
          {renderPolicyGroup("Trust & safety")}
        </div>
      </section>

      <Modal
        isOpen={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={selectedSection.label}
        subtitle={selectedSection.group}
        size="xl"
        position="center"
        loading={saving || activating}
        dismissible={!saving && !activating}
        closeOnOutsideClick={false}
        closeOnDrag={false}
        footer={
          error || notice ? (
            <div className="space-y-2">
              {error ? (
                <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  <AlertTriangle className="mt-0.5 shrink-0" size={15} aria-hidden="true" />
                  <p className="flex-1">{error}</p>
                  <button type="button" onClick={() => setError("")} aria-label="Dismiss error">
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              ) : null}
              {notice ? (
                <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                  <CheckCircle2 className="mt-0.5 shrink-0" size={15} aria-hidden="true" />
                  <p className="flex-1">{notice}</p>
                  <button type="button" onClick={() => setNotice("")} aria-label="Dismiss notice">
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              ) : null}
            </div>
          ) : null
        }
      >
        <div className="min-w-0 space-y-5">
          <section className="rounded-2xl border border-line bg-surface-white">
            <div className="flex flex-col gap-4 border-b border-line p-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-pale text-brand">
                  <selectedSection.icon size={20} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[.15em] text-brand">
                    {selectedSection.group}
                  </p>
                  <h2 className="mt-1 text-xl font-extrabold tracking-tight text-content">
                    {selectedSection.label}
                  </h2>
                  <p className="mt-1 max-w-2xl text-xs leading-5 text-content-muted">
                    {selectedSection.description}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide ${statusTone(
                    activeVersion ? "active" : "draft"
                  )}`}
                >
                  {activeVersion ? `Active · v${activeVersion.version_number}` : "No active version"}
                </span>
                {scheduled ? (
                  <span
                    className={`rounded-full border px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide ${statusTone(
                      "scheduled"
                    )}`}
                  >
                    Scheduled · v{scheduled.version_number}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="grid gap-3 border-b border-line bg-surface-muted/50 p-5 sm:grid-cols-3">
              <Metric
                label="Current version"
                value={activeVersion ? `v${activeVersion.version_number}` : "—"}
                tone="mint"
              />
              <Metric
                label="Pending drafts"
                value={String(drafts.length)}
                tone={drafts.length ? "amber" : "navy"}
              />
              <Metric label="Last activated" value={formatDate(activeVersion?.effective_at)} />
            </div>

            {selectedKey === "finance.commission_policy" ? (
              <div className="mx-5 mt-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-700" size={17} aria-hidden="true" />
                <div>
                  <p className="text-xs font-extrabold text-emerald-900">
                    Approved v1 commission model
                  </p>
                  <p className="mt-1 text-xs leading-5 text-emerald-800">
                    The initial rate is 10% of all erander-retained compensation. Approved, genuine
                    reimbursable expenses and the customer&apos;s item budget are excluded.
                  </p>
                </div>
              </div>
            ) : null}

            {selectedKey === "funding.release_policy" ? (
              <div className="mx-5 mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <AlertTriangle className="mt-0.5 shrink-0 text-amber-700" size={17} aria-hidden="true" />
                <div>
                  <p className="text-xs font-extrabold text-amber-950">Full release only in v1</p>
                  <p className="mt-1 text-xs leading-5 text-amber-900">
                    Partial releases are rejected by the backend in v1 and must be disclosed before
                    acceptance.
                  </p>
                </div>
              </div>
            ) : null}

            {selectedKey === "security_deposit.policy" ? (
              <div className="mx-5 mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <ShieldCheck className="mt-0.5 shrink-0 text-amber-700" size={17} aria-hidden="true" />
                <div>
                  <p className="text-xs font-extrabold text-amber-950">
                    100% reservation requirement
                  </p>
                  <p className="mt-1 text-xs leading-5 text-amber-900">
                    Tiered reservation percentages are disabled for v1. Waivers require Super Admin
                    authorization and audit logging.
                  </p>
                </div>
              </div>
            ) : null}

            <div className="p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-extrabold text-content">Configuration editor</h3>
                  <p className="mt-1 text-[11px] text-content-subtle">
                    Editing creates a new immutable draft without changing the live policy.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-muted px-2.5 py-1.5 text-[10px] font-bold text-content-muted">
                  <LockKeyhole size={12} aria-hidden="true" />
                  {canEditSelected
                    ? permissions.canManageAll
                      ? "Super Admin access"
                      : "Commission-limited access"
                    : "Read only"}
                </span>
              </div>

              {draftConfig ? (
                <ConfigFields
                  value={draftConfig}
                  onChange={setDraftConfig}
                  permissions={permissions}
                  configKey={selectedKey}
                />
              ) : (
                <div className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-content-subtle">
                  No active configuration is available. Apply the configuration migration first.
                </div>
              )}

              {canEditSelected ? (
                <div className="mt-5 space-y-3 rounded-2xl border border-line bg-surface-muted/60 p-4 sm:p-5">
                  <div>
                    <label className="mb-1.5 block text-xs font-extrabold text-content">
                      Reason for change
                    </label>
                    <textarea
                      rows={2}
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="Explain why this policy needs to change…"
                      className="w-full resize-y rounded-xl border border-line bg-surface-white px-3 py-2.5 text-sm text-content outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    />
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={resetDraft}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-line bg-surface-white px-4 text-xs font-bold text-content-muted hover:bg-surface-muted"
                    >
                      <RefreshCw size={14} aria-hidden="true" />
                      Reset editor
                    </button>
                    <button
                      type="button"
                      disabled={saving || !draftConfig}
                      onClick={saveDraft}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 text-xs font-extrabold text-white transition hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {saving ? (
                        <RefreshCw className="animate-spin" size={14} aria-hidden="true" />
                      ) : (
                        <Save size={14} aria-hidden="true" />
                      )}
                      Save new draft
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-5 rounded-xl border border-line bg-surface-muted/60 p-4 text-xs leading-5 text-content-muted">
                  You can inspect this policy but do not have permission to change it.
                </div>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface-white p-5">
            <div className="flex items-center gap-2">
              <FileClock size={18} className="text-brand" aria-hidden="true" />
              <h3 className="text-sm font-extrabold text-content">Drafts awaiting activation</h3>
            </div>
            <p className="mt-1 text-xs text-content-muted">
              A draft is not live. Review the version and explicitly activate it when approved.
            </p>
            {drafts.length ? (
              <div className="mt-4 space-y-3">
                {drafts.map((draft) => (
                  <div
                    key={draft.id}
                    className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-content">
                          Version {draft.version_number}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[9px] font-extrabold uppercase ${statusTone(
                            "draft"
                          )}`}
                        >
                          Draft
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-content-muted">
                        {draft.change_reason}
                      </p>
                      <p className="mt-1 text-[10px] text-content-subtle">
                        Created {formatDate(draft.created_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!canEditSelected || activating}
                      onClick={() => activateDraft(draft)}
                      className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {activating ? (
                        <RefreshCw size={14} className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Check size={14} aria-hidden="true" />
                      )}
                      Activate version
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-line px-4 py-7 text-center text-xs text-content-subtle">
                No pending drafts for this policy.
              </div>
            )}
            {drafts.length && canEditSelected ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-content-muted">
                    Optional effective date
                  </label>
                  <input
                    type="datetime-local"
                    value={effectiveAt}
                    onChange={(event) => setEffectiveAt(event.target.value)}
                    className="h-10 w-full rounded-xl border border-line bg-surface-white px-3 text-xs text-content outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  />
                  <p className="mt-1 text-[10px] text-content-subtle">
                    Leave empty to activate immediately. Scheduled changes take effect at this time.
                  </p>
                </div>
                <span className="hidden text-[10px] text-content-subtle sm:block">
                  Activation uses the reason above.
                </span>
              </div>
            ) : null}
          </section>

          <section className="rounded-2xl border border-line bg-surface-white p-5">
            <div className="flex items-center gap-2">
              <History size={18} className="text-content-muted" aria-hidden="true" />
              <h3 className="text-sm font-extrabold text-content">Version history</h3>
            </div>
            <div className="mt-4 space-y-3">
              {(selectedGroup?.history || []).map((version) => (
                <div
                  key={version.id}
                  className="flex flex-col gap-2 rounded-xl border border-line p-3 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-content">
                        v{version.version_number}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9px] font-extrabold uppercase ${statusTone(
                          version.version_status
                        )}`}
                      >
                        {version.version_status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-5 text-content-muted">
                      {version.change_reason}
                    </p>
                    <p className="mt-1 text-[10px] text-content-subtle">
                      Created {formatDate(version.created_at)}
                      {version.effective_at ? ` · Effective ${formatDate(version.effective_at)}` : ""}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-content-subtle">
                    <Clock3 size={12} aria-hidden="true" />
                    {formatDate(version.created_at)}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface-white p-5">
            <div className="flex items-center gap-2">
              <CalendarClock size={18} className="text-content-muted" aria-hidden="true" />
              <h3 className="text-sm font-extrabold text-content">Configuration audit trail</h3>
            </div>
            <p className="mt-1 text-xs text-content-muted">
              Who created or activated each version, when it happened, and the recorded reason.
            </p>
            {historyLoading ? (
              <div className="mt-4 flex items-center gap-2 text-xs text-content-subtle">
                <RefreshCw size={13} className="animate-spin" aria-hidden="true" />
                Loading audit history…
              </div>
            ) : auditRows.length ? (
              <div className="mt-4 space-y-3">
                {auditRows.map((entry) => (
                  <div key={entry.id} className="flex gap-3 rounded-xl border border-line p-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-content-muted">
                      {entry.action === "activated" ? (
                        <Check size={15} aria-hidden="true" />
                      ) : entry.action === "scheduled" ? (
                        <CalendarClock size={15} aria-hidden="true" />
                      ) : (
                        <Plus size={15} aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold capitalize text-content">
                          {labelize(entry.action)}
                        </span>
                        {entry.metadata?.versionNumber ? (
                          <span className="text-[10px] font-bold text-content-subtle">
                            Version {entry.metadata.versionNumber}
                          </span>
                        ) : null}
                        <span className="text-[10px] text-content-subtle">
                          {formatDate(entry.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-content-muted">{entry.reason}</p>
                      <p className="mt-1 text-[10px] text-content-subtle">
                        {entry.display_name ||
                          [entry.first_name, entry.last_name].filter(Boolean).join(" ") ||
                          "Administrator account unavailable"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-xs text-content-subtle">
                No configuration changes have been recorded for this section.
              </div>
            )}
          </section>
        </div>
      </Modal>

      <div className="flex items-start gap-3 rounded-xl border border-line bg-surface-muted/60 p-4">
        <AlertTriangle className="mt-0.5 shrink-0 text-content-muted" size={16} aria-hidden="true" />
        <p className="text-[11px] leading-5 text-content-muted">
          Configuration changes do not rewrite accepted errand agreements. Transactions retain the
          policy version and breakdown active at acceptance, and the backend enforces v1&apos;s
          full-release and 100% security-deposit invariants.
        </p>
      </div>

      <PasswordForm
        title="Change password"
        endpoint="change-password"
        fields={["email", "currentPassword", "newPassword"]}
        submitLabel="Change password"
      />
      <NotificationSettings />
      <HelpGuide audience="admin" />
    </div>
  );
}
