import { useMemo, useState } from "react";
import { LayoutGrid, Search, Table2, X } from "lucide-react";

const VIEW_KEY_PREFIX = "erander.workspace.records.view:";

function readView(storageKey, initialView) {
  try {
    const value = window.localStorage.getItem(`${VIEW_KEY_PREFIX}${storageKey}`);
    return value === "table" || value === "cards" ? value : initialView;
  } catch {
    return initialView;
  }
}

function formatCell(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default function WorkspaceRecordView({
  storageKey,
  rows = [],
  columns = [],
  renderCard,
  getSearchText,
  searchPlaceholder = "Search records",
  emptyTitle = "Nothing to show yet",
  emptyDescription = "Records will appear here when they are available.",
  initialView = "cards",
  loading = false,
  toolbarActions = null,
  className = "",
}) {
  const [view, setView] = useState(() => readView(storageKey, initialView));
  const [query, setQuery] = useState("");

  function changeView(next) {
    setView(next);
    try {
      window.localStorage.setItem(`${VIEW_KEY_PREFIX}${storageKey}`, next);
    } catch {
      // The selected view remains active for this session.
    }
  }

  const filteredRows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) => {
      const value = getSearchText ? getSearchText(row) : Object.values(row || {}).join(" ");
      return String(value || "").toLowerCase().includes(needle);
    });
  }, [rows, query, getSearchText]);

  return (
    <section className={`overflow-hidden rounded-2xl border border-line bg-surface-white shadow-sm ${className}`}>
      <div className="flex flex-col gap-3 border-b border-line-soft p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <label className="relative block min-w-0 flex-1 sm:max-w-md">
          <span className="sr-only">{searchPlaceholder}</span>
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-content-subtle" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={searchPlaceholder} className="h-10 w-full rounded-full border border-line bg-surface-white pl-10 pr-10 text-sm text-content outline-none transition placeholder:text-content-subtle focus:border-brand focus:ring-2 focus:ring-brand-pale" />
          {query ? <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-content-subtle hover:text-content"><X size={15} /></button> : null}
        </label>
        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          {toolbarActions}
          <div className="inline-flex items-center rounded-full border border-line bg-surface-muted/60 p-1" role="group" aria-label="Record display mode">
            <button type="button" onClick={() => changeView("cards")} aria-pressed={view === "cards"} className={`inline-flex h-8 items-center gap-2 rounded-full px-3 text-xs font-bold transition ${view === "cards" ? "bg-white text-content shadow-sm" : "text-content-muted hover:text-content"}`}><LayoutGrid size={14} />Cards</button>
            <button type="button" onClick={() => changeView("table")} aria-pressed={view === "table"} className={`inline-flex h-8 items-center gap-2 rounded-full px-3 text-xs font-bold transition ${view === "table" ? "bg-white text-content shadow-sm" : "text-content-muted hover:text-content"}`}><Table2 size={14} />Table</button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-3"><div className="h-32 animate-pulse rounded-xl bg-surface-muted" /><div className="h-32 animate-pulse rounded-xl bg-surface-muted" /><div className="h-32 animate-pulse rounded-xl bg-surface-muted" /></div>
      ) : filteredRows.length === 0 ? (
        <div className="px-5 py-14 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted text-content-muted"><LayoutGrid size={20} /></div><h3 className="mt-4 text-sm font-extrabold text-content">{query ? "No matching records" : emptyTitle}</h3><p className="mx-auto mt-1 max-w-md text-xs leading-5 text-content-muted">{query ? "Try a different search term." : emptyDescription}</p></div>
      ) : view === "cards" ? (
        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3 sm:p-5">{filteredRows.map((row, index) => <div key={row.id || row.erand_id || row.erander_id || index} className="min-w-0">{renderCard ? renderCard(row) : <article className="rounded-2xl border border-line p-4">{columns.slice(0, 4).map((column) => <div key={column.key} className="mb-3 last:mb-0"><p className="text-[10px] font-bold uppercase tracking-wide text-content-muted">{column.label}</p><p className="mt-1 break-words text-sm font-semibold text-content">{column.render ? column.render(row) : formatCell(row[column.key])}</p></div>)}</article>}</div>)}</div>
      ) : (
        <div className="w-full overflow-x-auto">
          <table className="min-w-full border-collapse text-left">
            <thead className="bg-surface-muted/60"><tr>{columns.map((column) => <th key={column.key} className="whitespace-nowrap px-4 py-3 text-[10px] font-extrabold uppercase tracking-wide text-content-muted">{column.label}</th>)}</tr></thead>
            <tbody className="divide-y divide-line-soft">{filteredRows.map((row, index) => <tr key={row.id || row.erand_id || row.erander_id || index} className="transition hover:bg-surface-muted/40">{columns.map((column) => <td key={column.key} className="max-w-[360px] px-4 py-3 text-xs text-content">{column.render ? column.render(row) : <span className="break-words">{formatCell(row[column.key])}</span>}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
      <div className="flex items-center justify-between border-t border-line-soft px-4 py-3 text-[11px] text-content-muted sm:px-5"><span>{filteredRows.length} {filteredRows.length === 1 ? "record" : "records"}</span><span>{view === "cards" ? "Card view" : "Table view"}</span></div>
    </section>
  );
}
