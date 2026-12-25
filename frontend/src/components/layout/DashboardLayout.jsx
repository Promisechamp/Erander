import { useEffect, useRef, useState } from "react";
import Modal from "@/components/Modal";
import {
	Link,
	NavLink,
	Outlet,
	useLocation,
	useNavigate,
} from "react-router-dom";
import {
	Activity,
	Bell,
	BookOpen,
	CheckCircle2,
	ChevronDown,
	ChevronRight,
	CircleHelp,
	ClipboardList,
	Heart,
	Info,
	LayoutDashboard,
	LogOut,
	Menu,
	MessageCircle,
	PanelLeftClose,
	PanelLeftOpen,
	Plus,
	Search,
	Settings,
	Shield,
	ShieldCheck,
	ShoppingBag,
	UserRound,
	Wallet,
	X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { ThemeSwitch } from "@/components/ThemeSettings";
import NotificationBell from "@/pages/notification/NotificationBell";
import NavCountBadge from "@/components/ui/NavCountBadge";
import useNavCounts from "@/hooks/useNavCounts";
import {
	EranderIconMono,
	EranderLogoHorizontal,
} from "/public/icons/EranderIcon";

/* -------------------------------------------------------------------------- */
/*                                 NAVIGATION                                 */
/* -------------------------------------------------------------------------- */

const PLACE_ERRAND = {
	label: "Place an errand",
	path: "/dashboard/erands/new",
	icon: Plus,
	customerOnly: true,
};

const NAV_GROUPS = [
	{
		title: "Workspace",
		items: [
			{
				label: "Overview",
				path: "/dashboard",
				icon: LayoutDashboard,
				end: true,
			},
			{
				label: "Available errands",
				path: "/dashboard/available-errands",
				icon: Search,
				eranderOnly: true,
			},
			{
				label: "My errands",
				path: "/dashboard/erands",
				countKey: "my_errands",
				icon: ClipboardList,
				customerOnly: true,
			},
			{
				label: "My offers",
				path: "/dashboard/my-offers",
				countKey: "my_offers",
				icon: ShoppingBag,
				eranderOnly: true,
			},
			{
				label: "Direct assignments",
				path: "/dashboard/direct-assignments",
				countKey: "direct_assignments",
				icon: Activity,
				eranderOnly: true,
			},
			{
				label: "Favourite eranders",
				path: "/dashboard/favorite-erranders",
				icon: Heart,
				customerOnly: true,
			},
		],
	},
	{
		title: "Account",
		items: [
			{
				label: "Activity centre",
				path: "/dashboard/notifications",
				countKey: "notifications",
				icon: Bell,
			},
			{
				label: "Messages",
				path: "/chat",
				countKey: "messages",
				icon: MessageCircle,
			},
			{
				label: "My wallet",
				path: "/dashboard/wallet",
				icon: Wallet,
			},
			{
				label: "My profile",
				path: "/dashboard/profile",
				icon: UserRound,
			},
			{
				label: "Settings",
				path: "/dashboard/settings",
				icon: Settings,
			},
			{
				label: "Support",
				path: "/dashboard/support",
				countKey: "support",
				icon: Shield,
			},
		],
	},
];

const ADMIN_ROLES = [
	"super_admin",
	"admin",
	"finance_admin",
	"support_admin",
	"trust_safety_admin",
	"verification_admin",
	"operations_admin",
	"read_only_auditor",
];

const ADMIN_ITEM = {
	label: "Admin workspace",
	path: "/admin",
	icon: Shield,
};

const RAIL_STORAGE_KEY = "erander.sidebar.rail";

const WIDTH_FULL = 264;
const WIDTH_RAIL = 76;

/* -------------------------------------------------------------------------- */
/*                            PAGE INFORMATION                                */
/* -------------------------------------------------------------------------- */

const PAGE_INFORMATION = {
	"/dashboard": {
		category: "Workspace",
		description:
			"Your ERANDER workspace gives you a quick overview of your activities and helps you keep track of what is happening across your account.",
		features: [
			"View a summary of your recent activities.",
			"Keep track of your errands and ongoing work.",
			"Access important account information.",
			"Quickly navigate to frequently used sections.",
		],
	},

	"/dashboard/available-errands": {
		category: "Erander workspace",
		description:
			"Explore errands posted by customers and find opportunities that match your services, interests and availability.",
		features: [
			"Discover errands available for eranders.",
			"Review errand descriptions and requirements.",
			"Check budgets, locations and deadlines.",
			"Submit offers for errands you are interested in.",
		],
	},

	"/dashboard/erands": {
		category: "Customer workspace",
		description:
			"Manage errands you have created on ERANDER, from the moment you post them until they are completed.",
		features: [
			"View all your posted errands.",
			"Track errand progress and current status.",
			"Review offers submitted by eranders.",
			"Access errand details and communication.",
			"Monitor completed, cancelled and disputed errands.",
		],
	},

	"/dashboard/my-offers": {
		category: "Erander workspace",
		description:
			"Manage the offers you have submitted to customers and follow the outcome of each opportunity.",
		features: [
			"View your submitted offers.",
			"Track pending, accepted, rejected and expired offers.",
			"Review the details of each offer.",
			"Open the related errand.",
			"Keep track of your opportunities.",
		],
	},

	"/dashboard/direct-assignments": {
		category: "Erander workspace",
		description:
			"Review errands where a customer has directly selected you without you first submitting an offer.",
		features: [
			"View direct assignment requests.",
			"Review the errand details before responding.",
			"Accept or decline direct assignments.",
			"Track the status of your assignments.",
		],
	},

	"/dashboard/favorite-erranders": {
		category: "Customer workspace",
		description:
			"Keep a collection of eranders you like working with so you can easily find them again when placing errands.",
		features: [
			"View your favourite eranders.",
			"Open erander profiles.",
			"Review ratings and available services.",
			"Quickly find people you may want to work with again.",
		],
	},

	"/dashboard/notifications": {
		category: "Account",
		description:
			"Your activity centre keeps you informed about important events and updates relating to your ERANDER account.",
		features: [
			"View important account notifications.",
			"Follow updates on your errands and offers.",
			"Stay informed about assignments and payments.",
			"Review messages and other account activities.",
		],
	},

	"/chat": {
		category: "Communication",
		description:
			"Communicate with customers and eranders to coordinate the details of your errands and ongoing work.",
		features: [
			"View your conversations.",
			"Send and receive messages.",
			"Discuss errand coordination and logistics.",
			"Keep communication connected to your working relationships.",
		],
	},

	"/dashboard/wallet": {
		category: "Account and finances",
		description:
			"Manage your ERANDER wallet and keep track of funds, transactions and relevant financial activity.",
		features: [
			"View your wallet balance.",
			"Review transaction history.",
			"Track incoming and outgoing funds.",
			"Manage available wallet actions.",
			"Monitor relevant payment activity.",
		],
	},

	"/dashboard/profile": {
		category: "Account",
		description:
			"Manage your personal information, account details and the profile information associated with your ERANDER activities.",
		features: [
			"View and update your personal details.",
			"Manage your profile information.",
			"Configure your account preferences.",
			"Manage your customer and erander profile information where applicable.",
		],
	},

	"/dashboard/support": {
		category: "Help and assistance",
		description:
			"Get assistance when you need help using ERANDER or when you encounter a problem with an errand or your account.",
		features: [
			"Find help with using ERANDER.",
			"Get assistance with account-related issues.",
			"Seek help with errand-related problems.",
			"Contact the appropriate support channel.",
		],
	},

	"/dashboard/erands/new": {
		category: "Customer workspace",
		description:
			"Create a new errand and describe what you need done. Eligible eranders can review your request and submit offers.",
		features: [
			"Describe the task you need completed.",
			"Choose the appropriate errand category.",
			"Provide relevant location and timing details.",
			"Set your budget and requirements.",
			"Publish your errand for eligible eranders.",
		],
	},

	"/admin": {
		category: "Administration",
		description:
			"The administrative workspace provides authorised ERANDER administrators with access to operational and platform-management tools.",
		features: [
			"Access administrative tools based on your permissions.",
			"Monitor relevant platform operations.",
			"Manage authorised administrative responsibilities.",
			"Review operational information available to your role.",
		],
	},
};

/* -------------------------------------------------------------------------- */
/*                                   HELPERS                                  */
/* -------------------------------------------------------------------------- */

function getName(user) {
	return (
		user?.user_metadata?.display_name ||
		[user?.user_metadata?.first_name, user?.user_metadata?.last_name]
			.filter(Boolean)
			.join(" ") ||
		user?.first_name ||
		user?.email?.split("@")[0] ||
		"Your account"
	);
}

function initials(name) {
	return (
		String(name)
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((part) => part[0]?.toUpperCase())
			.join("") || "U"
	);
}

function readableRole(value = "") {
	return String(value)
		.replaceAll("_", " ")
		.replace(/\b\w/g, (c) => c.toUpperCase())
		.trim() || "Member";
}

function getRoles(user) {
	const raw = [
		...(Array.isArray(user?.user_roles) ? user.user_roles : []),
		...(Array.isArray(user?.app_metadata?.roles) ? user.app_metadata.roles : []),
		...(Array.isArray(user?.user_metadata?.roles) ? user.user_metadata.roles : []),
		user?.app_metadata?.role,
		user?.user_metadata?.role,
		user?.role,
	];

	const seen = new Set();
	const roles = [];

	for (const value of raw) {
		if (!value) continue;
		const role = String(value).trim().toLowerCase();
		if (!role || seen.has(role)) continue;
		seen.add(role);
		roles.push(role);
	}

	return roles;
}

function readRail() {
	try {
		return window.localStorage.getItem(RAIL_STORAGE_KEY) === "1";
	} catch {
		return false;
	}
}

function getPageInformation(path, fallbackTitle) {
	const exact = PAGE_INFORMATION[path];

	if (exact) return exact;

	const matchingPath = Object.keys(PAGE_INFORMATION)
		.filter(
			(key) => path === key || path.startsWith(`${key}/`),
		)
		.sort((a, b) => b.length - a.length)[0];

	if (matchingPath) return PAGE_INFORMATION[matchingPath];

	return {
		category: "Workspace",
		description: `${fallbackTitle} is part of your ERANDER workspace. This page provides access to information and actions related to this section of your account.`,
		features: [
			"View information related to this section.",
			"Manage relevant activities and details.",
			"Use the available actions to continue your work.",
		],
	};
}

/* -------------------------------------------------------------------------- */
/*                                    LOGO                                    */
/* -------------------------------------------------------------------------- */

function Logo({ mark = false, className = "" }) {
	if (mark) {
		return (
			<EranderIconMono
				size={20}
				color="var(--erander-text)"
				dotColor="var(--erander-action)"
				title="ERANDER"
				className={className}
			/>
		);
	}

	return (
		<EranderLogoHorizontal
			size={26}
			color="var(--erander-text)"
			dotColor="var(--erander-action)"
			title="ERANDER"
			className={className}
		/>
	);
}

/* -------------------------------------------------------------------------- */
/*                                  STYLING                                   */
/* -------------------------------------------------------------------------- */

const itemBase =
	"group relative flex h-11 items-center rounded-xl text-[13px] font-bold transition-all duration-200";

const itemIdle =
	"text-[color:var(--erander-text-muted)] hover:bg-[var(--erander-surface-muted)] hover:text-[color:var(--erander-brand)]";

const itemActive =
	"bg-[var(--erander-action-soft)] text-[color:var(--erander-brand)]";

/* -------------------------------------------------------------------------- */
/*                              MAIN COMPONENT                                */
/* -------------------------------------------------------------------------- */

export default function DashboardLayout({
	children,
	title = "Workspace",
}) {
	const { user, signOut } = useAuth();

	const navigate = useNavigate();
	const location = useLocation();

	const navCounts = useNavCounts("personal", Boolean(user));
	const [rail, setRail] = useState(readRail);
	const [mobileOpen, setMobileOpen] = useState(false);
	const [accountOpen, setAccountOpen] = useState(false);
	const [pageInfoOpen, setPageInfoOpen] = useState(false);
	const [signingOut, setSigningOut] = useState(false);

	const [desktop, setDesktop] = useState(
		() =>
			typeof window !== "undefined" &&
			window.matchMedia("(min-width: 768px)").matches,
	);

	const accountRef = useRef(null);
	const pageInfoRef = useRef(null);

	const name = getName(user);
	const roles = getRoles(user);
	const avatarUrl =
		user?.user_metadata?.avatar_url ||
		user?.avatar_url ||
		user?.user_metadata?.picture ||
		"";

	const hasEranderRole = roles.includes("erander");

	const hasCustomerRole =
		roles.length === 0 ||
		roles.includes("customer") ||
		roles.includes("individual") ||
		roles.includes("business");

	const canSeeItem = (item) =>
		(!item.eranderOnly || hasEranderRole) &&
		(!item.customerOnly || hasCustomerRole);

	const canOpenAdmin = roles.some((role) =>
		ADMIN_ROLES.includes(role),
	);

	const allNavigationItems = [
		...NAV_GROUPS.flatMap((group) => group.items),
		PLACE_ERRAND,
		...(canOpenAdmin ? [ADMIN_ITEM] : []),
	];

	const activeItem = allNavigationItems
		.filter(canSeeItem)
		.sort((a, b) => b.path.length - a.path.length)
		.find((item) =>
			item.end
				? location.pathname === item.path
				: location.pathname === item.path ||
					location.pathname.startsWith(`${item.path}/`),
		);

	const activeTitle = activeItem?.label || title;

	const pageInfo = getPageInformation(
		activeItem?.path || location.pathname,
		activeTitle,
	);

	/* ---------------------------------------------------------------------- */
	/*                              RESPONSIVENESS                            */
	/* ---------------------------------------------------------------------- */

	useEffect(() => {
		const media = window.matchMedia("(min-width: 768px)");

		const update = (event) => setDesktop(event.matches);

		setDesktop(media.matches);

		media.addEventListener?.("change", update);

		return () => {
			media.removeEventListener?.("change", update);
		};
	}, []);

	/* ---------------------------------------------------------------------- */
	/*                              ROUTE CHANGES                             */
	/* ---------------------------------------------------------------------- */

	useEffect(() => {
		setMobileOpen(false);
		setAccountOpen(false);
		setPageInfoOpen(false);
	}, [location.pathname]);

	/* ---------------------------------------------------------------------- */
	/*                              ACCOUNT MENU                              */
	/* ---------------------------------------------------------------------- */

	useEffect(() => {
		if (!accountOpen) return undefined;

		function onPointerDown(event) {
			if (!accountRef.current?.contains(event.target)) {
				setAccountOpen(false);
			}
		}

		function onKeyDown(event) {
			if (event.key === "Escape") {
				setAccountOpen(false);
			}
		}

		document.addEventListener("mousedown", onPointerDown);
		document.addEventListener("keydown", onKeyDown);

		return () => {
			document.removeEventListener("mousedown", onPointerDown);
			document.removeEventListener("keydown", onKeyDown);
		};
	}, [accountOpen]);

	/* ---------------------------------------------------------------------- */
	/*                           PAGE INFORMATION MODAL                       */
	/* ---------------------------------------------------------------------- */

	useEffect(() => {
		if (!pageInfoOpen) return undefined;

		function onKeyDown(event) {
			if (event.key === "Escape") {
				setPageInfoOpen(false);
			}
		}

		function onPointerDown(event) {
			if (
				pageInfoRef.current &&
				!pageInfoRef.current.contains(event.target)
			) {
				setPageInfoOpen(false);
			}
		}

		document.addEventListener("keydown", onKeyDown);
		document.addEventListener("mousedown", onPointerDown);

		return () => {
			document.removeEventListener("keydown", onKeyDown);
			document.removeEventListener("mousedown", onPointerDown);
		};
	}, [pageInfoOpen]);

	/* ---------------------------------------------------------------------- */
	/*                                ACTIONS                                  */
	/* ---------------------------------------------------------------------- */

	function toggleRail() {
		setRail((value) => {
			const next = !value;

			try {
				window.localStorage.setItem(
					RAIL_STORAGE_KEY,
					next ? "1" : "0",
				);
			} catch {
				/* Keep the in-memory preference if storage is unavailable. */
			}

			return next;
		});
	}

	async function logout() {
		if (signingOut) return;

		setSigningOut(true);

		try {
			await signOut();

			toast.success("You’ve signed out successfully.");

			navigate("/login", { replace: true });
		} catch (error) {
			toast.error(error?.message || "Unable to sign out.");
		} finally {
			setSigningOut(false);
		}
	}

	function openPageInfo() {
		setPageInfoOpen(true);
	}

	function togglePageInfo() {
		setPageInfoOpen((value) => !value);
	}

	/* ---------------------------------------------------------------------- */
	/*                               NAVIGATION                                */
	/* ---------------------------------------------------------------------- */

	const width = rail ? WIDTH_RAIL : WIDTH_FULL;

	function navClass(item, compact) {
		const active = activeItem?.path === item.path;

		return `${itemBase} ${
			compact
				? "justify-center px-0"
				: "gap-3 px-3"
		} ${active ? itemActive : itemIdle}`;
	}

	function NavItem({ item, compact }) {
		const Icon = item.icon;

		const active = activeItem?.path === item.path;

		return (
			<NavLink
				to={item.path}
				end={item.end}
				title={compact ? item.label : undefined}
				aria-current={active ? "page" : undefined}
				className={navClass(item, compact)}
			>
				{active && !compact ? (
					<span
						aria-hidden="true"
						className="absolute -left-3 top-2 bottom-2 w-1 rounded-r-full bg-[var(--erander-action)]"
					/>
				) : null}

				<Icon
					size={18}
					strokeWidth={1.9}
					className="shrink-0"
					aria-hidden="true"
				/>

				<span className={compact ? "sr-only" : "truncate"}>
					{item.label}
				</span>

				<NavCountBadge
					count={item.countKey ? navCounts[item.countKey] : 0}
					compact={compact}
				/>
			</NavLink>
		);
	}

	/* ---------------------------------------------------------------------- */
	/*                                  SIDEBAR                                */
	/* ---------------------------------------------------------------------- */

	const sidebar = (compact = false, mobile = false) => (
		<div className="flex h-full flex-col rounded-xl bg-[var(--erander-white)]">
			{/* Logo */}
			<div
				className={`flex h-[76px] shrink-0 items-center border-b border-[var(--erander-border-soft)] ${
					compact
						? "justify-center px-2"
						: "gap-3 px-5"
				}`}
			>
				<Link
					to="/"
					aria-label="ERANDER home"
					className="flex min-w-0 items-center rounded-lg"
				>
					{compact ? (
						<Logo mark className="h-9 w-auto max-w-[20px]" />
					) : (
						<Logo className="h-9 w-auto max-w-[160px]" />
					)}
				</Link>

				{mobile ? (
					<button
						type="button"
						onClick={() => setMobileOpen(false)}
						className="ml-auto rounded-full p-2 text-[color:var(--erander-text-muted)] transition hover:bg-[var(--erander-surface-muted)]"
						aria-label="Close navigation"
					>
						<X size={19} />
					</button>
				) : null}
			</div>

			{/* Navigation */}
			<nav
				className="min-h-0 flex-1 overflow-y-auto px-3 py-6"
				aria-label="Workspace navigation"
			>
				{/* Place an errand */}
				{canSeeItem(PLACE_ERRAND) ? (
					<Link
						to={PLACE_ERRAND.path}
						title={compact ? PLACE_ERRAND.label : undefined}
						className={`btn-action mb-7 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-extrabold transition-all ${
							compact ? "!px-0" : ""
						}`}
					>
						<Plus
							size={19}
							strokeWidth={2.5}
							aria-hidden="true"
						/>

						<span className={compact ? "sr-only" : ""}>
							{PLACE_ERRAND.label}
						</span>
					</Link>
				) : null}

				<div className="space-y-7">
					{NAV_GROUPS.map((group) => {
						const visible = group.items.filter(canSeeItem);

						if (!visible.length) return null;

						return (
							<section key={group.title}>
								{compact ? (
									<div
										aria-hidden="true"
										className="mx-3 mb-3 h-px bg-[var(--erander-border-soft)]"
									/>
								) : (
									<p className="mb-3 px-3 text-[10px] font-extrabold uppercase tracking-[0.13em] text-[color:var(--erander-text-subtle)]">
										{group.title}
									</p>
								)}

								<div className="space-y-1">
									{visible.map((item) => (
										<NavItem
											key={item.path}
											item={item}
											compact={compact}
										/>
									))}
								</div>
							</section>
						);
					})}

					{/* Administration */}
					{canOpenAdmin ? (
						<section>
							{compact ? (
								<div
									aria-hidden="true"
									className="mx-3 mb-3 h-px bg-[var(--erander-border-soft)]"
								/>
							) : (
								<p className="mb-3 px-3 text-[10px] font-extrabold uppercase tracking-[0.13em] text-[color:var(--erander-text-subtle)]">
									Administration
								</p>
							)}

							<NavItem
								item={ADMIN_ITEM}
								compact={compact}
							/>
						</section>
					) : null}
				</div>
			</nav>

			{/* Sidebar footer */}
			<div
				className={`shrink-0 border-t border-[var(--erander-border-soft)] py-4 ${
					compact ? "px-2" : "px-5"
				}`}
			>
				{compact ? (
					<div className="flex justify-center">
						<Logo mark className="h-5 w-auto opacity-40" />
					</div>
				) : (
					<div>
						<p className="text-[11px] font-bold text-[color:var(--erander-text-muted)]">
							ERANDER
						</p>

						<p className="mt-1 text-[10px] text-[color:var(--erander-text-subtle)]">
							Get things done.
						</p>
					</div>
				)}
			</div>
		</div>
	);

	/* ---------------------------------------------------------------------- */
	/*                             PAGE INFO MODAL                             */
	/* ---------------------------------------------------------------------- */

	const pageInfoModal = (
		<Modal
			isOpen={pageInfoOpen && Boolean(pageInfo)}
			onClose={() => setPageInfoOpen(false)}
			icon={BookOpen}
			subtitle={pageInfo?.category}
			title={activeTitle}
			description={pageInfo?.description}
			size="sm"
		>
			<div ref={pageInfoRef}>
				<h3 className="mb-4 text-xs font-extrabold uppercase tracking-[0.1em] text-[color:var(--erander-brand)]">
					What you can do here
				</h3>
				<div className="space-y-3">
					{(pageInfo?.features || []).map((feature, index) => (
						<div key={`${feature}-${index}`} className="flex items-start gap-3">
							<span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--erander-action-soft)] text-[color:var(--erander-brand)]">
								<CheckCircle2 size={13} />
							</span>
							<p className="text-[13px] leading-6 text-[color:var(--erander-text-muted)]">{feature}</p>
						</div>
					))}
				</div>
				<div className="mt-6 flex items-center justify-between border-t border-[var(--erander-border-soft)] pt-5">
					<p className="text-[11px] font-medium text-[color:var(--erander-text-subtle)]">ERANDER · Get things done.</p>
					<button
						type="button"
						onClick={() => setPageInfoOpen(false)}
						className="rounded-xl bg-[var(--erander-brand)] px-5 py-2.5 text-xs font-extrabold text-content-inverse transition hover:opacity-90"
					>
						Got it
					</button>
				</div>
			</div>
		</Modal>
	);

	/* ---------------------------------------------------------------------- */
	/*                                  RENDER                                 */
	/* ---------------------------------------------------------------------- */

	return (
		<div className="min-h-screen w-full bg-[var(--erander-surface)] text-[color:var(--erander-text)]">
			{/* Skip navigation */}
			<a
				href="#workspace-main"
				className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-full focus:bg-[var(--erander-brand)] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-content-inverse"
			>
				Skip to content
			</a>

			{/* Desktop sidebar */}
			{desktop ? (
				<aside
					className="fixed inset-y-0 left-0 z-40 border-r border-[var(--erander-border)] bg-[var(--erander-white)] transition-[width] duration-300"
					style={{ width: `${width}px` }}
				>
					{sidebar(rail, false)}
				</aside>
			) : (
				<>
					{/* Mobile backdrop */}
					<button
						type="button"
						onClick={() => setMobileOpen(false)}
						aria-label="Close navigation backdrop"
						tabIndex={mobileOpen ? 0 : -1}
						className={`fixed inset-0 z-40 bg-[color-mix(in_srgb,var(--erander-dark)_35%,transparent)] backdrop-blur-[2px] transition ${
							mobileOpen
								? "visible opacity-100"
								: "pointer-events-none invisible opacity-0"
						}`}
					/>

					{/* Mobile sidebar */}
					<aside
						aria-hidden={!mobileOpen}
						className={`fixed inset-y-0 left-0 z-50 w-[288px] max-w-[86vw] transition-transform duration-300 ${
							mobileOpen
								? "h-[99%] my-auto ms-2 rounded-xl translate-x-0 shadow-erander-pop"
								: "-translate-x-full"
						}`}
					>
						{sidebar(false, true)}
					</aside>
				</>
			)}

			{/* Desktop sidebar toggle */}
			{desktop ? (
				<button
					type="button"
					onClick={toggleRail}
					aria-label={
						rail ? "Expand sidebar" : "Collapse sidebar"
					}
					className="fixed top-1/2 z-50 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--erander-border)] bg-[var(--erander-white)] text-[color:var(--erander-text-muted)] shadow-[var(--shadow-erander-pop)] transition-[left] duration-300 hover:bg-[var(--erander-surface-muted)] hover:text-[color:var(--erander-brand)]"
					style={{ left: `${width}px` }}
				>
					{rail ? (
						<PanelLeftOpen size={16} />
					) : (
						<PanelLeftClose size={16} />
					)}
				</button>
			) : null}

			{/* Main workspace */}
			<div
				className="flex min-h-screen min-w-0 flex-col transition-[margin] duration-300"
				style={{
					marginLeft: desktop ? `${width}px` : 0,
				}}
			>
				{/* Header */}
				<header className="sticky top-0 z-30 flex h-[72px] shrink-0 items-center justify-between gap-3 border-b border-[var(--erander-border)] bg-[var(--erander-white)] px-4 sm:px-6 lg:px-8">
					<div className="flex min-w-0 items-center gap-3">
						{/* Mobile menu */}
						{!desktop ? (
							<>
								<button
									type="button"
									onClick={() => setMobileOpen(true)}
									aria-label="Open navigation"
									className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--erander-border)] text-[color:var(--erander-text-muted)] transition hover:bg-[var(--erander-surface-muted)]"
								>
									<Menu size={20} />
								</button>

								<Logo
									mark
									className="h-5 w-auto shrink-0"
								/>
							</>
						) : null}

						{/* Breadcrumb and page title */}
						<div className="min-w-0">
							<nav
								aria-label="Breadcrumb"
								className="hidden items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-[color:var(--erander-text-subtle)] sm:flex"
							>
								<span>Workspace</span>

								<ChevronRight
									size={11}
									aria-hidden="true"
								/>

								<span className="truncate text-[color:var(--erander-text-muted)]">
									{activeTitle}
								</span>
							</nav>

							<div className="relative flex min-w-0 items-center gap-2">
								<p
									onMouseEnter={openPageInfo}
									onClick={togglePageInfo}
									className="truncate text-base tracking-tight font-bold text-xs capitalize underline  text-[color:var(--erander-brand)] sm:text-sm">
									{activeTitle}
								</p>

								{/* Page information trigger */}
								<button
									type="button"
									onMouseEnter={openPageInfo}
									onClick={togglePageInfo}
									aria-label={`Information about ${activeTitle}`}
									aria-expanded={pageInfoOpen}
									aria-haspopup="dialog"
									className="absolute -top-2 -right-5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[color:var(--erander-text-subtle)] transition hover:bg-[var(--erander-action-soft)] hover:text-[color:var(--erander-brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)]"
								>
									<Info size={10} strokeWidth={2} />
								</button>
							</div>
						</div>
					</div>

					{/* Header actions */}
					<div className="flex shrink-0 items-center gap-2 sm:gap-3">
						{/* User details */}
						<div className="hidden text-right md:block">
							<p className="max-w-[180px] truncate text-xs font-extrabold text-[color:var(--erander-brand)]">
								{name}
							</p>

							<p className="text-[10px] font-medium text-[color:var(--erander-text-muted)]">
								{roles.length > 0 ? roles.map(readableRole).slice(0, 2).join(" · ") : "Personal workspace"}
							</p>
						</div>

						{/* Notifications */}
						<div className="flex h-10 w-10 items-center justify-center">
							<NotificationBell basePath="/notifications" viewAllPath="/dashboard/notifications" />
						</div>

						{/* Account menu */}
						<div className="relative" ref={accountRef}>
							<button
								type="button"
								onClick={() =>
									setAccountOpen((value) => !value)
								}
								aria-expanded={accountOpen}
								aria-haspopup="menu"
								aria-label="Account menu"
								className="flex h-10 items-center gap-2 rounded-full p-1.5 transition hover:bg-[var(--erander-surface-muted)]"
							>
								<span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[var(--erander-brand)] text-[11px] font-extrabold text-[color:var(--erander-action)]">
									{avatarUrl ? (
										<img
											src={avatarUrl}
											alt={`${name} avatar`}
											className="h-full w-full object-cover"
										/>
									) : (
										initials(name)
									)}
								</span>

								<ChevronDown
									size={14}
									aria-hidden="true"
									className="hidden text-[color:var(--erander-text-subtle)] sm:block"
								/>
							</button>

							{accountOpen ? (
								<div
									role="menu"
									className="absolute right-0 top-full z-50 mt-2 w-[290px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-white)] shadow-erander-pop"
								>
									{/* Identity header */}
									<div className="border-b border-[var(--erander-border-soft)] bg-[var(--erander-surface-muted)]/60 p-4">
										<div className="flex items-center gap-3">
											<span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--erander-brand)] text-sm font-extrabold text-[color:var(--erander-action)]">
												{avatarUrl ? (
													<img
														src={avatarUrl}
														alt={`${name} avatar`}
														className="h-full w-full object-cover"
													/>
												) : (
													initials(name)
												)}
											</span>
											<div className="min-w-0">
												<p className="truncate text-sm font-bold text-[color:var(--erander-brand)]">
													{name}
												</p>
												{user?.email ? (
													<p className="truncate text-[11px] text-[color:var(--erander-text-muted)]">
														{user.email}
													</p>
												) : null}
											</div>
										</div>

										{roles.length > 0 ? (
											<div className="mt-3 flex flex-wrap gap-1.5">
												{roles.map((role) => (
													<span
														key={role}
														className="inline-flex items-center gap-1.5 rounded-full bg-[var(--erander-action-soft)] px-2.5 py-1 text-[10px] font-bold text-[color:var(--erander-brand)]"
													>
														<ShieldCheck size={12} />
														{readableRole(role)}
													</span>
												))}
											</div>
										) : null}
									</div>

									{/* Theme switch */}
									<div className="flex items-center justify-between gap-3 border-b border-[var(--erander-border-soft)] px-4 py-3">
										<span className="text-xs font-semibold text-[color:var(--erander-text-muted)]">Theme</span>
										<ThemeSwitch />
									</div>

									{/* Menu actions */}
									<div className="p-2">
										<Link
											to="/dashboard/profile"
											role="menuitem"
											onClick={() => setAccountOpen(false)}
											className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold text-[color:var(--erander-text-muted)] hover:bg-[var(--erander-surface-muted)] hover:text-[color:var(--erander-text)]"
										>
											<UserRound size={16} aria-hidden="true" />
											Profile
										</Link>

										<Link
											to="/dashboard/settings"
											role="menuitem"
											onClick={() => setAccountOpen(false)}
											className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold text-[color:var(--erander-text-muted)] hover:bg-[var(--erander-surface-muted)] hover:text-[color:var(--erander-text)]"
										>
											<Settings size={16} aria-hidden="true" />
											Account settings
										</Link>

										<button
											type="button"
											role="menuitem"
											onClick={() => {
												setAccountOpen(false);
												toast.info("Contact support from the Support page.");
											}}
											className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold text-[color:var(--erander-text-muted)] hover:bg-[var(--erander-surface-muted)] hover:text-[color:var(--erander-text)]"
										>
											<CircleHelp size={16} aria-hidden="true" />
											Help & support
										</button>

										<div className="my-1 border-t border-[var(--erander-border-soft)]" />

										<button
											type="button"
											role="menuitem"
											onClick={logout}
											disabled={signingOut}
											className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-bold text-[color:var(--erander-danger-text)] transition hover:bg-[var(--erander-danger-soft)] disabled:opacity-60"
										>
											<LogOut size={16} aria-hidden="true" />
											{signingOut ? "Signing out…" : "Sign out"}
										</button>
									</div>
								</div>
							) : null}
						</div>
					</div>
				</header>

				{/* Page content */}
				<main
					id="workspace-main"
					className="min-w-0 flex-1"
				>
					{children || <Outlet />}
				</main>
			</div>

			{/* Page information modal */}
			{pageInfoModal}
		</div>
	);
}