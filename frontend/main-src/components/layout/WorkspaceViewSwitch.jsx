import { LayoutGrid, Table2 } from "lucide-react";

export default function WorkspaceViewSwitch({ value, onChange, label = "Display mode" }) {
  return (
    <div className="inline-flex items-center rounded-full border border-line bg-surface-muted/60 p-1" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange("cards")} aria-pressed={value === "cards"} className={`inline-flex h-8 items-center gap-2 rounded-full px-3 text-xs font-bold transition ${value === "cards" ? "bg-white text-content shadow-sm" : "text-content-muted hover:text-content"}`}><LayoutGrid size={14} />Cards</button>
      <button type="button" onClick={() => onChange("table")} aria-pressed={value === "table"} className={`inline-flex h-8 items-center gap-2 rounded-full px-3 text-xs font-bold transition ${value === "table" ? "bg-white text-content shadow-sm" : "text-content-muted hover:text-content"}`}><Table2 size={14} />Table</button>
    </div>
  );
}
