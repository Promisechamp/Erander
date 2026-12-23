import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import Modal from "./Modal";

import { isBusinessScope } from "@/services/workspaceScope";
import { requestFundingApproval } from "@/services/payments/paymentsApi";
import { formatMoney } from "@/features/errands/shared/ErrandTools";

const PENDING_PAYMENT_KEY = "erander.pendingPayment";

const BUTTON =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
const BUTTON_GHOST = `${BUTTON} border border-line bg-surface-white text-content-muted hover:bg-surface hover:text-content`;
const BUTTON_GREEN = `${BUTTON} bg-brand-green font-extrabold text-brand-navy hover:brightness-95`;

function getErrorMessage(error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    "We couldn't process your request. Please try again."
  );
}

function getErrandId(errand) {
  return errand?.id || errand?.erand_id || null;
}

function normalizeFundingSummary(result, fallbackCurrency) {
  const details =
    result?.data?.funding || result?.funding || result?.data || result;

  const agreedTotal = Number(details?.agreedTotal);
  const amountFunded = Number(details?.amountFunded);
  const amountDue = Number(details?.amountDue);
  const overpaymentAmount = Number(details?.overpaymentAmount ?? 0);

  const currency = String(details?.currency || fallbackCurrency || "NGN")
    .trim()
    .toUpperCase();

  if (
    !Number.isFinite(agreedTotal) ||
    !Number.isFinite(amountFunded) ||
    !Number.isFinite(amountDue) ||
    !Number.isFinite(overpaymentAmount) ||
    agreedTotal <= 0 ||
    amountFunded < 0 ||
    amountDue < 0 ||
    overpaymentAmount < 0 ||
    !/^[A-Z]{3}$/.test(currency)
  ) {
    throw new Error(
      "The server returned an invalid funding summary. Please refresh the errand and try again."
    );
  }

  return {
    ...details,
    approval: details.approval || { required: false, status: "not_required" },
    agreedTotal,
    amountFunded,
    amountDue,
    overpaymentAmount,
    currency,
  };
}

/** Only an https Paystack checkout address is ever opened. */
function getSafeCheckoutUrl(authorizationUrl) {
  let parsedUrl;

  try {
    parsedUrl = new URL(authorizationUrl);
  } catch {
    throw new Error("The payment provider did not return a valid checkout URL.");
  }

  if (parsedUrl.protocol !== "https:" || !parsedUrl.hostname) {
    throw new Error(
      "The payment provider did not return a valid secure checkout URL."
    );
  }

  const hostname = parsedUrl.hostname.toLowerCase();

  if (hostname !== "checkout.paystack.com" && !hostname.endsWith(".paystack.com")) {
    throw new Error(
      "The payment provider returned an unexpected checkout address."
    );
  }

  return parsedUrl.toString();
}

function SummaryRow({ label, value, valueClassName = "" }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
      <dt className="text-sm text-content-muted">{label}</dt>
      <dd
        className={`min-w-0 break-words text-right text-sm font-semibold tabular-nums text-content ${valueClassName}`}
      >
        {value}
      </dd>
    </div>
  );
}

export default function FundErrandModal({
  open,
  errand,
  onClose,
  onGetFundingSummary,
  onInitializePayment,
  onFunded,
}) {
  const [paymentDetails, setPaymentDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [fundingSource, setFundingSource] = useState("paystack");
  const [requestingApproval, setRequestingApproval] = useState(false);
  const [approvalNotice, setApprovalNotice] = useState("");

  const errandId = getErrandId(errand);
  const errandCurrency = errand?.currency_code;

  // Closing is blocked while a checkout is being prepared.
  const handleClose = useCallback(() => {
    if (!paying) onClose?.();
  }, [paying, onClose]);

  useEffect(() => {
    if (!open) {
      setPaymentDetails(null);
      setLoading(false);
      setPaying(false);
      setError("");
      setFundingSource("paystack");
      setApprovalNotice("");
    }
  }, [open]);

  useEffect(() => {
    if (!open || !errandId) {
      setPaymentDetails(null);
      setLoading(false);
      setError("");
      return undefined;
    }

    let cancelled = false;

    async function loadPaymentDetails() {
      setLoading(true);
      setError("");
      setPaymentDetails(null);

      try {
        if (typeof onGetFundingSummary !== "function") {
          throw new Error("The funding-summary service has not been connected.");
        }

        const result = await onGetFundingSummary(errandId);

        if (cancelled) return;

        setPaymentDetails(normalizeFundingSummary(result, errandCurrency));
      } catch (requestError) {
        if (!cancelled) setError(getErrorMessage(requestError));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPaymentDetails();

    return () => {
      cancelled = true;
    };
  }, [open, errandId, errandCurrency, onGetFundingSummary, reloadKey]);

  if (!open) return null;

  const currency = paymentDetails?.currency || errandCurrency || "NGN";
  const amountDue = paymentDetails?.amountDue;

  const approval = paymentDetails?.approval;
  const approvalGate = Boolean(approval?.required) && approval?.status !== "approved";

  const canPay =
    !approvalGate &&
    Boolean(paymentDetails) &&
    Number.isFinite(amountDue) &&
    amountDue > 0 &&
    !loading &&
    !paying;

  const fundedPercent = paymentDetails
    ? Math.min(
        100,
        Math.max(
          0,
          (paymentDetails.amountFunded / paymentDetails.agreedTotal) * 100
        )
      )
    : 0;

  // Sends the one approval request. The server is idempotent, and the button is
  // gone once a request is pending, so repeated clicks cannot create duplicates.
  const handleRequestApproval = async () => {
    if (requestingApproval || !errandId) return;
    setRequestingApproval(true);
    setError("");
    try {
      const result = await requestFundingApproval(errandId);
      setApprovalNotice(result?.message || "");
      setPaymentDetails((current) => current ? { ...current, approval: { ...current.approval, status: result?.approval_status || "pending", requestId: result?.approval_request_id || current.approval?.requestId } } : current);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setRequestingApproval(false);
    }
  };

  const handlePayment = async () => {
    if (!canPay || !errandId) return;

    if (typeof onInitializePayment !== "function") {
      setError("The payment service has not been connected.");
      return;
    }

    setPaying(true);
    setError("");

    try {
      const result = await onInitializePayment(errandId, { fundingSource });

      const checkout = result?.data?.data || result?.data || result;
      if (checkout?.fundingSource === "business_wallet" || checkout?.status === "confirmed") {
        await onFunded?.();
        setPaymentDetails((current) => current ? { ...current, amountFunded: current.agreedTotal, amountDue: 0, fundingStatus: "fully_funded" } : current);
        setPaying(false);
        setError("");
        return;
      }

      const authorizationUrl =
        checkout?.authorizationUrl || checkout?.authorization_url;

      const paymentId =
        checkout?.paymentId || checkout?.payment_id || checkout?.payment?.id;

      const reference =
        checkout?.reference ||
        checkout?.paymentReference ||
        checkout?.payment_reference;

      if (typeof paymentId !== "string" || !paymentId.trim()) {
        throw new Error(
          "The server did not return a valid payment ID. Please try again."
        );
      }

      if (typeof reference !== "string" || !reference.trim()) {
        throw new Error(
          "The server did not return a valid payment reference. Please try again."
        );
      }

      const checkoutUrl = getSafeCheckoutUrl(authorizationUrl);

      const pendingPayment = {
        paymentId: paymentId.trim(),
        reference: reference.trim(),
        errandId: String(errandId),
        scope: isBusinessScope() ? "business" : "personal",
        createdAt: new Date().toISOString(),
      };

      try {
        window.sessionStorage.setItem(
          PENDING_PAYMENT_KEY,
          JSON.stringify(pendingPayment)
        );
      } catch {
        throw new Error(
          "Your browser could not save the payment session. Please enable browser storage and try again. No checkout redirect was started."
        );
      }

      window.location.assign(checkoutUrl);
    } catch (paymentError) {
      setError(getErrorMessage(paymentError));
      setPaying(false);
    }
  };

  return (
    <Modal
      isOpen={open}
      onClose={handleClose}
      title="Fund your errand"
      description="Review your agreed amount before continuing to secure checkout."
      size="sm"
						position="center"
    >
      <div className="space-y-6">
        {/* Amount payable */}
        <div className="rounded-3xl bg-brand-navy px-5 py-5 text-content-inverse sm:px-6">
          <p className="text-sm font-medium text-[color:color-mix(in_srgb,var(--erander-text-inverse)_70%,transparent)]">
            Amount payable now
          </p>

          <div className="mt-1 flex min-h-[2.5rem] items-center">
            {loading ? (
              <span role="status" aria-live="polite">
                <LoaderCircle
                  className="h-8 w-8 animate-spin text-brand-mint sm:h-9 sm:w-9"
                  aria-hidden="true"
                />
                <span className="sr-only">Loading amount</span>
              </span>
            ) : (
              <p className="break-words text-3xl font-extrabold tracking-tight tabular-nums text-brand-mint sm:text-4xl">
                {paymentDetails
                  ? formatMoney(paymentDetails.amountDue, currency)
                  : "—"}
              </p>
            )}
          </div>

          <p className="mt-2 text-xs leading-5 text-[color:color-mix(in_srgb,var(--erander-text-inverse)_70%,transparent)]">
            Based on the accepted offer and the funding already recorded.
          </p>
        </div>

        {/* Errand + breakdown */}
        <section aria-label="Funding summary">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-content-muted">
            Errand
          </p>

          <p className="mt-1 break-words text-base font-extrabold tracking-tight text-content">
            {errand?.title || "Your errand"}
          </p>

          <p className="mt-0.5 break-words text-xs text-content-subtle">
            Reference {errand?.reference_code || errand?.reference || "—"}
          </p>

          {loading ? (
            <div role="status" aria-live="polite" className="mt-5 space-y-3">
              <span className="sr-only">Retrieving your funding summary</span>
              <div className="h-4 animate-pulse rounded-full bg-surface-muted" />
              <div className="h-4 animate-pulse rounded-full bg-surface-muted" />
              <div className="h-4 w-2/3 animate-pulse rounded-full bg-surface-muted" />
            </div>
          ) : paymentDetails ? (
            <div className="mt-5 space-y-5">
              <dl className="divide-y divide-line-soft border-y border-line-soft">
                <SummaryRow
                  label="Agreed errand total"
                  value={formatMoney(paymentDetails.agreedTotal, currency)}
                />

                <SummaryRow
                  label="Already funded"
                  value={formatMoney(paymentDetails.amountFunded, currency)}
                  valueClassName="!text-success-dark"
                />

                {paymentDetails.overpaymentAmount > 0 ? (
                  <SummaryRow
                    label="Overpaid"
                    value={formatMoney(
                      paymentDetails.overpaymentAmount,
                      currency
                    )}
                    valueClassName="!text-warning-text"
                  />
                ) : null}

                <SummaryRow
                  label="Outstanding balance"
                  value={formatMoney(paymentDetails.amountDue, currency)}
                  valueClassName="!font-extrabold"
                />

                {paymentDetails.eranderName ? (
                  <SummaryRow
                    label="Accepted erander"
                    value={paymentDetails.eranderName}
                  />
                ) : null}
              </dl>

              <div>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-semibold text-content">
                    Funded so far
                  </span>
                  <span className="tabular-nums text-content-muted">
                    {Math.round(fundedPercent)}%
                  </span>
                </div>

                <div
                  className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface-muted"
                  role="progressbar"
                  aria-label="Funding progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(fundedPercent)}
                >
                  <div
                    className="h-full rounded-full bg-brand-green transition-[width] duration-500 ease-out"
                    style={{ width: `${fundedPercent}%` }}
                  />
                </div>
              </div>

              {paymentDetails.amountDue === 0 ? (
                <p
                  role="status"
                  className="flex items-center gap-2 rounded-r-2xl border-l-4 border-success bg-brand-pale p-4 text-sm font-semibold text-success-dark"
                >
                  <CheckCircle2 size={17} aria-hidden="true" />
                  There is no outstanding balance.
                </p>
              ) : null}
            </div>
          ) : (
            <div className="mt-5 flex items-start gap-3 rounded-2xl bg-surface p-4">
              <AlertCircle
                size={19}
                className="mt-0.5 shrink-0 text-content-muted"
                aria-hidden="true"
              />

              <div className="min-w-0">
                <p className="text-sm font-bold text-content">
                  Funding summary unavailable
                </p>

                <p className="mt-1 text-sm leading-6 text-content-muted">
                  We couldn't retrieve the funding summary. No payment checkout
                  has been started.
                </p>

                <button
                  type="button"
                  onClick={() => setReloadKey((key) => key + 1)}
                  className="mt-3 inline-flex items-center gap-2 rounded-full border border-line bg-surface-white px-4 py-2 text-xs font-bold text-content-muted transition hover:bg-surface hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy"
                >
                  <RefreshCw size={13} aria-hidden="true" />
                  Try again
                </button>
              </div>
            </div>
          )}
        </section>

        {approvalGate && paymentDetails?.amountDue > 0 ? (
          <section aria-label="Approval required" className="rounded-2xl border border-line bg-surface p-4">
            <p className="flex items-center gap-2 text-sm font-extrabold text-content">
              <ShieldCheck size={16} className="text-warning" aria-hidden="true" />
              {approval.status === "pending" ? "Waiting for approval" : approval.status === "rejected" ? "Approval was declined" : "Approval required before funding"}
            </p>
            <p className="mt-2 text-xs leading-5 text-content-muted">
              {approval.status === "pending"
                ? "Your request is with the business approvers. It was sent once; you don't need to send it again. You can fund this errand as soon as it is approved."
                : approval.status === "rejected"
                  ? `An approver declined this request${approval.reviewNote ? `: ${approval.reviewNote}` : "."} You can send a new request if the errand changes.`
                  : "This amount is above your business approval policy. Send one approval request now; funding unlocks once an approver accepts it."}
            </p>
            {approvalNotice && approval.status === "pending" ? <p className="mt-2 text-xs font-semibold text-success-dark">{approvalNotice}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {approval.status === "pending" ? (
                <button type="button" onClick={() => setReloadKey((key) => key + 1)} className={BUTTON_GHOST}>
                  <RefreshCw size={14} aria-hidden="true" />
                  Check approval status
                </button>
              ) : (
                <button type="button" onClick={handleRequestApproval} disabled={requestingApproval} className={BUTTON_GREEN}>
                  {requestingApproval ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <ShieldCheck size={16} aria-hidden="true" />}
                  {approval.status === "rejected" ? "Request approval again" : "Request approval"}
                </button>
              )}
            </div>
          </section>
        ) : null}

        {errand?.business_id && !approvalGate && paymentDetails?.amountDue > 0 ? (
          <fieldset className="rounded-2xl border border-line p-4">
            <legend className="px-1 text-xs font-extrabold text-content">Payment method</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${fundingSource === "paystack" ? "border-brand-green bg-[color-mix(in_srgb,var(--erander-action-soft)_40%,transparent)]" : "border-line"}`}>
                <input type="radio" name="fundingSource" value="paystack" checked={fundingSource === "paystack"} onChange={() => setFundingSource("paystack")} className="mt-1" />
                <span><strong className="block text-xs">Paystack</strong><span className="mt-1 block text-[10px] leading-4 text-content-muted">Pay with your selected card or bank method.</span></span>
              </label>
              <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${fundingSource === "business_wallet" ? "border-brand-green bg-[color-mix(in_srgb,var(--erander-action-soft)_40%,transparent)]" : "border-line"}`}>
                <input type="radio" name="fundingSource" value="business_wallet" checked={fundingSource === "business_wallet"} onChange={() => setFundingSource("business_wallet")} className="mt-1" />
                <span><strong className="block text-xs">Business wallet</strong><span className="mt-1 block text-[10px] leading-4 text-content-muted">Use available business funds. Your business funding permission and balance are checked securely.</span></span>
              </label>
            </div>
          </fieldset>
        ) : null}

        {/* Error */}
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-r-2xl border-l-4 border-danger bg-danger-soft p-4"
          >
            <AlertCircle
              size={19}
              className="mt-0.5 shrink-0 text-danger"
              aria-hidden="true"
            />

            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-danger-text">
                Unable to continue
              </p>

              <p className="mt-1 break-words text-sm leading-6 text-danger-text">
                {error}
              </p>
            </div>
          </div>
        ) : null}

        {/* Trust note */}
        <p className="flex items-start gap-2.5 text-xs leading-5 text-content-muted">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
          {fundingSource === "business_wallet" ? "The business wallet is debited only after server-side permission and balance checks." : "You'll be taken to Paystack to pay securely. We never see or store your card details."}
        </p>

        {/* Actions */}
        <div>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <button
              type="button"
              onClick={handleClose}
              disabled={paying}
              className={BUTTON_GHOST}
            >
              Cancel
            </button>

            {approvalGate ? null : <button
              type="button"
              onClick={handlePayment}
              disabled={!canPay}
              className={BUTTON_GREEN}
            >
              {paying ? (
                <>
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                  Preparing secure checkout
                </>
              ) : (
                <>
                  <LockKeyhole size={16} aria-hidden="true" />
                  {fundingSource === "business_wallet" ? "Pay from business wallet" : "Continue to secure payment"}
                </>
              )}
            </button>}
          </div>

          {paying ? (
            <p className="mt-3 text-center text-xs text-content-muted">
              Please don't close this page while checkout is being prepared.
            </p>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
