/**
 * Single source of truth for "can this errand still be edited?".
 * Used by the details page, the customer errand list and the edit page.
 */

export const ENDED_STATUSES = ["cancelled", "canceled", "expired", "closed"];

const FUNDED_OR_LATER_STATUSES = [
  "funded",
  "in_progress",
  "completion_submitted",
  "completed",
  "disputed",
];

const FUNDED_FUNDING_STATUSES = [
  "funded",
  "fully_funded",
  "partially_funded",
  "partial",
];

function readStatus(errand) {
  return String(errand?.status || "").toLowerCase().trim();
}

export function hasAcceptedAgreement(errand) {
  return Boolean(
    errand?.accepted_offer_id ||
      errand?.acceptedOfferId ||
      errand?.agreement_accepted_at ||
      errand?.agreementAcceptedAt ||
      errand?.agreement_locked_at ||
      errand?.agreementLockedAt
  );
}

export function isFundedErrand(errand) {
  if (!errand) return false;

  if (FUNDED_OR_LATER_STATUSES.includes(readStatus(errand))) return true;
  if (errand.is_funded === true || errand.isFunded === true) return true;

  const fundingStatus = String(
    errand.funding_status || errand.fundingStatus || ""
  ).toLowerCase();
  if (FUNDED_FUNDING_STATUSES.includes(fundingStatus)) return true;

  const funded = Number(
    errand.amount_funded ?? errand.amountFunded ?? errand.funded_amount ?? 0
  );
  return Number.isFinite(funded) && funded > 0;
}

export function isEndedErrand(errand) {
  return ENDED_STATUSES.includes(readStatus(errand));
}

/** A short, user-facing reason the errand is locked, or null when editable. */
export function getEditLockReason(errand) {
  if (!errand) return "Errand information is unavailable";
  if (isEndedErrand(errand)) return "Not available for a closed, cancelled or expired errand";
  if (hasAcceptedAgreement(errand)) return "Locked after an offer is accepted";
  if (isFundedErrand(errand)) return "Locked once an errand is funded";
  return null;
}

export function canEditErrand(errand) {
  return getEditLockReason(errand) === null;
}
