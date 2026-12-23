import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	AlertCircle,
	ArrowDownToLine,
	ChevronLeft,
	ChevronRight,
	Copy,
	FileJson,
	FileSpreadsheet,
	FileText,
	Filter,
	LoaderCircle,
	RefreshCw,
} from "lucide-react";
import { toast } from "sonner";

import Select from "@/components/Select";
import { listAdminSupportTickets } from "@/services/support/supportApi";
import UserProfileModal from "../users/UserProfileModal";
import RecordsCards from "@/components/data-table/RecordsCards";
import {
	LastUpdated,
	Popover,
	SkeletonCards,
	SkeletonRows,
	StatCard,
} from "@/components/data-table/RecordsUi";
import RecordsTable from "@/components/data-table/RecordsTable";
import RecordsToolbar from "@/components/data-table/RecordsToolbar";
import TextDialog from "@/components/data-table/TextDialog";
import { BTN_GHOST, BTN_NAVY } from "@/components/data-table/recordsStyles";
import useEntityDetails from "../shared/records/useEntityDetails";
import useAdminRecordTableState from "../shared/records/hooks/useAdminRecordTableState";
import useResponsiveCardColumns from "../shared/records/hooks/useResponsiveCardColumns";
import useViewPrefs from "@/components/data-table/useViewPrefs";
import {
	MAX_CARD_FIELDS,
	PAGE_SIZES,
	copyText,
	exportRows,
	humanize,
} from "@/components/data-table/recordsUtils";
import { TicketCell, EmptyState, StatusBadge, PriorityBadge } from "./SupportTicketPresentation";
import AdminSupportTicketDetails from "./AdminSupportTicketDetails";
import {
	extractPagination,
	extractTickets,
	formatDate,
	getCategoryLabel,
	getErrorMessage,
	getPriorityLabel,
	getStatusLabel,
	getUserName,
} from "./adminSupportUtils";

/* -------------------------------------------------------------------------- */
/*                                  CONSTANTS                                 */
/* -------------------------------------------------------------------------- */

const STATUS_VALUES = [
	"open",
	"in_progress",
	"awaiting_user",
	"resolved",
	"closed",
];

const PRIORITY_OPTIONS = [
	{ label: "All priorities", value: "" },
	{ label: "Low", value: "low" },
	{ label: "Normal", value: "normal" },
	{ label: "High", value: "high" },
	{ label: "Urgent", value: "urgent" },
];

const TYPE_OPTIONS = [
	{ label: "All ticket types", value: "" },
	{ label: "General support", value: "support" },
	{ label: "Errand issue", value: "issue" },
];

const ALL_COLUMNS = [
	"ticket",
	"customer",
	"category",
	"ticket_type",
	"status",
	"priority",
	"updated_at",
	"created_at",
	"errand_id",
	"id",
];

const DEFAULT_CARD_FIELDS = [
	"customer",
	"category",
	"status",
	"priority",
	"updated_at",
];

const EXPORT_COLUMNS = [
	"id",
	"ticket_number",
	"subject",
	"description",
	"user_id",
	"customer_name",
	"customer_email",
	"customer_phone",
	"category",
	"ticket_type",
	"status",
	"priority",
	"errand_id",
	"created_at",
	"updated_at",
];

/* -------------------------------------------------------------------------- */
/*                                TICKET HELPERS                              */
/* -------------------------------------------------------------------------- */

function getCustomer(ticket) {
	return ticket?.user ?? ticket?.profile ?? ticket?.customer ?? null;
}

function getColumnValue(ticket, column) {
	const customer = getCustomer(ticket);

	switch (column) {
		case "ticket":
	return [
		ticket.ticket_number,
		ticket.subject,
		ticket.description,
		ticket.id,
	]
		.filter(Boolean)
		.join(" ");
		case "customer":
			return [
				getUserName(customer),
				customer?.email,
				customer?.phone,
				ticket.user_id,
			]
				.filter(Boolean)
				.join(" ");

		case "category":
			return getCategoryLabel(ticket.category);

		case "ticket_type":
			return ticket.ticket_type === "issue"
				? "Errand issue"
				: "General support";

		case "status":
			return getStatusLabel(ticket.status);

		case "priority":
			return getPriorityLabel(ticket.priority);

		case "updated_at":
			return formatDate(ticket.updated_at ?? ticket.created_at, true);

		case "created_at":
			return formatDate(ticket.created_at, true);

		case "errand_id":
			return ticket.errand_id ?? ticket.related_erand_id ?? "";

		case "id":
			return ticket.id ?? "";

		default:
			return ticket?.[column] ?? "";
	}
}

/* -------------------------------------------------------------------------- */
/*                             SUPPORT TABLE CELL                             */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/*                              MAIN SUPPORT PAGE                             */
/* -------------------------------------------------------------------------- */

export default function AdminSupportTickets() {
	const [tickets, setTickets] = useState([]);

	const [searchInput, setSearchInput] = useState("");
	const [search, setSearch] = useState("");

	const [status, setStatus] = useState("");
	const [priority, setPriority] = useState("");
	const [ticketType, setTicketType] = useState("");


	const [page, setPage] = useState(1);
	const [pageSize, setPageSize] = useState(20);

	const [pagination, setPagination] = useState({
		page: 1,
		pageSize: 20,
		total: 0,
		totalPages: 1,
	});

	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [error, setError] = useState("");

	const [selectedTicketId, setSelectedTicketId] = useState(null);

	const [lastUpdated, setLastUpdated] = useState(null);
	const [textDialog, setTextDialog] = useState(null);

	const entities = useEntityDetails();
	const prefs = useViewPrefs("support", "tickets");
	const searchRef = useRef(null);
	const tableState = useAdminRecordTableState(tickets, getColumnValue);
	const {
		columnFilters, setColumnFilters, sortedRows, selectedIds,
		setSelectedIds, selectedRows, allSelected, sortKey, sortDir,
		toggleSort, toggleRow, toggleAll,
	} = tableState;

	const cardColumnsStorageKey = "erander-admin-card-columns:support:tickets";
	const { columns: cardColumnsByBreakpoint, updateColumns: updateCardColumnsByBreakpoint } =
		useResponsiveCardColumns(cardColumnsStorageKey);

	/* ------------------------------- Search debounce ------------------------------- */

	useEffect(() => {
		const timer = window.setTimeout(() => {
			setSearch(searchInput.trim());
		}, 250);

		return () => window.clearTimeout(timer);
	}, [searchInput]);

	/* -------------------------------- Load tickets -------------------------------- */

	const loadTickets = useCallback(
		async ({ silent = false } = {}) => {
			if (silent) setRefreshing(true);
			else setLoading(true);

			setError("");

			try {
				const response = await listAdminSupportTickets({
					search,
					status,
					priority,
					ticket_type: ticketType,
					page,
					limit: pageSize,
				});

				setTickets(extractTickets(response));
				setPagination(extractPagination(response));
				setLastUpdated(new Date());
			} catch (requestError) {
				const message = getErrorMessage(
					requestError,
					"Unable to load support tickets.",
				);

				setError(message);

				if (silent) toast.error(message);
			} finally {
				setLoading(false);
				setRefreshing(false);
			}
		},
		[search, status, priority, ticketType, page, pageSize],
	);

	useEffect(() => {
		loadTickets();
	}, [loadTickets]);

	/* Reset page and selection when filters change */

	useEffect(() => {
		setPage(1);
		setSelectedIds([]);
	}, [search, status, priority, ticketType]);

	/* Reset selection when page, page size or column filters change */

	useEffect(() => {
		setSelectedIds([]);
	}, [page, pageSize, columnFilters]);

	/* --------------------------------- Filters --------------------------------- */

	const clearFilters = useCallback(() => {
		setSearchInput("");
		setSearch("");
		setStatus("");
		setPriority("");
		setTicketType("");
		setColumnFilters({});
		setPage(1);
		setSelectedIds([]);
	}, []);

	const hasFilters = Boolean(
		searchInput ||
			search ||
			status ||
			priority ||
			ticketType ||
			Object.values(columnFilters).some(Boolean),
	);

	/* -------------------------------- Statistics -------------------------------- */

	const counts = useMemo(
		() => ({
			open: tickets.filter((ticket) => ticket.status === "open").length,
			inProgress: tickets.filter(
				(ticket) => ticket.status === "in_progress",
			).length,
			awaiting: tickets.filter(
				(ticket) => ticket.status === "awaiting_user",
			).length,
			urgent: tickets.filter(
				(ticket) => ticket.priority === "urgent",
			).length,
		}),
		[tickets],
	);

	const statusBreakdown = useMemo(
		() =>
			[
				{
					key: "open",
					label: "Open",
					count: counts.open,
					bar: "bg-amber-400",
				},
				{
					key: "in_progress",
					label: "In progress",
					count: counts.inProgress,
					bar: "bg-sky-500",
				},
				{
					key: "awaiting_user",
					label: "Awaiting user",
					count: counts.awaiting,
					bar: "bg-violet-500",
				},
				{
					key: "resolved",
					label: "Resolved",
					count: tickets.filter(
						(ticket) => ticket.status === "resolved",
					).length,
					bar: "bg-emerald-500",
				},
			].filter((item) => item.count > 0),
		[counts, tickets],
	);

	const statusTotal = statusBreakdown.reduce(
		(sum, item) => sum + item.count,
		0,
	);

	/* Normalize pagination values from the API */

	const totalRecordsValue =
		pagination.total ??
		pagination.totalRecords ??
		pagination.total_records ??
		pagination.totalCount ??
		pagination.total_count ??
		null;

	const totalRecords =
		totalRecordsValue !== null && totalRecordsValue !== undefined
			? Number(totalRecordsValue)
			: null;

	const totalPagesValue =
		pagination.totalPages ??
		pagination.total_pages ??
		pagination.lastPage ??
		pagination.last_page ??
		(totalRecords !== null
			? Math.ceil(totalRecords / pageSize)
			: null);

	const totalPages =
		totalPagesValue !== null && totalPagesValue !== undefined
			? Number(totalPagesValue)
			: null;

	const currentPage = Number(
		pagination.page ??
			pagination.currentPage ??
			pagination.current_page ??
			page,
	);

	/* ------------------------------ View preferences ------------------------------ */

	const baseColumns = ALL_COLUMNS;

	const tableColumns = baseColumns.filter(
		(column) => !prefs.hiddenColumns.includes(column),
	);

	const defaultCardFields = DEFAULT_CARD_FIELDS.filter((column) =>
		baseColumns.includes(column),
	);

	const cardFields = prefs.cardFields
		? prefs.cardFields.filter((column) => baseColumns.includes(column))
		: defaultCardFields;

	function toggleColumn(column) {
		const hidden = prefs.hiddenColumns;

		if (hidden.includes(column)) {
			prefs.setHiddenColumns(
				hidden.filter((item) => item !== column),
			);
		} else if (tableColumns.length > 1) {
			prefs.setHiddenColumns([...hidden, column]);
		}
	}

	function toggleCardField(column) {
		const next = cardFields.includes(column)
			? cardFields.filter((item) => item !== column)
			: cardFields.length < MAX_CARD_FIELDS
				? [...cardFields, column]
				: cardFields;

		prefs.setCardFields(
			baseColumns.filter((item) => next.includes(item)),
		);
	}

	/* -------------------------------- Export data -------------------------------- */

	const normalizedRows = useCallback(
		(rowsToNormalize) =>
			rowsToNormalize.map((ticket) => {
				const customer = getCustomer(ticket);

				return {
					id: ticket.id ?? null,
					ticket_number: ticket.ticket_number ?? null,
					subject: ticket.subject ?? null,
					description: ticket.description ?? null,
					user_id: customer?.id ?? ticket.user_id ?? null,
					customer_name: getUserName(customer),
					customer_email: customer?.email ?? null,
					customer_phone: customer?.phone ?? null,
					category: getCategoryLabel(ticket.category),
					ticket_type: ticket.ticket_type ?? "support",
					status: ticket.status ?? null,
					priority: ticket.priority ?? null,
					errand_id:
						ticket.errand_id ??
						ticket.related_erand_id ??
						null,
					created_at: ticket.created_at ?? null,
					updated_at: ticket.updated_at ?? null,
				};
			}),
		[],
	);

	function handleExport(format) {
		const rowsToExport = selectedRows.length
			? selectedRows
			: sortedRows;

		exportRows(format, {
			section: "support",
			dataset: "tickets",
			columns: EXPORT_COLUMNS,
			rows: normalizedRows(rowsToExport),
			scope: selectedRows.length ? "selected" : `page-${page}`,
		});
	}

	/* ------------------------------ Customer profile ------------------------------ */

	const openCustomerProfile = useCallback(
		(profile, fallbackId) => {
			setSelectedTicketId(null);
			entities.openProfile(profile, fallbackId);
		},
		[entities.openProfile],
	);

	/* ------------------------------ Ticket details ------------------------------ */

	const closeDetails = useCallback(() => {
		setSelectedTicketId(null);
		loadTickets({ silent: true });
	}, [loadTickets]);

	/* -------------------------------- Pagination -------------------------------- */

	const rangeFrom =
		tickets.length > 0 ? (currentPage - 1) * pageSize + 1 : 0;

	const rangeTo =
		tickets.length > 0
			? (currentPage - 1) * pageSize + tickets.length
			: 0;

	/* ------------------------------- Shared card context ------------------------------- */

	const cardContext = {
		openProfile: openCustomerProfile,
		openErrand: entities.openErrand,
		expandText: setTextDialog,
	};

	/* --------------------------------- Render --------------------------------- */

	return (
		<div className="space-y-6 pb-8">
			{/* Page heading */}

			<header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
				<div className="min-w-0">
					<p className="text-xs font-extrabold uppercase tracking-[0.16em] text-success">
						ERANDER administration
					</p>

					<h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-brand sm:text-3xl">
						Support management
					</h1>

					<p className="mt-2 max-w-3xl text-sm leading-6 text-content-muted">
						Review customer requests, manage issues and monitor
						support conversations.
					</p>
				</div>

				<div className="flex flex-col gap-2 lg:items-end">
					<div className="flex flex-wrap items-center gap-2">
						<button
							type="button"
							onClick={() => loadTickets({ silent: true })}
							disabled={loading || refreshing}
							className={`${BTN_GHOST} h-10 !px-3.5 !py-0`}
						>
							{refreshing || loading ? (
								<LoaderCircle
									size={15}
									className="animate-spin"
								/>
							) : (
								<RefreshCw size={15} />
							)}
							<span>Refresh queue</span>
						</button>

						<Popover
							icon={ArrowDownToLine}
							label={
								selectedRows.length
									? `Export ${selectedRows.length}`
									: "Export"
							}
							disabled={!sortedRows.length || loading}
							width="w-60"
						>
							{(close) => (
								<div>
									<p className="px-2 pb-1.5 pt-1 text-xs text-content-muted">
										{selectedRows.length
											? `${selectedRows.length} selected tickets`
											: "Filtered tickets on this page"}
									</p>

									{[
										{
											value: "csv",
											label: "CSV",
											icon: FileSpreadsheet,
										},
										{
											value: "json",
											label: "JSON",
											icon: FileJson,
										},
										{
											value: "tsv",
											label: "TSV",
											icon: FileText,
										},
									].map(({ value, label, icon: Icon }) => (
										<button
											key={value}
											type="button"
											onClick={() => {
												handleExport(value);
												close();
											}}
											className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left text-sm font-semibold text-content transition hover:bg-surface-muted"
										>
											<Icon
												size={16}
												className="text-content-muted"
											/>
											Export as {label}
										</button>
									))}
								</div>
							)}
						</Popover>
					</div>

					<LastUpdated date={lastUpdated} />
				</div>
			</header>

			{/* Statistics */}

			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<StatCard
					label="Open tickets"
					value={loading ? "—" : counts.open}
					hint="On this page"
					tone={counts.open ? "amber" : "default"}
				/>

				<StatCard
					label="In progress"
					value={loading ? "—" : counts.inProgress}
					hint="Currently being handled"
				/>

				<StatCard
					label="Awaiting user"
					value={loading ? "—" : counts.awaiting}
					hint="Waiting for a reply"
				/>

				<StatCard
					label="Urgent tickets"
					value={loading ? "—" : counts.urgent}
					hint="Priority requires attention"
					tone={counts.urgent ? "rose" : "default"}
				/>
			</div>

			{/* Status breakdown */}

			{statusTotal > 0 && !loading ? (
				<section className="rounded-2xl border border-line bg-surface-white px-4 py-3.5">
					<div className="flex items-baseline justify-between gap-3">
						<p className="text-xs font-semibold text-content-muted">
							Ticket status breakdown (this page)
						</p>

						<p className="text-[11px] text-content-subtle">
							Select a status to filter
						</p>
					</div>

					<div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-surface-muted">
						{statusBreakdown.map((item) => (
							<button
								key={item.key}
								type="button"
								title={`${item.label}: ${item.count}`}
								onClick={() =>
									setStatus((current) =>
										current === item.key ? "" : item.key,
									)
								}
								style={{
									width: `${(item.count / statusTotal) * 100}%`,
								}}
								className={`${item.bar} h-full transition hover:opacity-80`}
							/>
						))}
					</div>

					<div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
						{statusBreakdown.map((item) => (
							<button
								key={item.key}
								type="button"
								onClick={() =>
									setStatus((current) =>
										current === item.key ? "" : item.key,
									)
								}
								className="inline-flex items-center gap-1.5 text-xs text-content-muted transition hover:text-content"
							>
								<span
									className={`h-2 w-2 rounded-full ${item.bar}`}
								/>
								{item.label}
								<span className="font-bold tabular-nums text-content">
									{item.count}
								</span>
							</button>
						))}
					</div>
				</section>
			) : null}

			{/* Support records */}

			<section className="overflow-hidden rounded-3xl border border-line bg-surface-white">
				<RecordsToolbar
					title="Support ticket queue"
					subtitle="Support requests from ERANDER customers"
					searchInput={searchInput}
					onSearchInput={setSearchInput}
					searchRef={searchRef}
					statusOptions={STATUS_VALUES}
					status={status}
					onStatus={setStatus}
					search={search}
					hasFilters={hasFilters}
					onClearFilters={clearFilters}
					view={prefs.view}
					onView={prefs.setView}
					dense={prefs.dense}
					onDense={prefs.setDense}
					columns={baseColumns}
					hiddenColumns={prefs.hiddenColumns}
					onToggleColumn={toggleColumn}
					onShowAllColumns={() => prefs.setHiddenColumns([])}
					cardFields={cardFields}
					onToggleCardField={toggleCardField}
					onResetCardFields={() => prefs.setCardFields(null)}
					sortKey={sortKey}
					sortDir={sortDir}
					onSort={toggleSort}
					onClearSort={tableState.clearSort}
					onResetView={prefs.reset}
					cardColumnsByBreakpoint={cardColumnsByBreakpoint}
					onCardColumnsByBreakpointChange={
						updateCardColumnsByBreakpoint
					}
				/>

				{/* Additional filters */}

				<div className="grid gap-3 border-b border-line-soft bg-surface-muted/40 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-[repeat(2,minmax(0,1fr))_auto] xl:items-end">
					<Select
						label="Priority"
						options={PRIORITY_OPTIONS}
						value={priority}
						onChange={setPriority}
						searchable={false}
						clearable={false}
					/>

					<Select
						label="Ticket type"
						options={TYPE_OPTIONS}
						value={ticketType}
						onChange={setTicketType}
						searchable={false}
						clearable={false}
					/>

					<button
						type="button"
						onClick={clearFilters}
						disabled={!hasFilters}
						className={`${BTN_GHOST} h-11 shrink-0 !py-0`}
					>
						<Filter size={14} />
						Clear all filters
					</button>
				</div>

				{/* Bulk actions */}

				{selectedIds.length > 0 ? (
					<div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft bg-brand-pale px-4 py-2.5 text-sm sm:px-5">
						<p className="font-bold text-brand">
							{selectedIds.length} selected
						</p>

						<div className="flex flex-wrap items-center gap-3 text-xs font-bold text-brand">
							<button
								type="button"
								onClick={() =>
									copyText(
										selectedRows
											.map((ticket) => ticket.id)
											.filter(Boolean)
											.join("\n"),
										"Ticket IDs copied",
									)
								}
								className="inline-flex items-center gap-1 underline underline-offset-2"
							>
								<Copy size={12} />
								Copy IDs
							</button>

							<button
								type="button"
								onClick={() =>
									copyText(
										normalizedRows(selectedRows),
										"Selected tickets copied as JSON",
									)
								}
								className="inline-flex items-center gap-1 underline underline-offset-2"
							>
								<FileJson size={12} />
								Copy JSON
							</button>

							<button
								type="button"
								onClick={() => handleExport("csv")}
								className="inline-flex items-center gap-1 underline underline-offset-2"
							>
								<FileSpreadsheet size={12} />
								Export CSV
							</button>

							<button
								type="button"
								onClick={() => setSelectedIds([])}
								className="underline underline-offset-2"
							>
								Clear selection
							</button>
						</div>
					</div>
				) : null}

				{/* Loading, error and data */}

				{loading ? (
					(prefs.view === "cards" || prefs.view === "list") ? (
						<SkeletonCards />
					) : (
						<SkeletonRows />
					)
				) : error ? (
					<div className="flex min-h-64 flex-col items-center justify-center px-6 py-10 text-center">
						<span className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-500">
							<AlertCircle size={26} />
						</span>

						<p className="mt-4 font-extrabold text-content">
							Unable to load support queue
						</p>

						<p className="mt-1 max-w-xl text-sm leading-6 text-content-muted">
							{error}
						</p>

						<button
							type="button"
							onClick={() => loadTickets()}
							className={`${BTN_NAVY} mt-5`}
						>
							<RefreshCw size={15} />
							Try again
						</button>
					</div>
				) : sortedRows.length === 0 ? (
					<EmptyState
						onClear={clearFilters}
						hasFilters={hasFilters}
					/>
				) : (prefs.view === "cards" || prefs.view === "list") ? (
					<RecordsCards
						layout={prefs.view === "list" ? "list" : "cards"}
						rows={sortedRows}
						fields={cardFields}
						section="support"
						selectedIds={selectedIds}
						onToggleRow={toggleRow}
						onOpen={(ticket) => setSelectedTicketId(ticket.id)}
						ctx={cardContext}
						cardColumnsByBreakpoint={cardColumnsByBreakpoint}
					/>
				) : (
					<RecordsTable
						rows={sortedRows}
						columns={tableColumns}
						section="support"
						dense={prefs.dense}
						selectedIds={selectedIds}
						allSelected={allSelected}
						onToggleRow={toggleRow}
						onToggleAll={toggleAll}
						sortKey={sortKey}
						sortDir={sortDir}
						onSort={toggleSort}
						onOpen={(ticket) => setSelectedTicketId(ticket.id)}
						columnFilters={columnFilters}
						renderCell={(ticket, column) => (
							<TicketCell
								ticket={ticket}
								column={column}
								onExpand={setTextDialog}
								onOpenCustomer={openCustomerProfile}
							/>
						)}
					/>
				)}

				{/* Pagination */}

				<footer className="flex flex-col gap-3 border-t border-line-soft px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
					<p className="text-xs text-content-muted">
						{tickets.length
							? `${rangeFrom}–${rangeTo} of ${
									totalRecords !== null
										? totalRecords.toLocaleString()
										: tickets.length.toLocaleString()
								} records`
							: "Database records"}

						{sortKey && prefs.view === "table"
							? ` · sorted by ${humanize(sortKey)} (this page)`
							: ""}
					</p>

					<div className="flex flex-wrap items-center gap-3">
						<div
							role="group"
							aria-label="Rows per page"
							className="flex items-center gap-1 rounded-full bg-surface-muted p-1"
						>
							{PAGE_SIZES.map((size) => (
								<button
									key={size}
									type="button"
									aria-pressed={pageSize === size}
									onClick={() => {
										setPageSize(size);
										setPage(1);
									}}
									className={`h-7 min-w-9 rounded-full px-2 text-xs font-bold tabular-nums transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
										pageSize === size
											? "bg-surface-white text-content shadow-sm"
											: "text-content-muted hover:text-content"
									}`}
								>
									{size}
								</button>
							))}
						</div>

						<div className="flex items-center gap-2">
							<button
								type="button"
								disabled={loading || page <= 1}
								onClick={() =>
									setPage((value) =>
										Math.max(1, value - 1),
									)
								}
								className={`${BTN_GHOST} !px-3.5 !py-2 text-xs`}
							>
								<ChevronLeft size={14} aria-hidden="true" />
								<span className="hidden sm:inline">
									Previous
								</span>
							</button>

							<span className="px-1 text-xs font-semibold tabular-nums text-content-muted">
								{totalPages
									? `${currentPage} / ${totalPages}`
									: "—"}
							</span>

							<button
								type="button"
								disabled={
									loading ||
									!totalPages ||
									page >= totalPages
								}
								onClick={() =>
									setPage((value) => value + 1)
								}
								className={`${BTN_GHOST} !px-3.5 !py-2 text-xs`}
							>
								<span className="hidden sm:inline">Next</span>
								<ChevronRight size={14} aria-hidden="true" />
							</button>
						</div>
					</div>
				</footer>
			</section>

			{/* Ticket details, customer profile and text dialogs */}

			{selectedTicketId ? (
				<AdminSupportTicketDetails
					ticketId={selectedTicketId}
					onClose={closeDetails}
					onOpenCustomer={openCustomerProfile}
				/>
			) : null}

			<UserProfileModal
				loading={entities.profileLoading}
				details={entities.profileDetails}
				error={entities.profileError}
				onClose={entities.closeProfile}
			/>

			<TextDialog
				data={textDialog}
				onClose={() => setTextDialog(null)}
			/>
		</div>
	);
}