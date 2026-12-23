import { LayoutGrid, Rows3, Table2 } from "lucide-react";

export const VIEW_OPTIONS = [
  { value: "cards", label: "Cards", icon: LayoutGrid },
  { value: "list", label: "List", icon: Rows3 },
  { value: "table", label: "Table", icon: Table2 },
];

export const VIEW_VALUES = VIEW_OPTIONS.map((option) => option.value);

/** True for views rendered with RecordsCards (cards grid or single-column list). */
export const isCardLikeView = (view) => view === "cards" || view === "list";

/**
 * The one Cards | List | Table switch used on every page.
 * `views` can narrow the choices, but pages should normally show all three.
 */
export default function ViewSwitch({
  value,
  onChange,
  views = VIEW_VALUES,
  size = "md",
  label = "Choose layout",
  className = "",
}) {
  const options = VIEW_OPTIONS.filter((option) => views.includes(option.value));
  const height = size === "sm" ? "h-8 px-3" : "h-9 px-3.5";

  return (
    <div
      role="group"
      aria-label={label}
      className={`inline-flex border border-line rounded-full bg-surface-muted p-1 ${className}`}
    >
      {options.map(({ value: option, label: text, icon: Icon }) => {
        const active = option === value;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            onClick={() => onChange?.(option)}
            className={`inline-flex ${height} items-center justify-center gap-1.5 rounded-full text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
              active
                ? "bg-surface-white text-content shadow-sm "
                : "text-content-muted hover:text-content"
            }`}
          >
            <Icon size={14} aria-hidden="true" />
            {text}
          </button>
        );
      })}
    </div>
  );
}
