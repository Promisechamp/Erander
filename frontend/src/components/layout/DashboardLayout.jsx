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

const LOGO_LETTERS_PATH =
	"M 1179,131 L1166,131 L1165,132 L1161,132 L1155,134 L1148,138 L1142,145 L1140,144 L1140,134 L1107,134 L1107,248 L1140,248 L1140,187 L1141,186 L1141,182 L1144,176 L1152,168 L1167,163 L1179,163 Z M 1018,133 L1006,138 L997,144 L987,155 L980,168 L978,174 L978,178 L977,179 L977,184 L976,185 L976,197 L977,198 L977,204 L978,205 L979,212 L981,215 L982,219 L990,231 L1000,240 L1013,247 L1023,249 L1024,250 L1030,250 L1031,251 L1050,250 L1051,249 L1061,247 L1077,238 L1084,231 L1089,224 L1093,214 L1061,210 L1060,212 L1051,220 L1049,220 L1046,222 L1042,222 L1041,223 L1034,223 L1033,222 L1029,222 L1023,220 L1017,216 L1011,209 L1009,202 L1010,201 L1096,201 L1096,181 L1095,180 L1095,176 L1093,172 L1093,169 L1087,157 L1080,148 L1073,142 L1063,136 L1061,136 L1055,133 L1047,132 L1046,131 L1027,131 L1026,132 Z M 1009,177 L1013,169 L1018,164 L1025,160 L1031,159 L1032,158 L1041,158 L1054,163 L1060,169 L1063,175 L1063,178 L1062,179 L1010,179 Z M 818,140 L814,137 L802,132 L798,132 L797,131 L779,131 L765,136 L755,144 L754,143 L754,134 L721,134 L721,248 L754,248 L754,181 L757,172 L765,164 L772,161 L783,161 L789,163 L795,168 L798,173 L800,179 L800,248 L832,248 L833,247 L833,173 L832,172 L832,164 L831,163 L830,157 L826,149 Z M 593,151 L586,162 L586,164 L584,167 L581,176 L581,180 L580,181 L580,200 L581,201 L581,205 L582,206 L583,213 L586,218 L587,222 L593,231 L601,239 L614,247 L620,249 L623,249 L624,250 L630,250 L631,251 L640,251 L641,250 L646,250 L647,249 L653,248 L661,244 L665,241 L669,236 L671,237 L671,248 L703,248 L703,237 L704,236 L703,235 L703,212 L704,211 L704,203 L703,202 L703,134 L671,134 L671,144 L669,145 L665,140 L655,134 L649,132 L645,132 L644,131 L627,131 L626,132 L619,133 L606,139 Z M 638,160 L650,161 L660,166 L668,175 L671,183 L671,188 L672,189 L671,198 L669,204 L665,210 L655,218 L649,220 L643,220 L642,221 L632,219 L623,214 L616,206 L613,199 L613,193 L612,192 L613,183 L615,177 L619,171 L627,164 Z M 579,131 L567,131 L566,132 L562,132 L556,134 L549,138 L543,144 L541,143 L541,134 L508,134 L508,248 L540,248 L541,247 L541,185 L544,177 L547,173 L554,167 L562,164 L579,163 Z M 410,136 L399,143 L389,153 L386,157 L378,175 L377,188 L376,189 L377,203 L378,204 L379,211 L384,222 L388,228 L399,239 L411,246 L420,249 L431,250 L432,251 L442,251 L443,250 L450,250 L451,249 L459,248 L470,243 L476,239 L487,228 L494,214 L462,210 L456,217 L449,221 L442,222 L441,223 L434,223 L433,222 L426,221 L419,217 L413,211 L410,206 L409,202 L410,201 L493,201 L494,200 L497,200 L497,185 L496,184 L496,178 L494,174 L493,168 L488,158 L483,151 L476,144 L469,139 L455,133 L447,132 L446,131 L427,131 L426,132 L422,132 Z M 410,175 L415,167 L421,162 L428,159 L441,158 L453,162 L461,170 L464,178 L463,179 L411,179 L410,178 Z M 965,92 L933,92 L933,107 L932,108 L932,112 L933,113 L933,138 L931,143 L925,138 L912,132 L908,132 L907,131 L890,131 L872,137 L860,146 L852,156 L847,166 L844,175 L844,180 L843,181 L843,202 L844,203 L844,207 L847,216 L855,230 L865,240 L877,247 L883,249 L886,249 L887,250 L902,251 L903,250 L909,250 L918,247 L925,243 L931,237 L933,238 L933,248 L965,248 Z M 896,161 L907,160 L908,161 L915,162 L921,165 L928,172 L933,182 L934,194 L933,195 L932,202 L929,208 L921,216 L912,220 L906,220 L903,221 L902,220 L897,220 L888,216 L879,207 L875,198 L875,184 L879,174 L885,167 Z";

const LOGO_MARK_PATH =
	"M 306,89 L299,84 L283,76 L271,72 L268,72 L267,71 L263,71 L257,69 L251,69 L250,68 L239,68 L238,67 L213,68 L212,69 L205,69 L204,70 L199,70 L198,71 L194,71 L193,72 L186,73 L182,75 L179,75 L170,78 L160,83 L158,83 L139,93 L124,103 L113,112 L97,128 L89,138 L81,150 L72,169 L69,178 L69,181 L68,182 L67,193 L66,194 L66,210 L67,211 L67,218 L68,219 L68,222 L69,223 L69,226 L71,232 L72,232 L73,227 L81,213 L100,193 L120,180 L135,173 L142,171 L145,163 L153,151 L166,138 L174,132 L189,124 L204,119 L208,119 L209,118 L218,118 L219,117 L232,118 L233,119 L241,120 L252,125 L258,129 L263,134 L265,138 L258,142 L256,142 L251,145 L249,145 L236,151 L220,156 L217,158 L201,163 L198,165 L187,168 L184,170 L171,174 L168,176 L156,180 L151,183 L149,183 L144,186 L142,186 L123,196 L110,205 L104,210 L95,220 L91,226 L86,238 L86,251 L87,252 L87,255 L95,269 L106,280 L110,282 L116,287 L127,293 L129,293 L139,298 L148,301 L155,302 L156,303 L160,303 L166,305 L172,305 L173,306 L182,306 L183,307 L209,307 L210,306 L218,306 L219,305 L225,305 L226,304 L235,303 L236,302 L247,300 L259,296 L262,294 L267,293 L284,285 L286,283 L298,277 L318,262 L334,246 L343,234 L352,218 L283,218 L275,230 L266,239 L255,247 L238,255 L235,255 L230,257 L226,257 L225,258 L217,258 L216,259 L196,257 L180,251 L168,243 L161,236 L154,225 L155,222 L165,217 L170,216 L173,214 L178,213 L189,208 L204,203 L207,203 L249,189 L252,187 L266,183 L269,181 L284,176 L289,173 L295,171 L309,162 L319,152 L325,142 L326,136 L327,135 L327,121 L326,120 L325,113 L321,105 Z M 254,31 L231,31 L230,32 L219,32 L218,33 L210,33 L209,34 L204,34 L203,35 L198,35 L197,36 L188,37 L187,38 L172,41 L165,44 L162,44 L147,49 L144,51 L139,52 L129,57 L127,57 L99,71 L75,86 L56,101 L30,128 L17,147 L7,168 L4,177 L3,184 L2,185 L2,190 L1,191 L1,198 L0,199 L0,215 L1,216 L1,222 L2,223 L2,227 L3,228 L5,238 L15,259 L30,278 L42,289 L64,304 L84,314 L86,314 L94,318 L109,323 L112,323 L120,326 L139,329 L140,330 L146,330 L147,331 L185,333 L186,332 L200,332 L201,331 L208,331 L209,330 L215,330 L216,329 L225,328 L226,327 L237,325 L241,323 L244,323 L247,321 L258,318 L285,305 L302,294 L312,286 L302,293 L280,304 L278,304 L275,306 L270,307 L267,309 L255,313 L252,313 L240,317 L236,317 L235,318 L231,318 L225,320 L219,320 L218,321 L209,321 L208,322 L173,322 L172,321 L165,321 L164,320 L153,319 L152,318 L137,315 L125,311 L122,309 L120,309 L97,297 L78,283 L65,270 L52,252 L46,240 L41,225 L41,221 L39,215 L39,207 L38,206 L38,193 L39,192 L40,177 L41,176 L42,169 L46,157 L55,138 L59,133 L64,124 L72,114 L95,91 L112,78 L126,69 L155,54 L157,54 L172,47 L190,41 L197,40 L201,38 L214,36 L215,35 L219,35 L220,34 L232,33 L233,32 L241,32 L242,31 Z";

const LOGO_DOT_PATH =
	"M 306,0 L296,4 L285,14 L280,25 L279,39 L284,52 L287,56 L295,63 L307,68 L320,68 L331,64 L342,54 L348,42 L348,26 L346,20 L342,13 L332,4 L322,0 Z";

function Logo({ mark = false, className = "" }) {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox={mark ? "0 0 353 334" : "0 0 1180 334"}
			className={className}
			role="img"
			aria-label="ERANDER"
		>
			<title>ERANDER</title>

			{mark ? null : (
				<path
					d={LOGO_LETTERS_PATH}
					fill="var(--erander-brand)"
					fillRule="evenodd"
				/>
			)}

			<path
				d={LOGO_MARK_PATH}
				fill="var(--erander-brand)"
				fillRule="evenodd"
			/>

			<path
				d={LOGO_DOT_PATH}
				fill="var(--erander-action)"
				fillRule="evenodd"
			/>
		</svg>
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
						<Logo className="h-9 w-auto max-w-[80px]" />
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

										{/* Role chips from user_roles / app_metadata.roles / user_metadata.roles */}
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