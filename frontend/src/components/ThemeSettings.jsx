import { useEffect, useState } from "react";
import { Check, ChevronDown, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";

const OPTIONS = [
  {
    value: "light",
    label: "Light",
    description: "Bright & crisp",
    icon: Sun,
  },
  {
    value: "dark",
    label: "Dark",
    description: "Low-light friendly",
    icon: Moon,
  },
  {
    value: "system",
    label: "System default",
    description: "Sync with device",
    icon: Monitor,
  },
];

/**
 * Miniature swatch preview for dropdown menu items.
 */
function ThemeSwatch({ value, active }) {
  return (
    <span
      aria-hidden="true"
      className={`relative flex h-9 w-9 shrink-0 overflow-hidden rounded-lg border transition-all duration-200 ${
        active
          ? "border-action ring-2 ring-action/20"
          : "border-line/80 group-hover:border-action/40"
      }`}
    >
      {value === "light" && (
        <span className="flex h-full w-full flex-col justify-between bg-[#f8fafc] p-1.5">
          <span className="h-1 w-3 rounded-full bg-[#cbd5e1]" />
          <span className="h-3 w-full rounded-[3px] border border-[#e2e8f0] bg-white shadow-2xs" />
        </span>
      )}

      {value === "dark" && (
        <span className="flex h-full w-full flex-col justify-between bg-[#0f172a] p-1.5">
          <span className="h-1 w-3 rounded-full bg-[#475569]" />
          <span className="h-3 w-full rounded-[3px] border border-[#334155] bg-[#1e293b]" />
        </span>
      )}

      {value === "system" && (
        <span className="relative h-full w-full">
          <span className="absolute inset-0 bg-[#f8fafc]" />
          <span
            className="absolute inset-0 bg-[#0f172a]"
            style={{ clipPath: "polygon(55% 0, 100% 0, 100% 100%, 45% 100%)" }}
          />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full border border-line/60 bg-surface-white/90 text-content shadow-2xs">
              <Monitor size={10} strokeWidth={2.5} />
            </span>
          </span>
        </span>
      )}
    </span>
  );
}

function ThemeDropdown({ compact = false }) {
  const { preference, resolved, setPreference } = useTheme();
  const [open, setOpen] = useState(false);

  const selected =
    OPTIONS.find((option) => option.value === preference) || OPTIONS[2];
  const SelectedIcon = selected.icon;

  // Close on Escape key for better accessibility
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  return (
    <div className={`relative ${compact ? "inline-block" : "w-auto"}`}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Change appearance"
        onClick={() => setOpen((previous) => !previous)}
        className={`inline-flex items-center justify-center gap-2.5 rounded-xl border px-3 py-2 text-sm font-semibold text-content transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-action ${
          open
            ? "border-action bg-surface-white shadow-sm ring-2 ring-action/15"
            : "border-line bg-surface-muted/70 hover:border-action/60 hover:bg-surface-white"
        }`}
      >
        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-action-soft text-action">
          <SelectedIcon size={13} strokeWidth={2.5} aria-hidden="true" />
        </span>

        <span>{compact ? "Theme" : selected.label}</span>

        <ChevronDown
          size={15}
          className={`shrink-0 text-content-muted transition-transform duration-200 ${
            open ? "rotate-180 text-action" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {/* Backdrop for outside click */}
      {open && (
        <button
          type="button"
          aria-label="Close appearance menu"
          tabIndex={-1}
          className="fixed inset-0 z-40 cursor-default"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Animated Dropdown Panel */}
      <div
        role="menu"
        aria-label="Appearance options"
        aria-hidden={!open}
        className={`absolute right-0 top-full z-50 mt-2 w-60 origin-top-right overflow-hidden rounded-2xl border border-line bg-surface-white p-1.5 shadow-erander-pop ring-1 ring-black/5 transition-all duration-200 ease-out ${
          open
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
            : "pointer-events-none -translate-y-1.5 scale-95 opacity-0"
        }`}
      >
        <div className="px-2.5 pt-1.5 pb-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-content-muted">
            Theme
          </span>
        </div>

        <div className="space-y-0.5">
          {OPTIONS.map(({ value, label, description }) => {
            const active = preference === value;

            return (
              <button
                key={value}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                tabIndex={open ? 0 : -1}
                onClick={() => {
                  setPreference(value);
                  setOpen(false);
                }}
                className={`group flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-action ${
                  active
                    ? "bg-action-soft/60 text-content"
                    : "text-content-muted hover:bg-surface-muted hover:text-content"
                }`}
              >
                <ThemeSwatch value={value} active={active} />

                <span className="min-w-0 flex-1">
                  <span
                    className={`block text-sm leading-tight ${
                      active ? "font-bold text-content" : "font-semibold"
                    }`}
                  >
                    {label}
                  </span>
                  {!compact && (
                    <span className="mt-0.5 block truncate text-[11px] text-content-muted">
                      {description}
                    </span>
                  )}
                </span>

                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-all duration-200 ${
                    active
                      ? "scale-100 bg-action text-[var(--erander-action-foreground)] opacity-100"
                      : "scale-75 opacity-0"
                  }`}
                >
                  <Check size={12} strokeWidth={3} aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>

        {/* Footer status inside dropdown */}
        <div className="mt-1.5 flex items-center justify-between border-t border-line px-2.5 pt-2 pb-1 text-[11px] text-content-muted">
          <span>Active now</span>
          <span className="inline-flex items-center gap-1.5 font-semibold capitalize text-content">
            <span className="h-1.5 w-1.5 rounded-full bg-action" />
            {resolved}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Main appearance settings component.
 * Used on account settings pages.
 */
export default function ThemeSettings({ className = "" }) {
  const { preference, resolved } = useTheme();

  return (
    <section
      className={`rounded-2xl border border-line bg-surface-white p-4 shadow-2xs sm:p-5 ${className}`}
    >
      <div className="fle items-center justify-between gap-4">
						   <h3 className="mb-2 text-sm font-bold tracking-tight text-content">
           Appearance
         </h3>
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-action/15 bg-action-soft text-action">
            {preference === "dark" ? (
              <Moon size={20} strokeWidth={2} />
            ) : preference === "light" ? (
              <Sun size={20} strokeWidth={2} />
            ) : (
              <Monitor size={20} strokeWidth={2} />
            )}
          </div>

          <div className="min-w-0 ms-auto">
												<div className="shrink-0">
              <ThemeDropdown />
            </div>
          </div>
        </div>


								    <p className="mt-2.5 text-xs text-content-muted">
              Customize your workspace theme.
              {preference === "system" && (
                <>
                  {" "}
                  Currently{" "}
                  <span className="font-semibold capitalize text-content">
                    {resolved}
                  </span>
                  .
                </>
              )}
            </p>
      </div>
    </section>
  );
}

/**
 * Inline three-way theme switch with sliding pill for headers and menus.
 */
export function ThemeSwitch() {
  const { preference, setPreference } = useTheme();
  const activeIndex = Math.max(
    0,
    OPTIONS.findIndex((o) => o.value === preference)
  );

  return (
    <div
      role="radiogroup"
      aria-label="Theme preference"
      className="relative inline-grid grid-cols-3 items-center rounded-full border border-line bg-surface-muted p-1"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-1 top-1 h-8 w-8 rounded-full bg-action shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
        style={{
          transform: `translateX(${activeIndex * 100}%)`,
        }}
      />

      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const active = preference === value;

        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => setPreference(value)}
            className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-action ${
              active
                ? "text-[var(--erander-action-foreground)]"
                : "text-content-muted hover:text-content"
            }`}
          >
            <Icon size={15} strokeWidth={2.25} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
