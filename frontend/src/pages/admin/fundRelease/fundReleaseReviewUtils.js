import { getFundReleaseStatusLabel } from "./fundReleaseUtils.js";

/** Build the exact backend-readiness checks used before enabling a full release. */
export function buildFundReleaseCheckGroups(detail, currency) {
  if (!detail) return [];

  const funding = detail.funding;
  const payout = detail.payoutAccount;
  const calc = detail.calculation;

  return [
    {
      title: "Errand and funding",
      checks: [
        {
          label: "Errand is funded",
          ok: detail.errand?.status === "funded",
          value: getFundReleaseStatusLabel(detail.errand?.status),
        },
        {
          label: "Accepted agreement is locked",
          ok: Boolean(detail.errand?.agreementLockedAt),
          value: detail.errand?.agreementLockedAt ? "Locked" : "Not locked",
        },
        {
          label: "Customer funding reconciles",
          ok:
            funding?.funding_status === "fully_funded" &&
            Number(funding?.overpayment_amount || 0) === 0,
          value: getFundReleaseStatusLabel(funding?.funding_status),
        },
      ],
    },
    {
      title: "Security and payout",
      checks: [
        {
          label: "Security deposit reserved",
          ok: detail.securityDeposit?.secured === true,
          value: getFundReleaseStatusLabel(detail.securityDeposit?.status),
        },
        {
          label: "Verified payout account",
          ok: Boolean(
            payout?.hasProviderRecipient && payout?.status === "active" && payout?.isDefault
          ),
          value: payout
            ? `${payout.bankName} •••• ${payout.accountNumberLast4}`
            : "Not available",
        },
        {
          label: "Full-release currency supported",
          ok: currency === "NGN",
          value: currency,
        },
      ],
    },
    {
      title: "Calculation and policy",
      checks: [
        {
          label: "Offer breakdown reconciles",
          ok: calc?.breakdownMatches === true,
          value: calc?.breakdownMatches ? "Matches" : "Needs review",
        },
        {
          label: "Full-release policy active",
          ok: detail.policies?.releaseReady === true,
          value: detail.policies?.releaseReady ? "Active" : "Unavailable",
        },
        {
          label: "Pending-earnings policy active",
          ok: detail.policies?.earningsReady === true,
          value: detail.policies?.earningsReady ? "Active" : "Unavailable",
        },
        {
          label: "Commission calculation available",
          ok: calc?.netEarningsMinor !== null && calc?.netEarningsMinor !== undefined,
          value:
            calc?.commissionRatePercent == null
              ? "Not configured"
              : `${calc.commissionRatePercent}%`,
        },
      ],
    },
  ];
}
