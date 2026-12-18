import { useEffect, useMemo, useRef, useState } from "react";
import { ClipboardList, Plus } from "lucide-react";

import ActionMenu from "@/components/ActionMenu";
import { BTN_GHOST, BTN_NAVY } from "@/components/data-table/recordsStyles";

// Data-table kit
import ErrandStats from "@/components/data-table/ErrandStats";
import RecordsTable from "@/components/data-table/RecordsTable";
import RecordsCards from "@/components/data-table/RecordsCards";
import RecordsToolbar, { DEFAULT_CARD_COLUMNS } from "@/components/data-table/RecordsToolbar";
import RecordsExport from "@/components/data-table/RecordsExport";
import RecordsPagination from "@/components/data-table/RecordsPagination";
import TextDialog from "@/components/data-table/TextDialog";
import { SkeletonCards, SkeletonRows } from "@/components/data-table/RecordsUi";
import useViewPrefs from "@/components/data-table/useViewPrefs";
import {
  ERRAND_COLUMNS,
  DEFAULT_CARD_FIELDS,
  ErrandCell,
  titleOf,
  statusOf,
  sortValue,
  searchText,
  toExportRow,
} from "@/components/data-table/errandRecords";
import {
  MAX_CARD_FIELDS,
  PAGE_SIZES,
  compareValues,
  humanize,
} from "@/components/data-table/recordsUtils";

function needsAction(row) {
  const status = statusOf(row);
  return (
    status === "awaiting_funding" ||
    status === "completion_submitted" ||
    (status === "open" && row.offers_enabled !== false && Number(row.pending_offers_count || 0) > 0)
  );
}

/**
 * Power-user view of the errands list: sortable columns, column picker, saved
 * view preferences, per-column filters, bulk selection and CSV/Excel export.
 * Used by every workspace; the page passes data and actions in.
 */
export default function ErrandsTableView({
  errands,
  loading,
  scope = "personal",
  getMenuItems,
  onOpen,
  onCreate,
  canCreate = true,
  onSwitchToCards,
  showViewSwitch = true,
}) {
  const searchRef = useRef(null);

  const prefs = useViewPrefs(scope, "errands");
  const { dense, hiddenColumns, cardFields: savedCardFields, cardColumns } = prefs;
  // The page-level Cards | List | Table switch owns the layout. This component
  // is only ever the Table, so it must not fall back to a saved "cards" view.
  const view = "table";


  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [columnFilters, setColumnFilters] = useState({});
  const [sortKey, setSortKey] = useState("");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [selectedIds, setSelectedIds] = useState([]);

  const [textDialog, setTextDialog] = useState(null);

  useEffect(() => {
    const timer = window.setTimeout(() => { setSearch(searchInput.trim().toLowerCase()); setPage(1); }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const onKey = (event) => {
      const tag = event.target?.tagName;
      if (event.key !== "/" || event.metaKey || event.ctrlKey || ["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* ------------------------- Filtering, sorting, paging ---------------------- */

  const statusOptions = useMemo(() => [...new Set(errands.map(statusOf))], [errands]);

  const filtered = useMemo(() => {
    const activeColumnFilters = Object.entries(columnFilters).filter(([, value]) => value);

    const rows = errands.filter((row) => {
      if (status && statusOf(row) !== status) return false;
      if (search && !searchText(row).includes(search)) return false;
      if (activeColumnFilters.length) {
        const plain = toExportRow(row);
        return activeColumnFilters.every(([column, value]) =>
          String(plain[column] ?? "").toLowerCase().includes(value.trim().toLowerCase())
        );
      }
      return true;
    });

    const dir = sortDir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      if (sortKey) return dir * compareValues(sortKey, sortValue(a, sortKey), sortValue(b, sortKey));
      const needsA = needsAction(a) ? 1 : 0;
      const needsB = needsAction(b) ? 1 : 0;
      if (needsA !== needsB) return needsB - needsA;
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });
  }, [errands, status, search, columnFilters, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const hasColumnFilters = Object.values(columnFilters).some(Boolean);
  const hasFilters = Boolean(search) || Boolean(status) || hasColumnFilters;

  const columns = useMemo(() => ERRAND_COLUMNS.filter((column) => !hiddenColumns.includes(column)), [hiddenColumns]);
  const cardFields = useMemo(
    () => (savedCardFields || DEFAULT_CARD_FIELDS).filter((field) => ERRAND_COLUMNS.includes(field)),
    [savedCardFields]
  );

  const selectedRows = useMemo(() => errands.filter((row) => selectedIds.includes(row.id)), [errands, selectedIds]);

  const allSelected = visible.length > 0 && visible.every((row) => selectedIds.includes(row.id));

  /* --------------------------------- Handlers -------------------------------- */

  function handleSort(column) {
    if (sortKey !== column) { setSortKey(column); setSortDir("asc"); }
    else if (sortDir === "asc") setSortDir("desc");
    else { setSortKey(""); setSortDir("desc"); }
    setPage(1);
  }

  function clearFilters() {
    setSearchInput(""); setSearch(""); setStatus(""); setColumnFilters({}); setPage(1);
  }

  function pickStatus(value) { setStatus(value); setPage(1); }

  function toggleRow(id) {
    setSelectedIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function toggleAll() {
    const ids = visible.map((row) => row.id);
    setSelectedIds((current) => (allSelected ? current.filter((id) => !ids.includes(id)) : [...new Set([...current, ...ids])]));
  }

  function toggleCardField(column) {
    const next = cardFields.includes(column)
      ? cardFields.filter((field) => field !== column)
      : cardFields.length >= MAX_CARD_FIELDS ? cardFields : [...cardFields, column];
    prefs.setCardFields(next);
  }

  function toggleColumn(column) {
    prefs.setHiddenColumns(hiddenColumns.includes(column) ? hiddenColumns.filter((item) => item !== column) : [...hiddenColumns, column]);
  }

  function resetView() {
    prefs.reset();
    setSortKey(""); setSortDir("desc"); setColumnFilters({});
  }

  const renderCell = (row, column) => <ErrandCell row={row} column={column} expandText={setTextDialog} />;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <RecordsExport
          selectedRows={selectedRows}
          columns={ERRAND_COLUMNS}
          toRow={toExportRow}
          section={scope}
          dataset="errands"
          noun="errands"
          disabled={loading}
        />
      </div>

    <ErrandStats
      rows={errands}
      visibleRows={filtered}
      loading={loading}
      status={status}
      hasFilters={hasFilters}
      onFilterStatus={pickStatus}
    />

    <section className="overflow-hidden rounded-2xl border border-line bg-surface-white" aria-labelledby="requests-title">
      <RecordsToolbar
        title={<span id="requests-title">Your requests</span>}
        subtitle={loading ? "Loading your errands" : `${filtered.length} of ${errands.length} errand${errands.length === 1 ? "" : "s"}${selectedIds.length ? ` · ${selectedIds.length} selected` : ""}`}
        searchInput={searchInput}
        onSearchInput={setSearchInput}
        searchRef={searchRef}
        searchPlaceholder="Search title, reference, item or location"
        statusLabel="All statuses"
        statusOptions={statusOptions}
        status={status}
        onStatus={pickStatus}
        search={search}
        hasFilters={hasFilters}
        onClearFilters={clearFilters}
        showViewSwitch={showViewSwitch}
        view={view}
        onView={(next) => { if (next === "cards") onSwitchToCards?.(); }}
        dense={dense}
        onDense={prefs.setDense}
        columns={ERRAND_COLUMNS}
        hiddenColumns={hiddenColumns}
        onToggleColumn={toggleColumn}
        onShowAllColumns={() => prefs.setHiddenColumns([])}
        cardFields={cardFields}
        onToggleCardField={toggleCardField}
        onResetCardFields={() => prefs.setCardFields(null)}
        sortKey={sortKey}
        sortDir={sortDir}
        onSort={handleSort}
        onClearSort={() => { setSortKey(""); setSortDir("desc"); }}
        onResetView={resetView}
        cardColumnsByBreakpoint={cardColumns || DEFAULT_CARD_COLUMNS}
        onCardColumnsByBreakpointChange={prefs.setCardColumns}
      />

      {loading ? (
        view === "cards" ? <SkeletonCards /> : <SkeletonRows />
      ) : !visible.length ? (
        <div className="px-6 py-16 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted text-content-muted"><ClipboardList size={20} /></span>
          <h3 className="mt-4 text-sm font-extrabold text-content">{hasFilters ? "No errands match" : "No errands yet"}</h3>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-content-muted">{hasFilters ? "Clear the search or pick a different status." : "Post your first request and eranders will send offers."}</p>
          {hasFilters
            ? <button type="button" onClick={clearFilters} className={`${BTN_GHOST} mt-4`}>Clear filters</button>
            : canCreate && <button type="button" onClick={onCreate} className={`${BTN_NAVY} mt-4`}><Plus size={14} aria-hidden="true" />Create errand</button>}
        </div>
      ) : view === "cards" ? (
        <RecordsCards
          rows={visible}
          fields={cardFields}
          section="errands"
          selectedIds={selectedIds}
          onToggleRow={toggleRow}
          onOpen={onOpen}
          cardColumnsByBreakpoint={cardColumns || DEFAULT_CARD_COLUMNS}
          renderCell={renderCell}
          getTitle={titleOf}
          getSubtitle={(row) => [row.reference_code, humanize(row.category || "other")].filter(Boolean).join(" · ")}
          getPerson={() => null}
          renderBadge={(row) => renderCell(row, "status")}
          renderActions={(row) => (
            <ActionMenu
              items={getMenuItems(row)}
              ariaLabel={`Actions for ${titleOf(row)}`}
              align="top-right"
              placement="top"
              menuWidth={250}
																		minHeight={180} maxHeight={360} 
            />
          )}
          openLabel="Open errand"
        />
      ) : (
        <RecordsTable
          rows={visible}
          columns={columns}
          section="errands"
          dense={dense}
          selectedIds={selectedIds}
          allSelected={allSelected}
          onToggleRow={toggleRow}
          onToggleAll={toggleAll}
          sortKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
          onOpen={onOpen}
          columnFilters={columnFilters}
          renderCell={renderCell}
          getRowTitleText={titleOf}
          renderRowEnd={(row) => (
            <ActionMenu
              items={getMenuItems(row)}
              ariaLabel={`Actions for ${titleOf(row)}`}
              align="top-right"
              placement="top"
              menuWidth={250}
																		minHeight={180} maxHeight={360} 
            />
          )}
          rowEndLabel="Actions"
        />
      )}

      {!loading && (
        <RecordsPagination
          page={currentPage}
          pageSize={pageSize}
          total={filtered.length}
          count={visible.length}
          noun="errands"
          emptyLabel="No errands"
          onPageChange={setPage}
          onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
        />
      )}
    </section>

      <TextDialog data={textDialog} onClose={() => setTextDialog(null)} />
    </div>
  );
}
