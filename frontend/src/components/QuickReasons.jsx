import { getQuickReasons } from "@/constants/quickReasons";

/**
 * A row of tappable preset reasons. Picking one fills the note/reason field,
 * and the person can still edit it. Pass either `context` (a key from
 * constants/quickReasons.js) or an explicit `reasons` array.
 */
export default function QuickReasons({
  context,
  reasons,
  value = "",
  onPick,
  disabled = false,
  label = "Quick reasons",
  className = "",
}) {
  const list = reasons || getQuickReasons(context);
  if (!list.length) return null;

  return (
    <div className={className}>
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-content-subtle">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {list.map((reason) => {
          const active = value.trim() === reason;
          return (
            <button
              key={reason}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => onPick?.(reason)}
              className={`rounded-full border px-3 py-1.5 text-left text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50 ${
                active
                  ? "border-brand bg-brand-pale text-brand-navy"
                  : "border-line bg-surface-white text-content-muted hover:border-line-strong hover:text-content"
              }`}
            >
              {reason}
            </button>
          );
        })}
      </div>
    </div>
  );
}
