/**
 * Preset reasons that admins and business users can tap instead of typing.
 * Keyed by the decision being made. Each preset is a complete sentence that
 * is sent to the person on the other side, so keep them polite and specific.
 */
export const QUICK_REASONS = {
  // Generic fallbacks
  approve: [
    "Approved. Everything checks out.",
    "Approved. Details and amounts are correct.",
    "Approved within budget and policy.",
    "Approved. Please proceed as planned.",
  ],
  reject: [
    "Rejected. Some details are missing or unclear.",
    "Rejected. This request is outside our policy.",
    "Rejected. The amount is higher than allowed.",
    "Rejected. Please correct the details and submit again.",
    "Rejected. Duplicate of an existing request.",
  ],

  // Business: errand / spend approvals
  "business-approve": [
    "Approved. Within the approved budget.",
    "Approved. Matches the purchase request.",
    "Approved. Please proceed and keep the receipts.",
    "Approved after review by the team lead.",
  ],
  "business-reject": [
    "Not approved. This is over the approved budget.",
    "Not approved. Please add more detail and resubmit.",
    "Not approved. This is not needed right now.",
    "Not approved. Use the existing supplier or an earlier request instead.",
    "Not approved. Missing quotation or supporting documents.",
  ],

  // Admin: account status
  "user-status": [
    "Account reviewed and found to be in good standing.",
    "Suspended pending a review of reported activity.",
    "Suspended after repeated policy violations.",
    "Deactivated at the user's request.",
    "Reactivated after the review was completed.",
  ],

  // Admin: business verification
  "business-verification": [
    "Registration documents verified successfully.",
    "Verified. Business details match official records.",
    "Rejected. Registration documents are unreadable or incomplete.",
    "Rejected. Business details do not match the documents provided.",
    "Pending. Additional documents requested from the business.",
  ],

  // Admin: security-deposit claims
  "claim-review": [
    "Claim approved. Evidence supports the claim.",
    "Claim approved in part. Evidence supports a partial amount.",
    "Claim rejected. Not enough evidence was provided.",
    "Claim rejected. The issue was resolved between both parties.",
  ],
  "claim-settle": ["Claim settled as approved."],
  "reservation-release": [
    "Errand completed and accepted, so the deposit is released.",
    "Errand cancelled before work started, so the deposit is released.",
    "Released after a review found no outstanding claim.",
  ],

  // Admin: reconciliation
  "reconciliation-issue": [
    "Investigating. Records are being compared with the provider.",
    "Resolved. Ledger and provider records now match.",
    "Resolved. Manual adjustment recorded in the ledger.",
    "Ignored. Known timing difference that settles on its own.",
  ],

  // Admin: fund release
  "fund-release-approve": [
    "Funding, agreement and security deposit verified.",
    "Release approved. The erander's payout account is verified.",
    "Customer confirmed the work was completed.",
  ],
  "fund-release-reject": [
    "Rejected. The customer has an open dispute on this errand.",
    "Rejected. The payout account could not be verified.",
    "Rejected. Completion has not been confirmed yet.",
    "Rejected. Funding or amount does not match the agreement.",
  ],

  // Admin: chat reports
  "chat-report": [
    "Reviewed. No violation found.",
    "Reviewed. Warning issued to the user.",
    "Escalated to the safety team.",
    "Resolved. Conversation closed to protect the users.",
  ],
};

export function getQuickReasons(context) {
  return QUICK_REASONS[context] || [];
}
