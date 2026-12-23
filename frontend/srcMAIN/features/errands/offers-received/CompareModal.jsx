import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Check } from "lucide-react";

import Modal from "@/components/Modal";

import { formatMoney, DifferenceIndicator } from "@/features/errands/shared/ErrandTools";
import {
  getExtraFees,
  getOfferItems,
  getProposalTotal,
  getName,
} from "./offerUtils";

const LABEL_W = 104;
const COL_W = 168;

/* Opaque tints (sticky cells must not be see-through in either theme). */
const BEST_HEAD_BG =
  "bg-[color-mix(in_srgb,var(--erander-action)_16%,var(--erander-white))]";
const BEST_COL_BG =
  "bg-[color-mix(in_srgb,var(--erander-action)_6%,var(--erander-white))]";

const SORTS = [
  { value: "total", label: "Lowest total" },
  { value: "fees", label: "Lowest fees" },
  { value: "received", label: "As received" },
];

const cn = (...classes) => classes.filter(Boolean).join(" ");

const itemKeyOf = (item) =>
  String(item.erand_item_id || item.id || item.item_name);

const isNum = (value) => typeof value === "number" && Number.isFinite(value);

export default function CompareModal({
  offers,
  currency,
  originalItems,
  estimate,
  onClose,
  onReview,
}) {
  const scrollRef = useRef(null);
  const tableRef = useRef(null);

  const [sortKey, setSortKey] = useState("total");

  const [scrollState, setScrollState] = useState({
    canScroll: false,
    atStart: true,
    atEnd: true,
  });

  /* ---------- ordering ---------- */

  const sortedOffers = useMemo(() => {
    if (sortKey === "received") return offers;

    const valueOf = (offer) =>
      sortKey === "fees" ? getExtraFees(offer) : getProposalTotal(offer);

    return [...offers].sort((a, b) => {
      const left = valueOf(a);
      const right = valueOf(b);

      if (!isNum(left) && !isNum(right)) return 0;
      if (!isNum(left)) return 1;
      if (!isNum(right)) return -1;

      return left - right;
    });
  }, [offers, sortKey]);

  /* ---------- summary numbers ---------- */

  const summary = useMemo(() => {
    const totals = offers
      .map((offer) => ({ offer, total: getProposalTotal(offer) }))
      .filter((row) => isNum(row.total));

    if (!totals.length) return null;

    const lowest = totals.reduce((best, row) =>
      row.total < best.total ? row : best
    );

    const highest = Math.max(...totals.map((row) => row.total));

    return {
      lowestOffer: lowest.offer,
      lowestTotal: lowest.total,
      spread: highest - lowest.total,
      withinEstimate:
        estimate > 0
          ? totals.filter((row) => row.total <= estimate).length
          : null,
      count: totals.length,
    };
  }, [offers, estimate]);

  const hasSpread = Boolean(summary && summary.spread > 0);

  const bestOfferId = hasSpread ? summary.lowestOffer.id : null;

  /* ---------- item rows ---------- */

  const itemRows = useMemo(() => {
    const rows = new Map();

    offers.forEach((offer) => {
      getOfferItems(offer).forEach((item) => {
        const key = itemKeyOf(item);

        if (rows.has(key)) return;

        const original = originalItems.find(
          (candidate) => String(candidate.id) === String(item.erand_item_id)
        );

        rows.set(
          key,
          item.item_name || original?.item_name || original?.name || "Errand item"
        );
      });
    });

    return [...rows.entries()];
  }, [offers, originalItems]);

  const tableWidth = LABEL_W + sortedOffers.length * COL_W;

  /* ---------- horizontal scroll tracking ---------- */

  const updateScrollState = useCallback(() => {
    const element = scrollRef.current;

    if (!element) return;

    const maxScroll = element.scrollWidth - element.clientWidth;
    const canScroll = maxScroll > 1;
    const left = Math.max(0, element.scrollLeft);

    setScrollState({
      canScroll,
      atStart: left <= 2,
      atEnd: !canScroll || maxScroll - left <= 2,
    });
  }, []);

  useLayoutEffect(() => {
    const element = scrollRef.current;
    const table = tableRef.current;

    if (!element || !table) return undefined;

    let frame;

    const scheduleUpdate = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updateScrollState);
    };

    scheduleUpdate();

    element.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);

    let observer;

    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(scheduleUpdate);
      observer.observe(element);
      observer.observe(table);
    }

    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      observer?.disconnect();
    };
  }, [updateScrollState, sortedOffers.length, itemRows.length, tableWidth]);

  /* ---------- helpers ---------- */

  const lineTotal = (offer, key) => {
    const item = getOfferItems(offer).find(
      (candidate) => itemKeyOf(candidate) === key
    );

    if (!item) return null;

    const price = Number(item.proposed_unit_price);
    const quantity = Number(item.proposed_quantity ?? item.quantity ?? 1);

    return Number.isFinite(price) ? price * quantity : null;
  };

  const labelCellClass =
    "sticky left-0 z-10 border-b border-[var(--erander-border-soft)] bg-[var(--erander-white)] py-3 pr-2 text-left text-xs font-semibold text-[var(--erander-text-muted)] break-words";

  const renderSection = (title) => (
    <tr key={`section-${title}`}>
      <th
        scope="colgroup"
        className="sticky left-0 z-10 bg-[var(--erander-surface-muted)] px-0 py-2 pl-2 text-left text-[10px] font-extrabold uppercase tracking-[0.12em] text-[var(--erander-text-subtle)]"
        style={{ width: LABEL_W, minWidth: LABEL_W }}
      >
        {title}
      </th>
      <td
        colSpan={sortedOffers.length}
        className="bg-[var(--erander-surface-muted)]"
      />
    </tr>
  );

  const renderRow = (rowKey, label, valueOf, { strong = false } = {}) => {
    const values = sortedOffers.map(valueOf);
    const numeric = values.filter(isNum);

    const best = numeric.length > 1 ? Math.min(...numeric) : null;
    const rowHasSpread = numeric.length > 1 && Math.max(...numeric) !== best;

    return (
      <tr key={rowKey}>
        <th
          scope="row"
          className={cn(
            labelCellClass,
            strong && "font-extrabold text-[var(--erander-text)]"
          )}
          style={{ width: LABEL_W, minWidth: LABEL_W }}
        >
         <p className="ps-2"> {label} </p>
        </th>

        {values.map((value, index) => {
          const isBest = rowHasSpread && value === best;
          const inBestColumn = sortedOffers[index].id === bestOfferId;

          return (
            <td
              key={`${rowKey}-${sortedOffers[index].id}`}
              style={{ width: COL_W, minWidth: COL_W }}
              className={cn(
                "snap-start whitespace-nowrap border-b border-[var(--erander-border-soft)] px-3 py-3 text-right text-sm tabular-nums",
                inBestColumn && BEST_COL_BG,
                isBest
                  ? "font-extrabold text-[var(--erander-success-dark)]"
                  : strong
                    ? "font-extrabold text-[var(--erander-text)]"
                    : "font-semibold text-[var(--erander-text)]",
                !isNum(value) && "font-normal text-[var(--erander-text-subtle)]"
              )}
            >
              {isNum(value) ? (
                <>
                  {isBest ? (
                    <>
                      <Check
                        size={13}
                        strokeWidth={3}
                        aria-hidden="true"
                        className="mr-1 inline-block align-[-1px]"
                      />
                      <span className="sr-only">Lowest: </span>
                    </>
                  ) : null}
                  {formatMoney(value, currency)}
                </>
              ) : (
                <>
                  <span aria-hidden="true">—</span>
                  <span className="sr-only">Not quoted</span>
                </>
              )}
            </td>
          );
        })}
      </tr>
    );
  };

  const { canScroll, atStart, atEnd } = scrollState;

  const scrollMessage = !canScroll
    ? "All offers are visible"
    : atEnd
      ? "You've reached the last offer"
      : atStart
        ? "Swipe left to see more offers"
        : "Keep swiping to compare all offers";

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="Compare offers"
      description="The lowest figure in each row is marked with a tick."
      position="center"
      height="full"
      size="md"
    >
      <div className="w-full min-w-0 max-w-full space-y-4">
        {/* AT A GLANCE */}
        {summary ? (
          <div className="grid grid-cols-3 gap-2">
            <div className="min-w-0 rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-action-soft)] p-3">
              <p className="text-[10px] font-extrabold uppercase tracking-wide text-[var(--erander-success-dark)]">
                Lowest offer
              </p>
              <p className="mt-1 truncate text-sm font-extrabold tabular-nums text-[var(--erander-text)] sm:text-base">
                {formatMoney(summary.lowestTotal, currency)}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[var(--erander-text-muted)]">
                {getName(summary.lowestOffer)}
              </p>
            </div>

            <div className="min-w-0 rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-surface-muted)] p-3">
              <p className="text-[10px] font-extrabold uppercase tracking-wide text-[var(--erander-text-subtle)]">
                Your estimate
              </p>
              <p className="mt-1 truncate text-sm font-extrabold tabular-nums text-[var(--erander-text)] sm:text-base">
                {estimate > 0 ? formatMoney(estimate, currency) : "Not set"}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[var(--erander-text-muted)]">
                {summary.withinEstimate === null
                  ? "No budget to compare"
                  : `${summary.withinEstimate} of ${summary.count} within it`}
              </p>
            </div>

            <div className="min-w-0 rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-surface-muted)] p-3">
              <p className="text-[10px] font-extrabold uppercase tracking-wide text-[var(--erander-text-subtle)]">
                Price gap
              </p>
              <p className="mt-1 truncate text-sm font-extrabold tabular-nums text-[var(--erander-text)] sm:text-base">
                {hasSpread ? formatMoney(summary.spread, currency) : "None"}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[var(--erander-text-muted)]">
                {hasSpread ? "Highest to lowest" : "All totals match"}
              </p>
            </div>
          </div>
        ) : null}

        {/* SORT + SCROLL HINT */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div
            role="group"
            aria-label="Order offers by"
            className="inline-flex rounded-full bg-[var(--erander-surface-muted)] p-1"
          >
            {SORTS.map((option) => {
              const active = sortKey === option.value;

              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSortKey(option.value)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-[11px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)]",
                    active
                      ? "bg-[var(--erander-brand)] text-white shadow-sm"
                      : "text-[var(--erander-text-muted)] hover:text-[var(--erander-text)]"
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <p
            id="compare-scroll-instruction"
            className="text-xs font-semibold text-[var(--erander-text-muted)]"
            aria-live="polite"
          >
            {scrollMessage}
          </p>
        </div>

        {/* TABLE */}
        <div className="relative w-full min-w-0 max-w-full">
          <div
            ref={scrollRef}
            role="region"
            aria-label="Horizontally scrollable offer comparison"
            aria-describedby="compare-scroll-instruction"
            tabIndex={0}
            className="max-h-[56vh] w-full min-w-0 max-w-full snap-x snap-proximity overflow-auto overscroll-x-contain rounded-2xl border border-[var(--erander-border)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)]"
            style={{
              WebkitOverflowScrolling: "touch",
              scrollPaddingLeft: LABEL_W,
              direction: "ltr",
            }}
          >
            <table
              ref={tableRef}
              className="table-fixed border-separate border-spacing-0 text-sm"
              style={{
                width: `${tableWidth}px`,
                minWidth: `${tableWidth}px`,
                maxWidth: "none",
              }}
              aria-label="Compare erander offers"
            >
              <thead>
                <tr>
                  <th
                    className="sticky left-0 top-0 z-30 border-b border-[var(--erander-border)] bg-[var(--erander-white)]"
                    style={{ width: LABEL_W, minWidth: LABEL_W }}
                  >
																		
                    <span className="sr-only">Cost line</span>
                  </th>

                  {sortedOffers.map((offer) => {
                    const total = getProposalTotal(offer);
                    const isBest = offer.id === bestOfferId;

                    return (
                      <th
                        key={offer.id}
                        scope="col"
                        style={{ width: COL_W, minWidth: COL_W }}
                        className={cn(
                          "sticky top-0 z-20 snap-start border-b px-3 pb-3 pt-2.5 text-left align-top font-normal",
                          isBest
                            ? cn(BEST_HEAD_BG, "border-[var(--erander-action)]")
                            : "border-[var(--erander-border)] bg-[var(--erander-white)]"
                        )}
                      >
                        <span className="flex h-5 items-center">
                          {isBest ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--erander-action)] px-2 py-0.5 text-[10px] font-extrabold text-[#062b21]">
                              <Check size={10} strokeWidth={3} aria-hidden="true" />
                              Lowest total
                            </span>
                          ) : null}
                        </span>

                        <span className="mt-1 block truncate text-xs font-bold text-[var(--erander-text-muted)]">
                          {getName(offer)}
                        </span>

                        <span className="mt-0.5 block truncate text-lg font-extrabold tabular-nums text-[var(--erander-text)]">
                          {isNum(total) ? formatMoney(total, currency) : "—"}
                        </span>

                        <span className="mt-1 block min-h-[1.25rem] text-xs">
                          {estimate > 0 ? (
                            <DifferenceIndicator
                              original={estimate}
                              proposed={total ?? 0}
                              currency={currency}
                            />
                          ) : null}
                        </span>

                        <button
                          type="button"
                          onClick={() => onReview(offer)}
                          className="mt-2.5 w-full whitespace-nowrap rounded-full bg-[var(--erander-brand)] px-3 py-2 text-[11px] font-extrabold text-white transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] focus-visible:ring-offset-2"
                        >
                          Review and decide
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody >
                {renderSection("Breakdown")}

                {renderRow(
                  "items",
                  "Items",
                  (offer) => Number(offer.proposed_item_total) || 0
                )}

                {renderRow(
                  "service",
                  "Service fee",
                  (offer) => Number(offer.proposed_service_fee) || 0
                )}

                {renderRow(
                  "delivery",
                  "Delivery fee",
                  (offer) => Number(offer.proposed_delivery_fee) || 0
                )}

                {renderRow(
                  "other",
                  "Other fees",
                  (offer) => Number(offer.proposed_other_fees) || 0
                )}

                {renderRow("extra", "Total fees", (offer) => getExtraFees(offer), {
                  strong: true,
                })}

                {itemRows.length > 0 ? renderSection("Item by item") : null}

                {itemRows.map(([key, label]) =>
                  renderRow(`item-${key}`, label, (offer) => lineTotal(offer, key))
                )}
              </tbody>
            </table>
          </div>

          {/* LEFT FADE (sits just right of the sticky label column) */}
          {canScroll && !atStart && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-px z-20 w-6 bg-gradient-to-r from-[var(--erander-white)] to-transparent"
              style={{ left: LABEL_W }}
            />
          )}

          {/* RIGHT FADE */}
          {canScroll && !atEnd && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-px right-px z-20 w-10 rounded-r-2xl bg-gradient-to-l from-[var(--erander-white)] to-transparent"
            />
          )}
        </div>
      </div>
    </Modal>
  );
}
