import { useCallback, useMemo, useState } from "react";
import { compareValues } from "@/components/data-table/recordsUtils";

/**
 * Shared client-side table state for admin record pages.
 * Fetching, pagination and persistence stay with the owning page.
 */
export default function useAdminRecordTableState(rows, getColumnValue) {
	const [columnFilters, setColumnFilters] = useState({});
	const [sortKey, setSortKey] = useState("");
	const [sortDir, setSortDir] = useState("asc");
	const [selectedIds, setSelectedIds] = useState([]);

	const filteredRows = useMemo(() => {
		const activeFilters = Object.entries(columnFilters).filter(([, value]) =>
			String(value || "").trim(),
		);

		if (!activeFilters.length) return rows;

		return rows.filter((row) =>
			activeFilters.every(([column, value]) =>
				String(getColumnValue(row, column))
					.toLowerCase()
					.includes(String(value).trim().toLowerCase()),
			),
		);
	}, [rows, columnFilters, getColumnValue]);

	const sortedRows = useMemo(() => {
		if (!sortKey) return filteredRows;

		const direction = sortDir === "asc" ? 1 : -1;
		return [...filteredRows].sort(
			(first, second) =>
				direction *
				compareValues(
					sortKey,
					getColumnValue(first, sortKey),
					getColumnValue(second, sortKey),
				),
		);
	}, [filteredRows, sortKey, sortDir, getColumnValue]);

	const selectedRows = useMemo(
		() => sortedRows.filter((row) => selectedIds.includes(row.id)),
		[sortedRows, selectedIds],
	);

	const allSelected =
		filteredRows.length > 0 &&
		filteredRows.every((row) => selectedIds.includes(row.id));

	const updateColumnFilter = useCallback((column, value) => {
		setColumnFilters((previous) => ({ ...previous, [column]: value }));
	}, []);

	const toggleSort = useCallback(
		(column) => {
			if (sortKey !== column) {
				setSortKey(column);
				setSortDir("asc");
			} else if (sortDir === "asc") {
				setSortDir("desc");
			} else {
				setSortKey("");
				setSortDir("asc");
			}
		},
		[sortKey, sortDir],
	);

	const toggleRow = useCallback((id) => {
		setSelectedIds((previous) =>
			previous.includes(id)
				? previous.filter((item) => item !== id)
				: [...previous, id],
		);
	}, []);

	const toggleAll = useCallback(() => {
		setSelectedIds((previous) =>
			allSelected ? [] : filteredRows.map((row) => row.id),
		);
	}, [allSelected, filteredRows]);

	return {
		columnFilters,
		setColumnFilters,
		filteredRows,
		sortedRows,
		selectedIds,
		setSelectedIds,
		selectedRows,
		allSelected,
		sortKey,
		sortDir,
		updateColumnFilter,
		toggleSort,
		toggleRow,
		toggleAll,
		clearSort: () => {
			setSortKey("");
			setSortDir("asc");
		},
	};
}
