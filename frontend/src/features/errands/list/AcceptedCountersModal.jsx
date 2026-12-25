import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Loader2,
  MessageSquare,
  ReceiptText,
} from "lucide-react";
import Modal from "@/components/Modal";
import ProfileLink from "@/components/ProfileLink";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { formatMoney as formatAmount } from "@/components/ui/utils";
import NegotiationTimeline from "@/features/negotiation/NegotiationTimeline";
import { getProposalContext } from "@/features/negotiation/proposalContext";

/* -------------------------------------------------------------------------- */
/* CHIP (used in ErrandCard / ErrandList)                                     */
/* -------------------------------------------------------------------------- */

export function AcceptedChip({ errand, onClick }) {
  const count = Number(errand.accepted_counters_count) || 0;
  const [params, setParams] = useSearchParams();
  const linked = params.get("accepted") === errand.id;

  useEffect(() => {
    if (!linked || !count) return;
    onClick(errand);
    setParams(
      (p) => {
        p.delete("accepted");
        return p;
      },
      { replace: true }
    );
  }, [linked, count, errand, onClick, setParams]);

  if (!count) return null;

  return (
    <button
      type="button"
      onClick={() => onClick(errand)}
      className="my-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--erander-action)] px-3 py-1.5 text-xs font-extrabold text-[#072a1f] shadow-sm transition hover:bg-[var(--erander-action-hover)] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] focus-visible:ring-offset-2"
    >
      <CheckCircle2 size={13} aria-hidden="true" />
      {count} accepted counter{count > 1 ? "s" : ""}: choose an erander
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* HELPERS                                                                    */
/* -------------------------------------------------------------------------- */

const nameOf = (o) =>
  o.erander_display_name ||
  [o.erander_first_name, o.erander_last_name].filter(Boolean).join(" ") ||
  "Erander";

function when(value) {
  const date = new Date(value || "");
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

function Figure({ label, value, highlight = false }) {
  return (
    <div
      className={`min-w-0 rounded-xl p-3 ${
        highlight
          ? "border border-[var(--erander-success-soft)] bg-success-soft"
          : "bg-surface-muted"
      }`}
    >
      <dt
        className={`text-[11px] font-bold ${
          highlight ? "text-success-dark" : "text-content-muted"
        }`}
      >
        {label}
      </dt>
      <dd
        className={`mt-1 break-words tabular-nums ${
          highlight
            ? "text-lg font-extrabold text-success-dark"
            : "text-sm font-bold text-content"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* OFFER CARD                                                                 */
/* -------------------------------------------------------------------------- */

function AcceptedCounter({ offer, currency, onAssign }) {
  const [showHistory, setShowHistory] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);

  const context = getProposalContext(offer);
  const name = nameOf(offer);
  const money = (value) => formatAmount(value, currency, { empty: "Not set" });
  const difference =
    context.total !== null && context.firstTotal !== null
      ? context.total - context.firstTotal
      : null;
  const items = Array.isArray(offer.items) ? offer.items : [];

  const fees = [
    ...(items.length ? [] : [["Errand cost", offer.proposed_item_total]]),
    ["Service fee", offer.proposed_service_fee],
    ["Delivery fee", offer.proposed_delivery_fee],
    ["Other fees", offer.proposed_other_fees],
  ];

  return (
    <li className="overflow-hidden rounded-2xl border border-line bg-surface-white shadow-erander-card">
      {/* 1. HEADER */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line-soft p-4 sm:px-5">
        <div className="min-w-0">
          <h3 className="truncate text-base font-extrabold text-content">
            <ProfileLink profileId={offer.offered_by}>{name}</ProfileLink>
          </h3>
          <p className="mt-1 flex items-center gap-1.5 text-xs font-bold text-success-dark">
            <CheckCircle2 size={13} aria-hidden="true" />
            Accepted your counter
            {context.acceptedAt ? ` · ${when(context.acceptedAt)}` : ""}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-extrabold text-success-dark">
          Not assigned yet
        </span>
      </div>

      {/* 2. PRICE SUMMARY */}
      <div className="space-y-4 p-4 sm:p-5">
        <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <Figure label="Accepted counter" value={money(context.total)} highlight />
          <Figure label={`${name}'s first offer`} value={money(context.firstTotal)} />
          <Figure
            label="Difference"
            value={
              difference === null || difference === 0
                ? "No change"
                : `${money(Math.abs(difference))} ${difference < 0 ? "less" : "more"}`
            }
          />
        </dl>

        {/* 3. CONTEXT NOTE */}
        <p className="text-xs leading-5 text-content-muted">
          {context.earlierCounters === 0
            ? "Yours was the only counter-proposal in this negotiation."
            : `${context.earlierCounters} counter-proposal${
                context.earlierCounters === 1 ? " was" : "s were"
              } exchanged before the one ${name} accepted.`}
          {context.edited
            ? " You edited the accepted counter before they replied."
            : ""}
        </p>

        {/* 4. OPTIONAL MESSAGE */}
        {context.message ? (
          <div className="flex items-start gap-2.5 rounded-xl bg-surface-muted p-3 text-sm leading-6 text-content">
            <MessageSquare
              size={15}
              className="mt-0.5 shrink-0 text-content-muted"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <span className="block text-[11px] font-bold uppercase tracking-wide text-content-muted">
                Your message
              </span>
              <p className="mt-0.5 whitespace-pre-wrap break-words">{context.message}</p>
            </div>
          </div>
        ) : null}

        {/* 5. COLLAPSIBLE PRICE BREAKDOWN */}
        <div className="rounded-xl border border-line-soft">
          <button
            type="button"
            aria-expanded={showBreakdown}
            onClick={() => setShowBreakdown((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-extrabold text-content transition hover:bg-surface-muted/60"
          >
            <span className="inline-flex items-center gap-2">
              <ReceiptText size={14} className="text-content-muted" aria-hidden="true" />
              Price breakdown
              {items.length > 0 ? (
                <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-bold text-content-muted">
                  {items.length} {items.length === 1 ? "item" : "items"}
                </span>
              ) : null}
            </span>
            <ChevronDown
              size={15}
              className={`text-content-muted transition-transform ${
                showBreakdown ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </button>

          {showBreakdown ? (
            <dl className="divide-y divide-line-soft border-t border-line-soft px-3.5 text-sm">
              {items.map((item, index) => (
                <div
                  key={item.erand_item_id || index}
                  className="flex justify-between gap-3 py-2.5"
                >
                  <dt className="min-w-0 break-words text-content">
                    {item.item_name || `Item ${index + 1}`} ×{" "}
                    {Number(item.proposed_quantity ?? item.quantity ?? 1)}
                  </dt>
                  <dd className="shrink-0 font-bold tabular-nums">
                    {money(
                      Number(item.proposed_unit_price || 0) *
                        Number(item.proposed_quantity ?? 1)
                    )}
                  </dd>
                </div>
              ))}
              {fees.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3 py-2">
                  <dt className="text-content-muted">{label}</dt>
                  <dd className="font-semibold tabular-nums">{money(value)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      </div>

      {/* 6. ACTIONS */}
      <div className="flex flex-col gap-2 border-t border-line-soft bg-surface-muted/40 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <button
          type="button"
          className="btn-secondary justify-center"
          aria-expanded={showHistory}
          onClick={() => setShowHistory((value) => !value)}
        >
          {showHistory ? "Hide" : "See"} history ({context.counters} counter
          {context.counters === 1 ? "" : "s"})
          <ChevronDown
            size={15}
            className={`transition-transform ${showHistory ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          className="btn-green justify-center"
          onClick={() => onAssign(offer)}
        >
          Assign to {name}
        </button>
      </div>

      {/* 7. NEGOTIATION TIMELINE */}
      {showHistory ? (
        <div className="border-t border-line-soft p-4 sm:p-5">
          <NegotiationTimeline
            offer={offer}
            currency={currency}
            viewerRole="customer"
            counterpartName={name}
          />
        </div>
      ) : null}
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/* MODAL                                                                      */
/* -------------------------------------------------------------------------- */

export default function AcceptedCountersModal({ errand, api, onClose, onAssigned }) {
  const [offers, setOffers] = useState(null);
  const [error, setError] = useState("");
  const [chosen, setChosen] = useState(null);
  const [busy, setBusy] = useState(false);
  const id = errand?.id;

  useEffect(() => {
    if (!id) return;
    let live = true;
    setOffers(null);
    setError("");
    api
      .getOffers(id)
      .then((r) => live && setOffers(r?.data?.offers || r?.offers || []))
      .catch(
        (e) => live && setError(e.message || "Couldn’t load the accepted counters.")
      );
    return () => {
      live = false;
    };
  }, [id, api]);

  const currencyOf = (o) => o.currency_code || errand?.currency_code;
  const pending = (offers || []).filter((o) => o.status === "pending");
  const accepted = pending.filter((o) => o.erander_accepted_at);
  const others = pending.length - accepted.length;

  async function assign() {
    setBusy(true);
    try {
      await api.acceptOffer(id, chosen.id);
      toast.success(`Errand assigned to ${nameOf(chosen)}.`);
      setChosen(null);
      onClose();
      onAssigned();
    } catch (e) {
      toast.error(e.message || "The errand wasn’t assigned. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Modal
        isOpen={Boolean(errand) && !chosen}
        onClose={onClose}
        title="Accepted counter proposals"
        subtitle={errand?.title}
        size="lg"
        position="center"
      >
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-danger-border bg-danger-soft p-4 text-sm font-semibold text-danger-text"
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>{error}</p>
          </div>
        ) : !offers ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm font-bold text-content-muted">
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            Loading accepted counters…
          </div>
        ) : !accepted.length ? (
          <div className="rounded-xl border border-dashed border-line bg-surface-muted/50 px-4 py-10 text-center text-sm font-semibold text-content-muted">
            No accepted counters are available right now.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl bg-surface-muted p-3.5 text-sm leading-6 text-content-muted">
              {accepted.length === 1
                ? `${nameOf(accepted[0])} agreed to the prices you proposed.`
                : `${accepted.length} eranders agreed to the prices you proposed. Compare each card below.`}{" "}
              <strong className="font-bold text-content">
                Nothing is assigned yet
              </strong>{" "}
              — choose one erander to assign.
              {others > 0
                ? ` (${others} other pending offer${
                    others === 1 ? " has" : "s have"
                  } not accepted a counter.)`
                : ""}
            </div>

            <ul className="space-y-4">
              {accepted.map((o) => (
                <AcceptedCounter
                  key={o.id}
                  offer={o}
                  currency={currencyOf(o)}
                  onAssign={setChosen}
                />
              ))}
            </ul>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(chosen)}
        onClose={() => !busy && setChosen(null)}
        onConfirm={assign}
        loading={busy}
        title="Assign this errand?"
        description={
          chosen
            ? `${nameOf(chosen)} will be assigned at ${formatAmount(
                chosen.proposed_total,
                currencyOf(chosen),
                { empty: "Not set" }
              )}, the counter you proposed and they accepted. Other pending offers will be closed.`
            : ""
        }
        confirmLabel="Assign errand"
      />
    </>
  );
}
