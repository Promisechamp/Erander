import { cn } from "./utils";

/**
 * Sidebar counter. Expanded: a pill at the end of the row.
 * Collapsed rail: a small number tucked on the icon corner.
 */
export default function NavCountBadge({ count, compact = false, label = "pending", tone = "action" }) {
  const value = Number(count) || 0;
  if (value <= 0) return null;
  const text = value > 99 ? "99+" : String(value);
  return (
    <span
      aria-label={`${value} ${label}`}
      className={cn(
        "inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold leading-5 tabular-nums",
        tone === "danger" ? "bg-danger text-content-inverse" : "bg-action text-brand",
        compact ? "absolute -right-0.5 -top-0.5 h-4 min-w-[1rem] px-1 leading-4 ring-2 ring-surface-white" : "ml-auto"
      )}
    >
      {text}
    </span>
  );
}
