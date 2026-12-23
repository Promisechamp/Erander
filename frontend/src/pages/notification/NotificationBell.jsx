import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
	AlertCircle,
	ArrowRight,
	Bell,
	BellOff,
	BriefcaseBusiness,
	CheckCheck,
	ChevronDown,
	Info,
	MessageCircle,
	Package,
	RefreshCw,
	Wallet,
	X,
} from "lucide-react";
import { AnimatePresence, motion, useDragControls, useReducedMotion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useWorkspace } from "@/workspaces/WorkspaceContext";
import { toast } from "sonner";

import {
	getNotifications,
	markAllNotificationsRead,
	markNotificationRead,
} from "@/services/notifications/notificationsApi";

const POLL_INTERVAL = 30000;
const TITLE_LINES = 2;
const BODY_LINES = 2;

const TABS = [
	{ value: "all", label: "All" },
	{ value: "unread", label: "Unread" },
];

const cn = (...classes) => classes.filter(Boolean).join(" ");

const focusRing =
	"focus:outline-none focus-visible:shadow-[var(--ring-action)] focus-visible:border-[var(--erander-action)]";

function relativeTime(value) {
	const date = new Date(value);

	if (Number.isNaN(date.getTime())) return "";

	const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

	if (seconds < 60) return "Just now";
	if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
	if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
	if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;

	return new Intl.DateTimeFormat("en-NG", { dateStyle: "medium" }).format(date);
}

function isToday(value) {
	const date = new Date(value);

	if (Number.isNaN(date.getTime())) return false;

	return date.toDateString() === new Date().toDateString();
}

const clamp = (lines) => ({
	display: "-webkit-box",
	WebkitBoxOrient: "vertical",
	WebkitLineClamp: lines,
	overflow: "hidden",
});

/* Detects whether the clamped title or body is actually cut off on screen. */
function useOverflow(expanded, title, body) {
	const titleRef = useRef(null);
	const bodyRef = useRef(null);
	const [overflows, setOverflows] = useState(false);

	useLayoutEffect(() => {
		/* Keep the last result while expanded, so "Show less" stays. */
		if (expanded) return undefined;

		const nodes = [titleRef.current, bodyRef.current].filter(Boolean);
		const measure = () =>
			setOverflows(nodes.some((node) => node.scrollHeight > node.clientHeight + 1));

		measure();

		const observer = new ResizeObserver(measure);
		nodes.forEach((node) => observer.observe(node));

		return () => observer.disconnect();
	}, [expanded, title, body]);

	return { titleRef, bodyRef, overflows };
}

/* Same icon + colour mapping as the Activity page. */
const TONES = {
	danger: "bg-[var(--erander-danger-soft)] text-[var(--erander-danger-text)]",
	warning: "bg-[var(--erander-warning-soft)] text-[var(--erander-warning-text)]",
	info: "bg-[var(--erander-info-soft)] text-[var(--erander-info-text)]",
	brand: "bg-[var(--erander-action-soft)] text-[var(--erander-brand-text)]",
	success: "bg-[var(--erander-success-soft)] text-[var(--erander-success-dark)]",
	neutral: "bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]",
};

function getKind(item) {
	const key = String(item.type || item.category || item.kind || "").toLowerCase();

	if (/dispute|alert|warning|suspend|pause|reject|declin|fail/.test(key))
		return { icon: AlertCircle, tone: TONES.danger };
	if (/wallet|fund|payment|payout|deposit|escrow|settle|withdraw|approval/.test(key))
		return { icon: Wallet, tone: TONES.warning };
	if (/message|chat/.test(key)) return { icon: MessageCircle, tone: TONES.info };
	if (/offer|assign|proposal|negotiat/.test(key))
		return { icon: BriefcaseBusiness, tone: TONES.brand };
	if (/errand|erand|order|complet/.test(key))
		return { icon: Package, tone: TONES.success };

	return { icon: Bell, tone: TONES.neutral };
}

/* -------------------------------------------------------------------------- */
/*                                  PIECES                                    */
/* -------------------------------------------------------------------------- */

function NotificationRow({
	item,
	index = 0,
	expanded = false,
	onToggleExpand,
	onSelect,
}) {
	const reduce = useReducedMotion();
	const unread = !item.read_at;
	const { icon: Icon, tone } = getKind(item);
	const { titleRef, bodyRef, overflows } = useOverflow(expanded, item.title, item.body);

	return (
		<motion.li
			layout={reduce ? false : "position"}
			initial={reduce ? false : { opacity: 0, y: 8 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{
				duration: 0.24,
				ease: [0.22, 1, 0.36, 1],
				delay: Math.min(index, 8) * 0.03,
				layout: { duration: 0.26, ease: [0.22, 1, 0.36, 1] },
			}}
			className="transition-colors hover:bg-[var(--erander-surface-muted)]"
		>
			<div className="flex items-start gap-3 px-4 py-3.5">
				<button
					type="button"
					onClick={() => onSelect(item)}
					className={cn(
						"group flex min-w-0 flex-1 items-start gap-3 rounded-lg border border-transparent text-left",
						focusRing
					)}
				>
					<span className="relative mt-0.5 shrink-0">
						<span
							className={cn(
								"flex h-10 w-10 items-center justify-center rounded-full",
								unread ? tone : TONES.neutral
							)}
						>
							<Icon size={17} aria-hidden="true" />
						</span>
						{unread ? (
							<span
								aria-hidden="true"
								className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-[var(--erander-white)] bg-[var(--erander-action)]"
							/>
						) : null}
					</span>

					<span className="min-w-0 flex-1">
						<span
							ref={titleRef}
							style={expanded ? undefined : clamp(TITLE_LINES)}
							className={cn(
								"block break-words text-sm leading-5 text-[var(--erander-text)]",
								unread ? "font-extrabold" : "font-semibold"
							)}
						>
							{item.title}
							{unread ? <span className="sr-only"> (unread)</span> : null}
						</span>

						{item.body ? (
							<span
								ref={bodyRef}
								style={expanded ? undefined : clamp(BODY_LINES)}
								className={cn(
									"mt-0.5 block break-words whitespace-pre-line text-[13px] leading-5",
									unread
										? "text-[var(--erander-text-muted)]"
										: "text-[var(--erander-text-subtle)]"
								)}
							>
								{item.body}
							</span>
						) : null}

						<span className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--erander-text-subtle)]">
							{relativeTime(item.created_at)}
							{item.action_url ? (
								<ArrowRight
									size={12}
									className="text-[var(--erander-brand-text)] transition-transform group-hover:translate-x-0.5"
									aria-hidden="true"
								/>
							) : null}
						</span>
					</span>
				</button>

				{overflows ? (
					<button
						type="button"
						aria-expanded={expanded}
						aria-label={expanded ? "Show less" : "Read more"}
						title={expanded ? "Show less" : "Read more"}
						onClick={(e) => {
							e.stopPropagation();
							onToggleExpand(item.id);
						}}
						className={cn(
							"mt-1 inline-flex shrink-0 items-center gap-0.5 rounded-full border border-transparent px-2 py-1 text-[11px] font-bold text-[var(--erander-text-muted)] transition hover:border-[var(--erander-border)] hover:bg-[var(--erander-white)] hover:text-[var(--erander-text)]",
							focusRing
						)}
					>
						<span>{expanded ? "Less" : "More"}</span>
						<ChevronDown
							size={12}
							aria-hidden="true"
							className={cn(
								"transition-transform motion-reduce:transition-none",
								expanded && "rotate-180"
							)}
						/>
					</button>
				) : null}
			</div>
		</motion.li>
	);
}

function GroupHeading({ children }) {
	return (
		<li
			aria-hidden="true"
			className="flex items-center gap-2 px-4 pb-1 pt-3 text-[11px] font-extrabold uppercase tracking-widest text-[var(--erander-text-subtle)]"
		>
			{children}
			<span className="h-px flex-1 bg-[var(--erander-border-soft)]" />
		</li>
	);
}

function RowSkeleton() {
	return (
		<div className="flex items-start gap-3 px-4 py-3.5">
			<div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-[var(--erander-surface-muted)]" />

			<div className="flex-1 space-y-2.5 pt-1">
				<div className="h-3.5 w-2/3 animate-pulse rounded-full bg-[var(--erander-surface-muted)]" />
				<div className="h-3 w-full animate-pulse rounded-full bg-[var(--erander-surface-muted)]" />
			</div>
		</div>
	);
}

function EmptyPanel({ icon: Icon, title, description, tone = TONES.neutral }) {
	return (
		<div className="px-6 py-14 text-center">
			<span className={cn("mx-auto flex h-14 w-14 items-center justify-center rounded-full", tone)}>
				<Icon size={22} aria-hidden="true" />
			</span>

			<p className="mt-4 text-sm font-extrabold text-[var(--erander-text)]">{title}</p>
			<p className="mx-auto mt-1 max-w-[17rem] text-[13px] leading-5 text-[var(--erander-text-muted)]">
				{description}
			</p>
		</div>
	);
}

/* -------------------------------------------------------------------------- */
/*                             PORTAL PANEL                                   */
/* -------------------------------------------------------------------------- */

const SPRING = { type: "spring", stiffness: 380, damping: 36, mass: 0.9 };

function useIsDesktop() {
	const query = "(min-width: 640px)";
	const [match, setMatch] = useState(
		() => typeof window !== "undefined" && window.matchMedia(query).matches
	);

	useEffect(() => {
		const media = window.matchMedia(query);
		const handler = () => setMatch(media.matches);
		handler();
		media.addEventListener("change", handler);
		return () => media.removeEventListener("change", handler);
	}, []);

	return match;
}

function NotificationPanel({
	open,
	onClose,
	loading,
	error,
	markingAll,
	unreadCount,
	tab,
	setTab,
	rows,
	visible,
	expandedIds,
	onToggleExpand,
	onRefresh,
	onMarkAllRead,
	onSelect,
	onViewAll,
}) {
	const reduce = useReducedMotion();
	const isDesktop = useIsDesktop();
	const dragControls = useDragControls();

	/* Lock body scroll while the panel is open (mobile-friendly). */
	useEffect(() => {
		if (!open) return undefined;

		const original = document.body.style.overflow;
		document.body.style.overflow = "hidden";

		return () => {
			document.body.style.overflow = original;
		};
	}, [open]);

	/* Escape closes. */
	useEffect(() => {
		if (!open) return undefined;

		const handler = (event) => {
			if (event.key === "Escape") onClose();
		};

		document.addEventListener("keydown", handler);
		return () => document.removeEventListener("keydown", handler);
	}, [open, onClose]);

	const panelMotion = reduce
		? {
				initial: { opacity: 0 },
				animate: { opacity: 1 },
				exit: { opacity: 0 },
				transition: { duration: 0.15 },
		  }
		: isDesktop
			? {
					initial: { opacity: 0, scale: 0.96, y: 14 },
					animate: { opacity: 1, scale: 1, y: 0 },
					exit: { opacity: 0, scale: 0.97, y: 8, transition: { duration: 0.16, ease: "easeIn" } },
					transition: SPRING,
			  }
			: {
					initial: { y: "100%" },
					animate: { y: 0 },
					exit: { y: "100%", transition: { duration: 0.22, ease: "easeIn" } },
					transition: SPRING,
			  };

	const viewKey =
		loading && !rows.length
			? "loading"
			: error && !rows.length
				? "error"
				: visible.length === 0
					? `empty-${tab}`
					: `list-${tab}`;

	return createPortal(
		<AnimatePresence>
			{open ? (
				<motion.div
					key="notification-backdrop"
					role="presentation"
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					exit={{ opacity: 0 }}
					transition={{ duration: 0.2 }}
					className="fixed inset-0 z-[60] flex items-end justify-center bg-[rgb(7_13_28/0.55)] backdrop-blur-sm sm:items-center sm:px-6 sm:py-8"
					onMouseDown={(event) => {
						/* Only close when clicking the backdrop, not the panel. */
						if (event.target === event.currentTarget) onClose();
					}}
				>
					<motion.div
						{...panelMotion}
						role="dialog"
						aria-modal="true"
						aria-label="Notifications"
						drag={isDesktop || reduce ? false : "y"}
						dragControls={dragControls}
						dragListener={false}
						dragConstraints={{ top: 0, bottom: 0 }}
						dragElastic={{ top: 0, bottom: 0.6 }}
						onDragEnd={(_, info) => {
							if (info.offset.y > 100 || info.velocity.y > 500) onClose();
						}}
						className="relative flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[1.75rem] border border-[var(--erander-border)] bg-[var(--erander-white)] shadow-[var(--shadow-erander-pop)] sm:max-h-[min(40rem,100%)] sm:rounded-3xl"
					>
						{/* Mobile grab handle: drag down to dismiss */}
						<div
							onPointerDown={(event) => dragControls.start(event)}
							className="flex shrink-0 cursor-grab touch-none justify-center pb-1 pt-2.5 sm:hidden"
							aria-hidden="true"
						>
							<span className="h-1 w-10 rounded-full bg-[var(--erander-border-strong)]" />
						</div>

						{/* Header */}
						<div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-3 pt-2 sm:px-5 sm:pt-5">
							<div className="min-w-0">
								<h2 className="text-lg font-extrabold tracking-tight text-[var(--erander-text)]">
									Notifications
								</h2>

								<p
									className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--erander-text-muted)]"
									aria-live="polite"
								>
									{unreadCount ? (
										<span
											aria-hidden="true"
											className="h-2 w-2 rounded-full bg-[var(--erander-action)]"
										/>
									) : null}
									{unreadCount
										? `${unreadCount} unread ${unreadCount === 1 ? "update" : "updates"}`
										: "You're all caught up"}
								</p>
							</div>

							<div className="flex shrink-0 items-center gap-1.5">
								<button
									type="button"
									onClick={onMarkAllRead}
									disabled={!unreadCount || markingAll}
									aria-label="Mark all read"
									title="Mark all read"
									className={cn(
										"flex h-9 w-9 items-center justify-center rounded-full border border-[var(--erander-border)] text-[var(--erander-text-muted)] transition hover:border-[var(--erander-border-strong)] hover:text-[var(--erander-text)] disabled:cursor-not-allowed disabled:opacity-40",
										focusRing
									)}
								>
									<CheckCheck size={15} aria-hidden="true" />
								</button>

								<button
									type="button"
									onClick={onClose}
									aria-label="Close notifications"
									className={cn(
										"flex h-9 w-9 items-center justify-center rounded-full border border-[var(--erander-border)] text-[var(--erander-text-muted)] transition hover:border-[var(--erander-border-strong)] hover:text-[var(--erander-text)]",
										focusRing
									)}
								>
									<X size={16} aria-hidden="true" />
								</button>
							</div>
						</div>

						{/* Segmented tabs with a sliding pill */}
						<div className="shrink-0 px-4 pb-3 sm:px-5">
							<div
								role="tablist"
								aria-label="Filter notifications"
								className="grid grid-cols-2 gap-1 rounded-full bg-[var(--erander-surface-muted)] p-1"
							>
								{TABS.map((option) => {
									const active = option.value === tab;
									const count = option.value === "unread" ? unreadCount : 0;

									return (
										<button
											key={option.value}
											type="button"
											role="tab"
											aria-selected={active}
											onClick={() => setTab(option.value)}
											className={cn(
												"relative inline-flex h-9 items-center justify-center rounded-full border border-transparent text-[13px] font-bold transition-colors",
												focusRing,
												active
													? "text-[var(--erander-text)]"
													: "text-[var(--erander-text-muted)] hover:text-[var(--erander-text)]"
											)}
										>
											{active ? (
												<motion.span
													layoutId="notification-tab-pill"
													aria-hidden="true"
													transition={reduce ? { duration: 0 } : SPRING}
													className="absolute inset-0 rounded-full bg-[var(--erander-white)] shadow-[var(--shadow-erander-card)]"
												/>
											) : null}

											<span className="relative z-10 inline-flex items-center gap-2">
												{option.label}

												{count > 0 ? (
													<span className="rounded-full bg-[var(--erander-action)] px-1.5 py-0.5 text-[10px] font-black tabular-nums text-[#062b21]">
														{count > 99 ? "99+" : count}
													</span>
												) : null}
											</span>
										</button>
									);
								})}
							</div>
						</div>

						<div className="h-px shrink-0 bg-[var(--erander-border-soft)]" />

						{/* Body */}
						<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
							<motion.div
								key={viewKey}
								initial={reduce ? false : { opacity: 0 }}
								animate={{ opacity: 1 }}
								transition={{ duration: 0.18, ease: "easeOut" }}
							>
								{loading && !rows.length ? (
									<div role="status" aria-label="Loading notifications">
										<RowSkeleton />
										<RowSkeleton />
										<RowSkeleton />
									</div>
								) : error && !rows.length ? (
									<div className="px-6 py-12 text-center">
										<span
											className={cn(
												"mx-auto flex h-14 w-14 items-center justify-center rounded-full",
												TONES.danger
											)}
										>
											<Info size={22} aria-hidden="true" />
										</span>

										<p className="mt-4 text-sm font-extrabold text-[var(--erander-text)]">
											Couldn't load notifications
										</p>
										<p className="mx-auto mt-1 max-w-[17rem] break-words text-[13px] leading-5 text-[var(--erander-text-muted)]">
											{error}
										</p>

										<button
											type="button"
											onClick={onRefresh}
											className={cn(
												"mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-[var(--erander-action)] px-5 text-xs font-extrabold text-[#062b21] transition hover:bg-[#2fe0aa]",
												focusRing
											)}
										>
											<RefreshCw size={13} aria-hidden="true" />
											Try again
										</button>
									</div>
								) : visible.length === 0 ? (
									tab === "unread" ? (
										<EmptyPanel
											icon={CheckCheck}
											tone={TONES.brand}
											title="No unread notifications"
											description="You've read everything. Switch to All to see earlier updates."
										/>
									) : (
										<EmptyPanel
											icon={BellOff}
											title="Nothing here yet"
											description="New activity on your errands and offers will appear here."
										/>
									)
								) : (
									<ul className="divide-y divide-[var(--erander-border-soft)] pb-1">
										{rows.map((row, index) =>
											row.type === "heading" ? (
												<GroupHeading key={row.key}>{row.label}</GroupHeading>
											) : (
												<NotificationRow
													key={row.item.id}
													item={row.item}
													index={index}
													expanded={expandedIds.has(row.item.id)}
													onToggleExpand={onToggleExpand}
													onSelect={onSelect}
												/>
											)
										)}
									</ul>
								)}
							</motion.div>
						</div>

						{/* Footer */}
						<div className="shrink-0 border-t border-[var(--erander-border-soft)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
							<button
								type="button"
								onClick={onViewAll}
								className={cn(
									"inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[var(--erander-border)] text-[13px] font-extrabold text-[var(--erander-text)] transition hover:border-[var(--erander-border-strong)] hover:bg-[var(--erander-surface-muted)]",
									focusRing
								)}
							>
								View all activity
								<ArrowRight size={15} aria-hidden="true" />
							</button>
						</div>
					</motion.div>
				</motion.div>
			) : null}
		</AnimatePresence>,
		document.body
	);
}

/* -------------------------------------------------------------------------- */
/*                                   BELL                                     */
/* -------------------------------------------------------------------------- */

export default function NotificationBell({ basePath = "/notifications", viewAllPath, resolvePath }) {
	const ws = useWorkspace();
	const [open, setOpen] = useState(false);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState("");
	const [markingAll, setMarkingAll] = useState(false);
	const [notifications, setNotifications] = useState([]);
	const [expandedIds, setExpandedIds] = useState(() => new Set());
	const [unreadCount, setUnreadCount] = useState(0);
	const [tab, setTab] = useState("all");

	const requestRef = useRef(0);

	const navigate = useNavigate();

	const refresh = useCallback(
		async (showLoading = false) => {
			const request = ++requestRef.current;

			if (showLoading) {
				setLoading(true);
				setError("");
			}

			try {
				const data = await getNotifications({ limit: 25, basePath });

				if (request !== requestRef.current) return;

				setNotifications(data.notifications || []);
				setUnreadCount(data.unreadCount || 0);
				setError("");
			} catch (requestError) {
				if (request !== requestRef.current) return;

				if (showLoading) {
					setError(requestError?.message || "Unable to load notifications.");
				}
			} finally {
				if (showLoading && request === requestRef.current) {
					setLoading(false);
				}
			}
		},
		[basePath]
	);

	/* Poll quietly, and not while the tab is in the background. */
	useEffect(() => {
		refresh(false);

		const interval = window.setInterval(() => {
			if (!document.hidden) refresh(false);
		}, POLL_INTERVAL);

		return () => window.clearInterval(interval);
	}, [refresh]);

	/* Start collapsed each time the panel is reopened. */
	useEffect(() => {
		if (!open) setExpandedIds(new Set());
	}, [open]);

	const togglePanel = () => {
		const next = !open;

		setOpen(next);

		if (next) refresh(true);
	};

	const toggleExpanded = useCallback((id) => {
		setExpandedIds((current) => {
			const next = new Set(current);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}, []);

	const handleMarkAllRead = async () => {
		if (markingAll || !unreadCount) return;

		setMarkingAll(true);

		try {
			await markAllNotificationsRead(basePath);

			const now = new Date().toISOString();

			setNotifications((items) =>
				items.map((item) => ({
					...item,
					read_at: item.read_at || now,
				}))
			);
			setUnreadCount(0);
		} catch (requestError) {
			toast.error(requestError?.message || "Unable to update notifications.");
		} finally {
			setMarkingAll(false);
		}
	};

	const handleSelect = async (item) => {
		if (!item.read_at) {
			try {
				await markNotificationRead(item.id, basePath);

				setNotifications((items) =>
					items.map((entry) =>
						entry.id === item.id
							? { ...entry, read_at: new Date().toISOString() }
							: entry
					)
				);
				setUnreadCount((count) => Math.max(0, count - 1));
			} catch {
				/* Navigation should still work if marking as read fails. */
			}
		}

		setOpen(false);

		if (item.action_url) navigate((resolvePath || ws.resolvePath)(item.action_url));
	};

	const visible = useMemo(
		() =>
			tab === "unread"
				? notifications.filter((item) => !item.read_at)
				: notifications,
		[notifications, tab]
	);

	/* Group by day only on the "All" tab, where the list can be long. */
	const rows = useMemo(() => {
		if (tab === "unread") {
			return visible.map((item) => ({ type: "item", item }));
		}

		const today = visible.filter((item) => isToday(item.created_at));
		const earlier = visible.filter((item) => !isToday(item.created_at));

		return [
			...(today.length && earlier.length
				? [{ type: "heading", key: "today", label: "Today" }]
				: []),
			...today.map((item) => ({ type: "item", item })),
			...(earlier.length && today.length
				? [{ type: "heading", key: "earlier", label: "Earlier" }]
				: []),
			...earlier.map((item) => ({ type: "item", item })),
		];
	}, [visible, tab]);

	const badge = unreadCount > 99 ? "99+" : unreadCount;

	return (
		<>
			<button
				type="button"
				aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
				aria-haspopup="dialog"
				aria-expanded={open}
				onClick={togglePanel}
				className={cn(
					"relative flex h-11 w-11 items-center justify-center rounded-full border text-[var(--erander-text-muted)] transition hover:bg-[var(--erander-surface-muted)] hover:text-[var(--erander-text)]",
					focusRing,
					open
						? "border-[var(--erander-border-strong)] bg-[var(--erander-surface-muted)] text-[var(--erander-text)]"
						: "border-transparent"
				)}
			>
				<Bell size={19} aria-hidden="true" />

				{unreadCount > 0 ? (
					<motion.span
						key={badge}
						initial={{ scale: 0.5, opacity: 0 }}
						animate={{ scale: 1, opacity: 1 }}
						transition={{ type: "spring", stiffness: 500, damping: 22 }}
						className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--erander-action)] px-1 text-[10px] font-extrabold tabular-nums text-[#062b21] ring-2 ring-[var(--erander-white)]"
					>
						{badge}
					</motion.span>
				) : null}
			</button>

			<NotificationPanel
				open={open}
				onClose={() => setOpen(false)}
				loading={loading}
				error={error}
				markingAll={markingAll}
				unreadCount={unreadCount}
				tab={tab}
				setTab={setTab}
				rows={rows}
				visible={visible}
				expandedIds={expandedIds}
				onToggleExpand={toggleExpanded}
				onRefresh={() => refresh(true)}
				onMarkAllRead={handleMarkAllRead}
				onSelect={handleSelect}
				onViewAll={() => {
					setOpen(false);
					navigate(viewAllPath || basePath);
				}}
			/>
		</>
	);
}