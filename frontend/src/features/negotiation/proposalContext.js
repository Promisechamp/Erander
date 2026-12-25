/**
 * One answer to "whose proposal am I looking at?", used by every customer-facing
 * offer surface so they never disagree.
 *
 * kind:
 *   original               the erander's first offer, never countered
 *   their_counter          the erander's reply to the customer
 *   your_counter_waiting   the customer's counter, no reply yet
 *   your_counter_accepted  the erander accepted the customer's counter
 *   your_counter_closed    the customer's counter on an offer that has ended
 */
import { getLatestNegotiationProposerRole } from "@/features/offers/negotiationUtils";

const toNumber = (value) =>
  value === null || value === undefined || value === "" || !Number.isFinite(Number(value))
    ? null
    : Number(value);

export function getProposalContext(offer) {
  const history = Array.isArray(offer?.negotiation_history) ? offer.negotiation_history : [];
  const counters = Math.max(0, history.length - 1);
  const latest = history[history.length - 1] || null;
  const previous = history.length > 1 ? history[history.length - 2] : null;
  const status = String(offer?.status || "pending").toLowerCase();
  const mine = counters > 0 && getLatestNegotiationProposerRole(offer) === "customer";

  let kind = "original";
  if (counters > 0 && !mine) kind = "their_counter";
  if (mine) {
    if (offer?.erander_accepted_at || status === "accepted") kind = "your_counter_accepted";
    else if (status === "pending") kind = "your_counter_waiting";
    else kind = "your_counter_closed";
  }

  return {
    kind,
    status,
    counters,
    earlierCounters: Math.max(0, counters - 1),
    isMine: mine,
    total: toNumber(offer?.proposed_total),
    firstTotal: toNumber(history[0]?.proposed_total ?? offer?.proposed_total),
    previousTotal: toNumber(previous?.proposed_total),
    // offer_message is overwritten by counters, so read the message off the
    // proposal that is actually showing.
    message: latest ? latest.terms?.message || "" : offer?.offer_message || "",
    proposedAt: latest?.created_at || offer?.created_at || null,
    acceptedAt: offer?.erander_accepted_at || null,
    edited: Number(latest?.edit_count || 0) > 0,
  };
}

/** Short labels for a given context. `name` is the erander. */
export function getProposalLabels(context, name = "the erander") {
  switch (context.kind) {
    case "their_counter":
      return {
        total: "Their counter-offer",
        subtitle: `Counter-offer from ${name}`,
        status: "Counter-offer: your decision",
        message: `Message with ${name}'s counter-offer`,
        action: "Review their counter",
        accept: "Accept their counter",
      };
    case "your_counter_waiting":
      return {
        total: "Your counter",
        subtitle: "Showing your counter-proposal",
        status: `Waiting for ${name}`,
        message: "Your message",
        action: "View your counter",
        accept: "Waiting for reply",
      };
    case "your_counter_accepted":
      return {
        total: context.status === "accepted" ? "Agreed: your counter" : "Your counter, accepted",
        subtitle: `${name} accepted your counter-proposal`,
        status: context.status === "accepted" ? "Accepted" : "Ready to assign",
        message: "Your message",
        action: "Review and assign",
        accept: "Assign at my counter price",
      };
    case "your_counter_closed":
      return {
        total: "Your counter",
        subtitle: "Your counter-proposal was the last one sent",
        status: null,
        message: "Your message",
        action: null,
        accept: "Closed",
      };
    default:
      return {
        total: "Proposed total",
        subtitle: "Original offer",
        status: "Awaiting your decision",
        message: `Message from ${name}`,
        action: "Review and decide",
        accept: "Accept offer",
      };
  }
}
