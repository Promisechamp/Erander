import { ArrowDownToLine, FileJson, FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";

import { Popover } from "./RecordsUi";
import { exportRows } from "./recordsUtils";

const FORMATS = [
  { value: "csv", label: "CSV", hint: "Opens in Excel or Sheets", icon: FileSpreadsheet },
  { value: "json", label: "JSON", hint: "Structured data", icon: FileJson },
  { value: "tsv", label: "TSV", hint: "Tab-separated values", icon: FileText },
];

export default function RecordsExport({
  selectedRows = [],
  rows = [],
  page = 1,
  columns,
  toRow = (row) => row,
  section,
  dataset,
  noun = "records",
  disabled = false,
}) {
  const hasSelection = selectedRows.length > 0;

  function run(format) {
    const source = hasSelection ? selectedRows : rows;

    if (!source.length) {
      toast.info(`There are no ${noun} to export.`);
      return;
    }

    try {
      const count = exportRows(format, {
        section,
        dataset,
        columns,
        rows: source.map(toRow),
        scope: hasSelection ? "selected" : `page-${page}`,
      });

      if (count) {
        toast.success(
          hasSelection
            ? `${count.toLocaleString()} selected ${noun} exported.`
            : `${count.toLocaleString()} ${noun} exported (this page).`,
        );
      } else {
        toast.info(`There are no ${noun} to export.`);
      }
    } catch (error) {
      toast.error(error?.message || `Unable to export ${noun}.`);
    }
  }

  return (
    <Popover
      icon={ArrowDownToLine}
      label={hasSelection ? `Export ${selectedRows.length}` : "Export"}
      disabled={disabled || (!rows.length && !hasSelection)}
      width="w-64"
    >
      {(close) => (
        <div>
          <p className="px-2 pb-1.5 pt-1 text-xs text-content-muted">
            {hasSelection
              ? `${selectedRows.length} selected ${noun}`
              : "This page"}{" "}
            , visible columns
          </p>

          {FORMATS.map(({ value, label, hint, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                run(value);
                close();
              }}
              className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <Icon size={16} aria-hidden="true" className="shrink-0 text-content-muted" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-content">
                  Export as {label}
                </span>
                <span className="block text-[11px] text-content-subtle">{hint}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </Popover>
  );
}