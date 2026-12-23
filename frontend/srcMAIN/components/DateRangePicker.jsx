import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";

/**
 * Date range picker. Values are ISO strings ("YYYY-MM-DD", "" when empty).
 * Click a start day, then an end day; the range is applied on the second click.
 * Two months are shown on wide screens, one on phones.
 */

const pad = (n) => String(n).padStart(2, "0");
const toIso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return null;
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const monthStart = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1);

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const monthTitle = (d) => d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
const shortLabel = (value) => {
  const d = fromIso(value);
  return d ? d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
};

/** Weeks start on Monday. Returns 6 rows x 7 cells, with null for padding days. */
function buildMonth(first) {
  const offset = (first.getDay() + 6) % 7;
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: 42 }, (_, i) => {
    const day = i - offset + 1;
    return day >= 1 && day <= days ? new Date(first.getFullYear(), first.getMonth(), day) : null;
  });
  return cells;
}

function Month({ first, start, end, hover, today, onPick, onHover, showPrev, showNext, onPrev, onNext }) {
  const cells = useMemo(() => buildMonth(first), [first]);
  const previewEnd = !end && start && hover ? hover : end;
  const [lo, hi] = start && previewEnd && previewEnd < start ? [previewEnd, start] : [start, previewEnd];

  return (
    <div className="w-[17.5rem] shrink-0">
      <div className="mb-2 flex h-9 items-center justify-between">
        {showPrev ? (
          <button type="button" onClick={onPrev} aria-label="Previous month" className="flex h-8 w-8 items-center justify-center rounded-lg text-content-muted hover:bg-surface-muted hover:text-content">
            <ChevronLeft size={16} />
          </button>
        ) : (
          <span className="h-8 w-8" />
        )}
        <p className="text-sm font-extrabold text-content">{monthTitle(first)}</p>
        {showNext ? (
          <button type="button" onClick={onNext} aria-label="Next month" className="flex h-8 w-8 items-center justify-center rounded-lg text-content-muted hover:bg-surface-muted hover:text-content">
            <ChevronRight size={16} />
          </button>
        ) : (
          <span className="h-8 w-8" />
        )}
      </div>

      <div className="grid grid-cols-7 text-center text-[11px] font-bold text-content-subtle">
        {WEEKDAYS.map((d) => (
          <span key={d} className="py-1.5">{d}</span>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {cells.map((date, i) => {
          if (!date) return <span key={i} className="h-9" />;

          const iso = toIso(date);
          const isStart = start && iso === toIso(lo || start);
          const isEnd = hi && iso === toIso(hi);
          const inRange = lo && hi && date > lo && date < hi;
          const isToday = iso === toIso(today);
          const edge = isStart || isEnd;
          const single = lo && hi && toIso(lo) === toIso(hi);

          return (
            <div
              key={i}
              className={`relative h-9 ${inRange ? "bg-action-soft" : ""} ${
                !single && isStart && hi ? "rounded-l-full bg-action-soft" : ""
              } ${!single && isEnd && lo ? "rounded-r-full bg-action-soft" : ""}`}
            >
              <button
                type="button"
                onClick={() => onPick(iso)}
                onMouseEnter={() => onHover(iso)}
                onFocus={() => onHover(iso)}
                aria-label={date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                aria-pressed={Boolean(edge)}
                className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                  edge ? "theme-switch-active" : "text-content hover:bg-surface-muted"
                } ${isToday && !edge ? "ring-1 ring-inset ring-line-strong" : ""}`}
              >
                {date.getDate()}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function DateRangePicker({
  from = "",
  to = "",
  onChange,
  placeholder = "All time",
  disabled = false,
  className = "",
}) {
  const id = useId();
  const triggerRef = useRef(null);
  const panelRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const [view, setView] = useState(() => monthStart(fromIso(from) || new Date()));
  const [draftStart, setDraftStart] = useState(null);
  const [hover, setHover] = useState(null);
  const today = useMemo(() => new Date(), []);

  const start = draftStart ? fromIso(draftStart) : fromIso(from);
  const end = draftStart ? null : fromIso(to);
  const hoverDate = hover ? fromIso(hover) : null;

  const close = useCallback(() => {
    setOpen(false);
    setDraftStart(null);
    setHover(null);
  }, []);

  const place = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const wide = window.innerWidth >= 768;
    const width = Math.min(wide ? 2 * 280 + 56 : 280 + 32, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    const below = window.innerHeight - rect.bottom;
    const openAbove = below < 380 && rect.top > below;
    setPosition({
      left,
      width,
      ...(openAbove ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
    });
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    place();

    const outside = (event) => {
      if (triggerRef.current?.contains(event.target) || panelRef.current?.contains(event.target)) return;
      close();
    };
    const key = (event) => {
      if (event.key === "Escape") {
        close();
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, place, close]);

  const toggle = () => {
    if (disabled) return;
    if (open) return close();
    setView(monthStart(fromIso(from) || new Date()));
    setOpen(true);
  };

  const pick = (iso) => {
    if (!draftStart) {
      setDraftStart(iso);
      return;
    }
    const [a, b] = iso < draftStart ? [iso, draftStart] : [draftStart, iso];
    onChange?.({ from: a, to: b });
    close();
    triggerRef.current?.focus();
  };

  const label = from || to ? `${shortLabel(from) || "Start"} – ${shortLabel(to) || "Today"}` : "";

  const panel =
    open && position
      ? createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Choose a date range"
            className="fixed z-[1000] rounded-2xl border border-line bg-surface-white p-4 text-content shadow-[0_16px_48px_rgba(20,33,61,0.16)]"
            style={{ left: position.left, width: position.width, top: position.top, bottom: position.bottom }}
            onMouseLeave={() => setHover(null)}
          >
            <div className="flex gap-6 overflow-x-auto">
              <Month
                first={view}
                start={start}
                end={end}
                hover={hoverDate}
                today={today}
                onPick={pick}
                onHover={setHover}
                showPrev
                showNext={false}
                onPrev={() => setView((v) => addMonths(v, -1))}
              />
              <div className="hidden md:block">
                <Month
                  first={addMonths(view, 1)}
                  start={start}
                  end={end}
                  hover={hoverDate}
                  today={today}
                  onPick={pick}
                  onHover={setHover}
                  showPrev={false}
                  showNext
                  onNext={() => setView((v) => addMonths(v, 1))}
                />
              </div>
            </div>

            {/* Phones show one month, so the single month needs its own "next" arrow. */}
            <div className="mt-2 flex justify-end md:hidden">
              <button type="button" onClick={() => setView((v) => addMonths(v, 1))} className="flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-bold text-content-muted hover:bg-surface-muted">
                Next month <ChevronRight size={14} />
              </button>
            </div>

            <div className="mt-3 flex items-center justify-between gap-3 border-t border-line-soft pt-3">
              <p className="text-xs font-semibold text-content-muted">
                {draftStart ? `Start: ${shortLabel(draftStart)}. Now pick an end date.` : "Pick a start date, then an end date."}
              </p>
              <button
                type="button"
                onClick={() => {
                  onChange?.({ from: "", to: "" });
                  close();
                }}
                className="shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-brand hover:bg-surface-muted"
              >
                Clear
              </button>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className={className}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggle}
        className={`group flex min-h-[48px] w-full items-center gap-2.5 rounded-xl border bg-surface-white pl-3.5 pr-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-pale disabled:cursor-not-allowed disabled:opacity-50 ${
          open ? "border-brand-green ring-2 ring-brand-pale" : "border-line hover:border-brand-green"
        }`}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-pale text-brand-navy">
          <CalendarDays size={15} aria-hidden="true" />
        </span>
        <span className={`min-w-0 flex-1 truncate text-sm ${label ? "font-bold text-content" : "font-medium text-content-subtle"}`}>
          {label || placeholder}
        </span>
        {label && !disabled && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear dates"
            onClick={(event) => {
              event.stopPropagation();
              onChange?.({ from: "", to: "" });
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.stopPropagation();
                onChange?.({ from: "", to: "" });
              }
            }}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-content-muted hover:bg-brand-pale hover:text-brand-navy"
          >
            <X size={14} />
          </span>
        )}
        <ChevronDown size={17} aria-hidden="true" className={`shrink-0 text-content-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {panel}
    </div>
  );
}