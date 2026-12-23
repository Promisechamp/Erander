import { useId } from "react";
import { Check } from "lucide-react";

/**
 * Accessible toggle (switch) with "card" (default) and "inline" variants.
 *
 * <Toggle
 *   checked={value}
 *   loading={isSaving}
 *   onChange={(next) => setValue(next)}
 *   label="List this errand publicly"
 *   description="When enabled, eligible eranders can discover this errand..."
 *   icon={Globe}              // optional, card variant only
 * />
 *
 * <Toggle
 *   variant="inline"
 *   checked={value}
 *   onChange={(next) => setValue(next)}
 *   label="Email notifications"
 * />
 *
 * Controlled only: `checked` + `onChange(next: boolean)`.
 * `showState` (card variant, default true) shows a small On / Off word beside
 * the switch so the state never depends on colour alone.
 *
 * Colours come from the theme tokens, so it follows light and dark mode.
 */

const cn = (...classes) => classes.filter(Boolean).join(" ");

/* Opaque mixes: they look right on any surface in either theme. */
const CARD_ON =
  "border-[color-mix(in_srgb,var(--erander-action)_50%,var(--erander-border))] bg-[color-mix(in_srgb,var(--erander-action)_7%,var(--erander-white))]";
const CARD_OFF =
  "border-[var(--erander-border)] bg-[var(--erander-white)] hover:border-[var(--erander-border-strong)] hover:bg-[var(--erander-surface)]";
const TRACK_OFF =
  "bg-[color-mix(in_srgb,var(--erander-text-subtle)_55%,var(--erander-white))]";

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
        isInline
          ? "flex items-center justify-between gap-3 py-1.5"
          : "group flex items-center gap-4 rounded-2xl border px-4 py-3.5 transition-colors duration-200",
        !isInline && (checked ? CARD_ON : CARD_OFF),
        isDisabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
        isDisabled && !isInline && "hover:border-[var(--erander-border)]",
        className
      )}
    >
      {!isInline && Icon ? (
        <span
          aria-hidden="true"
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-200",
            checked
              ? "bg-[var(--erander-action-soft)] text-[var(--erander-brand-text)]"
              : "bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]"
          )}
        >
          <Icon size={18} />
        </span>
      ) : null}

      <span className="min-w-0 flex-1 select-none">
        {label ? (
          <span
            id={labelId}
            className={cn(
              "block text-[var(--erander-text)]",
              isInline
                ? "text-sm font-medium leading-5"
                : "text-sm font-bold leading-5 tracking-[-0.01em]"
            )}
          >
            {label}
          </span>
        ) : null}

        {description ? (
          <span
            id={descriptionId}
            className={cn(
              "block text-[var(--erander-text-muted)]",
              isInline ? "text-xs leading-4" : "mt-1 text-xs leading-5"
            )}
          >
            {description}
          </span>
        ) : null}
      </span>

      {!isInline && showState ? (
        <span
          aria-hidden="true"
          className={cn(
            "w-6 shrink-0 text-right text-[10px] font-extrabold uppercase tracking-wider transition-colors duration-200",
            checked
              ? "text-[var(--erander-success-dark)]"
              : "text-[var(--erander-text-subtle)]"
          )}
        >
          {loading ? "…" : checked ? "On" : "Off"}
        </span>
      ) : null}

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-busy={loading || undefined}
        aria-labelledby={label ? labelId : undefined}
        aria-describedby={descriptionId}
        disabled={isDisabled}
        onClick={(event) => {
          event.stopPropagation();
          handleToggle();
        }}
        className={cn(
          "relative inline-flex shrink-0 items-center rounded-full transition-colors duration-200",
          isInline ? "h-5 w-9 p-0.5" : "h-7 w-12 p-[3px]",
          checked ? "bg-[var(--erander-action)]" : TRACK_OFF,
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--erander-white)]",
          "disabled:cursor-not-allowed"
        )}
        {...rest}
      >
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none flex items-center justify-center rounded-full bg-[var(--erander-knob)] shadow-[0_1px_3px_rgb(0_0_0/0.28)] transition-transform duration-200 ease-out",
            isInline ? "h-4 w-4" : "h-[22px] w-[22px]",
            checked ? (isInline ? "translate-x-4" : "translate-x-5") : "translate-x-0"
          )}
        >
          {loading ? (
            <svg
              className={cn(
                "animate-spin",
                checked
                  ? "text-[#0b6e52]"
                  : "text-[var(--erander-text-muted)]",
                isInline ? "h-2.5 w-2.5" : "h-3 w-3"
              )}
              viewBox="0 0 24 24"
              fill="none"
            >
              <circle
                cx="12"
                cy="12"
                r="9"
                stroke="currentColor"
                strokeWidth="3"
                className="opacity-25"
              />
              <path
                d="M21 12a9 9 0 0 0-9-9"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
          ) : checked ? (
            <Check
              size={isInline ? 10 : 13}
              strokeWidth={3.5}
              className="text-[#0b6e52]"
            />
          ) : null}
        </span>
      </button>
    </div>
  );
}
