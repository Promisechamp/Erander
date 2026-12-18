import { ArrowLeft } from "lucide-react";
import { useWorkspace } from "@/workspaces/WorkspaceContext";
import { cn } from "./utils";

const WIDTH = {
  full: "max-w-[1440px]",
  wide: "max-w-[1280px]",
  content: "max-w-5xl",
  narrow: "max-w-3xl",
};

/**
 * The one page frame for every signed-in workspace (customer, erander and
 * business). The shell supplies navigation; this supplies width and rhythm.
 */
export default function WorkspacePage({ children, size = "wide", className, title }) {
  const { Shell } = useWorkspace();
  return (
    <Shell title={title}>
      <div className={cn("mx-auto w-full space-y-5 lg:space-y-6", WIDTH[size] || WIDTH.wide, className)}>
        {children}
      </div>
    </Shell>
  );
}

export function BackLink({ onClick, children, inverse = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-action",
        inverse ? "text-[var(--erander-inverse-70)] hover:text-content-inverse" : "text-content-muted hover:text-content"
      )}
    >
      <ArrowLeft size={14} aria-hidden="true" />
      {children}
    </button>
  );
}

/**
 * Title block shown at the top of every page.
 *   variant="hero"  brand band (list / landing pages)  — default
 *   variant="plain" quiet heading (dense working pages)
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  back,
  meta,
  stats,
  variant = "hero",
  className,
}) {
  if (variant === "plain") {
    return (
      <header className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
        <div className="min-w-0">
          {back ? <div className="mb-2">{back}</div> : null}
          {eyebrow ? <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-action-hover">{eyebrow}</p> : null}
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-content sm:text-[28px] sm:leading-9">{title}</h1>
          {description ? <p className="mt-1.5 max-w-2xl text-sm leading-6 text-content-muted">{description}</p> : null}
          {meta ? <div className="mt-3 flex flex-wrap items-center gap-2">{meta}</div> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2 sm:justify-end">{actions}</div> : null}
      </header>
    );
  }

  return (
    <header className={cn("ui-hero p-5 sm:p-7", className)}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {back ? <div className="mb-3">{typeof back === "function" ? back({ inverse: true }) : back}</div> : null}
          {eyebrow ? <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-action">{eyebrow}</p> : null}
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-content-inverse sm:text-[30px] sm:leading-10">{title}</h1>
          {description ? <p className="mt-1.5 max-w-2xl text-sm leading-6 text-[var(--erander-inverse-70)]">{description}</p> : null}
          {meta ? <div className="mt-3 flex flex-wrap items-center gap-2">{meta}</div> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2 sm:justify-end">{actions}</div> : null}
      </div>
      {stats ? <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">{stats}</div> : null}
    </header>
  );
}

/** Small translucent figure for the hero's `stats` slot. */
export function HeroStat({ label, value, hint }) {
  return (
    <div className="min-w-0 rounded-2xl border border-[var(--erander-inverse-16)] bg-[var(--erander-inverse-10)] px-4 py-3 backdrop-blur-sm">
      <p className="truncate text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--erander-inverse-70)]">{label}</p>
      <p className="mt-1 truncate text-xl font-extrabold tabular-nums text-content-inverse">{value}</p>
      {hint ? <p className="truncate text-[11px] text-[var(--erander-inverse-70)]">{hint}</p> : null}
    </div>
  );
}
