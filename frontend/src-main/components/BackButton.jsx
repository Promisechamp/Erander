import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

const cn = (...values) => values.filter(Boolean).join(" ");

const VARIANTS = {
  // soft pill with border — default, sits on page background
  pill:
    "border border-line bg-surface-white text-content-muted shadow-sm hover:border-[var(--erander-action)] hover:text-content hover:shadow-[var(--shadow-erander-card)]",
  // no chrome — for dense headers
  ghost: "border border-transparent text-content-muted hover:bg-surface-muted hover:text-content",
  // for gradient / dark hero bands
  inverse:
    "border border-[var(--erander-inverse-70)] text-content-inverse hover:bg-[color-mix(in_srgb,var(--erander-surface-white)_15%,transparent)]",
};

const SIZES = {
  sm: { box: "h-8 gap-1.5 pl-1.5 pr-3 text-xs", icon: "h-5 w-5", glyph: 12 },
  md: { box: "h-10 gap-2 pl-1.5 pr-4 text-sm", icon: "h-7 w-7", glyph: 14 },
};

/**
 * Reusable back button.
 *   <BackButton to="/dashboard/support">Back to support centre</BackButton>
 *   <BackButton />                       → history back (falls back to `fallback` when there is no history)
 *   <BackButton onClick={...} />         → custom handler
 */
export default function BackButton({
  to,
  fallback = "/",
  onClick,
  children = "Back",
  variant = "pill",
  size = "sm",
  className,
}) {
  const navigate = useNavigate();
  const s = SIZES[size] || SIZES.sm;

  function handleClick(event) {
    onClick?.(event);
    if (event?.defaultPrevented) return;
    if (to) navigate(to);
    else if (window.history.state?.idx > 0) navigate(-1);
    else navigate(fallback);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        "group inline-flex shrink-0 items-center rounded-full font-bold transition duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] focus-visible:ring-offset-2 active:scale-[0.97]",
        s.box,
        VARIANTS[variant] || VARIANTS.pill,
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex items-center justify-center rounded-full transition duration-200 group-hover:-translate-x-0.5",
          s.icon,
          variant === "inverse" ? "bg-[color-mix(in_srgb,var(--erander-surface-white)_18%,transparent)]" : "bg-surface-muted group-hover:bg-[var(--erander-action-soft)] group-hover:text-brand"
        )}
      >
        <ArrowLeft size={s.glyph} />
      </span>
      <span className="truncate">{children}</span>
    </button>
  );
}
