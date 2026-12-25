import { forwardRef } from "react";

const cn = (...classes) => classes.filter(Boolean).join(" ");

/* Opaque mixes: visible on --erander-white, --erander-surface,
   and --erander-surface-muted, in both themes. */
const CHECKED_BG =
  "peer-checked:bg-[color-mix(in_srgb,var(--erander-action)_18%,var(--erander-white))] " +
  "peer-indeterminate:bg-[color-mix(in_srgb,var(--erander-action)_18%,var(--erander-white))]";

const Checkbox = forwardRef(function Checkbox(
  { className, bare = false, disabled, ...rest },
  ref,
) {
  if (bare) {
    return <input ref={ref} type="checkbox" disabled={disabled} className={className} {...rest} />;
  }

  return (
    <span className={cn("relative inline-flex h-[22px] w-[22px] shrink-0 align-middle", className)}>
      <input
        ref={ref}
        type="checkbox"
        disabled={disabled}
        className="peer absolute inset-0 z-10 m-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        {...rest}
      />
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none flex h-full w-full items-center justify-center rounded-[7px] border-[1px] transition-all duration-200 ease-out",

          // Unchecked: white token is #fff in light, #151f38 in dark,
          // border-strong keeps it visible on card, page, and muted surfaces
          "border-[var(--erander-border-strong)] bg-[var(--erander-white)]",
          "shadow-[inset_0_1px_2px_rgb(0_0_0/0.06)]",

          // Hover / press
          "peer-hover:border-[var(--erander-action)]",
          "peer-hover:bg-[color-mix(in_srgb,var(--erander-action)_7%,var(--erander-white))]",
          "peer-active:scale-90",

          // Checked / indeterminate
          CHECKED_BG,
          "peer-checked:border-[var(--erander-action)] peer-indeterminate:border-[var(--erander-action)]",
          "peer-checked:shadow-[0_1px_4px_rgb(0_0_0/0.14)] peer-indeterminate:shadow-[0_1px_4px_rgb(0_0_0/0.14)]",

          // Focus: your --ring-action already flips per theme
          "peer-focus-visible:border-[var(--erander-action)]",
          "peer-focus-visible:[box-shadow:var(--ring-action)]",

          // Disabled
          "peer-disabled:border-[var(--erander-border)] peer-disabled:bg-[var(--erander-surface-muted)] peer-disabled:opacity-50 peer-disabled:shadow-none",

          // Tick draw-in
          "[&>svg.check>path]:[stroke-dasharray:14] [&>svg.check>path]:[stroke-dashoffset:14]",
          "peer-checked:[&>svg.check]:opacity-100 peer-checked:[&>svg.check>path]:[stroke-dashoffset:0]",
          "peer-indeterminate:[&>svg.dash]:scale-100 peer-indeterminate:[&>svg.dash]:opacity-100",
        )}
      >
        <svg
          viewBox="0 0 16 16"
          className="check h-3.5 w-3.5 text-[var(--erander-success-dark)] opacity-0 transition-opacity duration-100"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 8.5l3.2 3.2L13 5" className="transition-[stroke-dashoffset] duration-200 ease-out delay-75" />
        </svg>
        <svg
          viewBox="0 0 16 16"
          className="dash absolute h-3.5 w-3.5 scale-50 text-[var(--erander-success-dark)] opacity-0 transition-all duration-150"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
        >
          <path d="M4 8h8" />
        </svg>
      </span>
    </span>
  );
});

export default Checkbox;