import { ArrowDownToLine, FileJson, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";

import { Popover } from "./RecordsUi";
import { exportRows } from "./recordsUtils";

const FORMATS = [
  { value: "csv", label: "CSV", hint: "Opens in Excel or Sheets", icon: FileSpreadsheet },
  { value: "json", label: "JSON", hint: "Structured data", icon: FileJson },
];

/**
 * Export menu for explicitly selected records only.
 * `toRow` maps a selected record to the plain values written to the file.
 */
export default function RecordsExport({
  selectedRows = [],
  columns,
  toRow = (row) => row,
  section,
  dataset,
  scopeLabel = "all",
  noun = "records",
  disabled = false,
}) {
  function run(format) {
    if (!selectedRows.length) {
      toast.info(`Select one or more ${noun} using the checkboxes before exporting.`);
      return;
    }
    try {
      const count = exportRows(format, {
        section,
        dataset,
        columns,
        rows: selectedRows.map(toRow),
        scope: "selected",
      });
      if (count) toast.success(`${count.toLocaleString()} selected ${noun} exported.`);
      else toast.info(`There are no selected ${noun} to export.`);
    } catch (error) {
      toast.error(error?.message || `Unable to export ${noun}.`);
    }
  }

  return (
    <Popover
      icon={ArrowDownToLine}
      label={selectedRows.length ? `Export ${selectedRows.length} selected` : `Export ${noun}`}
      disabled={disabled}
      width="w-64"
    >
      {(close) => (
        <div>
          <p className="px-2 pb-1.5 pt-1 text-xs text-content-muted">
            {selectedRows.length
            ? `${selectedRows.length} selected ${noun}`
            : `Select ${noun} with the row checkboxes to enable export.`}
          </p>

          {FORMATS.map(({ value, label, hint, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => { run(value); if (selectedRows.length) close(); }}
              disabled={!selectedRows.length}
              className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <Icon size={16} aria-hidden="true" className="shrink-0 text-content-muted" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-content">Export as {label}</span>
                <span className="block text-[11px] text-content-subtle">{hint}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </Popover>
  );
}
