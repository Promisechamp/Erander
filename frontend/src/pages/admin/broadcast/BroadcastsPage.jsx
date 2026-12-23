import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  Clock,
  Eye,
  LoaderCircle,
  Lock,
  Megaphone,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Send,
  Sparkles,
  StopCircle,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import Modal from "@/components/Modal";
import ConfirmDialog from "@/components/ConfirmDialog";
import RichText, { toPlain } from "@/components/rich-text/RichText";
import RichTextEditor from "@/components/rich-text/RichTextEditor";
import { apiRequest } from "@/services/api";

const cn = (...c) => c.filter(Boolean).join(" ");
const focusRing =
  "focus:outline-none focus-visible:shadow-[var(--ring-action)]";

const FIELD = cn(
  "w-full rounded-2xl border border-[var(--erander-border-strong)] bg-[var(--erander-white)] px-4 py-3 text-base sm:text-sm text-[var(--erander-text)] placeholder:text-[var(--erander-text-subtle)] transition focus:border-[var(--erander-action)]",
  focusRing
);

const CHOICE =
  "relative cursor-pointer border transition focus-within:shadow-[var(--ring-action)]";
const CHOICE_ON =
  "border-[var(--erander-action)] bg-[var(--erander-action-soft)]";
const CHOICE_OFF =
  "border-[var(--erander-border-strong)] bg-[var(--erander-white)] hover:bg-[var(--erander-surface-muted)]";

const ACTION = cn(
  "inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--erander-border)] bg-[var(--erander-surface)] px-3 text-xs font-extrabold text-[var(--erander-text)] transition hover:border-[var(--erander-border-strong)] hover:bg-[var(--erander-surface-muted)] disabled:cursor-not-allowed disabled:opacity-50",
  focusRing
);

const Spinner = ({ size = 13, className }) => (
  <LoaderCircle
    size={size}
    aria-hidden="true"
    className={cn("animate-spin motion-reduce:animate-none", className)}
  />
);

const EMPTY = {
  title: "",
  body: "",
  maintenance: "",
  duration: "",
  unit: "minutes",
};

const TYPES = [
  {
    value: "",
    label: "Announcement",
    hint: "A notice users can dismiss",
    icon: Megaphone,
    rail: "bg-[var(--erander-brand)]",
    tone: "bg-[var(--erander-action-soft)] text-[var(--erander-brand-text)]",
    badge:
      "border-[var(--erander-action-ring)] bg-[var(--erander-action-soft)] text-[var(--erander-brand-text)]",
  },
  {
    value: "read_only",
    label: "Read-only",
    hint: "Users can sign in but not make changes",
    icon: Eye,
    rail: "bg-[var(--erander-warning)]",
    tone: "bg-[var(--erander-warning-soft)] text-[var(--erander-warning-text)]",
    badge:
      "border-[var(--erander-warning-border)] bg-[var(--erander-warning-soft)] text-[var(--erander-warning-text)]",
  },
  {
    value: "full",
    label: "Full block",
    hint: "Users are locked out",
    icon: Lock,
    rail: "bg-[var(--erander-danger)]",
    tone: "bg-[var(--erander-danger-soft)] text-[var(--erander-danger-text)]",
    badge:
      "border-[var(--erander-danger-border)] bg-[var(--erander-danger-soft)] text-[var(--erander-danger-text)]",
  },
];

const toEndDate = (duration, unit) => {
  const amount = Number(duration);
  if (!duration || !Number.isFinite(amount) || amount <= 0) return null;
  return new Date(
    Date.now() + amount * (unit === "hours" ? 3600000 : 60000)
  );
};

const getStatus = (i) =>
  !i.active
    ? "Inactive"
    : i.ends_at && new Date(i.ends_at) <= new Date()
      ? "Expired"
      : "Live";

function Notice({ tone, icon: Icon, children, onClose }) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold",
        tone === "danger"
          ? "border-[var(--erander-danger-border)] bg-[var(--erander-danger-soft)] text-[var(--erander-danger-text)]"
          : "border-[var(--erander-action-ring)] bg-[var(--erander-success-soft)] text-[var(--erander-success-dark)]"
      )}
    >
      <Icon size={16} className="shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 break-words">{children}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss"
        className={cn("rounded-full p-1 transition hover:bg-black/5", focusRing)}
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

const Bone = ({ className }) => (
  <span
    className={cn(
      "block animate-pulse rounded-full bg-[var(--erander-surface-muted)] motion-reduce:animate-none",
      className
    )}
  />
);

function CardSkeleton({ titleWidth }) {
  return (
    <li
      aria-hidden="true"
      className="relative overflow-hidden rounded-3xl border border-[var(--erander-border)] bg-[var(--erander-white)] p-5 pl-6 shadow-[var(--shadow-erander-card)]"
    >
      <span className="absolute inset-y-0 left-0 w-1.5 bg-[var(--erander-border)]" />
      <div className="flex items-start gap-3.5">
        <Bone className="h-11 w-11 shrink-0" />
        <div className="min-w-0 flex-1">
          <Bone className={cn("h-4", titleWidth)} />
          <Bone className="mt-2 h-3 w-2/5" />
          <Bone className="mt-3 h-3 w-full" />
          <div className="mt-4 flex gap-2 border-t border-[var(--erander-border-soft)] pt-3.5">
            <Bone className="h-8 w-20" />
            <Bone className="h-8 w-24" />
            <Bone className="ml-auto h-8 w-9" />
          </div>
        </div>
      </div>
    </li>
  );
}

function CollapsibleBody({ text }) {
  const ref = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const measure = () => {
      if (expanded) return;
      setOverflows(el.scrollHeight - el.clientHeight > 2);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text, expanded]);

  return (
    <div className="mt-2.5">
      <div className="relative">
        <div
          ref={ref}
          className={cn(
            "text-[13.5px] leading-relaxed text-[var(--erander-text-muted)] transition-[max-height] duration-200",
            !expanded && "max-h-14 overflow-hidden"
          )}
        >
          <RichText html={text} />
        </div>
        {!expanded && overflows ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-7 bg-gradient-to-t from-[var(--erander-white)] to-transparent"
          />
        ) : null}
      </div>

      {overflows ? (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className={cn(
            "mt-1.5 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs font-extrabold text-[var(--erander-brand-text)] transition hover:bg-[var(--erander-action-soft)]",
            focusRing
          )}
        >
          {expanded ? "Collapse" : "Show more"}
          <ChevronDown
            size={13}
            aria-hidden="true"
            className={cn(
              "transition-transform duration-200",
              expanded && "rotate-180"
            )}
          />
        </button>
      ) : null}
    </div>
  );
}

const PRESETS = [
  { label: "30 min", duration: "30", unit: "minutes" },
  { label: "1 hour", duration: "1", unit: "hours" },
  { label: "4 hours", duration: "4", unit: "hours" },
  { label: "24 hours", duration: "24", unit: "hours" },
];

function DurationPicker({ duration, unit, editing, onChange }) {
  const [custom, setCustom] = useState(false);
  const end = toEndDate(duration, unit);

  const chip = (label, on, onClick) => (
    <button
      key={label}
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "h-10 rounded-full border text-[13px] font-extrabold transition",
        focusRing,
        on
          ? cn(CHOICE_ON, "text-[var(--erander-brand-text)]")
          : CHOICE_OFF
      )}
    >
      {label}
    </button>
  );

  const pick = (d, u) => {
    setCustom(false);
    onChange(d, u);
  };

  return (
    <fieldset>
      <legend className="mb-2 text-sm font-extrabold">
        {editing ? "Change the end time" : "How long should it run?"}
      </legend>

      <div className="grid grid-cols-3 gap-2">
        {chip(
          editing ? "Keep as is" : "No end time",
          !custom && !duration,
          () => pick("", unit)
        )}
        {PRESETS.map((p) =>
          chip(
            p.label,
            !custom && duration === p.duration && unit === p.unit,
            () => pick(p.duration, p.unit)
          )
        )}
        {chip("Custom", custom, () => {
          setCustom(true);
          onChange("", unit);
        })}
      </div>

      {custom ? (
        <div className="mt-3 flex gap-2">
          <input
            type="number"
            min="1"
            step="any"
            autoFocus
            inputMode="decimal"
            aria-label={`Number of ${unit}`}
            placeholder="Enter a number"
            value={duration}
            onChange={(e) => onChange(e.target.value, unit)}
            className={cn(FIELD, "min-w-0 flex-1")}
          />
          <div
            role="group"
            aria-label="Unit"
            className="flex shrink-0 gap-1 rounded-2xl border border-[var(--erander-border-strong)] bg-[var(--erander-surface-muted)] p-1"
          >
            {[
              ["minutes", "Minutes"],
              ["hours", "Hours"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={unit === value}
                onClick={() => onChange(duration, value)}
                className={cn(
                  "rounded-xl px-3 text-xs font-extrabold transition",
                  focusRing,
                  unit === value
                    ? "bg-[var(--erander-brand)] text-white"
                    : "text-[var(--erander-text-muted)] hover:bg-[var(--erander-white)]"
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <p
        aria-live="polite"
        className="mt-3 flex items-center gap-2 rounded-2xl border border-[var(--erander-border-soft)] bg-[var(--erander-surface-muted)] px-4 py-3 text-[13px] font-semibold text-[var(--erander-text-muted)]"
      >
        <Clock size={15} className="shrink-0" aria-hidden="true" />
        {end
          ? `Ends ${end.toLocaleString([], {
              weekday: "short",
              day: "numeric",
              month: "short",
              hour: "numeric",
              minute: "2-digit",
            })}${editing ? ", counted from now" : ""}`
          : editing
            ? "The current end time stays"
            : "Runs until you end it"}
      </p>
    </fieldset>
  );
}

function BroadcastPreview({ form }) {
  const type = TYPES.find((t) => t.value === form.maintenance) || TYPES[0];
  const Icon = type.icon;
  const end = toEndDate(form.duration, form.unit);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-surface)] p-4 pl-5">
      <span
        aria-hidden="true"
        className={cn("absolute inset-y-0 left-0 w-1", type.rail)}
      />
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[var(--erander-text-muted)]">
          <Sparkles size={12} aria-hidden="true" />
          Banner preview
        </span>
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider",
            type.badge
          )}
        >
          <Icon size={11} aria-hidden="true" />
          {type.label}
        </span>
      </div>

      <p className="mt-2.5 break-words text-sm font-extrabold text-[var(--erander-text)]">
        {form.title.trim() || "Untitled broadcast"}
      </p>
      <RichText
        html={toPlain(form.body) ? form.body : "Your message will appear here for users."}
        className="mt-1 max-h-24 overflow-hidden text-xs leading-5 text-[var(--erander-text-muted)]"
      />
      {end ? (
        <p className="mt-2 text-[11px] font-semibold text-[var(--erander-text-subtle)]">
          Scheduled to end{" "}
          {end.toLocaleString([], {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}
        </p>
      ) : null}
    </div>
  );
}

export default function BroadcastsPage() {
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [composing, setComposing] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formError, setFormError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [filter, setFilter] = useState("all");
  const [confirmState, setConfirmState] = useState(null);

  const load = useCallback(() => {
    apiRequest("/admin/broadcasts")
      .then((r) => setItems(r.data || []))
      .catch((e) => toast.error(e.message || "Could not load broadcasts."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const closeComposer = useCallback(() => {
    setComposing(false);
    setFormError("");
    if (editingId) {
      setEditingId(null);
      setForm(EMPTY);
    }
  }, [editingId]);

  async function request(path, options) {
    const result = await apiRequest(path, options);
    if (result.message) toast.success(result.message);
    return result;
  }

  async function submit(event) {
    event.preventDefault();
    if (!toPlain(form.body)) return setFormError("Write a message first.");
    const payload = {
      title: form.title.trim(),
      body: form.body.trim(),
      maintenance: form.maintenance || null,
    };
    const end = toEndDate(form.duration, form.unit);
    if (end) payload.endsAt = end.toISOString();

    setSubmitting(true);
    setFormError("");
    try {
      const result = await request(
        editingId ? `/admin/broadcasts/${editingId}` : "/admin/broadcasts",
        {
          method: editingId ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        }
      );
      if (editingId) {
        setItems((list) =>
          list.map((i) => (i.id === editingId ? result.data : i))
        );
      } else {
        load();
      }
      setForm(EMPTY);
      setEditingId(null);
      setComposing(false);
    } catch (e) {
      setFormError(e.message || "Could not save the broadcast.");
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(item) {
    setEditingId(item.id);
    setForm({
      ...EMPTY,
      title: item.title || "",
      body: item.body || "",
      maintenance: item.maintenance || "",
    });
    setFormError("");
    setComposing(true);
  }

  async function mutate(item, update, path, options) {
    const prev = items;
    setBusyId(item.id);
    setItems(update);
    try {
      await request(path, options);
    } catch (e) {
      setItems(prev);
      toast.error(e.message || "Action failed.");
    } finally {
      setBusyId(null);
      setConfirmState(null);
    }
  }

  const patch = (item, changes) => (list) =>
    list.map((i) => (i.id === item.id ? { ...i, ...changes } : i));
  const post = { method: "POST", body: "{}" };

  function endBroadcast(item) {
    const isBlock = item.maintenance === "full";
    const isReadOnly = item.maintenance === "read_only";

    const description = isBlock
      ? "Users will be unblocked immediately."
      : isReadOnly
        ? "The app will switch back to normal mode for all users."
        : "This announcement will stop showing to users.";

    setConfirmState({
      tone: isBlock ? "danger" : "default",
      title: `End "${item.title}"?`,
      description,
      confirmLabel: isBlock ? "End maintenance" : "End broadcast",
      onConfirm: () =>
        mutate(
          item,
          patch(item, { active: false }),
          `/admin/broadcasts/${item.id}/end`,
          post
        ),
    });
  }

  const toggleActive = (item) =>
    mutate(
      item,
      patch(item, { active: !item.active }),
      `/admin/broadcasts/${item.id}`,
      {
        method: "PATCH",
        body: JSON.stringify({ active: !item.active }),
      }
    );

  const redeliver = (item) =>
    setConfirmState({
      tone: "default",
      title: `Resend "${item.title}"?`,
      description: "Emails will be resent to all users.",
      confirmLabel: "Redeliver",
      onConfirm: () =>
        mutate(
          item,
          patch(item, { _redeliveredAt: Date.now() }),
          `/admin/broadcasts/${item.id}/redeliver`,
          post
        ),
    });

  const remove = (item) =>
    setConfirmState({
      tone: "danger",
      title: `Delete "${item.title}"?`,
      description:
        "This broadcast will be permanently removed and cannot be undone.",
      confirmLabel: "Delete",
      onConfirm: () =>
        mutate(
          item,
          (list) => list.filter((i) => i.id !== item.id),
          `/admin/broadcasts/${item.id}`,
          { method: "DELETE" }
        ),
    });

  const live = useMemo(
    () => items.filter((i) => getStatus(i) === "Live"),
    [items]
  );
  const visible = filter === "live" ? live : items;
  const maintenance =
    live.find((i) => i.maintenance === "full") ||
    live.find((i) => i.maintenance);

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-12 text-[var(--erander-text)] sm:p-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Broadcasts
          </h1>
          {loading ? (
            <Bone className="mt-1.5 h-3.5 w-24" />
          ) : (
            <p className="text-sm text-[var(--erander-text-muted)]">
              {live.length ? `${live.length} live now` : "Nothing is live"}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => setComposing(true)}
          className="btn-primary shadow-[0_8px_20px_-6px_rgb(11_61_46/0.45)]"
        >
          <Plus size={16} aria-hidden="true" /> New broadcast
        </button>
      </header>

      {maintenance ? (
        <div
          role="status"
          className={cn(
            "flex items-center gap-3 rounded-2xl border px-4 py-3.5",
            maintenance.maintenance === "full"
              ? "border-[var(--erander-danger-border)] bg-[var(--erander-danger-soft)] text-[var(--erander-danger-text)]"
              : "border-[var(--erander-warning-border)] bg-[var(--erander-warning-soft)] text-[var(--erander-warning-text)]"
          )}
        >
          <AlertCircle size={20} className="shrink-0" aria-hidden="true" />
          <p className="min-w-0 break-words text-sm font-extrabold">
            {maintenance.maintenance === "full"
              ? "Users are locked out"
              : "The app is read-only"}
            : {maintenance.title}
          </p>
        </div>
      ) : null}

      <div
        role="group"
        aria-label="Filter broadcasts"
        className="grid grid-cols-2 gap-1 rounded-full border border-[var(--erander-border)] bg-[var(--erander-surface-muted)] p-1"
      >
        {[
          ["all", "All", items.length],
          ["live", "Live", live.length],
        ].map(([value, label, count]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={cn(
              "h-9 rounded-full border text-[13px] font-bold transition",
              focusRing,
              filter === value
                ? "border-[var(--erander-border)] bg-[var(--erander-white)] text-[var(--erander-text)] shadow-[var(--shadow-erander-pop)]"
                : "border-transparent text-[var(--erander-text-muted)] hover:text-[var(--erander-text)]"
            )}
          >
            {label}{" "}
            {loading ? null : (
              <span className="ml-1 tabular-nums opacity-75">{count}</span>
            )}
          </button>
        ))}
      </div>

      <span role="status" className="sr-only">
        {loading ? "Loading broadcasts" : ""}
      </span>

      <ul aria-busy={loading} className="space-y-3">
        {loading
          ? ["w-3/5", "w-1/2", "w-2/3"].map((w) => (
              <CardSkeleton key={w} titleWidth={w} />
            ))
          : null}

        {visible.map((item) => {
          const status = getStatus(item);
          const type =
            TYPES.find((t) => t.value === (item.maintenance || "")) || TYPES[0];
          const Icon = type.icon;
          const busy = busyId === item.id;
          const isLive = status === "Live";

          return (
            <li
              key={item.id}
              className="group relative overflow-hidden rounded-3xl border border-[var(--erander-border)] bg-[var(--erander-white)] p-5 pl-6 shadow-[var(--shadow-erander-card)] transition hover:border-[var(--erander-border-strong)] hover:shadow-[var(--shadow-erander-card-hover)]"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "absolute inset-y-0 left-0 w-1.5",
                  isLive ? type.rail : "bg-[var(--erander-border-strong)]"
                )}
              />

              <div className="flex items-start gap-3.5">
                <span
                  className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
                    type.tone
                  )}
                >
                  {busy ? (
                    <Spinner size={18} />
                  ) : (
                    <Icon size={18} aria-hidden="true" />
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="break-words text-[15px] font-extrabold tracking-tight text-[var(--erander-text)]">
                      {item.title}
                    </h2>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider",
                        isLive
                          ? type.badge
                          : "border-[var(--erander-border)] bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]"
                      )}
                    >
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          isLive
                            ? "bg-current animate-pulse motion-reduce:animate-none"
                            : "bg-[var(--erander-text-subtle)]"
                        )}
                      />
                      {status}
                    </span>
                  </div>

                  <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-semibold text-[var(--erander-text-subtle)]">
                    <span>{type.label}</span>
                    {item.ends_at ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock size={11} aria-hidden="true" />
                          Ends {new Date(item.ends_at).toLocaleString()}
                        </span>
                      </>
                    ) : null}
                    {item._redeliveredAt ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          Resent{" "}
                          {new Date(item._redeliveredAt).toLocaleTimeString()}
                        </span>
                      </>
                    ) : null}
                  </p>

                  <CollapsibleBody text={item.body} />

                  <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-[var(--erander-border-soft)] pt-3.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => startEdit(item)}
                      className={ACTION}
                    >
                      <Pencil size={13} aria-hidden="true" /> Edit
                    </button>
                    {isLive ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => redeliver(item)}
                          className={ACTION}
                        >
                          {busy ? (
                            <Spinner />
                          ) : (
                            <RefreshCw size={13} aria-hidden="true" />
                          )}{" "}
                          Redeliver
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => endBroadcast(item)}
                          className={cn(
                            ACTION,
                            "border-[var(--erander-warning-border)] bg-[var(--erander-warning-soft)] text-[var(--erander-warning-text)]"
                          )}
                        >
                          {busy ? (
                            <Spinner />
                          ) : (
                            <StopCircle size={13} aria-hidden="true" />
                          )}{" "}
                          End
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => toggleActive(item)}
                        className={ACTION}
                      >
                        {busy ? (
                          <Spinner />
                        ) : (
                          <Power size={13} aria-hidden="true" />
                        )}{" "}
                        Reactivate
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => remove(item)}
                      aria-label={`Delete ${item.title}`}
                      className={cn(
                        ACTION,
                        "ml-auto w-9 justify-center px-0 text-[var(--erander-danger-text)] hover:border-[var(--erander-danger-border)] hover:bg-[var(--erander-danger-soft)]"
                      )}
                    >
                      {busy ? (
                        <Spinner size={14} />
                      ) : (
                        <Trash2 size={14} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </li>
          );
        })}

        {!loading && !visible.length ? (
          <li className="rounded-3xl border border-[var(--erander-border)] bg-[var(--erander-white)] px-6 py-14 text-center text-sm font-semibold text-[var(--erander-text-muted)] shadow-[var(--shadow-erander-card)]">
            {filter === "live"
              ? "No broadcasts are live."
              : "No broadcasts yet."}
          </li>
        ) : null}
      </ul>

      <Modal
        isOpen={composing}
        onClose={closeComposer}
        title={editingId ? "Edit broadcast" : "New broadcast"}
        icon={editingId ? Pencil : Megaphone}
        position="center"
        dismissible={!submitting}
        loading={submitting}
        footer={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={closeComposer}
              disabled={submitting}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="broadcast-form"
              disabled={submitting}
              className="btn-primary min-w-0 flex-1"
            >
              {submitting ? (
                <Spinner size={15} className="shrink-0" />
              ) : (
                <Send size={15} className="shrink-0" aria-hidden="true" />
              )}
              {submitting
                ? "Saving…"
                : editingId
                  ? "Save changes"
                  : "Publish and notify all"}
            </button>
          </div>
        }
      >
        <form
          id="broadcast-form"
          onSubmit={submit}
          className="shrink-0 space-y-5"
        >
          {formError ? (
            <Notice tone="danger" icon={AlertCircle} onClose={() => setFormError("")}>
              {formError}
            </Notice>
          ) : null}

          <BroadcastPreview form={form} />

          <label className="block">
            <span className="mb-2 block text-sm font-extrabold">Title</span>
            <input
              required
              placeholder="e.g. Scheduled database upgrade"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              className={cn(FIELD, "font-bold")}
            />
          </label>

          <div>
            <span className="mb-2 block text-sm font-extrabold">Message</span>
            <RichTextEditor
              value={form.body}
              onChange={(value) => set("body", value)}
              className={FIELD}
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-extrabold">Type</legend>
            {TYPES.map((t) => {
              const on = form.maintenance === t.value;
              return (
                <label
                  key={t.value}
                  className={cn(
                    CHOICE,
                    "flex items-center gap-3 rounded-2xl p-3",
                    on ? CHOICE_ON : CHOICE_OFF
                  )}
                >
                  <input
                    type="radio"
                    name="broadcast-type"
                    checked={on}
                    onChange={() => set("maintenance", t.value)}
                    className="sr-only"
                  />
                  <span
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                      t.tone
                    )}
                  >
                    <t.icon size={18} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-extrabold">
                      {t.label}
                    </span>
                    <span className="block text-xs text-[var(--erander-text-muted)]">
                      {t.hint}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-5 w-5 shrink-0 rounded-full bg-[var(--erander-white)]",
                      on
                        ? "border-[6px] border-[var(--erander-action)]"
                        : "border-2 border-[var(--erander-border-strong)]"
                    )}
                  />
                </label>
              );
            })}
          </fieldset>

          <DurationPicker
            duration={form.duration}
            unit={form.unit}
            editing={!!editingId}
            onChange={(duration, unit) =>
              setForm((f) => ({ ...f, duration, unit }))
            }
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmState}
        tone={confirmState?.tone || "default"}
        title={confirmState?.title || ""}
        description={confirmState?.description}
        confirmLabel={confirmState?.confirmLabel || "Confirm"}
        loading={!!busyId}
        onConfirm={() => confirmState?.onConfirm?.()}
        onClose={() => !busyId && setConfirmState(null)}
      />
    </div>
  );
}
