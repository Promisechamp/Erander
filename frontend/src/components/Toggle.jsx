import { useId } from "react";
import { Check, X } from "lucide-react";

const cn = (...classes) => classes.filter(Boolean).join(" ");

export default function Toggle({
  checked = false,
  onChange,
  label,
  description,
  icon: Icon,
  variant = "card",
  showState = true,
  disabled = false,
  loading = false,
  className = "",
  id: idProp,
  ...rest
}) {
  const autoId = useId();
  const id = idProp || autoId;
  const labelId = `${id}-label`;
  const descriptionId = description ? `${id}-description` : undefined;
  const isInline = variant === "inline";
  const isDisabled = disabled || loading;

  const handleToggle = () => {
    if (isDisabled) return;
    onChange?.(!checked);
  };

  return (
    <div
      onClick={handleToggle}
      className={cn(
        "relative flex items-center gap-3 overflow-hidden transition-colors duration-200",
        isInline
          ? "py-2"
          : "rounded-xl bg-[var(--erander-surface)] py-3 pl-5 pr-3",
        !isInline && checked && "bg-[color-mix(in_srgb,var(--erander-action)_8%,var(--erander-surface))]",
        isDisabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
        className
      )}
    >
      {/* Left status bar, card only */}
      {!isInline && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-y-0 left-0 w-1 transition-colors duration-200",
            checked ? "bg-[var(--erander-action)]" : "bg-[var(--erander-border-strong)]"
          )}
        />
      )}

      {!isInline && Icon ? (
        <span
          aria-hidden="true"
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors duration-200",
            checked
              ? "border-[var(--erander-action)] bg-[var(--erander-white)] text-[var(--erander-brand-text)]"
              : "border-[var(--erander-border)] bg-transparent text-[var(--erander-text-muted)]"
          )}
        >
          <Icon size={16} />
        </span>
      ) : null}

      <span className="min-w-0 flex-1 select-none">
        {label ? (
          <span id={labelId} className="block text-sm font-semibold leading-5 text-[var(--erander-text)]">
            {label}
          </span>
        ) : null}
        {description ? (
          <span id={descriptionId} className="mt-0.5 block text-xs leading-4 text-[var(--erander-text-muted)]">
            {description}
          </span>
        ) : null}
      </span>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-busy={loading || undefined}
        aria-labelledby={label ? labelId : undefined}
        aria-describedby={descriptionId}
        disabled={isDisabled}
        onClick={(e) => { e.stopPropagation(); handleToggle(); }}
        className={cn(
          "relative inline-flex shrink-0 items-center rounded-full transition-colors duration-200",
          isInline ? "h-6 w-11" : "h-8 w-[62px]",
          checked
            ? "bg-[var(--erander-action)]"
            : "bg-[color-mix(in_srgb,var(--erander-text-subtle)_45%,var(--erander-white))]",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--erander-white)]",
          "disabled:cursor-not-allowed"
        )}
        {...rest}
      >
        {/* State word inside the track */}
        {showState && !isInline && (
          <span
            aria-hidden="true"
            className={cn(
              "absolute text-[9px] font-extrabold uppercase tracking-widest text-white transition-opacity duration-200",
              checked ? "left-2.5 opacity-100" : "right-2 opacity-90"
            )}
          >
            {checked ? "On" : "Off"}
          </span>
        )}

        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute flex items-center justify-center rounded-full bg-[var(--erander-knob)] shadow-[0_1px_4px_rgb(0_0_0/0.3)] transition-transform duration-200 ease-out",
            isInline ? "left-0.5 h-5 w-5" : "left-1 h-6 w-6",
            checked
              ? isInline ? "translate-x-5" : "translate-x-[30px]"
              : "translate-x-0"
          )}
        >
          {loading ? (
            <svg className={cn("animate-spin text-[var(--erander-text-muted)]", isInline ? "h-3 w-3" : "h-3.5 w-3.5")} viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" className="opacity-25" />
              <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          ) : checked ? (
            <Check size={isInline ? 11 : 13} strokeWidth={3.5} className="text-[#0b6e52]" />
          ) : (
            <X size={isInline ? 11 : 13} strokeWidth={3} className="text-[var(--erander-text-subtle)]" />
          )}
        </span>
      </button>
    </div>
  );
}