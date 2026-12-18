import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import Checkbox from "@/components/Checkbox";
import {

  ChevronDown,
  Clock3,
  History,
  LoaderCircle,
  MessageCircle,
  Scale,
  UserCheck,
} from "lucide-react";

import { toast } from "sonner";
import ProfileLink from "@/components/ProfileLink";
import { getNegotiationRoundCount } from "@/features/negotiation";

import { WorkspacePage } from "@/components/ui";
import ActionMenu from "@/components/ActionMenu";

import {
  formatMoney,
  DifferenceIndicator,
} from "@/features/errands/shared/ErrandTools";

import {
  COLLAPSED_HEIGHT,
  FEE_PARTS,
  formatDate,
  getName,
  getInitials,
  getOfferItems,
  getProposalTotal,
  getOfferStatus,
  getExtraFees,
  getExpiryText,
  getFeeShare,
  HIGH_FEE_SHARE,
  MAX_COMPARE,
} from "./offerUtils";

/* -------------------------------------------------------
   SHARED ACTIONS MENU
------------------------------------------------------- */

export function ErrandActionsMenu({
  ariaLabel = "Errand actions",
}) {
  const items = useMemo(
    () => [
      {
        id: "assign-trusted",
        label: "Assign to a trusted erander",
        description:
          "Send this errand to an erander you already trust",
        icon: UserCheck,
        onClick: () => toast.info("Coming soon."),
      },
      {
        id: "chat-erander",
        label: "Chat any erander",
        description:
          "Message any erander about this errand",
        icon: MessageCircle,
        onClick: () => toast.info("Coming soon."),
      },
    ],
    []
  );

  return (
    <ActionMenu
      items={items}
      ariaLabel={ariaLabel}
      menuWidth={280}
      placement="auto"
      align="bottom-right"
    />
  );
}

/* -------------------------------------------------------
   VIEW TOGGLE
------------------------------------------------------- */

export function OfferViewToggle({ value, onChange }) {
  return (
    <div
      className="inline-flex shrink-0 rounded-xl bg-surface-muted p-1"
      role="group"
      aria-label="Offer display mode"
    >
      {[
        { value: "cards", label: "Cards" },
        { value: "table", label: "Table" },
      ].map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={`rounded-lg px-3.5 py-2 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
            value === option.value
              ? "bg-surface-white text-content shadow-sm"
              : "text-content-muted hover:text-content"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/* -------------------------------------------------------
   OFFER STATUS
------------------------------------------------------- */

function OfferStatus({ status }) {
  const styles = {
    pending:
      "border-amber-200 bg-amber-50 text-amber-800",

    accepted:
      "border-emerald-200 bg-emerald-50 text-emerald-800",

    superseded:
      "border-slate-200 bg-slate-100 text-slate-600",

    rejected:
      "border-rose-200 bg-rose-50 text-rose-700",

    declined:
      "border-rose-200 bg-rose-50 text-rose-700",

    expired:
      "border-slate-200 bg-slate-100 text-slate-500",

    withdrawn:
      "border-slate-200 bg-slate-100 text-slate-500",

    cancelled:
      "border-slate-200 bg-slate-100 text-slate-500",

    canceled:
      "border-slate-200 bg-slate-100 text-slate-500",

    completed:
      "border-emerald-200 bg-emerald-50 text-emerald-800",
  };

  const labels = {
    pending: "Awaiting your decision",
    accepted: "Accepted",
    superseded: "Superseded",
    rejected: "Rejected",
    declined: "Declined",
    expired: "Expired",
    withdrawn: "Withdrawn",
    cancelled: "Cancelled",
    canceled: "Cancelled",
    completed: "Completed",
  };

  const normalizedStatus = String(
    status || "pending"
  )
    .trim()
    .toLowerCase();

  const style =
    styles[normalizedStatus] ||
    "border-line bg-surface-muted text-content-muted";

  const label =
    labels[normalizedStatus] ||
    normalizedStatus.replace(/[_-]/g, " ");

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${style}`}
    >
      <span
        className="h-1.5 w-1.5 rounded-full bg-current"
        aria-hidden="true"
      />

      {label}
    </span>
  );
}

/* -------------------------------------------------------
   AVATAR
------------------------------------------------------- */

function Avatar({ offer, size = "md" }) {
  const name = getName(offer);

  const url =
    offer.erander_avatar_url || offer.avatar_url;

  const dimension =
    size === "lg"
      ? "h-14 w-14 text-base"
      : "h-12 w-12 text-sm";

  return url ? (
    <img
      src={url}
      alt=""
      className={`${dimension} shrink-0 p-0.5 border rounded-full object-cover`}
    />
  ) : (
    <div
      className={`${dimension} flex shrink-0 items-center justify-center rounded-full bg-brand-navy font-extrabold text-brand-mint`}
    >
      {getInitials(name)}
    </div>
  );
}

/* -------------------------------------------------------
   BADGES
------------------------------------------------------- */

function Badge({ tone = "success", children }) {
  const tones = {
    success:
      "border-emerald-100 bg-success-soft text-success-dark",

    warning:
      "border-amber-100 bg-amber-50 text-amber-800",

    neutral:
      "border-line bg-surface-muted text-content-muted",
  };

  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-bold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

function OfferBadges({
  offer,
  isLowest,
  isLatest,
}) {
  const feeShare = getFeeShare(offer);

  return (
    <>
      {isLowest && <Badge>Lowest price</Badge>}

      {isLatest && (
        <Badge tone="neutral">Latest</Badge>
      )}

      {feeShare > HIGH_FEE_SHARE && (
        <Badge tone="warning">
          Fees {Math.round(feeShare * 100)}% of total
        </Badge>
      )}
    </>
  );
}

/* -------------------------------------------------------
   CHAT BUTTON (with spinner)
------------------------------------------------------- */

/**
 * Fires the parent's `onOpenChat` and shows a spinner while it's pending.
 *
 * Behaviour:
 * - If `onOpenChat` returns a promise, the spinner stays until it settles.
 * - If it returns a non-promise (or nothing), the spinner stays for a short
 *   debounce window so fast/synchronous opens still feel responsive.
 * - Errors are surfaced as a toast so the button never gets stuck.
 */
function ChatButton({
  offer,
  onOpenChat,
  size = "md",
  ariaLabel,
  className = "",
}) {
  const [opening, setOpening] = useState(false);
  const mountedRef = useRef(true);

  useLayoutEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleClick = useCallback(async () => {
    if (opening) return;
    if (typeof onOpenChat !== "function") return;

    setOpening(true);

    let promise;
    try {
      promise = onOpenChat(offer);
    } catch (error) {
      // Synchronous throw — release the spinner and surface the error.
      if (mountedRef.current) setOpening(false);
      toast.error(error?.message || "We couldn't open the chat.");
      return;
    }

    if (promise && typeof promise.then === "function") {
      try {
        await promise;
      } catch (error) {
        if (mountedRef.current) {
          toast.error(error?.message || "We couldn't open the chat.");
        }
      } finally {
        if (mountedRef.current) setOpening(false);
      }
      return;
    }

    // Non-promise path: keep the spinner up long enough to register the click.
    window.setTimeout(() => {
      if (mountedRef.current) setOpening(false);
    }, 2300);
  }, [offer, onOpenChat, opening]);

  const dimensionClass =
    size === "sm"
      ? "min-h-9 px-3 py-2 text-xs"
      : "min-h-8 px-3 py-1.5 text-xs";

  const iconSize = size === "sm" ? 13 : 15;

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={opening}
      aria-busy={opening}
      aria-label={opening ? "Opening chat…" : ariaLabel}
      className={[
        "inline-flex items-center justify-center gap-2 rounded-xl border border-brand-green bg-surface-white font-bold text-success-dark transition",
        "hover:bg-[color-mix(in_srgb,var(--erander-action)_5%,transparent)]",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-green",
        "disabled:cursor-wait disabled:opacity-70",
        dimensionClass,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {opening ? (
        <>
          <LoaderCircle
            size={iconSize}
            className="animate-spin"
            aria-hidden="true"
          />
          <span>Opening…</span>
        </>
      ) : (
        <>
          <MessageCircle size={iconSize} aria-hidden="true" />
          <span>Chat</span>
        </>
      )}
    </button>
  );
}

/* -------------------------------------------------------
   COLLAPSIBLE BODY
------------------------------------------------------- */

function CollapsibleBody({
  children,
  maxHeight = COLLAPSED_HEIGHT,
}) {
  const innerRef = useRef(null);
  const regionId = useId();

  const [contentHeight, setContentHeight] =
    useState(0);

  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    const element = innerRef.current;

    if (!element) {
      return undefined;
    }

    const measure = () => {
      setContentHeight(element.offsetHeight);
    };

    measure();

    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }

    const observer = new ResizeObserver(measure);

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  const overflowing =
    contentHeight > maxHeight + 24;

  const collapsed = overflowing && !open;

  return (
    <div>
      <div
        id={regionId}
        className="relative overflow-hidden transition-[max-height] duration-300 ease-out"
        style={{
          maxHeight: collapsed
            ? maxHeight
            : contentHeight > 0
              ? contentHeight
              : undefined,
        }}
      >
        <div ref={innerRef}>
          {children}
        </div>

        {collapsed && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface-white to-transparent"
          />
        )}
      </div>

      {overflowing && (
        <button
          type="button"
          onClick={() =>
            setOpen((current) => !current)
          }
          aria-expanded={open}
          aria-controls={regionId}
          className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-brand transition hover:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {open ? "Show less" : "Show full offer"}

          <ChevronDown
            size={16}
            aria-hidden="true"
            className={`transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------
   COMPARE CHECKBOX
------------------------------------------------------- */

function CompareCheck({
  offer,
  selected,
  disabled,
  onToggle,
}) {
  return (
    <label
      className={`inline-flex items-center gap-2 text-xs font-semibold ${
        disabled
          ? "cursor-not-allowed text-content-subtle"
          : "cursor-pointer text-content-muted"
      }`}
    >
      <Checkbox
        
        checked={selected}
        disabled={disabled}
        onChange={() => onToggle(offer.id)}
      />

      Compare
    </label>
  );
}

/* -------------------------------------------------------
   OFFER CARD
------------------------------------------------------- */

export function OfferCard({
  offer,
  currency,
  estimate,
  isLowest,
  isLatest,
  selected,
  compareFull,
  onToggleCompare,
  onReview,
  onViewDetails,
  onOpenChat,
  onViewNegotiationHistory,
}) {
  const name = getName(offer);
  const total = getProposalTotal(offer);
  const status = getOfferStatus(offer);
  const isPending = status === "pending";
  const isAccepted = status === "accepted";

  const items = getOfferItems(offer);
  const expiryText = getExpiryText(offer);

  const parts = FEE_PARTS.map((part) => ({
    ...part,
    value: Math.max(
      0,
      Number(offer[part.key]) || 0
    ),
  }));

  const partsTotal = parts.reduce(
    (sum, part) => sum + part.value,
    0
  );

  return (
    <article
      className={`relative flex flex-col overflow-hidden rounded-2xl border bg-surface-white shadow-erander-card transition ${
        selected
          ? "border-brand ring-2 ring-[color-mix(in_srgb,var(--erander-brand)_10%,transparent)]"
          : "border-line"
      }`}
    >
      <header className="p-5 pb-4 sm:p-6 sm:pb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Avatar offer={offer} />

            <div className="min-w-0">
              <h3 className="truncate text-base font-extrabold tracking-tight text-content">
                <ProfileLink profileId={offer.offered_by}>{name}</ProfileLink>
              </h3>

              <p className="mt-0.5 text-xs text-content-muted">
                Submitted an offer
              </p>
            </div>
          </div>

          <div className="shrink-0 text-right">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-content-subtle">
              Proposed total
            </p>

            <p className="mt-1 text-xl font-extrabold tracking-tight tabular-nums text-content">
              {formatMoney(total, currency)}
            </p>

            {estimate > 0 && total !== null && (
              <div className="mt-1.5 flex justify-end">
                <DifferenceIndicator
                  original={estimate}
                  proposed={total}
                  currency={currency}
                  showPercentage
                />
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-2">
          {isPending && (
            <OfferBadges
              offer={offer}
              isLowest={isLowest}
              isLatest={isLatest}
            />
          )}

          <OfferStatus status={status} />

          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-content-muted">
            <Clock3
              size={12}
              aria-hidden="true"
            />

            Sent{" "}
            {formatDate(
              offer.created_at || offer.createdAt
            )}
          </span>

          {expiryText && isPending && (
            <span className="whitespace-nowrap text-xs font-semibold text-amber-800">
              {expiryText}
            </span>
          )}
        </div>
      </header>

      <div className="flex-1 border-t border-line px-5 py-5 sm:px-6">
        <CollapsibleBody>
          <div className="space-y-5">
            {offer.offer_message ? (
              <p className="whitespace-pre-wrap border-l-4 border-brand-green pl-4 text-sm leading-6 text-content">
                {offer.offer_message}
              </p>
            ) : (
              <p className="text-sm text-content-muted">
                This erander did not include a message.
              </p>
            )}

            {Array.isArray(offer.media) && offer.media.length > 0 ? (
              <div>
                <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-content-muted">Images attached to this offer</h4>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {offer.media.map((image) => <a key={image.id} href={image.url} target="_blank" rel="noreferrer" className="overflow-hidden rounded-xl border border-line"><img src={image.url} alt={image.original_filename || "Offer image"} loading="lazy" className="h-32 w-full object-cover" /></a>)}
                </div>
              </div>
            ) : null}

            {partsTotal > 0 && (
              <div>
                <div
                  className="flex h-2.5 overflow-hidden rounded-full bg-surface-muted"
                  role="img"
                  aria-label="Breakdown of the proposed total"
                >
                  {parts.map((part) =>
                    part.value > 0 ? (
                      <span
                        key={part.key}
                        className={`h-full ${part.className}`}
                        style={{
                          width: `${
                            (part.value / partsTotal) *
                            100
                          }%`,
                        }}
                      />
                    ) : null
                  )}
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-4">
                  {parts.map((part) => (
                    <div key={part.key}>
                      <dt className="flex items-center gap-1.5 text-xs text-content-muted">
                        <span
                          className={`h-2 w-2 rounded-full ${part.className}`}
                          aria-hidden="true"
                        />

                        {part.label}
                      </dt>

                      <dd className="mt-0.5 text-sm font-bold tabular-nums text-content">
                        {formatMoney(
                          part.value,
                          currency
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {items.length > 0 && (
              <div>
                <h4 className="flex items-baseline gap-2 text-sm font-bold text-content">
                  Proposed items

                  <span className="text-xs font-medium text-content-muted">
                    {items.length}{" "}
                    {items.length === 1
                      ? "item"
                      : "items"}
                  </span>
                </h4>

                <ul className="mt-2 divide-y divide-line border-y border-line">
                  {items.map((item, index) => {
                    const quantity = Number(
                      item.proposed_quantity ??
                        item.quantity ??
                        1
                    );

                    const unitPrice =
                      item.proposed_unit_price;

                    const lineTotal =
                      unitPrice === null ||
                      unitPrice === undefined
                        ? null
                        : Number(unitPrice) * quantity;

                    return (
                      <li
                        key={
                          item.erand_item_id ||
                          item.id ||
                          index
                        }
                        className="flex items-start justify-between gap-4 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="break-words text-sm font-semibold text-content">
                            {item.item_name ||
                              item.name ||
                              item.description ||
                              "Errand item"}
                          </p>

                          <p className="mt-0.5 text-xs text-content-muted">
                            Quantity {quantity}
                          </p>
                        </div>

                        <p className="shrink-0 text-sm font-bold tabular-nums text-content">
                          {formatMoney(
                            lineTotal,
                            currency
                          )}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </CollapsibleBody>
      </div>

      <footer className="flex flex-col gap-3 border-t border-line bg-[color-mix(in_srgb,var(--erander-surface-muted)_40%,transparent)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        {isPending ? (
          <CompareCheck
            offer={offer}
            selected={selected}
            disabled={compareFull && !selected}
            onToggle={onToggleCompare}
          />
        ) : (
          <span className="text-xs font-medium text-content-subtle">
            Previous offer · History
          </span>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onViewNegotiationHistory?.(offer)}
            className="inline-flex min-h-8 items-center justify-center gap-2 rounded-xl border border-line bg-surface-white px-3 py-1.5 text-xs font-bold text-content-muted transition hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <History size={14} aria-hidden="true" />
            {getNegotiationRoundCount(offer)} {getNegotiationRoundCount(offer) === 1 ? "negotiation" : "negotiations"}
          </button>

          <ChatButton
            offer={offer}
            onOpenChat={onOpenChat}
            ariaLabel={`Chat with ${name}`}
          />

          <button
            type="button"
            onClick={() => {
              if (isPending) {
                onReview?.(offer);
              } else if (isAccepted) {
                onViewDetails?.(offer);
              }
            }}
            disabled={!isPending && !isAccepted}
            className="inline-flex min-h-8 items-center justify-center rounded-xl bg-brand-navy px-3 py-1.5 text-xs font-bold text-content-inverse transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending
              ? "Review ↗ Decide"
              : isAccepted
                ? "Details"
                : "Closed"}
          </button>
        </div>
      </footer>
    </article>
  );
}

/* -------------------------------------------------------
   DENSE TABLE
------------------------------------------------------- */

export function OffersTable({
  offers,
  currency,
  estimate,
  lowestId,
  latestId,
  compareIds,
  onToggleCompare,
  onReview,
  onViewDetails,
  onOpenChat,
  onViewNegotiationHistory,
}) {
  const compareFull =
    compareIds.length >= MAX_COMPARE;

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface-white px-5 py-3 shadow-erander-card sm:px-6">
      <table
        className="w-full min-w-[980px] text-left text-sm"
        aria-label="Erander offers"
      >
        <thead>
          <tr className="border-b border-line text-[10px] uppercase tracking-[0.12em] text-content-subtle">
            <th className="py-3 pr-4 font-bold">
              Erander
            </th>

            <th className="px-4 py-3 text-right font-bold">
              Total
            </th>

            <th className="px-4 py-3 text-right font-bold">
              Fees
            </th>

            {estimate > 0 && (
              <th className="px-4 py-3 text-right font-bold">
                Against your estimate
              </th>
            )}

            <th className="px-4 py-3 font-bold">
              Status
            </th>

            <th className="px-4 py-3 font-bold">
              Compare
            </th>

            <th className="py-3 pl-4 text-right font-bold">
              <span className="sr-only">
                Actions
              </span>
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-line">
          {offers.map((offer) => {
            const total = getProposalTotal(offer);
            const status = getOfferStatus(offer);
            const isPending = status === "pending";
            const name = getName(offer);

            const selected = compareIds.some(
              (id) => String(id) === String(offer.id)
            );

            return (
              <tr
                key={offer.id}
                className="transition hover:bg-[color-mix(in_srgb,var(--erander-surface-muted)_40%,transparent)]"
              >
                <td className="py-3.5 pr-4">
                  <div className="flex items-center gap-3">
                    <Avatar offer={offer} />

                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-bold text-content">
                        <span className="truncate">
                          <ProfileLink profileId={offer.offered_by}>{name}</ProfileLink>
                        </span>

                        {isPending && (
                          <OfferBadges
                            offer={offer}
                            isLowest={
                              String(offer.id) ===
                              String(lowestId)
                            }
                            isLatest={
                              String(offer.id) ===
                              String(latestId)
                            }
                          />
                        )}
                      </p>

                      <p className="mt-0.5 text-xs text-content-muted">
                        {formatDate(
                          offer.created_at ||
                            offer.createdAt
                        )}
                      </p>
                    </div>
                  </div>
                </td>

                <td className="px-4 py-3.5 text-right font-extrabold tabular-nums text-content">
                  {formatMoney(total, currency)}
                </td>

                <td className="px-4 py-3.5 text-right tabular-nums text-content-muted">
                  {formatMoney(
                    getExtraFees(offer),
                    currency
                  )}
                </td>

                {estimate > 0 && (
                  <td className="whitespace-nowrap px-4 py-3.5 text-right">
                    {total !== null ? (
                      <DifferenceIndicator
                        original={estimate}
                        proposed={total}
                        currency={currency}
                      />
                    ) : (
                      <span className="text-xs text-content-subtle">
                        —
                      </span>
                    )}
                  </td>
                )}

                <td className="px-4 py-3.5">
                  <OfferStatus status={status} />
                </td>

                <td className="px-4 py-3.5">
                  {isPending ? (
                    <CompareCheck
                      offer={offer}
                      selected={selected}
                      disabled={
                        compareFull && !selected
                      }
                      onToggle={onToggleCompare}
                    />
                  ) : (
                    <span className="text-xs text-content-subtle">
                      —
                    </span>
                  )}
                </td>

                <td className="py-3.5 pl-4 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onViewNegotiationHistory?.(offer)}
                      className="min-h-9 rounded-lg border border-line px-3 py-2 text-xs font-bold text-content-muted hover:bg-surface-muted"
                    >
                      {getNegotiationRoundCount(offer)} negotiations
                    </button>

                    <ChatButton
                      offer={offer}
                      onOpenChat={onOpenChat}
                      size="sm"
                      ariaLabel={`Chat with ${name}`}
                    />

                    <button
                      type="button"
                      onClick={() => {
                        if (isPending) {
                          onReview?.(offer);
                        } else if (status === "accepted") {
                          onViewDetails?.(offer);
                        }
                      }}
                      disabled={!isPending && status !== "accepted"}
                      className="min-h-9 rounded-lg bg-brand-navy px-4 py-2 text-xs font-bold text-content-inverse transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isPending
                        ? "Review"
                        : status === "accepted"
                          ? "Details"
                          : "Closed"}
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* -------------------------------------------------------
   COMPARE BAR
------------------------------------------------------- */

export function CompareBar({
  count,
  onOpen,
  onClear,
}) {
  if (count === 0) {
    return null;
  }

  return (
    <div className="sticky bottom-4 z-20 mx-auto mt-5 flex w-full max-w-xl items-center justify-between gap-3 rounded-2xl border border-line bg-surface-white px-5 py-3 shadow-erander-card">
      <p className="text-xs text-content-muted">
        <span className="font-bold text-content">
          {count}
        </span>{" "}
        selected

        <br />

        {count < 2 ? "Pick at least 2" : ""}
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onClear}
          className="rounded-lg px-3 py-2 text-xs font-semibold text-content-muted underline transition hover:bg-surface hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          Clear
        </button>

        <button
          type="button"
          onClick={onOpen}
          disabled={count < 2}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand-navy px-5 py-2 text-sm font-bold text-content-inverse transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Scale
            size={15}
            aria-hidden="true"
          />

          Compare
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------
   SKELETON / LOADING
------------------------------------------------------- */

function CardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="animate-pulse overflow-hidden rounded-2xl border border-line bg-surface-white shadow-erander-card"
    >
      <div className="flex items-start gap-4 p-6 pb-4">
        <div className="h-12 w-12 shrink-0 rounded-full bg-surface-muted" />

        <div className="flex-1 space-y-2.5">
          <div className="h-4 w-40 rounded bg-surface-muted" />
          <div className="h-3 w-32 rounded bg-surface-muted" />
          <div className="h-6 w-36 rounded-full bg-surface-muted" />
        </div>

        <div className="space-y-2.5">
          <div className="ml-auto h-3 w-20 rounded bg-surface-muted" />
          <div className="ml-auto h-6 w-28 rounded bg-surface-muted" />
          <div className="ml-auto h-6 w-24 rounded-full bg-surface-muted" />
        </div>
      </div>

      <div className="space-y-4 border-t border-line px-6 py-5">
        <div className="space-y-2">
          <div className="h-3 w-full rounded bg-surface-muted" />
          <div className="h-3 w-4/5 rounded bg-surface-muted" />
        </div>

        <div className="h-2.5 w-full rounded-full bg-surface-muted" />

        <div className="grid grid-cols-4 gap-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="space-y-2"
            >
              <div className="h-3 w-14 rounded bg-surface-muted" />
              <div className="h-4 w-20 rounded bg-surface-muted" />
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-line bg-[color-mix(in_srgb,var(--erander-surface-muted)_40%,transparent)] px-6 py-4">
        <div className="h-3 w-40 rounded bg-surface-muted" />
        <div className="h-11 w-40 rounded-xl bg-surface-muted" />
      </div>
    </div>
  );
}

export function OffersLoadingState() {
  const content = (
      <main
        className="mx-auto w-full max-w-[1440px] space-y-0 px-0 sm:px-2 lg:py-8"
        role="status"
        aria-live="polite"
        aria-label="Loading erander offers"
      >
        <span className="sr-only">
          Loading erander offers
        </span>

        <div className="overflow-hidden rounded-2xl border border-line bg-surface-white p-6 shadow-erander-card">
          <div className="h-3 w-32 animate-pulse rounded bg-surface-muted" />
          <div className="mt-4 h-8 w-64 animate-pulse rounded bg-surface-muted" />
          <div className="mt-3 h-4 w-full max-w-xl animate-pulse rounded bg-surface-muted" />

          <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="h-20 animate-pulse rounded-xl bg-surface-muted"
              />
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="h-11 w-full animate-pulse rounded-xl bg-surface-muted sm:w-80" />
          <div className="h-11 w-full animate-pulse rounded-xl bg-surface-muted sm:w-72" />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <CardSkeleton key={index} />
          ))}
        </div>
      </main>
  );
  return <WorkspacePage size="full">{content}</WorkspacePage>;
}

/* -------------------------------------------------------
   MESSAGE PANEL
------------------------------------------------------- */

export function MessagePanel({
  icon: Icon,
  title,
  body,
  tone = "dashed",
  children,
}) {
  return (
    <div
      className={`rounded-2xl p-8 text-center ${
        tone === "dashed"
          ? "border border-dashed border-line-strong bg-surface-white"
          : "border border-line bg-surface-white shadow-erander-card"
      }`}
    >
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--erander-action)_10%,transparent)] text-brand">
        <Icon
          size={26}
          aria-hidden="true"
        />
      </span>

      <h2 className="mt-4 text-lg font-extrabold tracking-tight text-content">
        {title}
      </h2>

      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-content-muted">
        {body}
      </p>

      {children && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {children}
        </div>
      )}
    </div>
  );
}