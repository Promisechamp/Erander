/**
 * Negotiation helpers shared by customer, erander and business pages.
 * (`getLatestNegotiationProposerRole` is re-exported from its original home so
 * existing imports keep working.)
 */
export { getLatestNegotiationProposerRole } from "@/features/offers/negotiationUtils";

/** Every proposal exchanged on an offer, oldest first. Falls back to the original offer. */
export function getNegotiationEntries(offer) {
  if (!offer) return [];

  const history = Array.isArray(offer.negotiation_history) ? offer.negotiation_history : [];
  if (history.length) return history;

  return [
    {
      version: 1,
      proposer_role: "erander",
      proposer_id: offer.offered_by,
      proposed_total: offer.proposed_total,
      created_at: offer.created_at,
      terms: {
        item_total: offer.proposed_item_total,
        proposed_service_fee: offer.proposed_service_fee,
        proposed_delivery_fee: offer.proposed_delivery_fee,
        proposed_other_fees: offer.proposed_other_fees,
        message: offer.offer_message || "",
        items: Array.isArray(offer.items) ? offer.items : [],
      },
      is_initial_fallback: true,
    },
  ];
}

/** Rounds of back-and-forth after the original offer. */
export function getNegotiationRoundCount(offer) {
  const history = Array.isArray(offer?.negotiation_history) ? offer.negotiation_history : [];
  return Math.max(0, history.length - 1);
}

export function hasNegotiation(offer) {
  return getNegotiationRoundCount(offer) > 0;
}

export function getProposerRole(entry, offer) {
  if (entry?.proposer_role === "customer" || entry?.proposer_role === "erander") {
    return entry.proposer_role;
  }
  return String(entry?.proposer_id || "") === String(offer?.offered_by) ? "erander" : "customer";
}

export function offerStatusOf(offer) {
  return String(offer?.status || "").toLowerCase();
}

/**
 * Offers worth showing in a negotiation tab: the accepted one first, then any
 * that were actually negotiated, then the remaining live ones.
 */
export function pickNegotiationOffers(offers) {
  const list = Array.isArray(offers) ? offers : [];
  const rank = (offer) =>
    offerStatusOf(offer) === "accepted" ? 0 : hasNegotiation(offer) ? 1 : 2;

  return [...list]
    .filter((offer) => offerStatusOf(offer) !== "withdrawn" || hasNegotiation(offer))
    .sort((a, b) => rank(a) - rank(b));
}
