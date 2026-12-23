import { CheckCircle2, Clock3, MessageCircle, CircleDot } from "lucide-react";
import { getStatusLabel } from "./supportUtils";

const statusStyles = {
  open: {
    className: "bg-info-soft text-info-text border-info-border",
    icon: CircleDot,
  },
  in_progress: {
    className: "bg-warning-soft text-warning-text border-warning-border",
    icon: Clock3,
  },
  awaiting_user: {
    className: "bg-action-soft text-brand border-action-ring",
    icon: MessageCircle,
  },
  resolved: {
    className: "bg-success-soft text-success-dark border-action-ring",
    icon: CheckCircle2,
  },
  closed: {
    className: "bg-surface-muted text-content-muted border-line",
    icon: CheckCircle2,
  },
};

export default function SupportStatusBadge({ status = "open" }) {
  const config = statusStyles[status] ?? statusStyles.open;
  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${config.className}`}
    >
      <Icon size={13} strokeWidth={2.2} />
      {getStatusLabel(status)}
    </span>
  );
}