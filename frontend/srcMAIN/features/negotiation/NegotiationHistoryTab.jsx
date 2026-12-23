import { useEffect, useMemo, useState } from "react";
import { Handshake, History } from "lucide-react";
import { Badge, Card, EmptyState, FilterChips } from "@/components/ui";
import { getName, getOfferStatus } from "@/features/errands/offers-received/offerUtils";
import { formatMoney } from "@/features/errands/shared/ErrandTools";
import NegotiationTimeline from "./NegotiationTimeline";
import {
  getLatestNegotiationProposerRole,
  getNegotiationRoundCount,
  pickNegotiationOffers,
} from "./negotiationUtils";

function statusTone(status) {
  if (status === "accepted") return "success";
  if (status === "pending") return "info";
  if (status === "rejected" || status === "withdrawn" || status === "expired") return "danger";
  return "neutral";
}

/**
 * Tab body used by every errand/offer details page.
 *
 *   offers     one offer (erander view) or all offers on an errand (customer / business view)
 *   viewerRole "customer" | "erander"
 */
export default function NegotiationHistoryTab({ offers, currency = "NGN", viewerRole = "customer" }) {
  const candidates = useMemo(() => pickNegotiationOffers(Array.isArray(offers) ? offers : [offers].filter(Boolean)), [offers]);
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    if (!candidates.some((offer) => String(offer.id) === String(selectedId))) {
      setSelectedId(candidates[0]?.id ?? null);
    }
  }, [candidates, selectedId]);

  const offer = candidates.find((item) => String(item.id) === String(selectedId)) || candidates[0];

  if (!offer) {
    return (
      <Card className="p-2">
        <EmptyState
          icon={History}
          title="No negotiation yet"
          description="When an erander sends an offer and either side proposes new terms, every proposal will appear here."
        />
      </Card>
    );
  }

  const rounds = getNegotiationRoundCount(offer);
  const status = getOfferStatus(offer);
  const waitingOn = getLatestNegotiationProposerRole(offer) === viewerRole ? "the other side" : "you";
  const counterpart = viewerRole === "erander" ? "Customer" : getName(offer);

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-action-soft text-brand">
              <Handshake size={20} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold tracking-tight text-content">Negotiation history</h2>
              <p className="mt-0.5 text-xs leading-5 text-content-muted">
                {rounds === 0
                  ? "No counter-proposals yet — this is the original offer."
                  : `${rounds} ${rounds === 1 ? "round" : "rounds"} of negotiation on this offer.`}
                {status === "pending" && rounds > 0 ? ` Waiting on ${waitingOn}.` : ""}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone(status)} dot className="capitalize">{status || "pending"}</Badge>
            {offer.proposed_total != null ? (
              <span className="text-lg font-extrabold tabular-nums text-content">
                {formatMoney(Number(offer.proposed_total), currency)}
              </span>
            ) : null}
          </div>
        </div>

        {candidates.length > 1 ? (
          <FilterChips
            className="mt-4"
            label="Choose an offer"
            value={String(offer.id)}
            onChange={setSelectedId}
            options={candidates.map((item) => ({
              value: String(item.id),
              label: getName(item),
              count: getNegotiationRoundCount(item),
            }))}
          />
        ) : null}
      </Card>

      <NegotiationTimeline
        offer={offer}
        currency={currency}
        viewerRole={viewerRole}
        counterpartName={counterpart}
      />
    </div>
  );
}
