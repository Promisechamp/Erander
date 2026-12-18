import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Info,
  LoaderCircle,
  MessageSquareText,
  PencilLine,
  Send,
  ShieldCheck,
} from "lucide-react";

import Modal from "@/components/Modal";
import { useWorkspace } from "@/workspaces/WorkspaceContext";
import {
  PriceComparison,
  BudgetMonitor,
  buildProposalItems,
  formatMoney,
} from "@/features/errands/shared/ErrandTools";
import { getLatestNegotiationProposerRole } from "@/features/offers/negotiationUtils";

import { FEE_PARTS, formatDate, getOfferStatus, getName } from "./offerUtils";

/* -------------------------------------------------------------------------- */
/*                         SHARED STYLES (tokens only)                        */
/* -------------------------------------------------------------------------- */

const EASE = [0.22, 1, 0.36, 1];
const AMOUNT_PATTERN = /^\d{1,12}(\.\d{1,2})?$/;

const inputClass = [
  "w-full rounded-xl border border-transparent bg-[var(--erander-surface-muted)] px-4 py-3 text-sm text-[var(--erander-text)] outline-none",
  "transition duration-200 placeholder:text-[var(--erander-text-subtle)] hover:border-[var(--erander-border-strong)]",
  "focus:border-[var(--erander-action)] focus:bg-surface-white focus:[box-shadow:var(--ring-action)]",
  "aria-[invalid=true]:border-[var(--erander-danger)] aria-[invalid=true]:bg-[var(--erander-danger-soft)]",
  "disabled:cursor-not-allowed disabled:opacity-60",
].join(" ");

const cn = (...classes) => classes.filter(Boolean).join(" ");
const num = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);

/* -------------------------------------------------------------------------- */
/*                          AMOUNT FORMATTING HELPERS                         */
/* -------------------------------------------------------------------------- */

function formatAmountForInput(rawValue, locale = "en-NG") {
  const raw = String(rawValue ?? "").replace(/,/g, "").trim();
  if (raw === "") return "";

  const cleaned = raw.replace(/[^\d.]/g, "");
  if (!cleaned) return "";

  const dotIndex = cleaned.indexOf(".");
  const integerPart =
    dotIndex === -1 ? cleaned : cleaned.slice(0, dotIndex);
  const decimalPart =
    dotIndex === -1 ? null : cleaned.slice(dotIndex + 1).replace(/\./g, "");

  const groupedInteger = integerPart
    ? new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(
        Number(integerPart),
      )
    : "0";

  if (decimalPart === null) return groupedInteger;
  return `${groupedInteger}.${decimalPart.slice(0, 2)}`;
}

function parseAmountInput(input) {
  return String(input ?? "").replace(/[^\d.]/g, "");
}

/* -------------------------------------------------------------------------- */
/*                            SMALL PRESENTATION                              */
/* -------------------------------------------------------------------------- */

function Block({ title, icon: Icon, children, className = "" }) {
  return (
    <section className={className}>
      <h3 className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[var(--erander-text-subtle)]">
        {Icon ? <Icon size={14} aria-hidden="true" /> : null}
        {title}
      </h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Callout({ icon: Icon = Info, tone = "action", children }) {
  const tones = {
    action: "bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]",
    info: "bg-[var(--erander-info-soft)] text-[var(--erander-info-text)]",
    warning: "bg-[var(--erander-warning-soft)] text-[var(--erander-warning-text)]",
    muted: "bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]",
  };

  return (
    <div className={cn("flex items-start gap-3 rounded-2xl p-4 text-sm leading-6", tones[tone])}>
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <p className="min-w-0">{children}</p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                     PLAIN BREAKDOWN (no customer estimate)                 */
/* -------------------------------------------------------------------------- */

function ProposalBreakdown({ offer, proposedItems, currency }) {
  const lump = num(offer?.proposed_item_total);
  const showLump = proposedItems.length === 0 && lump > 0;

  return (
    <div>
      <p className="text-sm leading-6 text-[var(--erander-text-muted)]">
        You didn't set an estimate for this errand, so there's nothing to
        compare against. Here is the full breakdown instead.
      </p>

      <dl className="mt-3 divide-y divide-[var(--erander-border-soft)] rounded-2xl bg-[var(--erander-surface)] px-4">
        {proposedItems.map((item, index) => (
          <div
            key={item.erand_item_id || item.id || index}
            className="flex items-start justify-between gap-4 py-3"
          >
            <div className="min-w-0">
              <dt className="break-words text-sm font-bold text-[var(--erander-text)]">
                {item.item_name}
              </dt>
              <p className="mt-0.5 text-xs text-[var(--erander-text-muted)]">
                Quantity {item.proposed_quantity}
              </p>
            </div>
            <dd className="shrink-0 text-sm font-bold tabular-nums text-[var(--erander-text)]">
              {formatMoney(item.proposed_unit_price * item.proposed_quantity, currency)}
            </dd>
          </div>
        ))}

        {showLump ? (
          <div className="flex items-baseline justify-between gap-4 py-3 text-sm">
            <dt className="font-bold text-[var(--erander-text)]">Errand cost</dt>
            <dd className="font-bold tabular-nums text-[var(--erander-text)]">
              {formatMoney(lump, currency)}
            </dd>
          </div>
        ) : null}

        {FEE_PARTS.map((part) => (
          <div key={part.key} className="flex items-baseline justify-between gap-4 py-3 text-sm">
            <dt className="text-[var(--erander-text-muted)]">{part.label}</dt>
            <dd className="font-semibold tabular-nums text-[var(--erander-text)]">
              {formatMoney(num(offer?.[part.key]), currency)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               AMOUNT INPUT                                 */
/* -------------------------------------------------------------------------- */

function AmountInput({ id, label, value, onChange, currency, error, hint, compact = false }) {
  const displayValue = formatAmountForInput(value);

  return (
    <div>
      <label
        htmlFor={id}
        className={cn(
          "block font-bold text-[var(--erander-text)]",
          compact ? "sr-only" : "mb-1.5 text-sm"
        )}
      >
        {label}
      </label>

      <div className="relative">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--erander-text-subtle)]"
        >
          {currency}
        </span>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={displayValue}
          onChange={(event) => onChange(parseAmountInput(event.target.value))}
          aria-invalid={Boolean(error)}
          placeholder="0.00"
          className={cn(inputClass, "pl-14 text-right font-bold tabular-nums", compact && "py-2.5")}
        />
      </div>

      {hint && !error ? (
        <p className="mt-1.5 text-xs leading-5 text-[var(--erander-text-muted)]">{hint}</p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs font-semibold text-[var(--erander-danger-text)]">
          <AlertCircle size={13} className="mt-px shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               COUNTER MODAL                                */
/* -------------------------------------------------------------------------- */

function CounterModal({
  offer,
  errandId,
  name,
  currency,
  proposedItems,
  proposedTotal,
  estimate,
  mode = "counter",
  onClose,
  onSent,
}) {
  const isEdit = mode === "edit";
  const reduce = useReducedMotion();
  const noItems = proposedItems.length === 0;

  const [items, setItems] = useState(() =>
    proposedItems.map((item) => ({
      erand_item_id: item.erand_item_id || item.id,
      proposed_quantity: String(item.proposed_quantity ?? item.quantity ?? 1),
      proposed_unit_price: String(item.proposed_unit_price ?? 0),
      notes: item.notes || "",
      item_name: item.item_name || "Item",
    }))
  );
  const [lump, setLump] = useState(() => String(num(offer?.proposed_item_total)));
  const [fees, setFees] = useState({
    service: String(offer?.proposed_service_fee ?? 0),
    delivery: String(offer?.proposed_delivery_fee ?? 0),
    other: String(offer?.proposed_other_fees ?? 0),
  });
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const itemsSum = items.reduce(
    (sum, row) => sum + num(row.proposed_unit_price) * num(row.proposed_quantity),
    0
  );
  const newTotal =
    (noItems ? num(lump) : itemsSum) + num(fees.service) + num(fees.delivery) + num(fees.other);
  const delta = newTotal - num(proposedTotal);
  const changed = Math.abs(delta) >= 0.005;
  const overBudget = estimate > 0 && newTotal > estimate;

  const ws = useWorkspace();

  function clear(key) {
    setErrors((current) => (current[key] ? { ...current, [key]: "" } : current));
  }

  function validate() {
    const next = {};
    const bad = (value) => !AMOUNT_PATTERN.test(String(value).trim());
    const msg = "Enter an amount with up to two decimal places.";

    if (noItems && bad(lump)) next.lump = msg;
    items.forEach((row) => {
      if (bad(row.proposed_unit_price)) next[`item_${row.erand_item_id}`] = msg;
    });
    if (bad(fees.service)) next.service = msg;
    if (bad(fees.delivery)) next.delivery = msg;
    if (bad(fees.other)) next.other = msg;

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;

    if (!validate()) {
      toast.error("Please correct the highlighted amounts.");
      return;
    }

    const terms = {
      items: items.map(({ item_name, ...row }) => row),
      ...(noItems ? { proposed_items_total: String(lump) } : {}),
      proposed_service_fee: fees.service,
      proposed_delivery_fee: fees.delivery,
      proposed_other_fees: fees.other,
      message,
    };

    setSaving(true);
    try {
      if (isEdit) {
        await ws.api.editLatestProposal(errandId, offer.id, terms);
        toast.success("Your latest counter-proposal was updated.");
      } else {
        await ws.api.counterOffer(errandId, offer.id, terms);
        toast.success("Your counter-proposal has been sent to the erander.");
      }
      await onSent?.();
    } catch (error) {
      toast.error(error?.message || "Unable to send your counter-proposal.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      isOpen
      onClose={() => !saving && onClose()}
      dismissible={!saving}
      loading={saving}
      icon={PencilLine}
      title={isEdit ? "Edit your last counter-proposal" : "Modify the terms"}
      subtitle={isEdit ? `Still awaiting ${name}'s reply` : `Counter ${name}'s offer`}
      description={isEdit ? "You can change this until the erander replies. After that it is locked." : "Adjust the prices and fees you're willing to agree to."}
      size="lg"
      position="center"
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={saving} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" form="counter-form" disabled={saving} className="btn-green">
            {saving ? (
              <>
                <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                Sending…
              </>
            ) : (
              <>
                <Send size={16} aria-hidden="true" />
                {isEdit ? "Save changes" : "Send counter-proposal"}
              </>
            )}
          </button>
        </div>
      }
    >
      <form id="counter-form" onSubmit={submit} noValidate className="space-y-6 pb-1">
        <Callout icon={Info} tone="muted">
          The erander will review your changes.
          They must accept them or send a revised proposal before the agreement
          is confirmed.
        </Callout>

        {noItems ? (
          <Block title="Errand cost">
            <div className="sm:max-w-sm">
              <AmountInput
                id="counter-lump"
                label="Total errand cost"
                currency={currency}
                value={lump}
                onChange={(value) => {
                  setLump(value);
                  clear("lump");
                }}
                error={errors.lump}
                hint={
                  estimate > 0
                    ? `The customer's estimate was ${formatMoney(estimate, currency)}.`
                    : "What you're willing to pay for the errand itself."
                }
              />
            </div>
          </Block>
        ) : (
          <Block title="Item prices">
            <ul className="space-y-2.5">
              {items.map((row, index) => {
                const original = num(proposedItems[index]?.proposed_unit_price);
                return (
                  <li
                    key={row.erand_item_id}
                    className="grid gap-3 rounded-2xl bg-[var(--erander-surface)] p-4 sm:grid-cols-[minmax(0,1fr)_190px] sm:items-start"
                  >
                    <div className="min-w-0">
                      <p className="break-words text-sm font-extrabold text-[var(--erander-text)]">
                        {row.item_name || `Item ${index + 1}`}
                      </p>
                      <p className="mt-1 text-xs tabular-nums text-[var(--erander-text-muted)]">
                        Quantity {row.proposed_quantity} · offered at {formatMoney(original, currency)} each
                      </p>
                    </div>

                    <div>
                      <AmountInput
                        id={`counter-item-${row.erand_item_id}`}
                        label={`Unit price for ${row.item_name}`}
                        compact
                        currency={currency}
                        value={row.proposed_unit_price}
                        error={errors[`item_${row.erand_item_id}`]}
                        onChange={(value) => {
                          setItems((rows) =>
                            rows.map((r) =>
                              r.erand_item_id === row.erand_item_id
                                ? { ...r, proposed_unit_price: value }
                                : r
                            )
                          );
                          clear(`item_${row.erand_item_id}`);
                        }}
                      />
                      <p className="mt-1.5 text-right text-xs text-[var(--erander-text-muted)]">
                        Line total{" "}
                        <span className="font-extrabold tabular-nums text-[var(--erander-text)]">
                          {formatMoney(num(row.proposed_unit_price) * num(row.proposed_quantity), currency)}
                        </span>
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Block>
        )}

        <Block title="Fees">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              ["service", "Service fee"],
              ["delivery", "Delivery fee"],
              ["other", "Other fees"],
            ].map(([key, label]) => (
              <AmountInput
                key={key}
                id={`counter-${key}`}
                label={label}
                currency={currency}
                value={fees[key]}
                error={errors[key]}
                onChange={(value) => {
                  setFees((current) => ({ ...current, [key]: value }));
                  clear(key);
                }}
              />
            ))}
          </div>
        </Block>

        <Block title="Message" icon={MessageSquareText}>
          <label htmlFor="counter-message" className="sr-only">
            Message to the other party
          </label>
          <textarea
            id="counter-message"
            rows={3}
            maxLength={2000}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Explain the changes you're proposing (optional)"
            className={cn(inputClass, "min-h-24 resize-y leading-6")}
          />
          <p className="mt-1.5 text-right text-xs font-semibold tabular-nums text-[var(--erander-text-subtle)]">
            {message.length}/2000
          </p>
        </Block>

        <div className="rounded-2xl bg-[var(--erander-brand)] p-4 text-content-inverse sm:p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[var(--erander-inverse-70)]">Your proposed total</p>
              <p className="mt-0.5 break-words text-3xl font-black tabular-nums tracking-tight text-[var(--erander-action)]">
                {formatMoney(newTotal, currency)}
              </p>
            </div>

            <AnimatePresence initial={false} mode="wait">
              {changed ? (
                <motion.p
                  key={delta > 0 ? "up" : "down"}
                  initial={reduce ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: EASE }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--erander-inverse-10)] px-3 py-1.5 text-xs font-bold tabular-nums"
                >
                  {delta > 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                  {formatMoney(Math.abs(delta), currency)} {delta > 0 ? "more" : "less"} than their offer
                </motion.p>
              ) : (
                <motion.p
                  key="same"
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-xs font-semibold text-[var(--erander-inverse-70)]"
                >
                  Same as their current offer
                </motion.p>
              )}
            </AnimatePresence>
          </div>

          {estimate > 0 ? (
            <p className="mt-2 text-xs font-semibold text-[var(--erander-inverse-70)]">
              {overBudget
                ? `${formatMoney(newTotal - estimate, currency)} over the customer's budget of ${formatMoney(estimate, currency)}`
                : `${formatMoney(estimate - newTotal, currency)} under the customer's budget of ${formatMoney(estimate, currency)}`}
            </p>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/*                                REVIEW MODAL                                */
/* -------------------------------------------------------------------------- */

export default function ReviewModal({
  offer,
  errandId,
  currency,
  originalItems,
  estimate,
  proposedTotal,
  accepting,
  onClose,
  onAccept,
  onCounterSent,
}) {
  const [counterOpen, setCounterOpen] = useState(false);
  const [counterMode, setCounterMode] = useState("counter");

  const name = getName(offer);
  const status = getOfferStatus(offer);
  const isWaitingForErander =
    getLatestNegotiationProposerRole(offer) === "customer";
  const canAccept = status === "pending" && !accepting && !isWaitingForErander;
  const canCounter = canAccept;
  // Your last counter can be edited only until the erander replies.
  const canEditLastCounter =
    status === "pending" &&
    !accepting &&
    isWaitingForErander &&
    Array.isArray(offer?.negotiation_history) &&
    offer.negotiation_history.length >= 2;
  const hasEstimate = estimate > 0;

  const proposedItems = useMemo(
    () => buildProposalItems(offer, originalItems),
    [offer, originalItems]
  );
  const itemNotes = proposedItems.filter((item) => item.notes);

  useEffect(() => setCounterOpen(false), [offer?.id]);

  const statusLabel =
    status === "pending"
      ? isWaitingForErander
        ? "Awaiting erander response"
        : "Awaiting your decision"
      : status === "expired"
        ? "Expired"
        : status === "withdrawn"
          ? "Withdrawn"
          : status;

  const overBudget = hasEstimate && proposedTotal !== null && proposedTotal > estimate;
  const diff = hasEstimate && proposedTotal !== null ? Math.abs(proposedTotal - estimate) : 0;

  return (
    <>
      <Modal
        isOpen
        onClose={() => {
          if (!accepting) onClose();
        }}
        title={`Offer from ${name}`}
        description={`Submitted ${formatDate(offer.created_at || offer.createdAt)}`}
        size="2xl"
        position="center"
        closeOnOverlayClick={!accepting && !counterOpen}
        closeOnEscape={!accepting && !counterOpen}
        footer={
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
            {canEditLastCounter ? (
              <button
                type="button"
                onClick={() => {
                  setCounterMode("edit");
                  setCounterOpen(true);
                }}
                className="btn-secondary"
              >
                <PencilLine size={16} aria-hidden="true" />
                Edit my last counter
              </button>
            ) : null}

            {canCounter ? (
              <button type="button" onClick={() => { setCounterMode("counter"); setCounterOpen(true); }} className="btn-secondary">
                <PencilLine size={16} aria-hidden="true" />
                Modify terms
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => onAccept(offer)}
              disabled={!canAccept}
              className="btn-green"
            >
              {accepting ? (
                <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 size={17} aria-hidden="true" />
              )}
              Accept offer
            </button>
          </div>
        }
      >
        <div className="space-y-6 pb-1">
          <div className="rounded-2xl bg-[var(--erander-brand)] p-5 text-content-inverse sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[var(--erander-inverse-70)]">Proposed total</p>
                <p className="mt-1 break-words text-3xl font-black tabular-nums tracking-tight text-[var(--erander-action)] sm:text-4xl">
                  {formatMoney(proposedTotal, currency)}
                </p>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--erander-inverse-10)] px-3 py-1.5 text-xs font-bold">
                <Clock3 size={13} aria-hidden="true" />
                {statusLabel}
              </span>
            </div>

            {hasEstimate && proposedTotal !== null ? (
              <p className="mt-3 text-xs font-semibold text-[var(--erander-inverse-70)]">
                {diff < 0.005
                  ? "Exactly on your budget"
                  : overBudget
                    ? `${formatMoney(diff, currency)} over your budget of ${formatMoney(estimate, currency)}`
                    : `${formatMoney(diff, currency)} under your budget of ${formatMoney(estimate, currency)}`}
              </p>
            ) : null}
          </div>

          {offer.offer_message ? (
            <Block title={`Message from ${name}`} icon={MessageSquareText}>
              <p className="whitespace-pre-wrap rounded-2xl border-l-4 border-[var(--erander-action)] bg-[var(--erander-surface)] p-4 text-sm leading-6 text-[var(--erander-text)]">
                {offer.offer_message}
              </p>
            </Block>
          ) : null}

          {Array.isArray(offer.media) && offer.media.length > 0 ? (
            <Block title="Images attached to this offer">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {offer.media.map((image) => (
                  <a
                    key={image.id}
                    href={image.url}
                    target="_blank"
                    rel="noreferrer"
                    className="group overflow-hidden rounded-xl bg-[var(--erander-surface-muted)] ring-1 ring-inset ring-[var(--erander-border)]"
                  >
                    <img
                      src={image.url}
                      alt={image.original_filename || "Offer image"}
                      loading="lazy"
                      className="h-28 w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  </a>
                ))}
              </div>
            </Block>
          ) : null}

          <Block title="Price breakdown">
            {hasEstimate ? (
              <PriceComparison
                originalItems={originalItems}
                proposedItems={proposedItems}
                originalTotal={estimate}
                proposedTotal={proposedTotal}
                acceptedOffer={offer}
                currency={currency}
              />
            ) : (
              <ProposalBreakdown offer={offer} proposedItems={proposedItems} currency={currency} />
            )}
          </Block>

          {itemNotes.length > 0 ? (
            <Block title="Notes on individual items">
              <ul className="divide-y divide-[var(--erander-border-soft)] rounded-2xl bg-[var(--erander-surface)] px-4">
                {itemNotes.map((item, index) => (
                  <li key={item.erand_item_id || item.id || index} className="py-3">
                    <p className="text-sm font-bold text-[var(--erander-text)]">{item.item_name}</p>
                    <p className="mt-1 text-sm leading-6 text-[var(--erander-text-muted)]">{item.notes}</p>
                  </li>
                ))}
              </ul>
            </Block>
          ) : null}

          {hasEstimate && proposedTotal !== null ? (
            <BudgetMonitor
              budget={estimate}
              proposedTotal={proposedTotal}
              approved={false}
              currency={currency}
            />
          ) : null}

          {isWaitingForErander ? (
            <Callout icon={Clock3} tone="info">
              Your revised proposal has been sent. The erander must
              accept it or send a revised proposal before you can respond again.
            </Callout>
          ) : (
            <Callout icon={ShieldCheck}>
              Accepting the latest proposal assigns {name} to your errand at{" "}
              <strong>{formatMoney(proposedTotal, currency)}</strong> and
              confirms the agreement. You can then fund the errand.
            </Callout>
          )}
        </div>
      </Modal>

      {counterOpen ? (
        <CounterModal
          offer={offer}
          errandId={errandId}
          name={name}
          currency={currency}
          proposedItems={proposedItems}
          proposedTotal={proposedTotal}
          estimate={estimate}
          mode={counterMode}
          onClose={() => setCounterOpen(false)}
          onSent={async () => {
            await onCounterSent?.();
            setCounterOpen(false);
            onClose();
          }}
        />
      ) : null}
    </>
  );
}