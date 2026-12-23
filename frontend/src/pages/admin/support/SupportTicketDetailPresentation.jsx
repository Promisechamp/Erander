import { getStatusLabel, getPriorityLabel } from "./adminSupportUtils";

export const statusOptions = [
  { label: "Open", value: "open" },
  { label: "In progress", value: "in_progress" },
  { label: "Awaiting user", value: "awaiting_user" },
  { label: "Resolved", value: "resolved" },
  { label: "Closed", value: "closed" },
];

export const priorityOptions = [
  { label: "Low", value: "low" },
  { label: "Normal", value: "normal" },
  { label: "High", value: "high" },
  { label: "Urgent", value: "urgent" },
];

const statusStyles = {
  open: "bg-sky-50 text-sky-700 border-sky-100",
  in_progress: "bg-amber-50 text-amber-700 border-amber-100",
  awaiting_user: "bg-violet-50 text-violet-700 border-violet-100",
  resolved: "bg-brand-pale text-success border-line",
  closed: "bg-surface-muted text-content-muted border-line",
};

const priorityStyles = {
  low: "bg-surface-muted text-content-muted",
  normal: "bg-sky-50 text-sky-700",
  high: "bg-orange-50 text-orange-700",
  urgent: "bg-rose-50 text-rose-700",
};

export function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-bold ${
        statusStyles[status] ?? statusStyles.open
      }`}
    >
      {getStatusLabel(status)}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1.5 text-xs font-bold uppercase tracking-wide ${
        priorityStyles[priority] ?? priorityStyles.normal
      }`}
    >
      {getPriorityLabel(priority)}
    </span>
  );
}

export function DetailItem({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-content-muted">
        <Icon size={15} />
      </div>

      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-content-subtle">
          {label}
        </p>
        <p className="mt-1 break-words text-sm font-semibold text-content">
          {value || "Not provided"}
        </p>
      </div>
    </div>
  );
}

