import { ChevronLeft, ChevronRight } from "lucide-react";

import { BTN_GHOST } from "./recordsStyles";
import { PAGE_SIZES } from "./recordsUtils";

/**
 * Footer for RecordsTable / RecordsCards: range text, rows-per-page pills, prev/next.
 * Works with server pagination (pass `total` / `totalPages` from the API) and with
 * client pagination (pass the filtered length as `total`).
 *
 * The parent owns `page` and `pageSize`. When the page size changes, reset page to 1
 * inside `onPageSizeChange`.
 */
export default function RecordsPagination({
  page,
  pageSize,
  total = null,
  totalPages = null,
  count,
  pageSizes = PAGE_SIZES,
  loading = false,
  noun = "records",
  emptyLabel = "No records",
  note = "",
  onPageChange,
  onPageSizeChange,
}) {
  const pages = totalPages ?? (total !== null ? Math.max(1, Math.ceil(total / pageSize)) : null);
  const shown = count ?? (total !== null ? Math.max(0, Math.min(pageSize, total - (page - 1) * pageSize)) : 0);
  const from = shown > 0 ? (page - 1) * pageSize + 1 : 0;
  const to = shown > 0 ? (page - 1) * pageSize + shown : 0;

  const summary = shown
    ? `${from}–${to} of ${(total ?? to).toLocaleString()} ${noun}`
    : emptyLabel;

  return (
    <footer className="flex flex-col gap-3 border-t border-line-soft px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <p className="text-xs text-content-muted">
        {summary}
        {note ? ` · ${note}` : ""}
      </p>

      <div className="flex flex-wrap items-center gap-3">
        {onPageSizeChange ? (
          <div role="group" aria-label="Rows per page" className="flex items-center gap-1 rounded-full bg-surface-muted p-1">
            {pageSizes.map((size) => (
              <button
                key={size}
                type="button"
                aria-pressed={pageSize === size}
                onClick={() => onPageSizeChange(size)}
                className={`h-7 min-w-9 rounded-full px-2 text-xs font-bold tabular-nums transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                  pageSize === size ? "bg-surface-white text-content shadow-sm" : "text-content-muted hover:text-content"
                }`}
              >
                {size}
              </button>
            ))}
          </div>
        ) : null}

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading || page <= 1}
            onClick={() => onPageChange(Math.max(1, page - 1))}
            className={`${BTN_GHOST} !px-3.5 !py-2 text-xs`}
          >
            <ChevronLeft size={14} aria-hidden="true" />
            <span className="hidden sm:inline">Previous</span>
          </button>

          <span className="px-1 text-xs font-semibold tabular-nums text-content-muted">
            {pages ? `${page} / ${pages}` : "—"}
          </span>

          <button
            type="button"
            disabled={loading || !pages || page >= pages}
            onClick={() => onPageChange(page + 1)}
            className={`${BTN_GHOST} !px-3.5 !py-2 text-xs`}
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </footer>
  );
}
