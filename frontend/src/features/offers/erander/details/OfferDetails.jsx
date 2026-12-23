import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CounterProposalModal } from "@/features/negotiation";
import { editLatestProposal } from "@/services/offers/offersApi";
import { useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock3,
  Hourglass,
  MessageCircle,
  Pencil,
  RefreshCw,
  Send,
  ShieldCheck,
  Star,
  Wallet,
  XCircle,
} from "lucide-react";

import { useChat } from "@/contexts/ChatContext";
import Modal from "@/components/Modal";
import ConfirmDialog from "@/components/ConfirmDialog";
import SecurityDepositFundingModal from "@/components/SecurityDepositFundingModal";

import { getErrandById } from "@/services/errands/errandsApi";
import {
  getMyErandOffers,
  respondToOfferNegotiation,
} from "@/services/offers/offersApi";
import { getLatestNegotiationProposerRole } from "@/features/offers/negotiationUtils";
import {
  NegotiationHistoryTab,
  getNegotiationRoundCount,
} from "@/features/negotiation";
import {
  submitUserReview,
  getMyErrandReview,
} from "@/services/profiles/profilesApi";
import {
  getErrandFundingSummary,
  getFundReleaseRequest,
  requestFundRelease,
} from "@/services/payments/paymentsApi";
import {
  getSecurityDepositFundingSummary,
  verifySecurityDepositFunding,
} from "@/services/payments/securityDepositFundingApi";

import EranderCategoryWorkspace from "../../../errands/erander/EranderCategoryWorkspace";
import ProgressTracker from "../../../errands/shared/ProgressTracker";
import ErrandChatExecutionGuide from "../../../errands/shared/ErrandChatExecutionGuide";
import ErrandCompletionActions from "../../../errands/shared/ErrandCompletionActions";
import ProcurementExecutionPanel from "../../../errands/shared/ProcurementExecutionPanel";
import StatusBadge from "../../../errands/shared/StatusBadge";
import {
  ActionButton,
  ActionCard,
  Card,
  DetailsHeader,
  DetailsSkeleton,
  NextStepCard,
  SecurityDepositCard,
  SoftNotice,
  reveal,
  tabMotion,
} from "../../../errands/shared/ErrandDetailsKit";
import {
  ActivitySection,
  EMPTY_RELEASE,
  ErrandError,
  ErrandLayout,
  ErrandPage,
  FundingSection,
  FundReleaseSection,
  InformationSection,
  ItemsSection,
  OverviewSection,
  PersonCard,
  PriceCard,
  ProposalSection,
  SupportCard,
  copyErrandId,
  formatCurrency,
  formatDateTime,
  getActivityItems,
  getFullName,
  getFundedPercent,
  getProgressTimestamps,
  unwrapErrandResponse,
  unwrapFundingResponse,
  unwrapOffersResponse,
  unwrapReleaseResponse,
} from "../../../errands/shared/ErrandView";

import CreateSupportTicket from "@/pages/support/CreateSupportTicket";

const ROLE = "erander";

/* -------------------------------------------------------------------------- */
/*                               FUNDING GUIDE                                */
/* -------------------------------------------------------------------------- */

function HowItWorks() {
  const steps = [
    "Secure 100% of your accepted offer total using your wallet, Paystack, or a combination of both.",
    "The customer funds the errand after the agreement is in place.",
    "Once the errand is funded and your deposit is secured, request execution-fund release.",
    "Your request is reviewed, and it only shows as released after the payment provider confirms the transfer.",
  ];

  return (
    <Card className="p-5 shadow-erander-pop">
      <h2 className="flex items-center gap-2.5 text-sm font-extrabold text-[var(--erander-text)]">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]">
          <ShieldCheck size={17} aria-hidden="true" />
        </span>
        How errand funding works
      </h2>

      <ol className="mt-4 space-y-3.5">
        {steps.map((text, index) => (
          <li key={text} className="flex items-start gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--erander-action-soft)] text-xs font-extrabold text-[var(--erander-success-dark)]">
              {index + 1}
            </span>

            <span className="pt-0.5 text-sm leading-6 text-[var(--erander-text-muted)]">
              {text}
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/*                            NEGOTIATION SUMMARY                             */
/* -------------------------------------------------------------------------- */

function NegotiationSummary({ offer, currency, formatter }) {
  if (!Array.isArray(offer?.negotiation_history) || offer.negotiation_history.length === 0) {
    return null;
  }

  const items = Array.isArray(offer?.items) ? offer.items : [];
  const feeRows = [
    ["Service fee", offer.proposed_service_fee],
    ["Delivery fee", offer.proposed_delivery_fee],
    ["Other fees", offer.proposed_other_fees],
    ["Item total", offer.proposed_item_total],
    ["Agreed total", offer.proposed_total],
  ];

  return (
    <motion.section
      {...reveal(3)}
      className="rounded-2xl border border-[var(--erander-info-border)] bg-[var(--erander-info-soft)] p-5 shadow-erander-pop"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--erander-info-text)]">
          Negotiation · Version{" "}
          {offer.negotiation_version || offer.negotiation_history.length}
        </p>
        <span className="rounded-full border border-[var(--erander-info-border)] bg-[var(--erander-surface)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--erander-info-text)]">
          {getLatestNegotiationProposerRole(offer) === "customer"
            ? "Customer counter"
            : "Awaiting customer"}
        </span>
      </div>

      <h2 className="mt-1.5 text-base font-extrabold text-[var(--erander-text)]">
        Latest proposed terms
      </h2>

      <p className="mt-1 text-xs leading-5 text-[var(--erander-text-muted)]">
        {getLatestNegotiationProposerRole(offer) === "customer"
          ? "The customer sent the latest proposal. Accept it or revise it and send it back."
          : "Your latest proposal is with the customer for review."}
      </p>

      <div className="mt-4 space-y-2">
        {items.map((item) => (
          <div
            key={item.erand_item_id || item.id}
            className="flex justify-between gap-3 rounded-xl border border-[var(--erander-border-soft)] bg-[var(--erander-surface)] p-3 text-xs text-[var(--erander-text)]"
          >
            <span className="font-medium">
              {item.item_name || "Errand item"} · Qty {item.proposed_quantity}
            </span>
            <strong className="tabular-nums">
              {formatter(
                Number(item.proposed_unit_price),
                offer.currency_code || currency
              )}
            </strong>
          </div>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
        {feeRows.map(([label, value], idx) => (
          <div
            key={label}
            className={`rounded-xl border border-[var(--erander-border-soft)] bg-[var(--erander-surface)] p-3 ${
              idx === feeRows.length - 1 ? "col-span-2 sm:col-span-1 border-[var(--erander-info-border)]" : ""
            }`}
          >
            <p className="text-[10px] font-semibold text-[var(--erander-text-muted)]">
              {label}
            </p>
            <p className="mt-1 font-extrabold tabular-nums text-[var(--erander-text)]">
              {formatter(Number(value || 0), offer.currency_code || currency)}
            </p>
          </div>
        ))}
      </div>
    </motion.section>
  );
}

/* -------------------------------------------------------------------------- */
/*                          CUSTOMER FEEDBACK PANEL                           */
/* -------------------------------------------------------------------------- */

function CustomerFeedbackPanel({
  rating,
  onRating,
  feedback,
  onFeedback,
  saving,
  submitted,
  onSubmit,
}) {
  return (
    <motion.section
      {...reveal(5)}
      className="rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-surface)] p-5 shadow-erander-pop"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]">
          <Star size={18} aria-hidden="true" />
        </span>

        <div>
          <h2 className="text-base font-extrabold text-[var(--erander-text)]">
            How was your experience with the customer?
          </h2>

          <p className="mt-1 text-xs leading-5 text-[var(--erander-text-muted)]">
            Share a fair rating and feedback to help build trust across
            ERANDER.
          </p>
        </div>
      </div>

      {submitted ? (
        <p className="mt-4 rounded-xl bg-[var(--erander-success-soft)] p-3 text-sm font-bold text-[var(--erander-success-dark)]">
          Your customer feedback has been submitted.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((value) => {
              const active = value <= rating;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => onRating(value)}
                  aria-label={`${value} stars`}
                  aria-pressed={active}
                  className="rounded-lg p-1 transition hover:bg-[var(--erander-surface-muted)]"
                  style={{
                    color: active
                      ? "var(--erander-warning)"
                      : "var(--erander-text-subtle)",
                  }}
                >
                  <Star size={24} fill={active ? "currentColor" : "none"} />
                </button>
              );
            })}
            <span className="ml-2 text-xs font-bold text-[var(--erander-text-muted)]">
              {rating} / 5
            </span>
          </div>

          <textarea
            rows={3}
            maxLength={2000}
            value={feedback}
            onChange={(event) => onFeedback(event.target.value)}
            placeholder="Describe your experience with the customer (optional)"
            className="w-full rounded-xl border border-[var(--erander-border)] bg-[var(--erander-surface-muted)] p-3 text-sm text-[var(--erander-text)] outline-none transition focus:border-[var(--erander-action)] focus:shadow-[var(--ring-action)]"
          />

          <div className="flex justify-end">
            <ActionButton
              variant="green"
              loading={saving}
              onClick={onSubmit}
            >
              Submit customer feedback
            </ActionButton>
          </div>
        </div>
      )}
    </motion.section>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    PAGE                                    */
/* -------------------------------------------------------------------------- */

export default function OfferDetails({ onRaiseTicket }) {
  const { offerId } = useParams();
  const { openChat } = useChat();

  const [errand, setErrand] = useState(null);
  const [myOffer, setMyOffer] = useState(null);
  const [funding, setFunding] = useState(null);
  const [release, setRelease] = useState(EMPTY_RELEASE);
  const [securityDeposit, setSecurityDeposit] = useState(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [releaseLoading, setReleaseLoading] = useState(false);
  const [submittingRelease, setSubmittingRelease] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [acceptConfirmOpen, setAcceptConfirmOpen] = useState(false);
  const [securityDepositOpen, setSecurityDepositOpen] = useState(false);
  const verifiedSecurityReferences = useRef(new Set());
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const [tab, setTab] = useState("overview");

  const [supportOpen, setSupportOpen] = useState(false);
  const [supportErrand, setSupportErrand] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewFeedback, setReviewFeedback] = useState("");
  const [reviewSaving, setReviewSaving] = useState(false);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [negotiationSaving, setNegotiationSaving] = useState(false);
  const [revisionOpen, setRevisionOpen] = useState(false);
  const [revisionItems, setRevisionItems] = useState([]);
  const [revisionFees, setRevisionFees] = useState({
    service: "0",
    delivery: "0",
    other: "0",
    message: "",
  });
  const [editLatestOpen, setEditLatestOpen] = useState(false);

  const loadErrand = useCallback(
    async ({ silent = false } = {}) => {
      if (!offerId) {
        setError("The offer ID is missing from the page URL.");
        setLoading(false);
        return;
      }

      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const offersResult = await getMyErandOffers();
        const offers = unwrapOffersResponse(offersResult);

        const selectedOffer = offers.find(
          (offer) => String(offer.id) === String(offerId)
        );

        if (!selectedOffer) {
          throw new Error("Your offer could not be found.");
        }

        const errandId = selectedOffer.erand_id || selectedOffer.errand?.id;

        if (!errandId) {
          throw new Error(
            "The errand ID associated with this offer could not be found."
          );
        }

        const errandResult = await getErrandById(errandId);
        const loadedErrand = unwrapErrandResponse(errandResult);

        if (!loadedErrand) {
          throw new Error("The associated errand could not be found.");
        }

        setErrand(loadedErrand);
        setMyOffer(selectedOffer);

        const isOfferAccepted =
          String(selectedOffer?.status || "").toLowerCase() === "accepted";

        const [fundingResult, releaseResult, depositResult] =
          await Promise.allSettled([
            getErrandFundingSummary(errandId),
            getFundReleaseRequest(errandId),
            isOfferAccepted
              ? getSecurityDepositFundingSummary(errandId)
              : Promise.resolve(null),
          ]);

        setFunding(
          fundingResult.status === "fulfilled"
            ? unwrapFundingResponse(fundingResult.value)
            : null
        );

        setRelease(
          releaseResult.status === "fulfilled"
            ? unwrapReleaseResponse(releaseResult.value)
            : EMPTY_RELEASE
        );

        setSecurityDeposit(
          depositResult.status === "fulfilled" && depositResult.value
            ? depositResult.value
            : null
        );
      } catch (loadError) {
        console.error("Unable to load offer details:", loadError);

        setError(
          loadError?.message || "An error occurred while loading the errand."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [offerId]
  );

  const refreshRelease = useCallback(async () => {
    if (!errand?.id) return;

    setReleaseLoading(true);

    try {
      const result = await getFundReleaseRequest(errand.id);
      setRelease(unwrapReleaseResponse(result));
    } catch (refreshError) {
      toast.error(
        refreshError?.message || "Unable to refresh the fund-release status."
      );
    } finally {
      setReleaseLoading(false);
    }
  }, [errand?.id]);

  useEffect(() => {
    loadErrand();
  }, [loadErrand]);

  useEffect(() => {
    let active = true;
    if (
      !errand?.id ||
      String(errand.status || "").toLowerCase() !== "completed"
    ) {
      setReviewSubmitted(false);
      return undefined;
    }
    getMyErrandReview(errand.id)
      .then((result) => {
        const review = result?.data?.review ?? null;
        if (active && review) {
          setReviewSubmitted(true);
          setReviewRating(Number(review.rating) || 5);
          setReviewFeedback(review.feedback || "");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [errand?.id, errand?.status]);

  useEffect(() => {
    if (!myOffer) return;
    const currentItems = Array.isArray(myOffer.items)
      ? myOffer.items
      : Array.isArray(myOffer.offer_items)
        ? myOffer.offer_items
        : [];
    setRevisionItems(
      currentItems.map((item) => ({
        erand_item_id: item.erand_item_id || item.id,
        item_name: item.item_name || "Errand item",
        proposed_quantity: String(
          item.proposed_quantity ?? item.quantity ?? 1
        ),
        proposed_unit_price: String(item.proposed_unit_price ?? 0),
        notes: item.notes || "",
      }))
    );
    setRevisionFees({
      service: String(myOffer.proposed_service_fee ?? 0),
      delivery: String(myOffer.proposed_delivery_fee ?? 0),
      other: String(myOffer.proposed_other_fees ?? 0),
      message: "",
    });
  }, [myOffer?.id, myOffer?.negotiation_version]);

  const acceptCustomerProposal = async () => {
    if (!myOffer?.id || negotiationSaving) return;
    setNegotiationSaving(true);
    try {
      await respondToOfferNegotiation(myOffer.id, { action: "accept" });
      toast.success(
        "Counter accepted. The customer can now assign the errand to you."
      );
      setAcceptConfirmOpen(false);
      await loadErrand({ silent: true });
    } catch (e) {
      toast.error(e?.message || "Unable to accept the customer's proposal.");
    } finally {
      setNegotiationSaving(false);
    }
  };

  const submitRevision = async (terms) => {
    if (!myOffer?.id || negotiationSaving) return;
    setNegotiationSaving(true);
    try {
      await respondToOfferNegotiation(myOffer.id, { action: "revise", terms });
      toast.success("Your revised proposal has been sent to the customer.");
      setRevisionOpen(false);
      await loadErrand({ silent: true });
    } catch (e) {
      toast.error(e?.message || "Unable to send your revised proposal.");
    } finally {
      setNegotiationSaving(false);
    }
  };

  const submitLatestEdit = async (terms) => {
    if (!myOffer?.id || negotiationSaving) return;
    setNegotiationSaving(true);
    try {
      await editLatestProposal(myOffer.id, terms);
      toast.success("Your latest proposal was updated.");
      setEditLatestOpen(false);
      await loadErrand({ silent: true });
    } catch (e) {
      toast.error(e?.message || "Unable to update your proposal.");
    } finally {
      setNegotiationSaving(false);
    }
  };

  const latestNegotiationProposerRole =
    getLatestNegotiationProposerRole(myOffer);

  const customerProposalAwaitingResponse = Boolean(
    myOffer?.status === "pending" && latestNegotiationProposerRole === "customer"
  );

  const canEditLatest = Boolean(
    myOffer?.status === "pending" &&
      latestNegotiationProposerRole === "erander" &&
      Array.isArray(myOffer?.negotiation_history) &&
      myOffer.negotiation_history.length >= 2
  );

  const submitCustomerReview = async () => {
    if (!errand?.id || reviewSaving || reviewSubmitted) return;
    setReviewSaving(true);
    try {
      await submitUserReview({
        erand_id: errand.id,
        rating: reviewRating,
        feedback: reviewFeedback.trim(),
      });
      setReviewSubmitted(true);
      toast.success(
        "Thank you for sharing your experience with the customer."
      );
    } catch (error) {
      toast.error(error?.message || "Unable to submit your feedback.");
    } finally {
      setReviewSaving(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get("security_deposit_reference");
    if (
      !reference ||
      !errand?.id ||
      verifiedSecurityReferences.current.has(reference)
    )
      return;

    verifiedSecurityReferences.current.add(reference);
    let active = true;

    (async () => {
      try {
        toast.message("Verifying your security-deposit payment…");
        const result = await verifySecurityDepositFunding({
          erandId: errand.id,
          reference,
        });
        if (!active) return;
        if (result?.secured) {
          toast.success(
            result.message || "Your security deposit is secured."
          );
          setSecurityDeposit((previous) => ({
            ...(previous || {}),
            secured: true,
            securityDepositStatus: "secured",
          }));
          await loadErrand({ silent: true });
        } else {
          toast.message(
            result.message ||
              "Paystack has not confirmed the security-deposit payment yet."
          );
        }
      } catch (verificationError) {
        if (active)
          toast.error(
            verificationError?.message ||
              "Unable to verify the security-deposit payment. You can retry from this errand."
          );
      } finally {
        if (active) {
          params.delete("security_deposit_reference");
          params.delete("reference");
          params.delete("trxref");
          const query = params.toString();
          window.history.replaceState(
            {},
            "",
            `${window.location.pathname}${query ? `?${query}` : ""}${
              window.location.hash
            }`
          );
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [errand?.id, loadErrand]);

  const submitRelease = async () => {
    if (!errand?.id || submittingRelease) return;

    setSubmittingRelease(true);

    try {
      const result = await requestFundRelease(errand.id);

      setRelease((previous) => ({
        ...previous,
        request: result.request,
      }));

      toast.success(
        result.existing
          ? "An existing fund-release request was found."
          : result.message || "Fund-release request submitted."
      );

      setConfirmOpen(false);
      await refreshRelease();
    } catch (requestError) {
      toast.error(
        requestError?.message || "Unable to submit the fund-release request."
      );
    } finally {
      setSubmittingRelease(false);
    }
  };

  const handleRaiseTicket = useCallback(() => {
    if (!errand?.id) {
      toast.error("Errand details are still loading. Please try again.");
      return;
    }

    const ticketContext = {
      errandId: errand.id,
      errand,
      offer: myOffer,
    };

    if (typeof onRaiseTicket === "function") {
      onRaiseTicket(ticketContext);
      return;
    }

    setSupportErrand(errand);
    setSupportOpen(true);
  }, [onRaiseTicket, errand, myOffer]);

  const handleCopy = async () => {
    await copyErrandId(errand);
    setCopied(true);

    window.setTimeout(() => setCopied(false), 1200);
  };

  const currency =
    errand?.currency_code ||
    myOffer?.currency_code ||
    funding?.currency ||
    "USD";

  const originalItems = useMemo(
    () => (Array.isArray(errand?.items) ? errand.items : []),
    [errand?.items]
  );

  const offerItems = useMemo(
    () => (Array.isArray(myOffer?.items) ? myOffer.items : []),
    [myOffer?.items]
  );

  const originalItemEstimate = useMemo(
    () =>
      originalItems.reduce(
        (total, item) =>
          total +
          Number(item.quantity ?? 1) * Number(item.estimated_unit_price ?? 0),
        0
      ),
    [originalItems]
  );

  const customer = useMemo(() => {
    const business = errand?.business;

    if (business?.id && business?.name) {
      return {
        name: business.name,
        avatar: business.logo_url || null,
        username: null,
        reference: null,
        profileTo: `/businesses/${business.id}`,
      };
    }

    const profile =
      errand?.customer ||
      errand?.requested_by_profile ||
      errand?.requester ||
      null;

    const name = getFullName(profile);

    if (!name) return null;

    const profileId = profile.id || errand?.requested_by || null;

    return {
      name,
      avatar: profile.avatar_url || profile.profile_image || null,
      username: profile.username || null,
      reference: profile.reference_code || null,
      profileTo: profileId ? `/profiles/${profileId}` : null,
    };
  }, [errand]);

  const activity = useMemo(
    () => getActivityItems(errand, myOffer, release, ROLE),
    [errand, myOffer, release]
  );

  const progressTimestamps = useMemo(
    () => getProgressTimestamps(errand, release),
    [errand, release]
  );

  if (loading) {
    return (
      <ErrandPage>
        <DetailsSkeleton label="Loading offer details" />
      </ErrandPage>
    );
  }

  if (error && !errand) {
    return (
      <ErrandPage>
        <motion.div {...reveal(0)}>
          <ErrandError message={error} onRetry={() => loadErrand()} />
        </motion.div>
      </ErrandPage>
    );
  }

  if (!errand) return null;

  const offerStatus = String(myOffer?.status || "").toLowerCase();
  const isAccepted = offerStatus === "accepted";
  const errandStatus = String(errand.status || "").toLowerCase();

  const releaseRequest = release?.request ?? null;
  const releaseStatus = String(releaseRequest?.status || "").toLowerCase();

  const securityDepositSecured =
    securityDeposit?.secured === true ||
    securityDeposit?.securityDepositStatus === "secured";

  const canSecureErrand =
    isAccepted &&
    !securityDepositSecured &&
    ["offer_selected", "awaiting_funding", "funded"].includes(errandStatus);

  const retryableReleaseStatuses = ["rejected", "failed"];
  const canRetryRelease = retryableReleaseStatuses.includes(releaseStatus);
  const canRequestRelease =
    errandStatus === "funded" &&
    securityDepositSecured &&
    (!releaseRequest || canRetryRelease);

  const proposedTotal = Number(myOffer?.proposed_total ?? 0);
  const estimatedTotal = Number(errand.estimated_total ?? 0);

  const agreedTotal = Number(
    funding?.agreedTotal ?? (isAccepted ? proposedTotal : 0)
  );

  const amountFunded = Number(funding?.amountFunded ?? 0);
  const amountDue = Number(funding?.amountDue ?? 0);

  const subtitle =
    errandStatus === "disputed"
      ? "This errand is under dispute review. Contact support for guidance."
      : errandStatus === "completed"
        ? "The errand is completed. Your net service earnings follow the platform's settlement rules."
        : errandStatus === "completion_submitted"
          ? "You submitted the completed work and are waiting for the customer's review."
          : errandStatus === "in_progress"
            ? "You are carrying out this errand."
            : canSecureErrand
              ? "Your accepted errand needs its 100% security deposit secured before execution-fund release."
              : errandStatus === "funded" && canRetryRelease
                ? releaseStatus === "rejected"
                  ? "Your previous fund-release request was rejected. You can review the reason and submit a new request."
                  : "The previous fund transfer failed. You can review the issue and retry the release request."
                : errandStatus === "funded"
                  ? canRequestRelease
                    ? "The errand is funded and your security deposit is secured. You can request the release of execution funds before starting work."
                    : releaseStatus === "approved"
                      ? "Your release request was approved. The payment provider must still confirm the transfer."
                      : releaseStatus === "processing"
                        ? "The payment provider is processing the execution-fund transfer."
                        : "Your fund-release request is awaiting review."
                  : isAccepted
                    ? "The customer accepted your offer. Secure your errand, then wait for customer funding."
                    : "Waiting for the customer to respond to your offer.";

  let nextStep = null;

  if (errandStatus === "disputed") {
    nextStep = {
      icon: AlertCircle,
      tone: "danger",
      title: "This errand is under dispute",
      text: "Follow the support team's instructions and provide any requested information.",
    };
  } else if (errandStatus === "completed") {
    nextStep = {
      icon: CheckCircle2,
      tone: "success",
      title: "Errand completed",
      text: "The errand is finalized. Your net service earnings follow the platform's settlement rules.",
    };
  } else if (errandStatus === "completion_submitted") {
    nextStep = {
      icon: Hourglass,
      tone: "attention",
      title: "Waiting for the customer's review",
      text: "You submitted the completed work. The customer must review it before the errand can be finalized and settled.",
    };
  } else if (errandStatus === "in_progress") {
    nextStep = {
      icon: ShieldCheck,
      tone: "success",
      title: "You are carrying out this errand",
      text: "Continue the agreed work and keep the customer updated through the errand chat.",
    };
  } else if (releaseStatus === "released") {
    nextStep = {
      icon: CheckCircle2,
      tone: "success",
      title: "Your execution funds were released",
      text: "The payment provider confirmed release of the execution funds. Your net service earnings remain pending until the errand is finalized and settled. Check the Payments tab for details.",
    };
  } else if (canSecureErrand) {
    nextStep = {
      icon: ShieldCheck,
      tone: "attention",
      title: "Secure your errand",
      text: "Reserve the full 100% security deposit. You can use your wallet, pay directly through Paystack, or combine both.",
      action: {
        label: "Secure errand",
        icon: ShieldCheck,
        busyLabel: "Opening secure checkout",
        busy: false,
        onClick: () => setSecurityDepositOpen(true),
      },
    };
  } else if (canRequestRelease) {
    const previousRequestWasRejected = releaseStatus === "rejected";
    const previousTransferFailed = releaseStatus === "failed";

    nextStep = {
      icon:
        previousRequestWasRejected || previousTransferFailed
          ? RefreshCw
          : Wallet,
      tone:
        previousRequestWasRejected || previousTransferFailed
          ? "attention"
          : "success",
      title: previousRequestWasRejected
        ? "Your release request was rejected"
        : previousTransferFailed
          ? "Your fund transfer failed"
          : "Request your execution funds",
      text: previousRequestWasRejected
        ? releaseRequest?.decisionReason ||
          releaseRequest?.decision_reason ||
          "Your previous request was not approved. Review the request history in the Payments tab, then submit a new request."
        : previousTransferFailed
          ? releaseRequest?.failureReason ||
            releaseRequest?.failure_reason ||
            "The previous transfer did not complete. Review the request history in the Payments tab, then retry."
          : "This errand is funded and your security deposit is secured. Request release of the execution funds before starting the work. The request is reviewed before any transfer starts.",
      action: {
        label: canRetryRelease
          ? "Retry fund release"
          : "Request fund release",
        icon: Send,
        busyLabel: "Submitting request",
        busy: submittingRelease,
        onClick: () => setConfirmOpen(true),
      },
    };
  } else if (
    releaseRequest &&
    ["pending", "approved", "processing"].includes(releaseStatus)
  ) {
    nextStep = {
      icon: Hourglass,
      tone: "attention",
      title: "Your release request is in progress",
      text:
        releaseStatus === "approved"
          ? "The request was approved, but approval is not transfer confirmation. Follow the payment-provider transfer on the Payments tab."
          : releaseStatus === "processing"
            ? "The payment provider is processing the execution-fund transfer. It is not complete until confirmed."
            : "The request is awaiting review. No execution-fund transfer has been confirmed yet. Follow it on the Payments tab.",
    };
  } else if (isAccepted && errandStatus === "awaiting_funding") {
    nextStep = {
      icon: Clock3,
      tone: "attention",
      title: "Waiting for the customer to fund",
      text: "Your offer was accepted. Don't start work until the errand is funded.",
    };
  } else if (isAccepted) {
    nextStep = {
      icon: ShieldCheck,
      tone: "success",
      title: "Your offer was accepted",
      text: "Follow the errand's progress below. Execution-fund release is requested after funding and security-deposit reservation, before work begins.",
    };
  } else if (offerStatus === "pending") {
    nextStep = {
      icon: Hourglass,
      tone: "attention",
      title: "Waiting for the customer",
      text: "The customer hasn't responded to your offer yet.",
    };
  } else if (
    ["rejected", "withdrawn", "expired", "superseded"].includes(offerStatus)
  ) {
    nextStep = {
      icon: XCircle,
      tone: "neutral",
      title:
        offerStatus === "rejected"
          ? "The customer chose another offer"
          : `This offer was ${offerStatus}`,
      text: "It stays in your history. You can browse available errands to send a new offer.",
    };
  }

  const stats = [
    {
      label: isAccepted ? "Agreed total" : "Your offer",
      value:
        (isAccepted ? agreedTotal : proposedTotal) > 0
          ? formatCurrency(isAccepted ? agreedTotal : proposedTotal, currency)
          : "Not found",
    },
    {
      label: "Funded",
      value: funding ? formatCurrency(amountFunded, currency) : "Unavailable",
      progress: funding
        ? getFundedPercent(amountFunded, agreedTotal)
        : undefined,
    },
    {
      label: "Still to fund",
      value: funding ? formatCurrency(amountDue, currency) : "Unavailable",
    },
    {
      label: "Fund release",
      value: releaseStatus ? (
        <StatusBadge status={releaseStatus} />
      ) : (
        "Not requested"
      ),
    },
  ];

  const categoryWorkspaceTabLabel =
    {
      shopping: "Shopping details",
      delivery: "Delivery details",
      confidential: "Confidential details",
      home_help: "Task details",
      business_support: "Business details",
    }[String(errand?.category || "").toLowerCase()] || "Errand details";

  const tabs = [
    { value: "overview", label: "Overview" },
    { value: "task", label: categoryWorkspaceTabLabel },
    { value: "items", label: "Items", count: originalItems.length },
    { value: "proposal", label: "Your offer" },
    {
      value: "negotiation",
      label: "Negotiation",
      count: myOffer ? getNegotiationRoundCount(myOffer) || undefined : undefined,
    },
    { value: "payments", label: "Payments" },
    { value: "activity", label: "Activity", count: activity.length },
  ];

  const sidebar = (
    <>
      <PersonCard
        role={ROLE}
        person={customer}
        footer={
          isAccepted && myOffer?.responded_at
            ? `The customer accepted your offer on ${formatDateTime(
                myOffer.responded_at
              )}`
            : null
        }
      />

      <PriceCard
        role={ROLE}
        offer={myOffer}
        total={proposedTotal}
        currency={currency}
        funded={funding ? amountFunded : undefined}
        due={funding ? amountDue : undefined}
      />

      <SupportCard role={ROLE} onRaiseTicket={handleRaiseTicket} />

      <HowItWorks />
    </>
  );

  return (
    <ErrandPage>
      <div className="space-y-5 p-0">
        {/* Header */}
        <motion.div {...reveal(0)}>
          <DetailsHeader
            viewer="erander"
            eyebrow="Your offer"
            errand={errand}
            subtitle={subtitle}
            stats={stats}
            copied={copied}
            refreshing={refreshing}
            onCopy={handleCopy}
            onRefresh={() => loadErrand({ silent: true })}
            onHelp={handleRaiseTicket}
            formatDateTime={formatDateTime}
          />
        </motion.div>

        {/* Background refresh warning */}
        {error && (
          <motion.div {...reveal(1)}>
            <SoftNotice>{error}</SoftNotice>
          </motion.div>
        )}

        {/* Next step */}
        {nextStep && (
          <motion.div {...reveal(2)}>
            <NextStepCard step={nextStep} />
          </motion.div>
        )}

        <NegotiationSummary
          offer={myOffer}
          currency={currency}
          formatter={formatCurrency}
        />

        {customerProposalAwaitingResponse ? (
          <motion.section
            {...reveal(3)}
            className="rounded-2xl border border-[var(--erander-info-border)] bg-[var(--erander-surface)] p-5 shadow-erander-pop"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-[var(--erander-text)]">
                Respond to the customer&apos;s latest proposal
              </h2>
              {myOffer?.erander_accepted_at ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--erander-success-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--erander-success-dark)]">
                  <Check size={12} aria-hidden="true" />
                  Accepted
                </span>
              ) : null}
            </div>

            <p className="mt-1 text-xs leading-5 text-[var(--erander-text-muted)]">
              Accept these exact terms to confirm the agreement, or revise the
              prices and fees and send your proposal back. Only one party needs
              to accept the latest proposal.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <ActionButton
                variant="green"
                icon={Check}
                loading={negotiationSaving}
                loadingLabel="Accepting counter"
                disabled={Boolean(myOffer?.erander_accepted_at)}
                onClick={() => setAcceptConfirmOpen(true)}
              >
                {myOffer?.erander_accepted_at
                  ? "Accepted"
                  : "Accept counter"}
              </ActionButton>
														
														{myOffer?.erander_accepted_at &&
													  <p className="sm"> You are waiting for the customer to assign </p>
												  }

              { !myOffer?.erander_accepted_at &&
															<ActionButton
                variant="secondary"
                icon={Pencil}
                disabled={negotiationSaving || myOffer?.erander_accepted_at }
                onClick={() => setRevisionOpen(true)}
              >
                Revise proposal
              </ActionButton> }
														
            </div>
          </motion.section>
        ) : null}

        {canEditLatest ? (
          <motion.section
            {...reveal(3)}
            className="rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-surface)] p-5 shadow-erander-pop"
          >
            <h2 className="text-base font-extrabold text-[var(--erander-text)]">
              Change your latest proposal
            </h2>

            <p className="mt-1 text-xs leading-5 text-[var(--erander-text-muted)]">
              The customer hasn&apos;t replied yet, so you can still edit your last
              counter proposal. Once they respond it is locked.
            </p>

            <div className="mt-4">
              <ActionButton
                variant="secondary"
                icon={Pencil}
                disabled={negotiationSaving}
                onClick={() => setEditLatestOpen(true)}
              >
                Edit my latest proposal
              </ActionButton>
            </div>
          </motion.section>
        ) : null}

        <CounterProposalModal
          open={revisionOpen}
          onClose={() => setRevisionOpen(false)}
          onSubmit={submitRevision}
          saving={negotiationSaving}
          currency={myOffer?.currency_code || currency}
          items={revisionItems}
          itemsTotal={myOffer?.proposed_item_total}
          fees={revisionFees}
          recipientLabel="the customer"
        />

        <CounterProposalModal
          open={editLatestOpen}
          onClose={() => setEditLatestOpen(false)}
          onSubmit={submitLatestEdit}
          saving={negotiationSaving}
          currency={myOffer?.currency_code || currency}
          items={revisionItems}
          itemsTotal={myOffer?.proposed_item_total}
          fees={{ ...revisionFees, message: myOffer?.offer_message || "" }}
          title="Edit your latest proposal"
          description="Update the terms. The customer will be notified that the proposal changed."
          submitLabel="Save changes"
          recipientLabel="the customer"
        />

        {/* Customer conversation */}
        {myOffer?.offered_by && errand?.id && (
          <motion.div {...reveal(3)}>
            <ActionCard
              icon={MessageCircle}
              title={`Talk to ${customer?.name || "the customer"}`}
              action={
                <ActionButton
                  variant="primary"
                  icon={Send}
                  spinOnClick
                  className="w-full sm:w-auto"
                  onClick={() =>
                    openChat({
                      errandId: errand.id,
                      eranderId: myOffer.offered_by,
                    })
                  }
                >
                  Message customer
                </ActionButton>
              }
            >
              Keep questions, updates and errand communication in one
              conversation.
            </ActionCard>
          </motion.div>
        )}

        {/* Progress */}
        <motion.div {...reveal(4)}>
          <ProgressTracker
            errand={errand}
            payment={funding}
            fundRelease={release}
            timestamps={progressTimestamps}
            showAssignedErander={false}
            viewerRole="erander"
          />
        </motion.div>

        {String(errand?.status || "").toLowerCase() === "completed" &&
          errand?.assigned_erander_id === myOffer?.offered_by && (
            <CustomerFeedbackPanel
              rating={reviewRating}
              onRating={setReviewRating}
              feedback={reviewFeedback}
              onFeedback={setReviewFeedback}
              saving={reviewSaving}
              submitted={reviewSubmitted}
              onSubmit={submitCustomerReview}
            />
          )}

        {errand?.assigned_erander_id === myOffer?.offered_by ? (
          <motion.div {...reveal(5)}>
            <ProcurementExecutionPanel
              errand={errand}
              role="erander"
              currency={
                errand?.currency_code || myOffer?.currency_code || "USD"
              }
              onUpdated={() => loadErrand({ silent: true })}
            />
          </motion.div>
        ) : null}

        {errand?.assigned_erander_id === myOffer?.offered_by ? (
          <motion.div {...reveal(5)}>
            <ErrandCompletionActions
              errand={errand}
              role="erander"
              releaseStatus={releaseStatus}
              securityDepositSecured={securityDepositSecured}
              onOpenChat={() =>
                openChat({
                  errandId: errand.id,
                  eranderId: myOffer.offered_by,
                })
              }
              onUpdated={() => loadErrand({ silent: true })}
            />
          </motion.div>
        ) : null}

        {errand?.assigned_erander_id === myOffer?.offered_by ? (
          <motion.div {...reveal(5)}>
            <ErrandChatExecutionGuide
              errand={errand}
              role="erander"
              onOpenChat={() =>
                openChat({
                  errandId: errand.id,
                  eranderId: myOffer.offered_by,
                })
              }
            />
          </motion.div>
        ) : null}

        {/* Main content and sidebar */}
        <motion.div {...reveal(5)}>
          <ErrandLayout tabs={tabs} tab={tab} onTab={setTab} sidebar={sidebar}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={tab} {...tabMotion} className="min-w-0 space-y-5">
                {tab === "overview" && (
                  <>
                    <OverviewSection
                      errand={errand}
                      currency={currency}
                      role={ROLE}
                    />

                    <InformationSection errand={errand} role={ROLE} />
                  </>
                )}

                {tab === "task" && (
                  <EranderCategoryWorkspace
                    errand={errand}
                    sensitiveAccessAllowed={isAccepted}
                  />
                )}

                {tab === "items" && (
                  <ItemsSection
                    items={originalItems}
                    offerItems={offerItems}
                    currency={currency}
                    errand={errand}
                    role={ROLE}
                    estimatedTotal={estimatedTotal}
                  />
                )}

                {tab === "proposal" && (
                  <ProposalSection
                    offer={myOffer}
                    originalItems={originalItems}
                    originalItemEstimate={originalItemEstimate}
                    currency={currency}
                    role={ROLE}
                  />
                )}

                {tab === "negotiation" && (
                  <NegotiationHistoryTab
                    offers={myOffer ? [myOffer] : []}
                    currency={currency}
                    viewerRole="erander"
                  />
                )}

                {tab === "payments" && (
                  <>
                    <SecurityDepositCard
                      role="erander"
                      status={
                        securityDepositSecured
                          ? "secured"
                          : securityDeposit?.securityDepositStatus ||
                            "not_secured"
                      }
                      requiredLabel={
                        securityDeposit?.requiredAmount
                          ? formatCurrency(
                              Number(securityDeposit.requiredAmount),
                              currency
                            )
                          : null
                      }
                      onSecure={
                        !securityDepositSecured && isAccepted
                          ? () => setSecurityDepositOpen(true)
                          : undefined
                      }
                    />

                    <FundingSection
                      funding={funding}
                      currency={currency}
                      role={ROLE}
                    />

                    <FundReleaseSection
                      role={ROLE}
                      request={releaseRequest}
                      events={release?.events ?? []}
                      canRequest={canRequestRelease}
                      submitting={submittingRelease}
                      loading={releaseLoading}
                      onRequest={() => setConfirmOpen(true)}
                      onRefresh={refreshRelease}
                    />
                  </>
                )}

                {tab === "activity" && <ActivitySection activity={activity} />}
              </motion.div>
            </AnimatePresence>
          </ErrandLayout>
        </motion.div>
      </div>

      {/* Accept counter confirmation */}
      <ConfirmDialog
        open={acceptConfirmOpen}
        title="Accept counter proposal?"
        description={`Confirm the agreed total of ${formatCurrency(
          Number(myOffer?.proposed_total ?? proposedTotal),
          myOffer?.currency_code || currency
        )} for "${errand.title || "this errand"}".`}
        confirmLabel="Accept counter"
        loading={negotiationSaving}
        onConfirm={acceptCustomerProposal}
        onClose={() => !negotiationSaving && setAcceptConfirmOpen(false)}
      >
        Once accepted, the customer can assign the errand to you under these
        terms.
      </ConfirmDialog>

      {/* Fund release confirmation */}
      <Modal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        dismissible={!submittingRelease}
        loading={submittingRelease}
        icon={Wallet}
        tone="success"
        title="Request fund release?"
        subtitle="Payments"
        size="sm"
        position="center"
        resizable={false}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <ActionButton
              variant="secondary"
              onClick={() => setConfirmOpen(false)}
              disabled={submittingRelease}
            >
              Not yet
            </ActionButton>

            <ActionButton
              variant="green"
              icon={Send}
              loading={submittingRelease}
              loadingLabel="Submitting request"
              onClick={submitRelease}
            >
              Submit request
            </ActionButton>
          </div>
        }
      >
        <div className="space-y-4 pb-1">
          <p className="text-sm leading-6 text-[var(--erander-text-muted)]">
            You&apos;re asking for the release of funds for{" "}
            <b className="font-extrabold text-[var(--erander-text)]">
              {errand.title || "this errand"}
            </b>
            .
          </p>

          <div className="rounded-2xl border border-[var(--erander-border-soft)] bg-[var(--erander-surface-muted)] p-4 text-sm leading-6 text-[var(--erander-text-muted)]">
            Nothing is paid out straight away. Your request is reviewed first,
            and funds only show as released after the payment provider confirms
            the transfer.
          </div>
        </div>
      </Modal>

      <SecurityDepositFundingModal
        isOpen={securityDepositOpen}
        onClose={() => setSecurityDepositOpen(false)}
        errandId={errand.id}
        errandTitle={errand.title}
        onSecured={async () => {
          setSecurityDeposit((previous) => ({
            ...(previous || {}),
            secured: true,
            securityDepositStatus: "secured",
          }));
          await loadErrand({ silent: true });
        }}
      />

      <CreateSupportTicket
        open={supportOpen}
        onClose={() => {
          setSupportOpen(false);
          setSupportErrand(null);
        }}
        errand={supportErrand}
        onCreated={() => {
          setSupportOpen(false);
          setSupportErrand(null);
        }}
      />
    </ErrandPage>
  );
}
