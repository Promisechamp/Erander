import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
	CheckCircle2,
	Info,
	LoaderCircle,
	Package,
	RefreshCw,
	Search,
	ShieldCheck,
	X,
} from "lucide-react";
import { toast } from "sonner";
import { useChat } from "@/contexts/ChatContext";

import Modal from "@/components/Modal";
import Select from "@/components/Select";
import { WorkspacePage } from "@/components/ui";
import { useWorkspace } from "@/workspaces/WorkspaceContext";
import { NegotiationHistoryModal } from "@/features/negotiation";

import { formatMoney } from "@/features/errands/shared/ErrandTools";

import {
	MAX_COMPARE,
	PAGE_SIZE,
	SORT_OPTIONS,
	extractOffersFromResponse,
	getExtraFees,
	getName,
	getOfferStatus,
	getOfferTime,
	getProposalTotal,
	unwrapErrand,
} from "./offerUtils";

import { OfferCard, OffersTable, OfferViewToggle, CompareBar, OffersLoadingState } from "./OfferViews";

import CompareModal from "./CompareModal";
import ReviewModal from "./ReviewModal";

/* -------------------------------------------------------
MAIN PAGE
------------------------------------------------------- */

function OffersPageLayout({ children }) {
	return <WorkspacePage size="full">{children}</WorkspacePage>;
}

export default function ErandOffers({
	erandId: providedErandId,
	currency: currencyProp = "NGN",
	onAccepted,
	onGoBack,
	originalItems: providedItems = [],
	estimatedTotal,
}) {
	const navigate = useNavigate();
	const ws = useWorkspace();
	const { openChat } = useChat();

	const { errandId: routeErrandId } = useParams();

	const erandId = providedErandId || routeErrandId;

	const [offers, setOffers] = useState([]);
	const [errand, setErrand] = useState(null);
	const [loading, setLoading] = useState(true);
	const [loadError, setLoadError] = useState("");

	const [search, setSearch] = useState("");
	const [sort, setSort] = useState("price_low");
	const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

	const [reviewOffer, setReviewOffer] = useState(null);
	const [negotiationHistoryOffer, setNegotiationHistoryOffer] = useState(null);
	const [offerView, setOfferView] = useState("cards");
	const [selectedOffer, setSelectedOffer] = useState(null);
	const [accepting, setAccepting] = useState(false);

	const [compareIds, setCompareIds] = useState([]);
	const [compareOpen, setCompareOpen] = useState(false);

	const requestSequenceRef = useRef(0);

	/* -----------------------------------------------------
FETCH OFFERS + ERRAND
----------------------------------------------------- */

	const loadOffers = useCallback(
		async ({ showLoader = true } = {}) => {
			if (
				erandId === undefined ||
				erandId === null ||
				String(erandId).trim() === ""
			) {
				setOffers([]);
				setLoading(false);
				setLoadError("An errand ID was not provided.");
				return false;
			}

			const requestSequence = ++requestSequenceRef.current;

			if (showLoader) {
				setLoading(true);
			}

			setLoadError("");

			try {
				const [offersResult, errandResult] = await Promise.allSettled([
					ws.api.getOffers(erandId),
					ws.api.getErrand(erandId),
				]);

				if (requestSequence !== requestSequenceRef.current) {
					return false;
				}

				if (offersResult.status === "rejected") {
					throw offersResult.reason;
				}

				setOffers(extractOffersFromResponse(offersResult.value));

				if (errandResult.status === "fulfilled") {
					setErrand(unwrapErrand(errandResult.value));
				} else {
					console.error("Unable to fetch the errand:", errandResult.reason);
				}

				setVisibleCount(PAGE_SIZE);
				return true;
			} catch (error) {
				if (requestSequence !== requestSequenceRef.current) {
					return false;
				}

				console.error("Unable to fetch offers for errand:", error);

				setLoadError(
					error?.response?.data?.message ||
						error?.message ||
						"We couldn't retrieve the offers for this errand.",
				);

				return false;
			} finally {
				if (requestSequence === requestSequenceRef.current) {
					setLoading(false);
				}
			}
		},
		[erandId, ws],
	);

	useEffect(() => {
		loadOffers();

		return () => {
			requestSequenceRef.current += 1;
		};
	}, [loadOffers]);

	/* -----------------------------------------------------
DERIVED ERRAND DATA
----------------------------------------------------- */

	const currency = errand?.currency_code || currencyProp;

	const originalItems = useMemo(() => {
		if (providedItems.length > 0) return providedItems;

		return Array.isArray(errand?.items) ? errand.items : [];
	}, [providedItems, errand?.items]);

	const estimate = useMemo(() => {
		const provided = Number(estimatedTotal);

		if (Number.isFinite(provided) && provided > 0) {
			return provided;
		}

		const budget = Number(errand?.estimated_total);

		if (Number.isFinite(budget) && budget > 0) {
			return budget;
		}

		return originalItems.reduce(
			(total, item) =>
				total + Number(item.quantity ?? 1) * Number(item.estimated_unit_price ?? 0),
			0,
		);
	}, [estimatedTotal, errand?.estimated_total, originalItems]);

	const hasEstimate = estimate > 0;

	const sortOptions = useMemo(
		() =>
			SORT_OPTIONS.filter((option) => option.value !== "closest" || hasEstimate),
		[hasEstimate],
	);

	const activeSort = sort === "closest" && !hasEstimate ? "price_low" : sort;

	/* -----------------------------------------------------
OFFER COLLECTIONS
----------------------------------------------------- */

	const availableOffers = useMemo(
		() => offers.filter((offer) => getOfferStatus(offer) === "pending"),
		[offers],
	);

	const pendingCount = availableOffers.length;
	const totalOfferCount = offers.length;

	/* -----------------------------------------------------
PRICE STATISTICS
----------------------------------------------------- */

	const lowestId = useMemo(() => {
		let lowest = null;

		availableOffers.forEach((offer) => {
			const total = getProposalTotal(offer);

			if (total === null) return;

			if (lowest === null || total < lowest.total) {
				lowest = { id: offer.id, total };
			}
		});

		return availableOffers.length > 1 ? (lowest?.id ?? null) : null;
	}, [availableOffers]);

	const latestId = useMemo(() => {
		if (availableOffers.length < 2) return null;

		return [...availableOffers].sort(
			(first, second) => getOfferTime(second) - getOfferTime(first),
		)[0]?.id;
	}, [availableOffers]);

	const stats = useMemo(() => {
		const totals = availableOffers
			.map(getProposalTotal)
			.filter((value) => value !== null);

		if (!totals.length) return null;

		return {
			lowest: Math.min(...totals),
			highest: Math.max(...totals),
			average: totals.reduce((sum, value) => sum + value, 0) / totals.length,
		};
	}, [availableOffers]);

	/* -----------------------------------------------------
SEARCH + SORT
----------------------------------------------------- */

	const visibleOffers = useMemo(() => {
		const term = search.trim().toLowerCase();

		const filtered = term
			? offers.filter((offer) => getName(offer).toLowerCase().includes(term))
			: offers;

		const priceOf = (offer) =>
			getProposalTotal(offer) ?? Number.POSITIVE_INFINITY;

		const statusPriority = (offer) => {
			const status = getOfferStatus(offer);

			if (status === "pending") return 0;
			if (status === "accepted") return 1;
			if (status === "superseded") return 2;

			return 3;
		};

		return [...filtered].sort((first, second) => {
			const priorityDifference = statusPriority(first) - statusPriority(second);

			if (priorityDifference !== 0) {
				return priorityDifference;
			}

			switch (activeSort) {
				case "price_high":
					return (getProposalTotal(second) ?? -1) - (getProposalTotal(first) ?? -1);

				case "fees_low":
					return getExtraFees(first) - getExtraFees(second);

				case "closest":
					return (
						Math.abs(priceOf(first) - estimate) - Math.abs(priceOf(second) - estimate)
					);

				case "newest":
					return getOfferTime(second) - getOfferTime(first);

				case "price_low":
				default:
					return priceOf(first) - priceOf(second);
			}
		});
	}, [offers, search, activeSort, estimate]);

	const shownOffers = visibleOffers.slice(0, visibleCount);

	const remainingCount = visibleOffers.length - shownOffers.length;

	/* -----------------------------------------------------
COMPARE DATA
----------------------------------------------------- */

	const compareOffers = useMemo(
		() =>
			compareIds
				.map((id) =>
					availableOffers.find((offer) => String(offer.id) === String(id)),
				)
				.filter(Boolean),
		[compareIds, availableOffers],
	);

	useEffect(() => {
		const pendingIds = new Set(availableOffers.map((offer) => String(offer.id)));

		setCompareIds((current) =>
			current.filter((id) => pendingIds.has(String(id))),
		);
	}, [availableOffers]);

	/* -----------------------------------------------------
ACTIONS
----------------------------------------------------- */

	const handleOpenChat = useCallback(
		(offer) => {
			if (!offer?.offered_by || !erandId) {
				toast.error("The erander details are not available for chat.");
				return;
			}

			openChat({
				errandId: erandId,
				eranderId: offer.offered_by,
			});
		},
		[openChat, erandId],
	);

	const handleGoBack = useCallback(() => {
		if (typeof onGoBack === "function") {
			onGoBack();
			return;
		}

		navigate(-1);
	}, [onGoBack, navigate]);

	const toggleCompare = useCallback(
  (id) => {
    const alreadySelected = compareIds.some(
      (item) => String(item) === String(id),
    );

    if (alreadySelected) {
      setCompareIds((current) =>
        current.filter((item) => String(item) !== String(id)),
      );
      return;
    }

    if (compareIds.length >= MAX_COMPARE) {
      toast.warning(`You can only compare ${MAX_COMPARE} offers at once`);
      return;
    }

    const isPending = availableOffers.some(
      (offer) => String(offer.id) === String(id),
    );

    if (!isPending) return;

    setCompareIds((current) => [...current, id]);
  },
  [availableOffers, compareIds],
);


	/* -----------------------------------------------------
ACCEPT OFFER
----------------------------------------------------- */

	const handleAccept = async () => {
		if (!selectedOffer?.id || accepting) return;

		if (getOfferStatus(selectedOffer) !== "pending") {
			toast.error("This offer is no longer available for acceptance.");

			setSelectedOffer(null);
			setReviewOffer(null);

			await loadOffers({ showLoader: false });

			return;
		}

		const acceptedOfferId = selectedOffer.id;

		setAccepting(true);

		try {
			const response = await ws.api.acceptOffer(erandId, acceptedOfferId);

			setOffers((currentOffers) =>
				currentOffers.map((offer) => {
					if (String(offer.id) === String(acceptedOfferId)) {
						return {
							...offer,
							status: "accepted",
						};
					}

					if (getOfferStatus(offer) === "pending") {
						return {
							...offer,
							status: "superseded",
						};
					}

					return offer;
				}),
			);

			setSelectedOffer(null);
			setReviewOffer(null);
			setCompareOpen(false);
			setCompareIds([]);

			toast.success(
				"Erander accepted successfully. Your offer history has been updated.",
			);

			const refreshed = await loadOffers({
				showLoader: false,
			});

			if (!refreshed) {
				toast.info(
					"Your decision was saved. Your offer history will be synchronized when you refresh.",
				);
			}

			if (typeof onAccepted === "function") {
				try {
					await onAccepted(response);
				} catch (callbackError) {
					console.error(
						"The offer was accepted, but the follow-up callback failed:",
						callbackError,
					);

					toast.info(
						"Your offer was accepted. You can continue to your errand to complete the next step.",
					);
				}
			}
		} catch (error) {
			console.error("Unable to accept erander offer:", error);

			toast.error(
				error?.response?.data?.message ||
					error?.message ||
					"We could not accept this offer. Please try again.",
			);
		} finally {
			setAccepting(false);
		}
	};

	const handleViewDetails = useCallback(() => {
		navigate(ws.routes.errand(erandId));
	}, [navigate, erandId, ws]);

	/* -----------------------------------------------------
LOADING, ERROR AND EMPTY STATES
----------------------------------------------------- */

	if (loading) {
		return <OffersLoadingState onBack={handleGoBack} />;
	}

	if (loadError) {
		return (
			<OffersPageLayout>
			<main className="erander-container space-y-5 px-0 py-5 sm:px-6 lg:px-8 lg:py-8">
				<CompactHeader
					eyebrow="Errand offers"
					title={errand?.title || "Offers for this errand"}
					reference={errand?.reference_code}
					onBack={handleGoBack}
					onViewErrand={handleViewDetails}
				/>

				<div className="rounded-2xl border border-[var(--erander-danger-border)] bg-[var(--erander-danger-soft)] p-6">
					<div className="flex items-start gap-3">
						<span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-white text-[var(--erander-danger)]">
							<Info size={18} aria-hidden="true" />
						</span>

						<div className="min-w-0 flex-1">
							<p className="text-sm font-extrabold text-[var(--erander-danger-text)]">
								Unable to load offers
							</p>

							<p className="mt-1 break-words text-sm leading-6 text-[var(--erander-danger-text)]">
								{loadError}
							</p>

							<div className="mt-4 flex flex-wrap gap-2">
								<button
									type="button"
									onClick={() => loadOffers()}
									className="btn-primary"
								>
									<RefreshCw size={15} aria-hidden="true" />
									Try again
								</button>

								<button type="button" onClick={handleGoBack} className="btn-secondary">
									Go back
								</button>
							</div>
						</div>
					</div>
				</div>
			</main>
			</OffersPageLayout>
		);
	}

	if (!offers.length) {
		return (
			<OffersPageLayout>
			<main className="erander-container space-y-5 px-0 py-5 sm:px-6 lg:px-8 lg:py-8">
				<CompactHeader
					eyebrow="Errand offers"
					title={errand?.title || "Offers for this errand"}
					reference={errand?.reference_code}
					onBack={handleGoBack}
					onViewErrand={handleViewDetails}
				/>

				<div className="rounded-2xl border border-dashed border-[var(--erander-border-strong)] bg-surface-white px-6 py-16 text-center shadow-[var(--shadow-erander-card)]">
					<span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]">
						<Package size={26} aria-hidden="true" />
					</span>

					<h3 className="mt-5 text-lg font-extrabold tracking-tight text-[var(--erander-text)]">
						No offers yet
					</h3>

					<p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--erander-text-muted)]">
						Eranders who are interested in your errand will send their offers here.
						You can compare their prices and fees before choosing one.
					</p>
				</div>
			</main>
			</OffersPageLayout>
		);
	}

	/* -----------------------------------------------------
MAIN CONTENT
----------------------------------------------------- */

	const reviewFromCompare = (offer) => {
		if (getOfferStatus(offer) !== "pending") return;

		setCompareOpen(false);
		setReviewOffer(offer);
	};

	return (
		<OffersPageLayout>
			<main className="erander-container space-y-5 px-0 pb-5 sm:px-2 lg:px-4 lg:pb-8">
				{/* COMPACT HEADER */}

				<CompactHeader
					eyebrow="Errand offers"
					title={errand?.title || "Offers for this errand"}
					reference={errand?.reference_code}
					onBack={handleGoBack}
					onViewErrand={handleViewDetails}
				/>

				{/* OFFER STATISTICS */}

				{stats && (
					<section
						aria-label="Offer price summary"
						className="grid grid-cols-2 gap-3 sm:grid-cols-4"
					>
						<MiniStat
							label="Total offers"
							value={totalOfferCount}
							icon={Package}
							tone="neutral"
						/>

						<MiniStat
							label="Awaiting review"
							value={pendingCount}
							icon={Info}
							tone="attention"
						/>

						<MiniStat
							label="Lowest"
							value={formatMoney(stats.lowest, currency)}
							icon={ShieldCheck}
							tone="success"
						/>

						<MiniStat
							label="Average"
							value={formatMoney(stats.average, currency)}
							icon={CheckCircle2}
							tone="info"
						/>
					</section>
				)}

				{/* SEARCH AND SORT */}

				<section
					aria-label="Search and sort offers"
					className="rounded-2xl border border-[var(--erander-border)] bg-surface-white shadow-[var(--shadow-erander-card)]"
				>
					<div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
						<div className="relative w-full sm:max-w-sm">
							<Search
								size={16}
								aria-hidden="true"
								className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--erander-text-subtle)]"
							/>

							<input
								type="search"
								value={search}
								onChange={(event) => {
									setSearch(event.target.value);
									setVisibleCount(PAGE_SIZE);
								}}
								placeholder="Search by erander name"
								aria-label="Search offers by erander name"
								className="input-pill pl-10 !h-11 !text-sm"
							/>

							{search && (
								<button
									type="button"
									onClick={() => {
										setSearch("");
										setVisibleCount(PAGE_SIZE);
									}}
									aria-label="Clear search"
									className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--erander-text-subtle)] transition hover:bg-[var(--erander-surface-muted)] hover:text-[var(--erander-text)]"
								>
									<X size={14} />
								</button>
							)}
						</div>

						<div className="flex flex-wrap items-center gap-2">
							<OfferViewToggle value={offerView} onChange={setOfferView} />
							<Select
								options={sortOptions}
								value={activeSort}
								onChange={(value) => {
									setSort(
										Array.isArray(value)
											? String(value[0] ?? "price_low")
											: String(value ?? "price_low"),
									);

									setVisibleCount(PAGE_SIZE);
								}}
								placeholder="Sort offers"
								aria-label="Sort offers"
							/>
						</div>
					</div>

					<div className="flex items-center justify-between gap-3 border-t border-[var(--erander-border-soft)] px-4 py-2.5 sm:px-5">
						<p
							className="text-xs font-semibold text-[var(--erander-text-muted)]"
							aria-live="polite"
						>
							{visibleOffers.length === 1
								? "1 offer"
								: `${visibleOffers.length} offers`}

							{pendingCount > 0 && (
								<span className="ml-1 text-[var(--erander-text-subtle)]">
									· {pendingCount} awaiting review
								</span>
							)}
						</p>

						{search && (
							<button
								type="button"
								onClick={() => {
									setSearch("");
									setVisibleCount(PAGE_SIZE);
								}}
								className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--erander-brand)] underline-offset-4 transition hover:text-[var(--erander-success-dark)] hover:underline"
							>
								<X size={12} aria-hidden="true" />
								Clear search
							</button>
						)}
					</div>
				</section>

				{/* OFFERS - CARDS OR TABLE */}

				<section aria-label="Offers">
					<div aria-live="polite">
						{visibleOffers.length === 0 ? (
							<EmptyOffersSearch
								onClear={() => {
									setSearch("");
									setVisibleCount(PAGE_SIZE);
								}}
							/>
						) : (
							offerView === "table" ? (
								<OffersTable
									offers={shownOffers}
									currency={currency}
									estimate={estimate}
									lowestId={lowestId}
									latestId={latestId}
									compareIds={compareIds}
									onToggleCompare={toggleCompare}
									onReview={setReviewOffer}
									onViewDetails={handleViewDetails}
									onOpenChat={handleOpenChat}
									onViewNegotiationHistory={setNegotiationHistoryOffer}
								/>
							) : (
							<div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
								{shownOffers.map((offer) => {
									const status = getOfferStatus(offer);

									return (
										<OfferCard
											key={offer.id}
											offer={offer}
											currency={currency}
											estimate={estimate}
											isLowest={status === "pending" && offer.id === lowestId}
											isLatest={status === "pending" && offer.id === latestId}
											selected={compareIds.some((id) => String(id) === String(offer.id))}
											compareFull={compareIds.length >= MAX_COMPARE}
											onToggleCompare={toggleCompare}
											onReview={setReviewOffer}
											onOpenChat={handleOpenChat}
											onViewDetails={handleViewDetails}
								onViewNegotiationHistory={setNegotiationHistoryOffer}
										/>
									);
								})}
							</div>
							)
						)}
					</div>

					{/* PAGINATION */}

					{visibleOffers.length > 0 && remainingCount > 0 && (
						<div className="mt-5 flex items-center justify-center">
							<button
								type="button"
								onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
								className="btn-secondary"
							>
								Show {Math.min(PAGE_SIZE, remainingCount)} more
							</button>
						</div>
					)}

					{/* COMPARE BAR */}

					<CompareBar
						count={compareOffers.length}
						onOpen={() => setCompareOpen(true)}
						onClear={() => setCompareIds([])}
					/>
				</section>
			</main>

			{/* COMPARE MODAL */}

			{compareOpen && compareOffers.length >= 2 ? (
				<CompareModal
					offers={compareOffers}
					currency={currency}
					originalItems={originalItems}
					estimate={estimate}
					onClose={() => setCompareOpen(false)}
					onReview={reviewFromCompare}
				/>
			) : null}

			{/* REVIEW MODAL */}

			{reviewOffer &&
			!selectedOffer &&
			getOfferStatus(reviewOffer) === "pending" ? (
				<ReviewModal
					offer={reviewOffer}
					errandId={erandId}
					currency={currency}
					originalItems={originalItems}
					estimate={estimate}
					proposedTotal={getProposalTotal(reviewOffer)}
					accepting={accepting}
					onClose={() => setReviewOffer(null)}
					onAccept={setSelectedOffer}
					onCounterSent={() => loadOffers({ showLoader: false })}
				/>
			) : null}

			<NegotiationHistoryModal
				offer={negotiationHistoryOffer}
				currency={currency}
				viewerRole="customer"
				onClose={() => setNegotiationHistoryOffer(null)}
			/>

			{/* ACCEPTANCE CONFIRMATION */}

			<Modal
				isOpen={Boolean(selectedOffer)}
				onClose={() => {
					if (!accepting) {
						setSelectedOffer(null);
					}
				}}
				icon={ShieldCheck}
				title="Accept this erander's offer?"
				description={
					selectedOffer
						? `You are accepting ${getName(selectedOffer)}'s offer for ${formatMoney(
								getProposalTotal(selectedOffer),
								currency,
							)}. This assigns the erander to your errand and creates the agreement.`
						: ""
				}
				size="sm"
				closeOnOverlayClick={!accepting}
				closeOnEscape={!accepting}
			>
				<div className="flex items-start gap-3 rounded-xl border border-[var(--erander-border)] bg-[color-mix(in_srgb,var(--erander-action-soft)_60%,transparent)] p-4">
					<ShieldCheck
						size={20}
						className="mt-0.5 shrink-0 text-[var(--erander-success-dark)]"
						aria-hidden="true"
					/>

					<p className="text-sm leading-6 text-[var(--erander-text)]">
						Once accepted, you'll fund{" "}
						{selectedOffer
							? formatMoney(getProposalTotal(selectedOffer), currency)
							: "the agreed amount"}{" "}
						to let the erander begin. You can still cancel before funding according to
						our policy.
					</p>
				</div>

				<div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
					<button
						type="button"
						disabled={accepting}
						onClick={() => setSelectedOffer(null)}
						className="btn-secondary"
					>
						Review again
					</button>

					<button
						type="button"
						disabled={accepting}
						onClick={handleAccept}
						className="btn-green"
					>
						{accepting ? (
							<>
								<LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
								Accepting…
							</>
						) : (
							<>
								<CheckCircle2 size={16} aria-hidden="true" />
								Accept offer
							</>
						)}
					</button>
				</div>
			</Modal>
		</OffersPageLayout>
	);
}

/* -------------------------------------------------------------------------- /
/                              HELPER SUB-COMPONENTS                         /
/ -------------------------------------------------------------------------- */

function CompactHeader({ eyebrow, title, reference, onViewErrand }) {
	return (
		<div className="space-y-4">

			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="min-w-0 flex-1">
					<p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[var(--erander-success-dark)]">
						{eyebrow}
					</p>

					<h1 className="mt-1 break-words text-xl font-extrabold leading-tight tracking-tight text-[var(--erander-brand)] sm:text-2xl">
						{title}
					</h1>

					{reference && (
						<p className="mt-1 text-xs font-semibold text-[var(--erander-text-muted)]">
							Reference:{" "}
							<span className="text-[var(--erander-text)]">{reference}</span>
						</p>
					)}
				</div>

				<div className="flex items-center gap-2">
					<button type="button" onClick={onViewErrand} className="btn-secondary">
						<Package size={15} aria-hidden="true" />
						View errand
					</button>
				</div>
			</div>
		</div>
	);
}

/* -------------------------------------------------------
STAT CARD STYLES
------------------------------------------------------- */

const CHIP_TONE = {
	success: "bg-[var(--erander-success-soft)] text-[var(--erander-success-dark)]",

	attention:
		"border border-[var(--erander-warning-border)] bg-[var(--erander-warning-soft)] text-[var(--erander-warning-text)]",

	danger: "bg-[var(--erander-danger-soft)] text-[var(--erander-danger-text)]",

	info:
		"border border-[var(--erander-info-border)] bg-[var(--erander-info-soft)] text-[var(--erander-info-text)]",

	neutral: "bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]",
};

const cn = (...classes) => classes.filter(Boolean).join(" ");

/* -------------------------------------------------------
MINI STAT
------------------------------------------------------- */

function MiniStat({ label, value, icon: Icon, tone = "neutral" }) {
	return (
		<div className="flex min-w-0 items-center gap-3 rounded-2xl border border-[var(--erander-border)] bg-surface-white p-4 shadow-[var(--shadow-erander-card)]">
			<span
				className={cn(
					"flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
					CHIP_TONE[tone] || CHIP_TONE.neutral,
				)}
			>
				<Icon size={17} aria-hidden="true" />
			</span>

			<div className="min-w-0">
				<p className="truncate text-[11px] font-semibold text-[var(--erander-text-muted)]">
					{label}
				</p>

				<p className="mt-0.5 truncate text-base font-extrabold tabular-nums text-[var(--erander-text)]">
					{value}
				</p>
			</div>
		</div>
	);
}

/* -------------------------------------------------------
EMPTY SEARCH STATE
------------------------------------------------------- */

function EmptyOffersSearch({ onClear }) {
	return (
		<div className="rounded-2xl border border-dashed border-[var(--erander-border-strong)] bg-surface-white px-6 py-14 text-center shadow-[var(--shadow-erander-card)]">
			<span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]">
				<Search size={24} aria-hidden="true" />
			</span>

			<h3 className="mt-4 text-base font-extrabold text-[var(--erander-text)]">
				No offers match that name
			</h3>

			<p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-[var(--erander-text-muted)]">
				Try a different name or clear the search.
			</p>

			<button type="button" onClick={onClear} className="btn-secondary mt-5">
				<X size={14} aria-hidden="true" />
				Clear search
			</button>
		</div>
	);
}