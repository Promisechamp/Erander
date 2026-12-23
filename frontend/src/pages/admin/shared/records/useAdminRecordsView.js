import { useEffect, useMemo, useState } from "react";

import {
  EXCLUDED_USER_COLUMNS,
  MAX_CARD_FIELDS,
  compareValues,
  getDefaultCardColumns,
} from "@/components/data-table/recordsUtils";

const DEFAULT_CARD_COLUMNS = {
  phone: 1,
  tablet: 3,
  pc: 6,
  desktop: 8,
};

const CARD_COLUMN_LIMITS = {
  phone: { min: 1, max: 8 },
  tablet: { min: 1, max: 8 },
  pc: { min: 1, max: 8 },
  desktop: { min: 1, max: 8 },
};

function normalizeCardColumns(values = {}) {
  return Object.fromEntries(
    Object.entries(DEFAULT_CARD_COLUMNS).map(([screen, fallback]) => {
      const { min, max } = CARD_COLUMN_LIMITS[screen];
      const value = Number(values[screen] ?? fallback);

      return [
        screen,
        Math.min(
          max,
          Math.max(min, Number.isFinite(value) ? Math.floor(value) : fallback),
        ),
      ];
    }),
  );
}

function readCardColumns(key) {
  try {
    const saved = window.localStorage.getItem(key);
    return saved
      ? normalizeCardColumns(JSON.parse(saved))
      : { ...DEFAULT_CARD_COLUMNS };
  } catch {
    return { ...DEFAULT_CARD_COLUMNS };
  }
}

/**
 * Owns the records-page presentation state:
 * visible columns, card fields, sorting, selection and card grid settings.
 * Data fetching and record actions stay in their dedicated hooks.
 */
export default function useAdminRecordsView({
  section,
  dataset,
  rows,
  columns,
  records,
  prefs,
}) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [sortKey, setSortKey] = useState("");
  const [sortDir, setSortDir] = useState("asc");
  const [cardColumnsPreferences, setCardColumnsPreferences] = useState({});

  const cardColumnsStorageKey = `erander-admin-card-columns:${section}:${dataset}`;
  const cardColumnsByBreakpoint =
    cardColumnsPreferences[cardColumnsStorageKey] ??
    readCardColumns(cardColumnsStorageKey);

  const baseColumns = useMemo(
    () =>
      columns.filter(
        (column) =>
          section !== "users" || !EXCLUDED_USER_COLUMNS.includes(column),
      ),
    [columns, section],
  );

  const tableColumns = useMemo(
    () => baseColumns.filter((column) => !prefs.hiddenColumns.includes(column)),
    [baseColumns, prefs.hiddenColumns],
  );

  const defaultCardFields = useMemo(
    () => getDefaultCardColumns(baseColumns, section, rows[0]),
    [baseColumns, section, rows],
  );

  const cardFields = useMemo(
    () =>
      prefs.cardFields
        ? prefs.cardFields.filter((column) => baseColumns.includes(column))
        : defaultCardFields,
    [prefs.cardFields, baseColumns, defaultCardFields],
  );

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;

    const direction = sortDir === "asc" ? 1 : -1;
    return [...rows].sort(
      (first, second) =>
        direction * compareValues(sortKey, first[sortKey], second[sortKey]),
    );
  }, [rows, sortKey, sortDir]);

  useEffect(() => {
    setSelectedIds([]);
  }, [dataset, records.page, records.pageSize, records.search, records.status]);

  useEffect(() => {
    setSortKey("");
  }, [dataset]);

  const allSelected =
    rows.length > 0 && rows.every((row) => selectedIds.includes(row.id));

  const selectedRows = sortedRows.filter((row) => selectedIds.includes(row.id));

  function toggleColumn(column) {
    const hidden = prefs.hiddenColumns;

    if (hidden.includes(column)) {
      prefs.setHiddenColumns(hidden.filter((item) => item !== column));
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

    prefs.setCardFields(baseColumns.filter((item) => next.includes(item)));
  }

  function toggleSort(column) {
    if (sortKey !== column) {
      setSortKey(column);
      setSortDir("asc");
    } else if (sortDir === "asc") {
      setSortDir("desc");
    } else {
      setSortKey("");
      setSortDir("asc");
    }
  }

  function toggleRow(id) {
    setSelectedIds((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id],
    );
  }

  function toggleAll() {
    setSelectedIds(allSelected ? [] : rows.map((row) => row.id));
  }

  function updateCardColumnsByBreakpoint(nextColumns) {
    const normalized = normalizeCardColumns(nextColumns);

    try {
      window.localStorage.setItem(
        cardColumnsStorageKey,
        JSON.stringify(normalized),
      );
    } catch {
      // Keep the preference for the current session if storage is unavailable.
    }

    setCardColumnsPreferences((previous) => ({
      ...previous,
      [cardColumnsStorageKey]: normalized,
    }));
  }

  return {
    baseColumns,
    tableColumns,
    cardFields,
    sortedRows,
    selectedIds,
    selectedRows,
    allSelected,
    sortKey,
    sortDir,
    cardColumnsByBreakpoint,
    setSelectedIds,
    toggleColumn,
    toggleCardField,
    toggleSort,
    toggleRow,
    toggleAll,
    updateCardColumnsByBreakpoint,
  };
}
