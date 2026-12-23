export const PRIORITY_GROUPS = [
  ["Offers and negotiation", ["offer_received", "offer_updated", "offer_counter_proposed", "offer_revised_by_erander", "offer_selected", "offer_agreement_confirmed", "offer_negotiation_rejected", "direct_assignment_received", "direct_assignment_response", "direct_assignment_declined", "direct_assignment_cancelled"]],
  ["Money and errand progress", ["errand_funded", "errand_completion_submitted", "fund_release_requested", "fund_release_completed", "fund_release_failed", "fund_release_rejected", "procurement_item_submitted"]],
  ["Business, account and support", ["business_approval_requested", "business_approval_approved", "business_approval_rejected", "business_verification", "account_status", "support_reply"]],
];
export const ALL_PRIORITY = [...PRIORITY_GROUPS.flatMap(([, types]) => types), "broadcast"];
