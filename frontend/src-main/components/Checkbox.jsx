import { forwardRef } from "react";

const cn = (...classes) => classes.filter(Boolean).join(" ");

/**
 * The one checkbox used across the app.
 *
 * It accepts the same props as a native checkbox input (checked, onChange,
 * disabled, aria-label, ref …), so it can be dropped in anywhere.
 *
 *  - default: renders the styled box with a check / indeterminate mark.
 *  - `bare`: renders only the visually hidden input and passes `className`
 *    through, for custom pill/switch designs that style it with `peer-*`.
 */
const Checkbox = forwardRef(function Checkbox(
  { className, bare = false, disabled, ...rest },
  ref,
) {
  if (bare) {
    return <input ref={ref} type="checkbox" disabled={disabled} className={className} {...rest} />;
  }

  return (
    <span className={cn("relative inline-flex h-[18px] w-[18px] shrink-0 align-middle", className)}>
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
          "pointer-events-none flex h-full w-full items-center justify-center rounded-md border-[1.5px] border-line-strong bg-surface-white transition-all duration-150",
          "peer-hover:border-action peer-checked:border-action peer-checked:bg-action peer-indeterminate:border-action peer-indeterminate:bg-action",
          "peer-focus-visible:[box-shadow:var(--ring-action)] peer-disabled:opacity-50",
          "[&>svg]:scale-50 [&>svg]:opacity-0 peer-checked:[&>svg.check]:scale-100 peer-checked:[&>svg.check]:opacity-100 peer-indeterminate:[&>svg.dash]:scale-100 peer-indeterminate:[&>svg.dash]:opacity-100",
        )}
      >
        <svg viewBox="0 0 16 16" className="check h-3 w-3 text-content-inverse transition-all duration-150" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 8.5l3 3 6-6.5" />
        </svg>
        <svg viewBox="0 0 16 16" className="dash absolute h-3 w-3 text-content-inverse transition-all duration-150" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
          <path d="M4 8h8" />
        </svg>
      </span>
    </span>
  );
});

export default Checkbox;
