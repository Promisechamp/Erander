import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Inbox } from "lucide-react";
import ViewSwitch from "@/components/data-table/ViewSwitch";
import RecordsPagination from "@/components/data-table/RecordsPagination";
import { PAGE_SIZES, compareValues } from "@/components/data-table/recordsUtils";
import { Card, EmptyState, SearchInput, Skeleton } from "@/components/ui";
import { cn } from "@/components/ui/utils";


const VIEW_KEY = "erander.business.records.view:";

function readView(storageKey, fallback) {
  try {
    const saved = window.localStorage.getItem(`${VIEW_KEY}${storageKey}`);
    return saved === "table" || saved === "cards" || saved === "list" ? saved : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Searchable, sortable, paged list that can show rows as cards or as a table.
 * Replaces WorkspaceRecordView for the business pages.
 *
 * columns: [{ key, label, render?(row), sortValue?(row), sortable?, align?, sticky?: "right", className?, hideClass? }]
 * Provide `renderCard(row)` to enable the card view; otherwise the table is used.
 */
export default function RecordCollection({
  storageKey,
  rows = [],
  columns = [],
  renderCard,
  getRowId = (row, index) => row?.id ?? row?.erand_id ?? row?.erander_id ?? index,
  getSearchText,
  searchPlaceholder = "Search",
  title,
  subtitle,
  toolbar = null,
  filters = null,
  loading = false,
  emptyIcon = Inbox,
  emptyTitle = "Nothing to show yet",
  emptyDescription = "Records will appear here when they are available.",
  emptyAction = null,
  onRowClick,
  pageSize: initialPageSize = 10,
  noun = "records",
  initialView = "cards",
  cardsClassName = "grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3",
  className,
}) {
  const canCards = typeof renderCard === "function";
  const [savedView, setViewState] = useState(() => (canCards ? readView(storageKey, initialView) : "table"));
  const [compactView, setCompactView] = useState("cards");
  const [isDesktop, setIsDesktop] = useState(true);
  const view = isDesktop ? savedView : compactView;
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const pageSizes = useMemo(() => [...new Set([initialPageSize, ...PAGE_SIZES])].sort((a, b) => a - b), [initialPageSize]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  const setView = (next) => {
    if (!isDesktop) { setCompactView(next); return; }
    setViewState(next);
    try { window.localStorage.setItem(`${VIEW_KEY}${storageKey}`, next); } catch { /* storage unavailable */ }
  };

  useEffect(() => { setPage(1); }, [query, rows.length]);

  const searched = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) => {
      const text = getSearchText ? getSearchText(row) : Object.values(row || {}).join(" ");
      return String(text ?? "").toLowerCase().includes(needle);
    });
  }, [rows, query, getSearchText]);

  const sorted = useMemo(() => {
    if (!sort) return searched;
    const column = columns.find((item) => item.key === sort.key);
    if (!column) return searched;
    const read = column.sortValue || ((row) => row?.[column.key]);
    const direction = sort.dir === "asc" ? 1 : -1;
    return [...searched].sort((a, b) => direction * compareValues(column.key, read(a), read(b)));
  }, [searched, sort, columns]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, pages);
  const visible = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  function toggleSort(key) {
    setSort((current) => {
      if (!current || current.key !== key) return { key, dir: "asc" };
      if (current.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  }

  const showCards = canCards && (view === "cards" || view === "list");
  const showAutoCards = !canCards && !isDesktop;

  return (
    <Card as="section" className={cn("overflow-hidden", !isDesktop && "!overflow-visible !border-0 !bg-transparent !shadow-none", className)}>
      <div className={cn("space-y-3", isDesktop ? "border-b border-line-soft p-5" : "pb-3")}>
        {title || subtitle ? (
          <div className="min-w-0">
            {title ? <h2 className="truncate text-[15px] font-extrabold tracking-tight text-content">{title}</h2> : null}
            {subtitle ? <p className="mt-0.5 text-xs text-content-muted">{subtitle}</p> : null}
          </div>
        ) : null}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput value={query} onChange={setQuery} placeholder={searchPlaceholder} className="sm:w-80" />
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            {toolbar}
            {canCards ? <ViewSwitch value={view} onChange={setView} /> : null}
          </div>
        </div>
        {filters}
      </div>

      {loading ? (
        <div role="status" aria-live="polite" className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-3">
          <span className="sr-only">Loading</span>
          {[0, 1, 2].map((item) => <Skeleton key={item} className="h-32" />)}
        </div>
      ) : sorted.length === 0 ? (
        <EmptyState
          icon={emptyIcon}
          title={query ? "No matching records" : emptyTitle}
          description={query ? "Try a different search term." : emptyDescription}
          action={query ? null : emptyAction}
        />
      ) : showCards ? (
        <ul className={view === "list" ? "grid grid-cols-1 gap-3 p-4" : isDesktop ? cardsClassName : "grid grid-cols-1 gap-3 md:grid-cols-2"}>
          {visible.map((row, index) => (
            <li key={getRowId(row, index)} className="min-w-0">{renderCard(row)}</li>
          ))}
        </ul>
      ) : showAutoCards ? (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {visible.map((row, index) => (
            <li key={getRowId(row, index)} onClick={onRowClick ? () => onRowClick(row) : undefined} className="min-w-0 rounded-3xl border border-line bg-surface-white p-4 shadow-sm">
              <dl className="space-y-2.5">
                {columns.map((column) => (
                  <div key={column.key} className="flex items-start justify-between gap-4 text-xs">
                    {column.label ? <dt className="shrink-0 text-content-muted">{column.label}</dt> : null}
                    <dd className="ml-auto min-w-0 break-words text-right font-semibold text-content">{column.render ? column.render(row) : (row?.[column.key] ?? "—")}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      ) : (
        <div className={cn("max-h-[70vh] overflow-auto", !isDesktop && "rounded-3xl border border-line bg-surface-white")}>
          <table className="w-full min-w-max border-separate border-spacing-0 text-left">
            <thead>
              <tr>
                {columns.map((column) => {
                  const sortable = column.sortable !== false;
                  const active = sort?.key === column.key;
                  const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
                  return (
                    <th
                      key={column.key}
                      scope="col"
                      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
                      className={cn("sticky top-0 z-10 whitespace-nowrap border-b border-line bg-surface-muted px-4 py-3", column.align === "right" && "text-right", column.sticky === "right" && "right-0 z-20 border-l border-l-line-soft", column.hideClass)}
                    >
                      {sortable ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(column.key)}
                          className={cn(
                            "inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider transition focus:outline-none focus-visible:ring-2 focus-visible:ring-action",
                            active ? "text-brand" : "text-content-muted hover:text-content"
                          )}
                        >
                          {column.label}
                          <Icon size={12} aria-hidden="true" />
                        </button>
                      ) : (
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-content-muted">{column.label}</span>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {visible.map((row, index) => (
                <tr
                  key={getRowId(row, index)}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={onRowClick ? (event) => { if (event.key === "Enter") onRowClick(row); } : undefined}
                  className={cn("group align-middle transition hover:bg-surface-muted", onRowClick && "cursor-pointer")}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={cn("max-w-[320px] border-b border-line-soft px-4 py-3.5 text-[13px] text-content", column.align === "right" && "text-right tabular-nums", column.sticky === "right" && "sticky right-0 z-[1] border-l border-l-line-soft bg-surface-white group-hover:bg-surface-muted", column.hideClass, column.className)}
                    >
                      {column.render ? column.render(row) : (row?.[column.key] ?? "—")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && sorted.length > 0 ? (
        <div className={isDesktop ? undefined : "mt-3 overflow-hidden rounded-3xl border border-line bg-surface-white"}>
        <RecordsPagination
          page={currentPage}
          pageSize={pageSize}
          total={sorted.length}
          count={visible.length}
          noun={noun}
          pageSizes={pageSizes}
          onPageChange={setPage}
          onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
        />
        </div>
      ) : null}
    </Card>
  );
}