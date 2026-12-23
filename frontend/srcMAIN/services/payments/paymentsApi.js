import { apiRequest } from "../api";
import { pick, scopedRequestOptions } from "../workspaceScope";

const paymentsBase = () => pick("/payments", "/business/payments");

function getErrorMessage(result, fallback) {
  return result?.message || result?.error?.message || fallback;
}

/**
 * Retrieve the funding summary for an errand.
 *
 * This does not initialize a payment or charge the customer.
 */
export async function getErrandFundingSummary(erandId) {
  if (!erandId || typeof erandId !== "string") {
    throw new Error("A valid errand ID is required.");
  }

  const result = await apiRequest(
    `${paymentsBase()}/erands/${encodeURIComponent(erandId)}/funding-summary`,
    {
      method: "GET",
      ...scopedRequestOptions(),
    },
  );

  if (!result?.success) {
    throw new Error(
      getErrorMessage(result, "Unable to retrieve the funding summary."),
    );
  }

  const funding = result?.data?.funding;

  if (!funding) {
    throw new Error("The server returned an invalid funding summary.");
  }

  const rawPendingPayment =
    result?.data?.pendingPayment ??
    funding?.pendingPayment ??
    null;

  const pendingPayment =
    rawPendingPayment &&
    typeof rawPendingPayment.paymentId === "string" &&
    rawPendingPayment.paymentId.trim() &&
    typeof rawPendingPayment.reference === "string" &&
    rawPendingPayment.reference.trim()
      ? {
          paymentId: rawPendingPayment.paymentId,
          reference: rawPendingPayment.reference,
          amount: Number(rawPendingPayment.amount ?? 0),
          currency: String(
            rawPendingPayment.currency || funding.currency || "NGN",
          )
            .trim()
            .toUpperCase(),
          status: rawPendingPayment.status || "pending",
          initiatedAt: rawPendingPayment.initiatedAt ?? null,
          errandId: String(funding.errandId || erandId),
        }
      : null;

  return {
    errandId: funding.errandId,
    currency: String(funding.currency || "NGN")
      .trim()
      .toUpperCase(),
    agreedTotal: Number(funding.agreedTotal),
    amountFunded: Number(funding.amountFunded),
    amountDue: Number(funding.amountDue),
    overpaymentAmount: Number(funding.overpaymentAmount ?? 0),
    fundingStatus: funding.fundingStatus,
    errandStatus: funding.errandStatus,
    pendingPayment,
    approval: {
      required: Boolean(result?.data?.approval?.required),
      status: result?.data?.approval?.status || "not_required",
      requestId: result?.data?.approval?.requestId || null,
      reviewNote: result?.data?.approval?.reviewNote || null,
    },
  };
}

/**
 * Business only: sends the single approval request for an errand's funding.
 * Safe to repeat; the server never creates a second request.
 */
export async function requestFundingApproval(erandId) {
  if (!erandId || typeof erandId !== "string") throw new Error("A valid errand ID is required.");
  const result = await apiRequest(
    `${paymentsBase()}/erands/${encodeURIComponent(erandId)}/funding-approval`,
    { method: "POST", ...scopedRequestOptions(), body: JSON.stringify({}) },
  );
  if (!result?.success) throw new Error(getErrorMessage(result, "Unable to request approval."));
  return { message: result.message, ...result.data };
}

/**
 * Initialize customer payment for an errand.
 */
export async function initializePayment(erandId, options = {}) {
  if (!erandId || typeof erandId !== "string") {
    throw new Error("A valid errand ID is required.");
  }

  const result = await apiRequest(
    `${paymentsBase()}/erands/${encodeURIComponent(erandId)}/initialize`,
    {
      method: "POST",
      ...scopedRequestOptions(),
      body: JSON.stringify({ funding_source: options?.fundingSource || "paystack" }),
    },
  );

  if (!result?.success) {
    throw new Error(getErrorMessage(result, "Unable to initialize payment."));
  }

  const payment = result?.data?.payment ?? result?.data;
  if (payment?.fundingSource === "business_wallet" || payment?.status === "confirmed") {
    return { ...payment, fundingSource: "business_wallet", status: "confirmed" };
  }

  const authorizationUrl = payment?.authorizationUrl || payment?.authorization_url;
  if (!authorizationUrl) throw new Error("The payment provider did not return a checkout URL.");
  return { ...payment, authorizationUrl, authorization_url: authorizationUrl };
}

/**
 * Verify a previously initialized payment.
 */
export async function verifyPayment(paymentId) {
  if (!paymentId || typeof paymentId !== "string") {
    throw new Error("A valid payment ID is required.");
  }

  const result = await apiRequest(
    `${paymentsBase()}/${encodeURIComponent(paymentId)}/verify`,
    {
      method: "POST",
      ...scopedRequestOptions(),
    },
  );

  if (!result?.success) {
    throw new Error(
      getErrorMessage(result, "Unable to verify payment."),
    );
  }

  return result.data;
}

/**
 * Request the release of funds for an already-funded errand.
 *
 * The backend verifies that the authenticated user is the selected
 * erander and that the errand is eligible for a fund-release request.
 *
 * This records a request only. It does not transfer or release funds.
 */
export async function requestFundRelease(erandId) {
  if (!erandId || typeof erandId !== "string" || !erandId.trim()) {
    throw new Error("A valid errand ID is required.");
  }

  const result = await apiRequest(
    `/payments/erands/${encodeURIComponent(erandId)}/fund-release-request`,
    {
      method: "POST",
    },
  );

  if (!result?.success) {
    throw new Error(
      getErrorMessage(
        result,
        "Unable to submit the fund-release request.",
      ),
    );
  }

  const data = result?.data;

  if (!data || typeof data !== "object" || !data.request) {
    throw new Error(
      "The server returned an invalid fund-release request response.",
    );
  }

  return {
    request: data.request,
    existing: Boolean(data.existing),
    message:
      result.message ||
      "Fund-release request submitted successfully.",
  };
}

/**
 * Retrieve the current fund-release request and its event history.
 *
 * A successful response with request: null means no request exists.
 * A rejected promise means the request status could not be retrieved.
 */
export async function getFundReleaseRequest(erandId) {
  if (!erandId || typeof erandId !== "string") {
    throw new Error("A valid errand ID is required.");
  }

  const result = await apiRequest(
    `/payments/erands/${encodeURIComponent(erandId)}/fund-release-request`,
    {
      method: "GET",
    },
  );

  if (!result?.success) {
    throw new Error(
      getErrorMessage(
        result,
        "Unable to retrieve the fund-release status.",
      ),
    );
  }

  const data = result?.data;

  if (!data || typeof data !== "object") {
    throw new Error(
      "The server returned an invalid fund-release response.",
    );
  }

  return {
    request: data.request ?? null,
    events: Array.isArray(data.events) ? data.events : [],
  };
}

const paymentsApi = {
  getErrandFundingSummary,
  initializePayment,
  verifyPayment,
  requestFundRelease,
  getFundReleaseRequest,
};

export default paymentsApi;
/**
 * Retrieve the customer-safe security-deposit status for the assigned
 * erander on an errand. The API intentionally returns status only; it never
 * exposes the erander's wallet balance or reserved amount.
 */
export async function getErrandSecurityDepositStatus(erandId) {
  if (!erandId || typeof erandId !== "string" || !erandId.trim()) {
    throw new Error("A valid errand ID is required.");
  }

  const result = await apiRequest(
    `/payments/erands/${encodeURIComponent(erandId)}/security-deposit-status`,
    { method: "GET" },
  );

  if (!result?.success) {
    throw new Error(
      getErrorMessage(
        result,
        "Unable to retrieve the security-deposit status.",
      ),
    );
  }

  const status = result?.data?.status;
  const allowedStatuses = [
    "not_secured",
    "processing",
    "secured",
    "unsuccessful",
  ];

  if (!allowedStatuses.includes(status)) {
    throw new Error("The server returned an invalid security-deposit status.");
  }

  return { status };
}
