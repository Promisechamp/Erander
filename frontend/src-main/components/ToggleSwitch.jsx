/**
 * Accessible on/off switch used for settings (notifications, errand bidding…).
 * Controlled: pass `checked` and `onChange(nextChecked)`.
 */
export default function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  loading = false,
  className = "",
}) {
  return (
    <div className={`flex items-start justify-between gap-4 ${className}`}>
      <div className="min-w-0">
        <p className="text-sm font-bold text-content">{label}</p>
        {description ? <p className="mt-0.5 text-xs leading-5 text-content-muted">{description}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled || loading}
        onClick={() => onChange?.(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-50 ${
          checked ? "bg-action shadow-[0_0_0_3px_var(--erander-action-soft)]" : "bg-line-strong"
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-block h-5 w-5 rounded-full border border-[var(--erander-border-strong)] bg-[var(--erander-knob)] shadow-md transition-transform ${
            checked ? "translate-x-[22px]" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}
