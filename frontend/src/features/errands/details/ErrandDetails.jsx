import { useCallback, useEffect, useMemo, useState } from "react";
import Modal from "@/components/Modal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
	AlertCircle,
	Check,
	CheckCircle2,
	Hourglass,
	Inbox,
	MessageCircle,
	Pencil,
	Plus,
	RefreshCw,
	Search,
	Star,
	ShieldCheck,
	UserCheck,
	UserRound,
	Users,
	Wallet,
	XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { useChat } from "@/contexts/ChatContext";
import { updateErrandChatPreference } from "@/services/chat/chatApi";

import ActionMenu from "@/components/ActionMenu";
import BiddingPanel from "./BiddingPanel";
import {
	useWorkspace,
	useWorkspacePlugins,
} from "@/workspaces/WorkspaceContext";
import {
	NegotiationHistoryTab,
	getNegotiationRoundCount,
	pickNegotiationOffers,
} from "@/features/negotiation";
import {
	getErrandFundingSummary,
	getFundReleaseRequest,
	getErrandSecurityDepositStatus,
	initializePayment,
} from "@/services/payments/paymentsApi";

import {
	getFavoriteErranders,
	addFavoriteErander,
} from "@/services/favorites/favoriteErrandersApi";
import {
	submitUserReview,
	getMyErrandReview,
} from "@/services/profiles/profilesApi";

import CustomerCategoryWorkspace from "../customer/CustomerCategoryWorkspace";
import ProgressTracker from "../shared/ProgressTracker";
import ErrandChatExecutionGuide from "../shared/ErrandChatExecutionGuide";
import ErrandCompletionActions from "../shared/ErrandCompletionActions";
import { canEditErrand, isEndedErrand } from "../shared/errandEditRules";
import { BudgetMonitor } from "../shared/ErrandTools";
import {
	ActionButton,
	ActionCard,
	DetailsHeader,
	DetailsSkeleton,
	NextStepCard,
	SecurityDepositCard,
	SoftNotice,
	cn,
	reveal,
	tabMotion,
} from "../shared/ErrandDetailsKit";

import CreateSupportTicket from "@/pages/support/CreateSupportTicket";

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
	formatDateTime,
	getActivityItems,
	getFullName,
	getFundedPercent,
	getProgressTimestamps,
	unwrapErrandResponse,
	unwrapFundingResponse,
	unwrapOffersResponse,
	unwrapReleaseResponse,
	formatCurrency,
} from "../shared/ErrandView";

import FundErrandModal from "@/components/FundErrandModal";

/* -------------------------------------------------------------------------- */
/*                                  CONSTANTS                                 */
/* -------------------------------------------------------------------------- */

const ROLE = "customer";

const eranderProfileRoute = (id) => `/eranders/${encodeURIComponent(id)}`;

const ASSIGNED_STATUSES = [
	"offer_selected",
	"assigned",
	"awaiting_funding",
	"funded",
	"in_progress",
	"completion_submitted",
	"completed",
	"disputed",
];

/* -------------------------------------------------------------------------- */
/*                               CHAT PERMISSION                              */
/* -------------------------------------------------------------------------- */

function ChatPermissionCard({ allowed, saving, onToggle }) {
	return (
		<ActionCard
			icon={MessageCircle}
			tone="neutral"
			title="Chat permissions"
			action={
				<ActionButton
					variant={allowed ? "secondary" : "primary"}
					loading={saving}
					loadingLabel="Saving changes"
					onClick={onToggle}
					className="w-full sm:w-auto"
				>
					{allowed ? "Stop new chats" : "Allow new chats"}
				</ActionButton>
			}
		>
			{allowed
				? "Eranders who have offered on this errand can start a conversation with you."
				: "Eranders cannot start a new conversation for this errand. Existing chats can continue."}
		</ActionCard>
	);
}

/* -------------------------------------------------------------------------- */
/*                                    PAGE                                    */
/* -------------------------------------------------------------------------- */

export default function ErandDetails({
	errandId: suppliedErrandId,
	onFundNow,
	onRaiseTicket,
}) {
	const params = useParams();
	const navigate = useNavigate();
	const { openChat } = useChat();

	const [chatPreferenceSaving, setChatPreferenceSaving] = useState(false);

	const errandId =
		suppliedErrandId || params.errandId || params.erandId || params.id;

	const [errand, setErrand] = useState(null);
	const [acceptedOffer, setAcceptedOffer] = useState(null);
	const [funding, setFunding] = useState(null);
	const [release, setRelease] = useState(EMPTY_RELEASE);
	const [securityDepositStatus, setSecurityDepositStatus] =
		useState("unable_to_verify");

	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [releaseLoading, setReleaseLoading] = useState(false);
	const [error, setError] = useState("");
	const [copied, setCopied] = useState(false);

	const ws = useWorkspace();
	const [allOffers, setAllOffers] = useState([]);
	const [tab, setTab] = useState("overview");
	const [fundOpen, setFundOpen] = useState(false);

	const [supportOpen, setSupportOpen] = useState(false);
	const [supportErrand, setSupportErrand] = useState(null);

	const [isFavoriteErander, setIsFavoriteErander] = useState(false);
	const [favoriteSaving, setFavoriteSaving] = useState(false);
	const [favoriteLoading, setFavoriteLoading] = useState(false);
	const [favoritePickerOpen, setFavoritePickerOpen] = useState(false);
	const [favoritePickerMode, setFavoritePickerMode] = useState("assign");
	const [favoritePickerItems, setFavoritePickerItems] = useState([]);
	const [favoritePickerLoading, setFavoritePickerLoading] = useState(false);
	const [favoritePickerSearch, setFavoritePickerSearch] = useState("");
	const [favoriteActionId, setFavoriteActionId] = useState("");
	const [assignTarget, setAssignTarget] = useState(null);
	const [invitationsVersion, setInvitationsVersion] = useState(0);
	const [reviewRating, setReviewRating] = useState(5);
	const [reviewFeedback, setReviewFeedback] = useState("");
	const [reviewSaving, setReviewSaving] = useState(false);
	const [reviewSubmitted, setReviewSubmitted] = useState(false);

	/* ------------------------------------------------------------------------ */
	/*                               DATA LOADING                               */
	/* ------------------------------------------------------------------------ */

	const loadErrand = useCallback(
		async ({ silent = false } = {}) => {
			if (!errandId) {
				setError("An errand ID was not provided.");
				setLoading(false);
				return;
			}

			if (silent) setRefreshing(true);
			else setLoading(true);

			setError("");

			try {
				const errandResponse = await ws.api.getErrand(errandId);
				const errandData = unwrapErrandResponse(errandResponse);

				if (!errandData) {
					throw new Error("The server did not return the requested errand.");
				}

				const [offersResult, fundingResult, releaseResult, securityDepositResult] =
					await Promise.allSettled([
						ws.api.getOffers(errandId),
						getErrandFundingSummary(errandId),
						getFundReleaseRequest(errandId),
						getErrandSecurityDepositStatus(errandId),
					]);

				let selectedOffer = errandData.accepted_offer ?? null;

				if (offersResult.status === "fulfilled") {
					const retrievedOffers = unwrapOffersResponse(offersResult.value);
					setAllOffers(retrievedOffers);

					const matchedFromOffers =
						retrievedOffers.find(
							(offer) => String(offer.id) === String(errandData.accepted_offer_id),
						) ||
						retrievedOffers.find(
							(offer) =>
								offer.status === "accepted" &&
								String(offer.erand_id) === String(errandData.id),
						) ||
						null;

					if (matchedFromOffers) {
						selectedOffer = selectedOffer
							? { ...selectedOffer, ...matchedFromOffers }
							: matchedFromOffers;
					}
				} else {
					console.error("Unable to retrieve errand offers:", offersResult.reason);
				}

				let nextFunding = null;

				if (fundingResult.status === "fulfilled") {
					nextFunding = unwrapFundingResponse(fundingResult.value);
				} else {
					console.error(
						"Unable to retrieve errand funding summary:",
						fundingResult.reason,
					);
				}

				let nextRelease = EMPTY_RELEASE;

				if (releaseResult.status === "fulfilled") {
					nextRelease = unwrapReleaseResponse(releaseResult.value);
				} else {
					console.error(
						"Unable to retrieve fund-release information:",
						releaseResult.reason,
					);
				}

				setErrand(errandData);
				setAcceptedOffer(selectedOffer);
				setFunding(nextFunding);
				setRelease(nextRelease);
				setSecurityDepositStatus(
					securityDepositResult.status === "fulfilled"
						? securityDepositResult.value.status
						: "unable_to_verify",
				);

				if (securityDepositResult.status === "rejected") {
					console.error(
						"Unable to retrieve security-deposit status:",
						securityDepositResult.reason,
					);
				}
			} catch (loadError) {
				console.error("Unable to load customer errand:", loadError);

				setError(
					loadError?.message || "Something went wrong while loading this errand.",
				);
			} finally {
				setLoading(false);
				setRefreshing(false);
			}
		},
		[errandId, ws],
	);

	const refreshRelease = useCallback(async () => {
		if (!errandId) return;

		setReleaseLoading(true);

		try {
			const result = await getFundReleaseRequest(errandId);
			setRelease(unwrapReleaseResponse(result));
		} catch (refreshError) {
			toast.error(
				refreshError?.message || "Unable to refresh the fund-release status.",
			);
		} finally {
			setReleaseLoading(false);
		}
	}, [errandId]);

	useEffect(() => {
		loadErrand();
	}, [loadErrand]);

	/* ------------------------------------------------------------------------ */
	/*                              DERIVED DATA                                */
	/* ------------------------------------------------------------------------ */

	const currency =
		funding?.currency ||
		acceptedOffer?.currency_code ||
		errand?.currency_code ||
		"USD";

	// Business-only extras (team discussion, procurement evidence …) arrive as plugins.
	const plugins = useWorkspacePlugins("errandDetails", {
		errand,
		errandId,
		currency,
		reload: loadErrand,
	});

	const negotiationOffers = useMemo(
		() =>
			pickNegotiationOffers(
				allOffers.length ? allOffers : acceptedOffer ? [acceptedOffer] : [],
			),
		[allOffers, acceptedOffer],
	);
	const negotiationRounds = negotiationOffers[0]
		? getNegotiationRoundCount(negotiationOffers[0])
		: 0;

	const originalItems = useMemo(
		() => (Array.isArray(errand?.items) ? errand.items : []),
		[errand?.items],
	);

	const offerItems = useMemo(
		() => (Array.isArray(acceptedOffer?.items) ? acceptedOffer.items : []),
		[acceptedOffer?.items],
	);

	const originalItemEstimate = useMemo(
		() =>
			originalItems.reduce(
				(total, item) =>
					total +
					Number(item.quantity ?? 1) * Number(item.estimated_unit_price ?? 0),
				0,
			),
		[originalItems],
	);

	const assignedErander = useMemo(() => {
		if (!acceptedOffer) return null;

		const name = getFullName(acceptedOffer);

		return {
			id: acceptedOffer.offered_by,
			name,
			avatar: acceptedOffer.erander_avatar_url || null,
			username: acceptedOffer.erander_username || null,
			reference: acceptedOffer.erander_reference_code || null,
			profileTo: acceptedOffer.offered_by
				? eranderProfileRoute(acceptedOffer.offered_by)
				: null,
		};
	}, [acceptedOffer]);

	const isAssigned = useMemo(() => {
		if (!errand) return false;

		if (
			errand.accepted_offer_id ||
			errand.acceptedOfferId ||
			errand.agreement_accepted_at ||
			errand.agreementAcceptedAt ||
			errand.agreement_locked_at ||
			errand.agreementLockedAt ||
			errand.assigned_erander_id ||
			errand.assignedEranderId ||
			errand.assigned_erander ||
			errand.assignedErander ||
			errand.erander ||
			acceptedOffer
		) {
			return true;
		}

		return ASSIGNED_STATUSES.includes(
			String(errand.status || "")
				.toLowerCase()
				.trim(),
		);
	}, [errand, acceptedOffer]);

	const proposedTotal = Number(acceptedOffer?.proposed_total ?? 0);
	const estimatedTotal = Number(errand?.estimated_total ?? 0);

	const agreedTotal = Number(
		funding?.agreedTotal ?? acceptedOffer?.proposed_total ?? 0,
	);

	const amountFunded = Number(funding?.amountFunded ?? 0);
	const amountDue = Number(funding?.amountDue ?? 0);

	const releaseRequest = release?.request ?? null;

	const activity = useMemo(
		() => getActivityItems(errand, acceptedOffer, release, ROLE),
		[errand, acceptedOffer, release],
	);

	const progressTimestamps = useMemo(
		() => getProgressTimestamps(errand, release),
		[errand, release],
	);

	/* ------------------------------------------------------------------------ */
	/*                                  ACTIONS                                 */
	/* ------------------------------------------------------------------------ */

	const handleEdit = useCallback(() => {
		if (errandId) navigate(ws.routes.editErrand(errandId));
	}, [navigate, errandId]);

	const handleViewOffers = useCallback(() => {
		if (errandId) navigate(ws.routes.offers(errandId));
	}, [navigate, errandId]);

	const openFavoritePicker = useCallback(async (mode = "assign") => {
		setFavoritePickerMode(mode);
		setFavoritePickerSearch("");
		setFavoritePickerOpen(true);
		setFavoritePickerLoading(true);
		try {
			const response = await getFavoriteErranders();
			const data = response?.data ?? response ?? {};
			setFavoritePickerItems(Array.isArray(data.favorites) ? data.favorites : []);
		} catch (error) {
			toast.error(error?.message || "Unable to load your favourite eranders.");
			setFavoritePickerOpen(false);
		} finally {
			setFavoritePickerLoading(false);
		}
	}, []);

	const handleFavoriteChoice = useCallback(
		async (favorite) => {
			const targetId = favorite?.erander_id || favorite?.id;
			if (!targetId || favoriteActionId) return;
			setFavoriteActionId(String(targetId));
			try {
				if (favoritePickerMode === "chat") {
					await openChat({ errandId, eranderId: targetId });
				} else {
					// Uses the active workspace so business errands are assigned from the business API.
					await ws.api.assignErranderDirectly(errandId, { erander_id: targetId });
					toast.success(
						"Invitation sent. The erander can now review it and submit a proposal.",
					);
					setInvitationsVersion((value) => value + 1);
				}
				setFavoritePickerOpen(false);
			} catch (error) {
				toast.error(error?.message || "Unable to complete this action.");
			} finally {
				setFavoriteActionId("");
			}
		},
		[favoriteActionId, favoritePickerMode, openChat, errandId, ws],
	);

	// In "assign" mode, ask before sending the invitation.
	const requestFavoriteChoice = useCallback(
		(favorite) => {
			if (favoritePickerMode === "assign") {
				setAssignTarget(favorite);
				return;
			}
			handleFavoriteChoice(favorite);
		},
		[favoritePickerMode, handleFavoriteChoice],
	);

	const handleChatErander = useCallback(async () => {
		const targetEranderId =
			assignedErander?.id ||
			errand?.assigned_erander_id ||
			errand?.assignedEranderId;

		if (targetEranderId) {
			await openChat({ errandId, eranderId: targetEranderId });
			return;
		}

		openFavoritePicker("chat");
	}, [
		assignedErander?.id,
		errand?.assigned_erander_id,
		errand?.assignedEranderId,
		errandId,
		openChat,
		openFavoritePicker,
	]);

	const handleSubmitReview = useCallback(async () => {
		if (!errand?.id || reviewSaving || reviewSubmitted) return;
		setReviewSaving(true);
		try {
			await submitUserReview({
				erand_id: errand.id,
				rating: reviewRating,
				feedback: reviewFeedback.trim(),
			});
			setReviewSubmitted(true);
			toast.success("Thank you for sharing your experience.");
		} catch (error) {
			toast.error(error?.message || "Unable to submit your feedback.");
		} finally {
			setReviewSaving(false);
		}
	}, [errand?.id, reviewSaving, reviewSubmitted, reviewRating, reviewFeedback]);

	const handleChatPreference = useCallback(async () => {
		if (!errand?.id || chatPreferenceSaving) return;

		const current = errand.allow_erander_initiated_chat !== false;

		setChatPreferenceSaving(true);

		try {
			const result = await updateErrandChatPreference(errand.id, !current);

			setErrand((previous) => ({
				...previous,
				allow_erander_initiated_chat:
					result?.data?.allowEranderInitiatedChat ?? !current,
			}));

			toast.success(
				!current
					? "Eranders can now initiate a chat for this errand."
					: "New erander-initiated chats are turned off for this errand.",
			);
		} catch (preferenceError) {
			toast.error(preferenceError?.message || "Unable to update chat settings.");
		} finally {
			setChatPreferenceSaving(false);
		}
	}, [errand, chatPreferenceSaving]);

	const handleRaiseTicket = useCallback(() => {
		if (!errand?.id) {
			toast.error("Errand details are still loading. Please try again.");
			return;
		}

		const ticketContext = {
			errandId: errand.id,
			errand,
			offer: acceptedOffer,
		};

		if (typeof onRaiseTicket === "function") {
			onRaiseTicket(ticketContext);
			return;
		}

		setSupportErrand(errand);
		setSupportOpen(true);
	}, [onRaiseTicket, errand, acceptedOffer]);

	const handleFundNow = useCallback(() => {
		if (typeof onFundNow === "function") {
			onFundNow({
				errandId,
				errand,
				offer: acceptedOffer,
				funding,
			});
			return;
		}

		if (!errand?.id) {
			toast.error("Errand details are still loading.");
			return;
		}

		setFundOpen(true);
	}, [onFundNow, errandId, errand, acceptedOffer, funding]);

	const handleCloseFund = useCallback(() => {
		setFundOpen(false);
	}, []);

	const handleCopy = async () => {
		await copyErrandId(errand);
		setCopied(true);
		window.setTimeout(() => setCopied(false), 1200);
	};

	/* ------------------------------------------------------------------------ */
	/*                              ACTION MENU                                */
	/* ------------------------------------------------------------------------ */

	const errandActionItems = useMemo(
		() => [
			{
				id: "fund-errand",
				label: "Fund errand",
				description: "Pay the agreed amount so your erander can start",
				icon: Wallet,
				hidden: String(errand?.status || "").toLowerCase() !== "awaiting_funding",
				onClick: handleFundNow,
			},
			{
				id: "view-offers",
				label: "View offers",
				description: "See eranders who have sent offers",
				icon: Users,
				onClick: handleViewOffers,
			},
			{
				id: "assign-trusted",
				label: "Assign to a trusted erander",
				description: "Send this errand to an erander you already trust",
				icon: UserCheck,
				onClick: () => openFavoritePicker("assign"),
			},
			{
				id: "chat-erander",
				label:
					assignedErander?.id || errand?.assigned_erander_id
						? "Message your erander"
						: "Message a favourite erander",
				description:
					assignedErander?.id || errand?.assigned_erander_id
						? "Open the conversation for this errand"
						: "Choose a favourite erander to start an errand chat without assigning them",
				icon: MessageCircle,
				onClick: handleChatErander,
			},
		],
		[
			errand?.status,
			handleFundNow,
			handleViewOffers,
			openFavoritePicker,
			handleChatErander,
			assignedErander?.id,
			errand?.assigned_erander_id,
		],
	);
	const allActionItems = useMemo(
		() => [...errandActionItems, ...plugins.menuItems],
		[errandActionItems, plugins.menuItems],
	);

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
				const review = result?.data?.review ?? result?.review ?? null;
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
		const eranderId = assignedErander?.id;

		if (!eranderId) {
			setIsFavoriteErander(false);
			return;
		}

		let active = true;

		const checkFavoriteStatus = async () => {
			setFavoriteLoading(true);

			try {
				const response = await getFavoriteErranders();

				const data = response?.data ?? response ?? {};
				const favorites = Array.isArray(data.favorites) ? data.favorites : [];

				const exists = favorites.some(
					(favorite) =>
						String(favorite.erander_id || favorite.id) === String(eranderId),
				);

				if (active) {
					setIsFavoriteErander(exists);
				}
			} catch (favoriteError) {
				console.error("Unable to check favorite erander status:", favoriteError);
			} finally {
				if (active) {
					setFavoriteLoading(false);
				}
			}
		};

		checkFavoriteStatus();

		return () => {
			active = false;
		};
	}, [assignedErander?.id]);

	const handleAddFavoriteErander = useCallback(async () => {
		const eranderId = assignedErander?.id;

		if (!eranderId || favoriteSaving || isFavoriteErander) {
			return;
		}

		setFavoriteSaving(true);

		try {
			await addFavoriteErander(eranderId);

			setIsFavoriteErander(true);

			toast.success(
				`${assignedErander.name || "Erander"} added to your favorites.`,
			);
		} catch (favoriteError) {
			toast.error(
				favoriteError?.message || "Unable to add this erander to your favorites.",
			);
		} finally {
			setFavoriteSaving(false);
		}
	}, [assignedErander, favoriteSaving, isFavoriteErander]);

	/* ------------------------------------------------------------------------ */
	/*                              LOADING STATE                               */
	/* ------------------------------------------------------------------------ */

	if (loading || (!errand && !error)) {
		return (
			<ErrandPage>
				<DetailsSkeleton label="Loading errand details" />
			</ErrandPage>
		);
	}

	/* ------------------------------------------------------------------------ */
	/*                               ERROR STATE                                */
	/* ------------------------------------------------------------------------ */

	if (error && !errand) {
		return (
			<ErrandPage>
				<ErrandError message={error} onRetry={() => loadErrand()} />
			</ErrandPage>
		);
	}

	if (!errand) return null;

	/* ------------------------------------------------------------------------ */
	/*                              PAGE CONDITIONS                             */
	/* ------------------------------------------------------------------------ */

	const errandStatus = String(errand.status || "").toLowerCase();
	const releaseStatus = String(releaseRequest?.status || "").toLowerCase();

	const canFund = errandStatus === "awaiting_funding" && amountDue > 0;
	const canEdit = canEditErrand(errand);

	const hasErander = Boolean(assignedErander?.id || errand.assigned_erander_id);

	const chatAllowed = errand.allow_erander_initiated_chat !== false;

	const eranderName = assignedErander?.name || "";

	const releaseDecisionReason =
		releaseRequest?.decisionReason ||
		releaseRequest?.decision_reason ||
		releaseRequest?.rejectionReason ||
		releaseRequest?.rejection_reason ||
		"";

	const releaseFailureReason =
		releaseRequest?.failureReason ||
		releaseRequest?.failure_reason ||
		releaseRequest?.errorMessage ||
		releaseRequest?.error_message ||
		"";

	const subtitle =
		errandStatus === "disputed"
			? "This errand is under dispute review. Contact support if you need help."
			: errandStatus === "completed"
				? "The errand has been completed. Any remaining settlement or refund is handled under the platform's settlement rules."
				: errandStatus === "completion_submitted"
					? "Your erander submitted the completed work for your review."
					: errandStatus === "in_progress"
						? "Your erander is carrying out the errand."
						: releaseStatus === "released"
							? "The payment provider confirmed that the execution funds were released to your erander."
							: releaseStatus === "rejected"
								? "The previous fund-release request was rejected. Your erander can review the decision and submit another request."
								: releaseStatus === "failed"
									? "The previous fund transfer did not complete. Your erander can review the issue and retry the request."
									: ["pending", "approved", "processing"].includes(releaseStatus)
										? releaseStatus === "pending"
											? "Your erander requested the execution funds. The request is awaiting review; no transfer has been confirmed."
											: releaseStatus === "approved"
												? "The fund-release request was approved. The transfer is not confirmed until the payment provider reports success."
												: "The execution-fund transfer is being processed by the payment provider."
										: canFund
											? "Fund this errand so your erander can secure the errand and request the execution funds before starting work."
											: errandStatus === "funded"
												? "Your errand is funded. Your erander must secure the required security deposit and request execution-fund release before starting work."
												: isAssigned
													? "Your erander is assigned to this errand."
													: "Review offers to choose an erander for this errand.";

	/* ------------------------------------------------------------------------ */
	/*                               NEXT STEP                                  */
	/* ------------------------------------------------------------------------ */

	let nextStep = null;

	if (isEndedErrand(errand)) {
		nextStep = {
			icon: XCircle,
			tone: "neutral",
			title: `This errand was ${
				errandStatus === "canceled" ? "cancelled" : errandStatus
			}`,
			text: "It stays in your history. You can post a new errand any time.",
		};
	} else if (errandStatus === "disputed") {
		nextStep = {
			icon: AlertCircle,
			tone: "danger",
			title: "This errand is under dispute",
			text: "Use Get help to talk to support about it.",
		};
	} else if (errandStatus === "completed") {
		nextStep = {
			icon: CheckCircle2,
			tone: "success",
			title: "Errand completed",
			text:
				"Completion has been confirmed. Any remaining settlement or refund is handled under the platform's settlement rules.",
		};
	} else if (errandStatus === "completion_submitted") {
		nextStep = {
			icon: CheckCircle2,
			tone: "attention",
			title: "Your erander says the work is done",
			text:
				"Review the submitted work and evidence. Execution-fund release is a separate earlier step; final settlement follows the completion and review process.",
		};
	} else if (errandStatus === "in_progress") {
		nextStep = {
			icon: ShieldCheck,
			tone: "success",
			title: "Your erander is carrying out the errand",
			text:
				"Follow the progress below, or message your erander if you have questions.",
		};
	} else if (releaseStatus === "released") {
		nextStep = {
			icon: CheckCircle2,
			tone: "success",
			title: "Execution funds released",
			text:
				"The payment provider confirmed the transfer to your erander. This is separate from the errand's completion review and final settlement.",
		};
	} else if (releaseStatus === "rejected") {
		nextStep = {
			icon: AlertCircle,
			tone: "danger",
			title: "The fund-release request was rejected",
			text:
				releaseDecisionReason ||
				"Your erander can review the decision and submit a new request. You do not need to fund the errand again unless the agreed funding changes.",
		};
	} else if (releaseStatus === "failed") {
		nextStep = {
			icon: RefreshCw,
			tone: "attention",
			title: "The fund transfer failed",
			text:
				releaseFailureReason ||
				"The previous transfer did not complete. Your erander can review the issue and retry the fund-release request.",
		};
	} else if (["pending", "approved", "processing"].includes(releaseStatus)) {
		const releaseMessages = {
			pending: {
				title: "Fund-release request awaiting review",
				text:
					"Your erander requested the execution funds. The request is being reviewed; no transfer has been confirmed yet.",
			},
			approved: {
				title: "Fund-release request approved",
				text:
					"The request was approved, but approval is not payment confirmation. The transfer must still be confirmed by the payment provider.",
			},
			processing: {
				title: "Execution-fund transfer processing",
				text:
					"The payment provider is processing the transfer. It will be marked released only after confirmation.",
			},
		};
		nextStep = {
			icon: Hourglass,
			tone: "attention",
			...releaseMessages[releaseStatus],
		};
	} else if (canFund) {
		nextStep = {
			icon: Wallet,
			tone: "attention",
			title: "Fund this errand to get it started",
			text: `Pay ${formatCurrency(amountDue, currency)} so ${
				eranderName || "your erander"
			} can proceed.`,
			action: {
				label: "Fund errand",
				icon: Wallet,
				onClick: handleFundNow,
			},
		};
	} else if (errandStatus === "funded") {
		nextStep = {
			icon: ShieldCheck,
			tone: "success",
			title: "Errand funded",
			text:
				"The customer funding is confirmed. Your erander must secure the required security deposit and obtain execution-fund release before starting the work.",
		};
	} else if (isAssigned) {
		nextStep = {
			icon: UserCheck,
			tone: "success",
			title: "You chose an erander",
			text: "Follow the progress below. Funding comes next.",
		};
	} else {
		nextStep = {
			icon: Inbox,
			tone: "attention",
			title: "Choose an erander",
			text: "Review the offers you've received and pick the one that suits you.",
			action: {
				label: "View offers",
				icon: Users,
				onClick: handleViewOffers,
			},
		};
	}
	/* ------------------------------------------------------------------------ */
	/*                              ERANDER STAT                                */
	/* ------------------------------------------------------------------------ */

	const eranderStat = eranderName ? (
		<div className="flex min-w-0 flex-col items-start gap-2">
			{assignedErander.profileTo ? (
				<Link
					to={assignedErander.profileTo}
					className="inline-flex min-w-0 max-w-full items-center gap-2 rounded-lg text-[var(--erander-brand)] transition hover:text-[var(--erander-success-dark)]"
				>
					<UserRound size={15} className="shrink-0" aria-hidden="true" />

					<span className="min-w-0 truncate underline decoration-[var(--erander-border-strong)] underline-offset-4">
						{eranderName}
					</span>
				</Link>
			) : (
				<span className="inline-flex min-w-0 items-center gap-2">
					<Check
						size={15}
						className="shrink-0 text-[var(--erander-success-dark)]"
						strokeWidth={3}
						aria-hidden="true"
					/>
					<span className="min-w-0 truncate">{eranderName}</span>
				</span>
			)}

			{canFund ? (
				<button
					type="button"
					onClick={handleFundNow}
					className="btn-primary !px-4 !py-2 !text-xs"
				>
					<Wallet size={14} aria-hidden="true" />
					Fund errand
				</button>
			) : null}

			<ActionButton
				variant="secondary"
				size="sm"
				icon={isFavoriteErander ? CheckCircle2 : Plus}
				loading={favoriteSaving || favoriteLoading}
				loadingLabel={favoriteSaving ? "Adding" : "Checking"}
				disabled={isFavoriteErander}
				onClick={handleAddFavoriteErander}
				aria-label={
					isFavoriteErander
						? "Erander is already in your favorites"
						: "Add erander to favorites"
				}
				className={cn(
					"!min-h-8 !px-3 !py-1 !text-[11px]",
					isFavoriteErander &&
						"!bg-[var(--erander-action-soft)] !text-[var(--erander-success-dark)] !opacity-100",
				)}
			>
				{isFavoriteErander ? "Favorited" : "Favorite"}
			</ActionButton>
		</div>
	) : isAssigned ? (
		<span className="inline-flex items-center gap-2">
			{canFund ? (
				<button
					type="button"
					onClick={handleFundNow}
					className="btn-primary !px-4 !py-2 !text-xs"
				>
					<Wallet size={14} aria-hidden="true" />
					Fund errand
				</button>
			) : null}
			<Check
				size={15}
				className="shrink-0 text-[var(--erander-success-dark)]"
				strokeWidth={3}
				aria-hidden="true"
			/>
			<span className="min-w-0 truncate">Assigned</span>
		</span>
	) : (
		<ActionMenu
			items={allActionItems}
			ariaLabel="Take action"
			placement="top"
			align="end"
			menuWidth={280}
			trigger={
				<button type="button" className="btn-primary !px-4 !py-2 !text-xs">
					<Users size={14} aria-hidden="true" />
					Take action
				</button>
			}
		/>
	);

	/* ------------------------------------------------------------------------ */
	/*                                  STATS                                   */
	/* ------------------------------------------------------------------------ */

	const stats = [
		{
			label: "Agreed total",
			value:
				agreedTotal > 0 ? formatCurrency(agreedTotal, currency) : "Not agreed yet",
		},
		{
			label: "Funded",
			value: formatCurrency(amountFunded, currency),
			progress: getFundedPercent(amountFunded, agreedTotal),
		},
		{
			label: "Still to fund",
			value: formatCurrency(amountDue, currency),
		},
		{
			label: "Your erander",
			value: eranderStat,
		},
	];

	/* ------------------------------------------------------------------------ */
	/*                                   TABS                                   */
	/* ------------------------------------------------------------------------ */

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
		{
			value: "items",
			label: "Items",
			count: originalItems.length,
		},
		...(errandStatus === "open" && !errand?.accepted_offer_id && !errand?.assigned_erander_id
			? [{ value: "bidding", label: "Bidding", count: errand?.bidders_count || undefined }]
			: []),
		{ value: "proposal", label: "Accepted offer" },
		{
			value: "negotiation",
			label: "Negotiation",
			count: negotiationRounds || undefined,
		},
		{ value: "payments", label: "Payments" },
		{
			value: "activity",
			label: "Activity",
			count: activity.length,
		},
	];

	/* ------------------------------------------------------------------------ */
	/*                                  SIDEBAR                                */
	/* ------------------------------------------------------------------------ */

	const sidebar = (
		<>
			<PersonCard
				role={ROLE}
				person={assignedErander}
				missing={isAssigned && !assignedErander}
				footer={
					acceptedOffer?.responded_at
						? `You accepted this offer on ${formatDateTime(
								acceptedOffer.responded_at,
							)}`
						: null
				}
			/>

			{isAssigned ? (
				<SecurityDepositCard
					role="customer"
					compact
					status={securityDepositStatus}
				/>
			) : null}

			<PriceCard
				role={ROLE}
				offer={acceptedOffer}
				total={proposedTotal}
				currency={currency}
				funded={funding ? amountFunded : undefined}
				due={funding ? amountDue : undefined}
			/>

			<SupportCard role={ROLE} onRaiseTicket={handleRaiseTicket} />
		</>
	);

	/* ------------------------------------------------------------------------ */
	/*                              HEADER ACTIONS                              */
	/* ------------------------------------------------------------------------ */

	const headerActions =
		hasErander || canEdit ? (
			<>
				{hasErander ? (
					<ActionButton
						variant="green"
						icon={MessageCircle}
						spinOnClick
						onClick={handleChatErander}
					>
						Message erander
					</ActionButton>
				) : null}

				{canEdit ? (
					<ActionButton
						variant="secondary"
						icon={Pencil}
						spinOnClick
						onClick={handleEdit}
					>
						Edit errand
					</ActionButton>
				) : null}
			</>
		) : null;

	/* ------------------------------------------------------------------------ */
	/*                                PAGE RENDER                               */
	/* ------------------------------------------------------------------------ */

	const showFindEranders =
		ROLE === "customer" &&
		errandStatus === "open" &&
		!(
			errand?.assigned_erander_id ||
			errand?.assignedEranderId ||
			errand?.assigned_erander?.id
		);

	const hasAssignedErander = Boolean(
		errand?.assigned_erander_id ||
		errand?.assignedEranderId ||
		errand?.assigned_erander?.id,
	);

	const filteredFavoritePickerItems = favoritePickerItems.filter((favorite) => {
		const name = String(favorite.name || "").toLowerCase();
		return name.includes(favoritePickerSearch.toLowerCase());
	});

	return (
		<ErrandPage>
			<div className="space-y-5 p-0">
				<motion.div {...reveal(0)}>
					<DetailsHeader
						viewer="customer"
						eyebrow="Your errand"
						errand={errand}
						subtitle={subtitle}
						stats={stats}
						actions={headerActions}
						copied={copied}
						refreshing={refreshing}
						onCopy={handleCopy}
						onRefresh={() => loadErrand({ silent: true })}
						onHelp={handleRaiseTicket}
						formatDateTime={formatDateTime}
					/>
				</motion.div>

				{error ? (
					<motion.div {...reveal(1)}>
						<SoftNotice suffix="Some of the latest errand information may not be available.">
							{error}
						</SoftNotice>
					</motion.div>
				) : null}

				<motion.div {...reveal(2)}>
					<NextStepCard step={nextStep} label="Your next step" />
				</motion.div>

				{showFindEranders ? (
					<motion.div {...reveal(3)}>
						<ActionCard
							icon={Search}
							tone="success"
							title="Want to find an erander directly?"
							action={
								<ActionButton
									variant="green"
									icon={Search}
									spinOnClick
									className="w-full sm:w-auto"
									onClick={() => navigate(ws.routes.availableErranders(errandId))}
								>
									Find eranders
								</ActionButton>
							}
						>
							Browse eranders who offer this service, cover the errand location and
							have availability for the requested time.
						</ActionCard>
					</motion.div>
				) : null}

				{String(errandStatus || errand?.status || "").toLowerCase() ===
					"completed" &&
				(assignedErander?.id || errand?.assigned_erander_id) ? (
					<motion.section
						{...reveal(4)}
						className="rounded-2xl border border-[var(--erander-border-soft)] bg-[var(--erander-surface)] p-5"
					>
						<div className="flex items-start gap-3">
							<span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]">
								<Star size={18} />
							</span>
							<div>
								<h2 className="text-base font-extrabold text-[var(--erander-text)]">
									How was your experience?
								</h2>
								<p className="mt-1 text-xs leading-5 text-[var(--erander-text-muted)]">
									Rate your erander and leave feedback to help other customers make
									informed decisions.
								</p>
							</div>
						</div>
						{reviewSubmitted ? (
							<p className="mt-4 rounded-xl bg-[var(--erander-success-soft)] p-3 text-sm font-bold text-[var(--erander-success-dark)]">
								Your feedback has been submitted. Thank you.
							</p>
						) : (
							<div className="mt-4 space-y-3">
								<div
									className="flex items-center gap-1"
									role="group"
									aria-label="Rate your erander"
								>
									{[1, 2, 3, 4, 5].map((value) => (
										<button
											key={value}
											type="button"
											onClick={() => setReviewRating(value)}
											aria-label={`${value} stars`}
											className={`rounded-lg p-1 ${value <= reviewRating ? "text-amber-500" : "text-[var(--erander-text-subtle)]"}`}
										>
											<Star
												size={25}
												fill={value <= reviewRating ? "currentColor" : "none"}
											/>
										</button>
									))}
								</div>
								<textarea
									value={reviewFeedback}
									onChange={(event) => setReviewFeedback(event.target.value)}
									maxLength={2000}
									rows={3}
									placeholder="Share what went well or what could be improved (optional)"
									className="w-full rounded-xl border border-[var(--erander-border-soft)] bg-surface-white p-3 text-sm outline-none focus:border-[var(--erander-action)]"
								/>
								<div className="flex items-center justify-between gap-3">
									<span className="text-[10px] text-[var(--erander-text-muted)]">
										{reviewFeedback.length}/2000
									</span>
									<ActionButton
										variant="green"
										loading={reviewSaving}
										onClick={handleSubmitReview}
									>
										Submit feedback
									</ActionButton>
								</div>
							</div>
						)}
					</motion.section>
				) : null}

				<motion.div {...reveal(4)}>
					<ProgressTracker
						errand={errand}
						payment={funding}
						fundRelease={release}
						timestamps={progressTimestamps}
						showAssignedErander
						viewerRole="customer"
					/>
				</motion.div>

				{plugins.sections}

				<ErrandCompletionActions
					errand={errand}
					role="customer"
					releaseStatus={String(release?.request?.status || "").toLowerCase()}
					onOpenChat={handleChatErander}
					onRaiseIssue={handleRaiseTicket}
					onUpdated={() => loadErrand({ silent: true })}
				/>

				{hasAssignedErander ? (
					<ErrandChatExecutionGuide
						errand={errand}
						role="customer"
						onOpenChat={handleChatErander}
					/>
				) : null}

				<ChatPermissionCard
					allowed={chatAllowed}
					saving={chatPreferenceSaving}
					onToggle={handleChatPreference}
				/>

				<FundErrandModal
					open={fundOpen}
					errand={errand}
					onClose={handleCloseFund}
					onGetFundingSummary={getErrandFundingSummary}
					onInitializePayment={initializePayment}
					onFunded={() => loadErrand({ silent: true })}
				/>

				<motion.div {...reveal(5)}>
					<ErrandLayout tabs={tabs} tab={tab} onTab={setTab} sidebar={sidebar}>
						<AnimatePresence mode="wait" initial={false}>
							<motion.div key={tab} {...tabMotion} className="min-w-0 space-y-5">
								{tab === "overview" ? (
									<>
										<OverviewSection errand={errand} currency={currency} role={ROLE} />

										<InformationSection errand={errand} role={ROLE} />
									</>
								) : null}

								{tab === "task" ? <CustomerCategoryWorkspace errand={errand} /> : null}

								{tab === "bidding" ? (
									<BiddingPanel
										errand={errand}
										refreshKey={invitationsVersion}
										onChanged={() => loadErrand({ silent: true })}
										onViewOffers={handleViewOffers}
										onInvite={() => openFavoritePicker("assign")}
									/>
								) : null}

								{tab === "items" ? (
									<ItemsSection
										items={originalItems}
										offerItems={offerItems}
										currency={currency}
										errand={errand}
										role={ROLE}
										estimatedTotal={estimatedTotal}
									/>
								) : null}

								{tab === "proposal" ? (
									<>
										<ProposalSection
											offer={acceptedOffer}
											originalItems={originalItems}
											originalItemEstimate={originalItemEstimate}
											currency={currency}
											role={ROLE}
										/>

										{acceptedOffer ? (
											<BudgetMonitor
												budget={estimatedTotal}
												approvedTotal={agreedTotal}
												currency={currency}
											/>
										) : null}
									</>
								) : null}

								{tab === "negotiation" ? (
									<NegotiationHistoryTab
										offers={negotiationOffers}
										currency={currency}
										viewerRole={ROLE}
									/>
								) : null}

								{tab === "payments" ? (
									<>
										<FundingSection funding={funding} currency={currency} role={ROLE} />

										<FundReleaseSection
											role={ROLE}
											request={releaseRequest}
											events={release?.events ?? []}
											loading={releaseLoading}
											onRefresh={refreshRelease}
										/>
									</>
								) : null}

								{tab === "activity" ? <ActivitySection activity={activity} /> : null}
							</motion.div>
						</AnimatePresence>
					</ErrandLayout>
				</motion.div>
			</div>

			<ConfirmDialog
				open={Boolean(assignTarget)}
				onClose={() => setAssignTarget(null)}
				onConfirm={async () => {
					const target = assignTarget;
					setAssignTarget(null);
					if (target) await handleFavoriteChoice(target);
				}}
				title="Assign this errand?"
				confirmLabel="Send invitation"
			>
				Invite <strong>{assignTarget?.name || "this erander"}</strong> to bid on this errand? You can invite
				several eranders and choose the proposal you prefer. Nothing is assigned until you accept one.
			</ConfirmDialog>

			<Modal
				isOpen={favoritePickerOpen}
				onClose={() => setFavoritePickerOpen(false)}
				icon={Search}
				title="Choose a favourite erander"
				subtitle={favoritePickerMode === "assign" ? "Direct assignment" : "Start a conversation"}
				description={
					favoritePickerMode === "assign"
						? "Invite an erander to bid. You can invite several and choose the proposal you prefer."
						: "Open an errand-specific chat. Starting a chat does not assign the errand."
				}
				size="lg"
			>
						<div className="border-b border-[var(--erander-border-soft)] p-4">
							<div className="flex items-center gap-2 rounded-2xl bg-[var(--erander-surface-muted)] px-3 py-2.5">
								<Search size={17} />
								<input
									value={favoritePickerSearch}
									onChange={(event) => setFavoritePickerSearch(event.target.value)}
									placeholder="Search favourite eranders"
									className="w-full bg-transparent text-sm outline-none"
								/>
							</div>
						</div>
						<div className="min-h-0 flex-1 overflow-y-auto p-3">
							{favoritePickerLoading ? (
								<p className="p-8 text-center text-sm text-[var(--erander-text-muted)]">
									Loading your favourites…
								</p>
							) : filteredFavoritePickerItems.length ? (
								<div className="space-y-2">
									{filteredFavoritePickerItems.map((favorite) => {
										const id = favorite.erander_id || favorite.id;
										const busy = favoriteActionId === String(id);
										const eligible = favorite.is_assignable !== false;
										return (
											<button
												key={id}
												type="button"
												disabled={
													Boolean(favoriteActionId) ||
													(favoritePickerMode === "assign" && !eligible)
												}
												onClick={() => requestFavoriteChoice(favorite)}
												className="flex w-full items-center gap-3 rounded-2xl border border-[var(--erander-border-soft)] p-3 text-left transition hover:border-[var(--erander-action)] hover:bg-[var(--erander-surface-muted)] disabled:cursor-not-allowed disabled:opacity-50"
											>
												<img
													src={
														favorite.avatar_url ||
														`https://ui-avatars.com/api/?name=${encodeURIComponent(favorite.name || "Erander")}&background=edf2f7&color=334155`
													}
													alt=""
													className="h-11 w-11 rounded-full object-cover"
												/>
												<span className="min-w-0 flex-1">
													<span className="block truncate text-sm font-bold text-[var(--erander-text)]">
														{favorite.name || "ERANDER member"}
													</span>
													<span className="block text-xs text-[var(--erander-text-muted)]">
														{favoritePickerMode === "assign"
															? eligible
																? "Available for direct assignment request"
																: "Not currently eligible for assignment"
															: "Open errand chat · not assigned"}
													</span>
												</span>
												{busy ? (
													<span className="text-xs font-bold">Working…</span>
												) : (
													<span className="text-xs font-bold text-[var(--erander-action)]">
														{favoritePickerMode === "assign" ? "Select" : "Message"}
													</span>
												)}
											</button>
										);
									})}
								</div>
							) : (
								<div className="p-8 text-center">
									<p className="font-bold text-[var(--erander-text)]">
										{favoritePickerItems.length
											? "No matching eranders"
											: "No favourite eranders yet"}
									</p>
									<p className="mt-1 text-sm text-[var(--erander-text-muted)]">
										Add eranders to your favourites first, then you can contact or assign
										them from here.
									</p>
									<button
										type="button"
										onClick={() => {
											setFavoritePickerOpen(false);
											navigate(ws.routes.favorites);
										}}
										className="mt-4 rounded-full bg-[var(--erander-action)] px-4 py-2 text-sm font-bold text-content-inverse"
									>
										Manage favourites
									</button>
								</div>
							)}
						</div>
						<div className="border-t border-[var(--erander-border-soft)] p-4">
							<button
								type="button"
								onClick={() => setFavoritePickerOpen(false)}
								className="w-full rounded-full bg-[var(--erander-surface-muted)] px-4 py-3 text-sm font-bold text-[var(--erander-text)]"
							>
								Close
							</button>
						</div>
			</Modal>


			{plugins.overlays}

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
