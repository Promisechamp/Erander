
import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Minus,
  Scale,
  Wallet,
  Maximize2,
} from "lucide-react";

import Modal from "@/components/Modal";
import { StatusBadge } from "@/components/ui";
import { getName } from "@/features/errands/offers-received/offerUtils";
import { formatMoney } from "@/features/errands/shared/ErrandTools";

import NegotiationTimeline from "./NegotiationTimeline";
import {
  getNegotiationEntries,
  getNegotiationRoundCount,
  offerStatusOf,
} from "./negotiationUtils";

function SummaryMetric({
  label,
  value,
  tone = "default",
  icon: Icon,
  onClick,
}) {
  const tones = {
    default: "text-content",
    positive: "text-success-dark",
    negative: "text-warning-text",
    muted: "text-content-muted",
  };

  return (
    <div className="min-w-0 p-3.5 sm:p-4">
      <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.09em] text-content-muted">
        {Icon ? <Icon size={12} aria-hidden="true" /> : null}
        <span className="truncate">{label}</span>
      </div>

      <button
        type="button"
        onClick={onClick}
        aria-label={`View full ${label.toLowerCase()} amount: ${value}`}
        className={`group mt-2 flex w-full min-w-0 items-center gap-1 text-left ${tones[tone]}`}
      >
        <span className="min-w-0 flex-1 truncate text-[15px] font-black tracking-tight tabular-nums sm:text-lg">
          {value}
        </span>

        <Maximize2
          size={12}
          aria-hidden="true"
          className="shrink-0 opacity-40 transition-opacity group-hover:opacity-100"
        />
      </button>
    </div>
  );
}

function AmountDetailModal({ detail, onClose }) {
  return (
    <Modal
      isOpen={Boolean(detail)}
      onClose={onClose}
      title="Amount details"
      description="Full proposal amount"
      icon={Wallet}
      size="sm"
      height="auto"
      position="center"
      resizable={false}
    >
      {detail ? (
        <div className="py-3">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-content-muted">
            {detail.label}
          </p>

          <div className="mt-3 rounded-2xl border border-line bg-surface-muted/50 p-4">
            <p className="break-all text-2xl font-black leading-relaxed tracking-tight text-content tabular-nums sm:text-3xl">
              {detail.value}
            </p>
          </div>

          <p className="mt-3 text-xs text-content-muted">
            Tap outside this window or close it to return to negotiation history.
          </p>
        </div>
      ) : null}
    </Modal>
  );
}

function NegotiationSummary({ offer, currency }) {
  const [selectedAmount, setSelectedAmount] = useState(null);

  const summary = useMemo(() => {
    const entries = getNegotiationEntries(offer);

    const first = Number(entries[0]?.proposed_total);
    const last = Number(entries[entries.length - 1]?.proposed_total);

    const valid =
      entries.length > 0 &&
      Number.isFinite(first) &&
      Number.isFinite(last);

    return {
      valid,
      original: first,
      latest: last,
      difference: valid ? last - first : 0,
    };
  }, [offer]);

  const { valid, original, latest, difference } = summary;

  const changed = valid && difference !== 0;
  const increased = difference > 0;

  const ChangeIcon = increased
    ? ArrowUpRight
    : changed
      ? ArrowDownRight
      : Minus;

  const changeTone = !changed
    ? "muted"
    : increased
      ? "negative"
      : "positive";

  const originalValue = valid
    ? formatMoney(original, currency)
    : "—";

  const latestValue = valid
    ? formatMoney(latest, currency)
    : "—";

  const differenceValue = !valid
    ? "—"
    : changed
      ? `${increased ? "+" : "−"}${formatMoney(
          Math.abs(difference),
          currency
        )}`
      : formatMoney(0, currency);

  return (
    <>
      <section className="mb-6 overflow-hidden rounded-2xl border border-line bg-surface-white">
        <div className="flex items-center justify-between gap-3 border-b border-line-soft px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-erand-action-soft text-erand-action">
              <Wallet size={16} aria-hidden="true" />
            </div>

            <div className="min-w-0">
              <p className="text-xs font-extrabold text-content">
                Price overview
              </p>
              <p className="text-[10px] text-content-muted">
                How the proposed amount changed
              </p>
            </div>
          </div>

          {offerStatusOf(offer) ? (
            <StatusBadge status={offerStatusOf(offer)} />
          ) : null}
        </div>

        <div className="grid grid-cols-3 divide-x divide-line-soft">
          <SummaryMetric
            label="Original"
            value={originalValue}
            onClick={() =>
              setSelectedAmount({
                label: "Original proposal",
                value: originalValue,
              })
            }
          />

          <SummaryMetric
            label="Latest"
            value={latestValue}
            onClick={() =>
              setSelectedAmount({
                label: "Latest proposal",
                value: latestValue,
              })
            }
          />

          <SummaryMetric
            label="Difference"
            value={differenceValue}
            tone={changeTone}
            icon={ChangeIcon}
            onClick={() =>
              setSelectedAmount({
                label: "Proposal difference",
                value: differenceValue,
              })
            }
          />
        </div>

        {changed ? (
          <div className="flex items-center gap-2 border-t border-line-soft bg-surface-muted/50 px-4 py-2.5">
            <ChangeIcon
              size={14}
              className={
                increased ? "text-warning-text" : "text-success-dark"
              }
              aria-hidden="true"
            />

            <p className="text-[11px] font-semibold text-content-secondary">
              The latest proposal is{" "}
              <span
                className={
                  increased ? "text-warning-text" : "text-success-dark"
                }
              >
                {increased ? "higher" : "lower"}
              </span>{" "}
              than the original proposal.
            </p>
          </div>
        ) : null}
      </section>

      <AmountDetailModal
        detail={selectedAmount}
        onClose={() => setSelectedAmount(null)}
      />
    </>
  );
}

export default function NegotiationHistoryModal({
  offer,
  currency = "USD",
  viewerRole = "customer",
  onClose,
}) {
  const rounds = getNegotiationRoundCount(offer);
  const name = offer ? getName(offer) : "";

  const description = offer
    ? rounds === 0
      ? "No counter-offers have been made yet."
      : `${rounds} ${rounds === 1 ? "round" : "rounds"} of negotiation`
    : "";

  return (
    <Modal
      isOpen={Boolean(offer)}
      onClose={onClose}
      title="Negotiation history"
      description={description}
      icon={Scale}
      size="lg"
      height="auto"
      position="center"
      resizable={true}
      bodyClassName="!px-4 !pt-4 !pb-3 sm:!px-6 sm:!pt-5"
    >
      {offer ? (
        <div className="min-w-0">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-muted text-sm font-black text-content">
              {name?.trim()?.charAt(0)?.toUpperCase() || "?"}
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-content">
                {name || "Negotiation participant"}
              </p>
              <p className="mt-0.5 text-xs text-content-muted">
                Negotiation activity and proposal changes
              </p>
            </div>
          </div>

          <NegotiationSummary
            offer={offer}
            currency={currency}
          />

          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-content">
                Activity timeline
              </h3>
              <p className="mt-0.5 text-[11px] text-content-muted">
                Follow every proposal in chronological order.
              </p>
            </div>

            <span className="shrink-0 rounded-full border border-line bg-surface-muted px-2.5 py-1 text-[10px] font-bold tabular-nums text-content-secondary">
              {rounds} {rounds === 1 ? "round" : "rounds"}
            </span>
          </div>

          <NegotiationTimeline
            offer={offer}
            currency={currency}
            viewerRole={viewerRole}
            counterpartName={name}
          />
        </div>
      ) : null}
    </Modal>
  );
}
