import { useMemo } from "react";

import { StatCard } from "./RecordsUi";
import { GROUP_BAR, currencyValue, getPageTotals, humanize, statusGroup } from "./recordsUtils";
import { statusOf } from "./errandRecords";

const ACTIVE = ["offer_selected", "assigned", "awaiting_funding", "funded", "in_progress", "completion_submitted"];

/**
 * Same layout as RecordsStats (stat cards, then a tappable status breakdown bar),
 * counting every errand the business has rather than one server page.
 */
export default function ErrandStats({ rows, visibleRows, loading, status, hasFilters, onFilterStatus }) {
  const counts = useMemo(() => {
    const map = new Map();
    rows.forEach((row) => {
      const value = statusOf(row);
      map.set(value, (map.get(value) || 0) + 1);
    });
    return [...map.entries()]
      .map(([value, count]) => ({ value, count, group: statusGroup(value) }))
      .sort((a, b) => b.count - a.count);
  }, [rows]);

  const openForOffers = rows.filter((row) => statusOf(row) === "open" && row.offers_enabled !== false).length;
  const pendingOffers = rows.reduce((sum, row) => sum + Number(row.pending_offers_count || 0), 0);
  const errandsWithPending = rows.filter((row) => Number(row.pending_offers_count || 0) > 0).length;
  const active = rows.filter((row) => ACTIVE.includes(statusOf(row))).length;
  const needsAction = rows.filter((row) => ["awaiting_funding", "completion_submitted"].includes(statusOf(row))).length;

  const totals = useMemo(() => getPageTotals(visibleRows, ["estimated_total"]), [visibleRows]);
  const first = totals?.totals?.[0];

  const dash = "—";

  return (
    <div className="space-y-3">
      <div className={`grid grid-cols-2 gap-3 lg:grid-cols-4 ${totals ? "xl:grid-cols-5" : ""}`}>
        <StatCard
          label="Total errands"
          value={loading ? dash : rows.length.toLocaleString()}
          hint={hasFilters ? `${visibleRows.length} match your filters` : "All business errands"}
        />
        <StatCard label="Open for offers" value={loading ? dash : openForOffers} hint="Accepting offers now" />
        <StatCard
          label="Offers to review"
          value={loading ? dash : pendingOffers}
          hint={loading ? "" : pendingOffers ? `Across ${errandsWithPending} errand${errandsWithPending === 1 ? "" : "s"}` : "No offers waiting"}
          tone={pendingOffers ? "amber" : "default"}
        />
        <StatCard
          label="In progress"
          value={loading ? dash : active}
          hint={loading ? "" : needsAction ? `${needsAction} need${needsAction === 1 ? "s" : ""} your action` : "Matched, funded or underway"}
          tone={needsAction ? "amber" : "default"}
        />

        {totals ? (
          <div className="col-span-2 lg:col-span-4 xl:col-span-1">
            <StatCard
              label="Budget value"
              value={!loading && first ? currencyValue(first.amount, first.currency) : dash}
              hint={
                totals.totals.length > 1
                  ? totals.totals.slice(1).map((item) => currencyValue(item.amount, item.currency)).join(" · ")
                  : "Sum of Estimated Total"
              }
            />
          </div>
        ) : null}
      </div>

      {!loading && counts.length > 0 ? (
        <div className="rounded-2xl border border-line bg-surface-white px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-xs font-semibold text-content-muted">Status breakdown</p>
            <p className="text-[11px] text-content-subtle">Tap to filter</p>
          </div>

          <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-surface-muted">
            {counts.map((item) => (
              <button
                key={item.value}
                type="button"
                title={`${humanize(item.value)}: ${item.count}`}
                aria-label={`Filter by ${humanize(item.value)}`}
                onClick={() => onFilterStatus(item.value === status ? "" : item.value)}
                style={{ width: `${(item.count / rows.length) * 100}%` }}
                className={`${GROUP_BAR[item.group]} h-full transition hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand`}
              />
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
            {counts.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => onFilterStatus(item.value === status ? "" : item.value)}
                className="inline-flex items-center gap-1.5 text-xs text-content-muted transition hover:text-content"
              >
                <span aria-hidden="true" className={`h-2 w-2 rounded-full ${GROUP_BAR[item.group]}`} />
                {humanize(item.value)}
                <span className="font-bold tabular-nums text-content">{item.count}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
