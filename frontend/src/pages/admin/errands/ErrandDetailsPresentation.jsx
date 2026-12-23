import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { CopyButton, PersonButton, StatusPill, StructuredValue } from "@/components/data-table/RecordsUi";
import { currencyValue, humanize, shortId } from "@/components/data-table/recordsUtils";

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

const SNAPSHOT_KEYS = [
  "version",
  "reference_code",
  "title",
  "status",
  "category",
  "currency_code",
  "estimated_total",
  "scheduled_for",
  "expires_at",
  "customer_notes",
];

export function Section({ icon: Icon, title, count: total, children }) {
  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-2 text-sm font-extrabold text-content">
        {Icon ? <Icon size={16} className="text-content-muted" aria-hidden="true" /> : null}
        {title}
        {total !== undefined ? (
          <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-bold text-content-muted">
            {total}
          </span>
        ) : null}
      </h3>
      {children}
    </section>
  );
}

export function Empty({ children }) {
  return (
    <p className="rounded-2xl bg-surface-muted/60 p-4 text-center text-sm text-content-muted">
      {children}
    </p>
  );
}

export function Meta({ label, children, wide = false, danger = false }) {
  if (children === null || children === undefined || children === "") return null;

  return (
    <div className={`min-w-0 ${wide ? "sm:col-span-2" : ""}`}>
      <dt className="text-[10px] font-bold uppercase tracking-wide text-content-muted">
        {label}
      </dt>
      <dd className={`break-words text-xs ${danger ? "text-rose-700" : "text-content"}`}>
        {children}
      </dd>
    </div>
  );
}

export function SubList({ title, total, children }) {
  return (
    <div className="mt-3 border-t border-line-soft pt-3">
      <p className="mb-1.5 text-[11px] font-bold text-content-muted">
        {title}
        {total !== undefined ? <span className="ml-1.5 opacity-70">({total})</span> : null}
      </p>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

export function Stat({ label, value, hint }) {
  return (
    <div className="min-w-0 rounded-2xl bg-surface-muted/60 p-3.5">
      <p className="truncate text-[11px] font-semibold text-content-muted">{label}</p>
      <p className="mt-1 truncate text-base font-extrabold tabular-nums text-content">
        {value}
      </p>
      {hint ? <p className="truncate text-[11px] text-content-subtle">{hint}</p> : null}
    </div>
  );
}

/** A card that shows a short header and opens to show everything else. */
function Expandable({ title, subtitle, right, status, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-2xl border border-line bg-surface-white">
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 rounded-2xl p-3.5 text-left transition hover:bg-surface-muted/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-content">{title}</span>
          {subtitle ? (
            <span className="mt-0.5 block truncate text-[11px] text-content-muted">
              {subtitle}
            </span>
          ) : null}
        </span>

        {right ? (
          <span className="hidden shrink-0 text-sm font-extrabold tabular-nums text-content sm:block">
            {right}
          </span>
        ) : null}

        {status ? <StatusPill value={status} /> : null}

        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`shrink-0 text-content-subtle transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open ? <div className="border-t border-line-soft p-3.5">{children}</div> : null}
    </div>
  );
}

function EntryCard({ entry, errand, openProfile }) {
  const title = humanize(
    entry.payment_type ||
      entry.settlement_type ||
      entry.transaction_type ||
      entry.change_type ||
      entry.status ||
      "Record"
  );

  const amount =
    entry.amount_minor != null
      ? currencyValue(entry.amount_minor, entry.currency_code, true)
      : entry.amount != null
        ? currencyValue(entry.amount, entry.currency_code)
        : entry.version_number
          ? `Version ${entry.version_number}`
          : "";

  return (
    <Expandable
      title={title}
      subtitle={formatDate(entry.created_at) || shortId(entry.id)}
      right={amount}
      status={entry.status}
    >
      <dl className="grid gap-2.5 sm:grid-cols-2">
        <Meta label="ID" wide>
          <span className="inline-flex items-center gap-1">
            <code className="break-all">{entry.id}</code>
            <CopyButton value={entry.id} />
          </span>
        </Meta>
        <Meta label="Provider reference" wide>{entry.provider_reference}</Meta>
        <Meta label="Reason" wide>{entry.reason}</Meta>
        <Meta label="Failure" wide danger>{entry.failure_reason}</Meta>
        <Meta label="Claim" wide>{entry.claim_reason}</Meta>
        <Meta label="Description" wide>{entry.description}</Meta>
      </dl>

      {[
        ["Payer", entry.payer_profile, entry.payer_id],
        ["Recipient", entry.recipient_profile, entry.recipient_id],
        ["Changed by", entry.changed_by_profile, entry.changed_by],
      ].map(([label, profile, id]) =>
        profile ? (
          <div key={label} className="mt-2.5 flex items-center gap-2">
            <span className="text-[11px] text-content-muted">{label}</span>
            <PersonButton profile={profile} fallbackId={id} onClick={openProfile} />
          </div>
        ) : null
      )}

      {entry.refunds?.length > 0 ? (
        <SubList title="Refunds" total={entry.refunds.length}>
          {entry.refunds.map((refund) => (
            <p key={refund.id} className="text-[11px] text-content-muted">
              {humanize(refund.status)} · {currencyValue(refund.amount, refund.currency_code)} ·{" "}
              {refund.reason || "No reason"}
              {refund.provider_refund_reference
                ? ` · Provider ref ${refund.provider_refund_reference}`
                : ""}
              <CopyButton value={refund.id} />
            </p>
          ))}
        </SubList>
      ) : null}

      {entry.confirmations?.length > 0 ? (
        <SubList title="Provider confirmations" total={entry.confirmations.length}>
          {entry.confirmations.map((confirmation) => (
            <p key={confirmation.id} className="text-[11px] text-content-muted">
              {currencyValue(confirmation.verified_amount, confirmation.verified_currency_code)} ·{" "}
              {humanize(confirmation.confirmation_source)} ·{" "}
              {confirmation.verification_reference || "No verification reference"}
              <CopyButton value={confirmation.id} />
            </p>
          ))}
        </SubList>
      ) : null}

      {entry.events?.length > 0 ? (
        <SubList title="Payment provider events" total={entry.events.length}>
          {entry.events.map((event) => (
            <p key={event.id} className="text-[11px] text-content-muted">
              {event.payment_provider} · {event.event_type} · {humanize(event.processing_status)}
              {event.failure_reason ? ` · ${event.failure_reason}` : ""}
              <CopyButton value={event.id} />
            </p>
          ))}
        </SubList>
      ) : null}

      {entry.snapshot ? (
        <SubList title="Version snapshot">
          <div className="grid gap-1.5 rounded-xl bg-surface-muted/60 p-3 sm:grid-cols-2">
            {entry.snapshot.id ? (
              <p className="flex items-center gap-1 text-[11px] text-content-muted">
                Errand ID: <code className="break-all">{entry.snapshot.id}</code>
                <CopyButton value={entry.snapshot.id} />
              </p>
            ) : null}

            {entry.snapshot.requested_by ? (
              <div className="flex items-center gap-2 text-[11px] text-content-muted">
                Customer
                <PersonButton
                  profile={errand.customer}
                  fallbackId={entry.snapshot.requested_by}
                  onClick={openProfile}
                />
              </div>
            ) : null}

            {entry.snapshot.assigned_erander_id ? (
              <div className="flex items-center gap-2 text-[11px] text-content-muted">
                Erander
                <PersonButton
                  profile={errand.assigned_erander}
                  fallbackId={entry.snapshot.assigned_erander_id}
                  onClick={openProfile}
                />
              </div>
            ) : null}

            {SNAPSHOT_KEYS.filter(
              (key) => entry.snapshot[key] !== undefined && entry.snapshot[key] !== null
            ).map((key) => (
              <p key={key} className="break-words text-[11px] text-content">
                <b>{humanize(key)}:</b> {String(entry.snapshot[key])}
              </p>
            ))}
          </div>
        </SubList>
      ) : null}

      {entry.entries?.length > 0 ? (
        <SubList title="Journal entries" total={entry.entries.length}>
          {entry.entries.map((line) => (
            <div
              key={line.id}
              className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-content-muted"
            >
              <span>
                {line.account_code} · {line.entry_type} · Dr{" "}
                {currencyValue(line.debit_amount, line.currency_code)} · Cr{" "}
                {currencyValue(line.credit_amount, line.currency_code)}
              </span>
              <span className="inline-flex items-center gap-1">
                <code>{shortId(line.id)}</code>
                <CopyButton value={line.id} />
              </span>
            </div>
          ))}
        </SubList>
      ) : null}

      {entry.evidence ? (
        <SubList title="Claim evidence">
          <StructuredValue value={entry.evidence} />
        </SubList>
      ) : null}
    </Expandable>
  );
}

export function OfferCard({ offer, accepted, openProfile }) {
  return (
    <div
      className={`rounded-2xl border border-l-4 bg-surface-white p-4 ${
        accepted ? "border-line border-l-success" : "border-line border-l-line-strong"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PersonButton
          profile={offer.offered_by_profile}
          fallbackId={offer.offered_by}
          onClick={openProfile}
        />

        <div className="flex items-center gap-2">
          {accepted ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-pale px-2.5 py-1 text-[11px] font-bold text-success-dark">
              <Check size={11} strokeWidth={3} aria-hidden="true" />
              Accepted
            </span>
          ) : null}
          <StatusPill value={offer.status} />
        </div>
      </div>

      <p className="mt-3 text-2xl font-extrabold tabular-nums text-content">
        {currencyValue(offer.proposed_total, offer.currency_code)}
      </p>

      <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["Items", offer.proposed_item_total],
          ["Service", offer.proposed_service_fee],
          ["Delivery", offer.proposed_delivery_fee],
          ["Other", offer.proposed_other_fees],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-surface-muted/60 px-3 py-2">
            <dt className="text-[10px] font-bold uppercase text-content-muted">{label}</dt>
            <dd className="text-xs font-bold tabular-nums text-content">
              {currencyValue(value || 0, offer.currency_code)}
            </dd>
          </div>
        ))}
      </dl>

      {offer.offer_message ? (
        <p className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-surface-muted/60 p-3 text-xs leading-5 text-content-muted">
          {offer.offer_message}
        </p>
      ) : null}

      {offer.items?.length > 0 ? (
        <SubList title="Offered items" total={offer.items.length}>
          {offer.items.map((item) => (
            <p key={item.id} className="text-xs text-content-muted">
              {item.item?.item_name || item.erand_item_id}: {item.proposed_quantity} ×{" "}
              {currencyValue(item.proposed_unit_price, offer.currency_code)}
              {item.notes ? ` · ${item.notes}` : ""}
            </p>
          ))}
        </SubList>
      ) : null}

      <div className="mt-3 flex items-center gap-1 text-[11px] text-content-subtle">
        Offer
        <code className="break-all">{shortId(offer.id)}</code>
        <CopyButton value={offer.id} label="Offer ID copied" />
      </div>
    </div>
  );
}

export function EntryList({ title, rows, errand, openProfile }) {
  if (!rows?.length) return null;

  return (
    <Section title={title} count={rows.length}>
      <div className="space-y-2">
        {rows.map((entry, index) => (
          <EntryCard
            key={entry.id || `${title}-${index}`}
            entry={entry}
            errand={errand}
            openProfile={openProfile}
          />
        ))}
      </div>
    </Section>
  );
}

