import { ArrowDownRight, ArrowUpRight, CheckCircle2, Clock3, MessageSquare, Scale } from "lucide-react";
import { formatMoney } from "@/features/errands/shared/ErrandTools";
import { Badge } from "@/components/ui";
import { getNegotiationEntries, getProposerRole, offerStatusOf } from "./negotiationUtils";

function formatDateTime(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function roleLabel(role, viewerRole, counterpartName) {
  if (role === viewerRole) return "You";
  if (counterpartName) return counterpartName;
  return role === "customer" ? "Customer" : "Erander";
}

function Delta({ current, previous, currency }) {
  const now = Number(current);
  const before = Number(previous);
  if (!Number.isFinite(now) || !Number.isFinite(before) || now === before) return null;
  const up = now > before;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
        up ? "bg-warning-soft text-warning-text" : "bg-success-soft text-success-dark"
      }`}
    >
      <Icon size={12} aria-hidden="true" />
      {formatMoney(Math.abs(now - before), currency)}
    </span>
  );
}

function Entry({ entry, index, previous, isAccepted, isLatest, currency, offer, viewerRole, counterpartName }) {
  const terms = entry?.terms || {};
  const total = entry?.proposed_total;
  // Counter snapshots store item IDs only, so take names from the offer.
  const names = new Map((offer?.items || []).map((item) => [item.erand_item_id, item.item_name]));
  const items = (Array.isArray(terms.items) ? terms.items : []).map((item) => ({
    ...item,
    item_name: item.item_name || names.get(item.erand_item_id),
  }));
  const role = getProposerRole(entry, offer);
  const mine = role === viewerRole;
  const breakdown = [
    ["Items", terms.item_total],
    ["Service fee", terms.proposed_service_fee],
    ["Delivery fee", terms.proposed_delivery_fee],
    ["Other fees", terms.proposed_other_fees],
  ].filter(([, value]) => value !== undefined && value !== null);

  return (
    <li className="relative pl-9 sm:pl-11">
      <span
        aria-hidden="true"
        className={`absolute left-0 top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-surface-white text-[10px] font-extrabold shadow-erander-card sm:h-7 sm:w-7 ${
          isAccepted ? "bg-success text-content-inverse" : mine ? "bg-brand text-content-inverse" : "bg-action-soft text-brand"
        }`}
      >
        {isAccepted ? <CheckCircle2 size={14} /> : index + 1}
      </span>

      <article
        className={`rounded-2xl border bg-surface-white p-4 shadow-erander-card sm:p-5 ${
          isLatest ? "border-action" : "border-line"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-extrabold text-content">
                {index === 0 ? "Original offer" : `Counter-proposal ${index}${mine ? " (yours)" : ""}`}
              </h3>
              {isAccepted ? <Badge tone="success" icon={CheckCircle2}>Accepted agreement</Badge> : null}
              {!isAccepted && isLatest ? <Badge tone="info">Latest</Badge> : null}
              {!isAccepted && isLatest && role === "customer" && offer?.erander_accepted_at ? (
                <Badge tone="success" icon={CheckCircle2}>Accepted by erander</Badge>
              ) : null}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-content-muted">
              <span className="font-bold text-brand">{roleLabel(role, viewerRole, counterpartName)}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1"><Clock3 size={12} aria-hidden="true" />{formatDateTime(entry?.created_at)}</span>
            </p>
          </div>

          {total !== null && total !== undefined ? (
            <div className="text-right">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-content-subtle">Proposed total</p>
              <p className="mt-0.5 text-xl font-extrabold tabular-nums text-content">{formatMoney(Number(total), currency)}</p>
              {previous ? (
                <div className="mt-1 flex justify-end">
                  <Delta current={total} previous={previous.proposed_total} currency={currency} />
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {terms.message ? (
          <div className="mt-3 flex gap-2 rounded-xl bg-surface-muted p-3 text-sm leading-6 text-content">
            <MessageSquare size={15} className="mt-1 shrink-0 text-content-muted" aria-hidden="true" />
            <p className="whitespace-pre-wrap">{terms.message}</p>
          </div>
        ) : null}

        {breakdown.length ? (
          <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {breakdown.map(([label, value]) => (
              <div key={label} className="rounded-xl bg-surface-muted p-2.5">
                <dt className="text-[10px] font-semibold text-content-muted">{label}</dt>
                <dd className="mt-1 text-xs font-bold tabular-nums text-content">{formatMoney(Number(value), currency)}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        {items.length ? (
          <details className="mt-3">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-xs font-bold text-brand">
              <Scale size={14} aria-hidden="true" /> View {items.length} proposed {items.length === 1 ? "item" : "items"}
            </summary>
            <ul className="mt-2 divide-y divide-line-soft rounded-xl border border-line-soft px-3">
              {items.map((item, itemIndex) => (
                <li key={item.erand_item_id || item.id || itemIndex} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                  <span className="min-w-0 text-content">
                    {item.item_name || item.name || item.description || `Item ${itemIndex + 1}`} × {item.proposed_quantity ?? item.quantity ?? 1}
                  </span>
                  <span className="shrink-0 font-bold tabular-nums text-content">
                    {item.proposed_unit_price == null ? "—" : formatMoney(Number(item.proposed_unit_price), currency)}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </article>
    </li>
  );
}

/**
 * Vertical timeline of every proposal on one offer.
 *   viewerRole        "customer" | "erander" — the side reading the page (shown as "You")
 *   counterpartName   display name of the other side
 */
export default function NegotiationTimeline({ offer, currency = "USD", viewerRole = "customer", counterpartName }) {
  const entries = getNegotiationEntries(offer);
  const accepted = offerStatusOf(offer) === "accepted";

  if (!entries.length) {
    return (
      <p className="rounded-2xl bg-surface-muted p-4 text-sm text-content-muted">
        No proposal history is available for this offer.
      </p>
    );
  }

  return (
    <div className="relative">
      <span aria-hidden="true" className="absolute bottom-3 left-3 top-3 w-px bg-line sm:left-3.5" />
      <ol className="space-y-4">
        {entries.map((entry, index) => (
          <Entry
            key={`${entry?.version ?? index}-${entry?.created_at ?? index}`}
            entry={entry}
            index={index}
            previous={index > 0 ? entries[index - 1] : null}
            isAccepted={accepted && index === entries.length - 1}
            isLatest={index === entries.length - 1}
            currency={currency}
            offer={offer}
            viewerRole={viewerRole}
            counterpartName={counterpartName}
          />
        ))}
      </ol>
    </div>
  );
}
