/**
 * Resolve the side that sent the latest proposal. Business customer accounts
 * can have several members, so comparing the proposer profile ID with the
 * errand creator is not reliable for business errands.
 */
export function getLatestNegotiationProposerRole(offer) {
  if (!offer) return "erander";

  const currentProposer =
    offer.negotiation_current_proposer || offer.offered_by;
  const history = Array.isArray(offer.negotiation_history)
    ? offer.negotiation_history
    : [];
  const latest = history[history.length - 1];

  if (
    latest &&
    latest.proposer_id === currentProposer &&
    ["customer", "erander"].includes(latest.proposer_role)
  ) {
    return latest.proposer_role;
  }

  return currentProposer === offer.offered_by ? "erander" : "customer";
}
