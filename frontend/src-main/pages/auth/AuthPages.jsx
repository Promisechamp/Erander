import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import {
	ArrowLeft,
	ArrowLeftRight,
	ArrowRight,
	ArrowUpRight,
	Building2,
	Check,
	CircleAlert,
	CircleCheck,
	ClipboardList,
	Eye,
	EyeOff,
	HandHelping,
	LoaderCircle,
	LockKeyhole,
	Mail,
	Phone,
	ShieldCheck,
	UserRound,
} from "lucide-react";

import { useAuth } from "@/contexts/AuthContext";
import BackButton from "@/components/BackButton";
import { CheckRow } from "@/components/ui";
import { useBusinessAuth } from "@/contexts/BusinessAuthContext";
import { apiRequest } from "@/services/api";

/*
 * ERANDER authentication pages  (/login, /business/login, /register)
 *
 * /login carries a Personal | Business switch, so both kinds of account sign in
 * from one screen. BusinessLoginPage is the same screen opened on "Business",
 * so /business/login can point at it.
 *
 * Built only from the tokens and component classes in index.css.
 */

/* -------------------------------------------------------------------------- */
/*                                   SHARED                                   */
/* -------------------------------------------------------------------------- */

export const text = "text-[color:var(--erander-text)]";
export const muted = "text-[color:var(--erander-text-muted)]";
export const subtle = "text-[color:var(--erander-text-subtle)]";
export const linkClass =
	"font-extrabold text-[color:var(--erander-success-dark)] underline-offset-4 hover:underline";

const ROLES = [
	{
		value: "customer",
		title: "I need help",
		description: "Post errands and review offers from eranders.",
		icon: ClipboardList,
	},
	{
		value: "erander",
		title: "I want to help",
		description: "Browse errands and send offers to customers.",
		icon: HandHelping,
	},
	{
		value: "both",
		title: "Both",
		description: "Post errands and take them on, with one account.",
		icon: ArrowLeftRight,
	},
];

function useFields(initial) {
	const [form, setForm] = useState(initial);

	function update(event) {
		const { name, value, checked, type } = event.target;
		setForm((current) => ({
			...current,
			[name]: type === "checkbox" ? checked : value,
		}));
	}

	return [form, update, setForm];
}

/* Logo: the wordmark follows currentColor so it works on light and dark panels. */
function BrandLogo({ className = "text-[color:var(--erander-brand)]" }) {
	return (
		<Link
			to="/"
			aria-label="ERANDER home"
			className={`inline-flex rounded-lg ${className}`}
		>
			<svg
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 1180 334"
				className="h-9 w-auto"
				role="img"
			>
				<title>ERANDER</title>
				<path
					fill="currentColor"
					fillRule="evenodd"
					d="M 1179,131 L1166,131 L1165,132 L1161,132 L1155,134 L1148,138 L1142,145 L1140,144 L1140,134 L1107,134 L1107,248 L1140,248 L1140,187 L1141,186 L1141,182 L1144,176 L1152,168 L1167,163 L1179,163 Z M 1018,133 L1006,138 L997,144 L987,155 L980,168 L978,174 L978,178 L977,179 L977,184 L976,185 L976,197 L977,198 L977,204 L978,205 L979,212 L981,215 L982,219 L990,231 L1000,240 L1013,247 L1023,249 L1024,250 L1030,250 L1031,251 L1050,250 L1051,249 L1061,247 L1077,238 L1084,231 L1089,224 L1093,214 L1061,210 L1060,212 L1051,220 L1049,220 L1046,222 L1042,222 L1041,223 L1034,223 L1033,222 L1029,222 L1023,220 L1017,216 L1011,209 L1009,202 L1010,201 L1096,201 L1096,181 L1095,180 L1095,176 L1093,172 L1093,169 L1087,157 L1080,148 L1073,142 L1063,136 L1061,136 L1055,133 L1047,132 L1046,131 L1027,131 L1026,132 Z M 1009,177 L1013,169 L1018,164 L1025,160 L1031,159 L1032,158 L1041,158 L1054,163 L1060,169 L1063,175 L1063,178 L1062,179 L1010,179 Z M 818,140 L814,137 L802,132 L798,132 L797,131 L779,131 L765,136 L755,144 L754,143 L754,134 L721,134 L721,248 L754,248 L754,181 L757,172 L765,164 L772,161 L783,161 L789,163 L795,168 L798,173 L800,179 L800,248 L832,248 L833,247 L833,173 L832,172 L832,164 L831,163 L830,157 L826,149 Z M 593,151 L586,162 L586,164 L584,167 L581,176 L581,180 L580,181 L580,200 L581,201 L581,205 L582,206 L583,213 L586,218 L587,222 L593,231 L601,239 L614,247 L620,249 L623,249 L624,250 L630,250 L631,251 L640,251 L641,250 L646,250 L647,249 L653,248 L661,244 L665,241 L669,236 L671,237 L671,248 L703,248 L703,237 L704,236 L703,235 L703,212 L704,211 L704,203 L703,202 L703,134 L671,134 L671,144 L669,145 L665,140 L655,134 L649,132 L645,132 L644,131 L627,131 L626,132 L619,133 L606,139 Z M 638,160 L650,161 L660,166 L668,175 L671,183 L671,188 L672,189 L671,198 L669,204 L665,210 L655,218 L649,220 L643,220 L642,221 L632,219 L623,214 L616,206 L613,199 L613,193 L612,192 L613,183 L615,177 L619,171 L627,164 Z M 579,131 L567,131 L566,132 L562,132 L556,134 L549,138 L543,144 L541,143 L541,134 L508,134 L508,248 L540,248 L541,247 L541,185 L544,177 L547,173 L554,167 L562,164 L579,163 Z M 410,136 L399,143 L389,153 L386,157 L378,175 L377,188 L376,189 L377,203 L378,204 L379,211 L384,222 L388,228 L399,239 L411,246 L420,249 L431,250 L432,251 L442,251 L443,250 L450,250 L451,249 L459,248 L470,243 L476,239 L487,228 L494,214 L462,210 L456,217 L449,221 L442,222 L441,223 L434,223 L433,222 L426,221 L419,217 L413,211 L410,206 L409,202 L410,201 L493,201 L494,200 L497,200 L497,185 L496,184 L496,178 L494,174 L493,168 L488,158 L483,151 L476,144 L469,139 L455,133 L447,132 L446,131 L427,131 L426,132 L422,132 Z M 410,175 L415,167 L421,162 L428,159 L441,158 L453,162 L461,170 L464,178 L463,179 L411,179 L410,178 Z M 965,92 L933,92 L933,107 L932,108 L932,112 L933,113 L933,138 L931,143 L925,138 L912,132 L908,132 L907,131 L890,131 L872,137 L860,146 L852,156 L847,166 L844,175 L844,180 L843,181 L843,202 L844,203 L844,207 L847,216 L855,230 L865,240 L877,247 L883,249 L886,249 L887,250 L902,251 L903,250 L909,250 L918,247 L925,243 L931,237 L933,238 L933,248 L965,248 Z M 896,161 L907,160 L908,161 L915,162 L921,165 L928,172 L933,182 L934,194 L933,195 L932,202 L929,208 L921,216 L912,220 L906,220 L903,221 L902,220 L897,220 L888,216 L879,207 L875,198 L875,184 L879,174 L885,167 Z M 306,89 L299,84 L283,76 L271,72 L268,72 L267,71 L263,71 L257,69 L251,69 L250,68 L239,68 L238,67 L213,68 L212,69 L205,69 L204,70 L199,70 L198,71 L194,71 L193,72 L186,73 L182,75 L179,75 L170,78 L160,83 L158,83 L139,93 L124,103 L113,112 L97,128 L89,138 L81,150 L72,169 L69,178 L69,181 L68,182 L67,193 L66,194 L66,210 L67,211 L67,218 L68,219 L68,222 L69,223 L69,226 L71,232 L72,232 L73,227 L81,213 L100,193 L120,180 L135,173 L142,171 L145,163 L153,151 L166,138 L174,132 L189,124 L204,119 L208,119 L209,118 L218,118 L219,117 L232,118 L233,119 L241,120 L252,125 L258,129 L263,134 L265,138 L258,142 L256,142 L251,145 L249,145 L236,151 L220,156 L217,158 L201,163 L198,165 L187,168 L184,170 L171,174 L168,176 L156,180 L151,183 L149,183 L144,186 L142,186 L123,196 L110,205 L104,210 L95,220 L91,226 L86,238 L86,251 L87,252 L87,255 L95,269 L106,280 L110,282 L116,287 L127,293 L129,293 L139,298 L148,301 L155,302 L156,303 L160,303 L166,305 L172,305 L173,306 L182,306 L183,307 L209,307 L210,306 L218,306 L219,305 L225,305 L226,304 L235,303 L236,302 L247,300 L259,296 L262,294 L267,293 L284,285 L286,283 L298,277 L318,262 L334,246 L343,234 L352,218 L283,218 L275,230 L266,239 L255,247 L238,255 L235,255 L230,257 L226,257 L225,258 L217,258 L216,259 L196,257 L180,251 L168,243 L161,236 L154,225 L155,222 L165,217 L170,216 L173,214 L178,213 L189,208 L204,203 L207,203 L249,189 L252,187 L266,183 L269,181 L284,176 L289,173 L295,171 L309,162 L319,152 L325,142 L326,136 L327,135 L327,121 L326,120 L325,113 L321,105 Z M 254,31 L231,31 L230,32 L219,32 L218,33 L210,33 L209,34 L204,34 L203,35 L198,35 L197,36 L188,37 L187,38 L172,41 L165,44 L162,44 L147,49 L144,51 L139,52 L129,57 L127,57 L99,71 L75,86 L56,101 L30,128 L17,147 L7,168 L4,177 L3,184 L2,185 L2,190 L1,191 L1,198 L0,199 L0,215 L1,216 L1,222 L2,223 L2,227 L3,228 L5,238 L15,259 L30,278 L42,289 L64,304 L84,314 L86,314 L94,318 L109,323 L112,323 L120,326 L139,329 L140,330 L146,330 L147,331 L185,333 L186,332 L200,332 L201,331 L208,331 L209,330 L215,330 L216,329 L225,328 L226,327 L237,325 L241,323 L244,323 L247,321 L258,318 L285,305 L302,294 L312,286 L302,293 L280,304 L278,304 L275,306 L270,307 L267,309 L255,313 L252,313 L240,317 L236,317 L235,318 L231,318 L225,320 L219,320 L218,321 L209,321 L208,322 L173,322 L172,321 L165,321 L164,320 L153,319 L152,318 L137,315 L125,311 L122,309 L120,309 L97,297 L78,283 L65,270 L52,252 L46,240 L41,225 L41,221 L39,215 L39,207 L38,206 L38,193 L39,192 L40,177 L41,176 L42,169 L46,157 L55,138 L59,133 L64,124 L72,114 L95,91 L112,78 L126,69 L155,54 L157,54 L172,47 L190,41 L197,40 L201,38 L214,36 L215,35 L219,35 L220,34 L232,33 L233,32 L241,32 L242,31 Z"
				/>
				<path
					style={{ fill: "var(--erander-action)" }}
					fillRule="evenodd"
					d="M 306,0 L296,4 L285,14 L280,25 L279,39 L284,52 L287,56 L295,63 L307,68 L320,68 L331,64 L342,54 L348,42 L348,26 L346,20 L342,13 L332,4 L322,0 Z"
				/>
			</svg>
		</Link>
	);
}

export function Banner({ tone = "danger", children }) {
	const isSuccess = tone === "success";
	const Icon = isSuccess ? CircleCheck : CircleAlert;

	return (
		<div
			role={isSuccess ? "status" : "alert"}
			className={`mb-5 flex items-start gap-3 rounded-2xl border p-3.5 text-sm leading-6 ${
				isSuccess
					? "border-transparent bg-[var(--erander-success-soft)] text-[color:var(--erander-success-dark)]"
					: "border-[var(--erander-danger-border)] bg-[var(--erander-danger-soft)] text-[color:var(--erander-danger-text)]"
			}`}
		>
			<Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
			<span>{children}</span>
		</div>
	);
}

export function AuthInput({
	label,
	name,
	type = "text",
	placeholder,
	icon: Icon,
	autoComplete,
	value,
	onChange,
	hint,
	suffix,
	children,
	required = true,
	...inputProps
}) {
	return (
		<div>
			<label htmlFor={name} className={`mb-2 block text-sm font-bold ${text}`}>
				{label}
			</label>

			<div className="relative">
				<Icon
					size={18}
					aria-hidden="true"
					className={`pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 ${subtle}`}
				/>

				<input
					id={name}
					name={name}
					type={type}
					placeholder={placeholder}
					autoComplete={autoComplete}
					value={value}
					onChange={onChange}
					required={required}
					aria-describedby={hint ? `${name}-hint` : undefined}
					className="input-pill"
					{...inputProps}
				/>

				{suffix}
			</div>

			{children}

			{hint ? (
				<p id={`${name}-hint`} className={`mt-1.5 pl-1 text-xs leading-5 ${muted}`}>
					{hint}
				</p>
			) : null}
		</div>
	);
}

/* Four-segment strength meter: length, mixed case, digits, symbols. */
function PasswordStrength({ value }) {
	if (!value) return null;

	const score =
		(value.length >= 8 ? 1 : 0) +
		(/[a-z]/.test(value) && /[A-Z]/.test(value) ? 1 : 0) +
		(/\d/.test(value) ? 1 : 0) +
		(/[^A-Za-z0-9]/.test(value) ? 1 : 0);

	const levels = [
		{ label: "Too short", color: "var(--erander-danger-text)" },
		{ label: "Weak", color: "var(--erander-danger-text)" },
		{ label: "Fair", color: "var(--erander-warning-text)" },
		{ label: "Good", color: "var(--erander-action)" },
		{ label: "Strong", color: "var(--erander-action)" },
	];
	const level = levels[value.length < 8 ? 0 : score];
	const filled = value.length < 8 ? 1 : score;

	return (
		<div className="mt-2.5 flex items-center gap-3" aria-live="polite">
			<div className="flex flex-1 gap-1" aria-hidden="true">
				{[1, 2, 3, 4].map((n) => (
					<span
						key={n}
						className="h-1 flex-1 rounded-full transition-colors duration-200"
						style={{ backgroundColor: n <= filled ? level.color : "var(--erander-border)" }}
					/>
				))}
			</div>
			<span className={`w-14 text-right text-xs font-bold ${muted}`}>{level.label}</span>
		</div>
	);
}

export function PasswordInput({
	label = "Password",
	name = "password",
	placeholder = "Enter your password",
	value,
	onChange,
	autoComplete = "current-password",
	hint,
	meter = false,
}) {
	const [visible, setVisible] = useState(false);

	return (
		<AuthInput
			label={label}
			name={name}
			type={visible ? "text" : "password"}
			placeholder={placeholder}
			icon={LockKeyhole}
			autoComplete={autoComplete}
			value={value}
			onChange={onChange}
			hint={hint}
			suffix={
				<button
					type="button"
					onClick={() => setVisible((current) => !current)}
					aria-label={visible ? "Hide password" : "Show password"}
					aria-pressed={visible}
					className={`absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full transition hover:bg-[var(--erander-border-soft)] ${muted}`}
				>
					{visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
				</button>
			}
		>
			{meter ? <PasswordStrength value={value} /> : null}
		</AuthInput>
	);
}


export function PrimaryButton({ children, loading = false, type = "submit" }) {
	return (
		<button
			type={type}
			disabled={loading}
			aria-busy={loading}
			className="btn-green group min-h-[52px] w-full"
		>
			{loading ? (
				<>
					<LoaderCircle
						size={18}
						className="animate-spin motion-reduce:animate-none"
						aria-hidden="true"
					/>
					Please wait...
				</>
			) : (
				<>
					{children}
					<ArrowRight
						size={17}
						aria-hidden="true"
						className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
					/>
				</>
			)}
		</button>
	);
}

/* -------------------------------------------------------------------------- */
/*                         BRAND PANEL: THE ERRAND ROUTE                      */
/* -------------------------------------------------------------------------- */

const ROUTE_PATH =
	"M 70 285 C 150 285, 170 200, 240 200 C 320 200, 320 120, 410 85";

const SCENE_CARD = {
	login: { title: "3 offers received", body: "Groceries from Mile 12" },
	business: { title: "Spend approved", body: "Within this month's budget" },
	register: { title: "Offer accepted", body: "Funded and on its way" },
	businessRegister: { title: "Workspace ready", body: "Invite your team next" },
};

function ScenePin({ className = "", style, children }) {
	return (
		<span
			style={style}
			className={`absolute whitespace-nowrap rounded-full border border-[color:color-mix(in_srgb,var(--erander-white)_15%,transparent)] bg-surface-white/[0.08] px-3 py-1.5 text-xs font-bold text-content-inverse backdrop-blur-sm ${className}`}
		>
			{children}
		</span>
	);
}

/*
 * A pickup, a stop and a drop-off joined by a route that draws itself in once,
 * with a courier dot travelling it. Over it floats a miniature status card.
 * Purely decorative; the sample content is illustrative.
 */
function RouteScene({ variant }) {
	const reduceMotion = useReducedMotion();
	const card = SCENE_CARD[variant] || SCENE_CARD.login;

	return (
		<div
			aria-hidden="true"
			className="relative mx-auto aspect-[4/3] w-full max-w-[460px]"
		>
			<svg
				viewBox="0 0 480 360"
				className="absolute inset-0 h-full w-full overflow-visible"
			>
				<path
					d={ROUTE_PATH}
					fill="none"
					stroke="color-mix(in srgb, var(--erander-text-inverse) 22%, transparent)"
					strokeWidth="2"
					strokeDasharray="2 9"
					strokeLinecap="round"
				/>

				<motion.path
					id="erander-route"
					d={ROUTE_PATH}
					fill="none"
					stroke="var(--erander-action)"
					strokeWidth="3"
					strokeLinecap="round"
					initial={reduceMotion ? false : { pathLength: 0 }}
					animate={{ pathLength: 1 }}
					transition={{ duration: 1.4, delay: 0.2, ease: "easeInOut" }}
				/>

				{/* Pickup */}
				<circle cx="70" cy="285" r="11" fill="none" stroke="color-mix(in srgb, var(--erander-text-inverse) 35%, transparent)" />
				<circle cx="70" cy="285" r="5" fill="var(--erander-white)" />

				{/* Stop */}
				<circle cx="240" cy="200" r="11" fill="none" stroke="var(--erander-action)" strokeOpacity="0.5" />
				<circle cx="240" cy="200" r="5" fill="var(--erander-action)" />

				{/* Drop-off */}
				{!reduceMotion ? (
					<circle cx="410" cy="85" r="6" fill="none" stroke="var(--erander-action)">
						<animate attributeName="r" values="7;20" dur="2.4s" repeatCount="indefinite" />
						<animate attributeName="opacity" values="0.8;0" dur="2.4s" repeatCount="indefinite" />
					</circle>
				) : null}
				<circle cx="410" cy="85" r="7" fill="var(--erander-action)" />

				{!reduceMotion ? (
					<circle r="5" fill="var(--erander-action)" stroke="var(--erander-brand)" strokeWidth="2">
						<animateMotion dur="9s" repeatCount="indefinite" begin="0s">
							<mpath href="#erander-route" />
						</animateMotion>
					</circle>
				) : null}
			</svg>

			<ScenePin className="-translate-x-3 translate-y-4" style={{ left: "14.6%", top: "79.2%" }}>
				Pick up · Mile 12 Market
			</ScenePin>

			<ScenePin className="-translate-x-1/2 translate-y-4" style={{ left: "50%", top: "55.6%" }}>
				Stop · Ikeja City Mall
			</ScenePin>

			<ScenePin
				className="-translate-x-[85%] -translate-y-[calc(100%+14px)]"
				style={{ left: "85.4%", top: "23.6%" }}
			>
				Drop off · Lekki Phase 1
			</ScenePin>

			<div className="absolute left-0 top-[4%] w-52 rounded-2xl bg-surface-white p-3.5 shadow-[var(--shadow-erander-pop)]">
				<div className="flex items-center gap-2">
					<span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--erander-action)" }} />
					<p className={`text-sm font-extrabold ${text}`}>{card.title}</p>
				</div>
				<p className={`mt-1 text-xs ${muted}`}>{card.body}</p>
			</div>
		</div>
	);
}

/* -------------------------------------------------------------------------- */
/*                                   LAYOUT                                   */
/* -------------------------------------------------------------------------- */

const PANEL_COPY = {
	login: {
		eyebrow: "Personal",
		headline: "Your errands are right where you left them.",
		body: "Check new offers, follow progress and pick up the next one.",
	},
	business: {
		eyebrow: "Business",
		headline: "Run your team's errands from one workspace.",
		body: "Budgets, approvals and staff access, with every spend accounted for.",
	},
	businessRegister: {
		eyebrow: "Business",
		headline: "Give your whole team one place to get errands done.",
		body: "Set budgets, approve spend and invite staff. Verification is required before business errands go live.",
	},
	register: {
		eyebrow: "Join ERANDER",
		headline: "Get things done, or get paid to do them.",
		body: "Post what you need or take on errands. One account can do both.",
	},
};

export function AuthLayout({ variant = "login", wide = false, children }) {
	const reduceMotion = useReducedMotion();
	const copy = PANEL_COPY[variant] || PANEL_COPY.login;

	return (
		<main className={`min-h-screen bg-[var(--erander-surface)] ${text}`}>
			<div className="grid min-h-screen lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
				{/* Brand panel */}
				<aside className="relative hidden overflow-hidden bg-[var(--erander-brand)] text-content-inverse lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-between lg:p-12 xl:p-14">
					{/* Faint street grid, fading out from the lower right */}
					<div
						aria-hidden="true"
						className="pointer-events-none absolute inset-0 opacity-60"
						style={{
							backgroundImage:
								"linear-gradient(var(--erander-brand-soft) 1px, transparent 1px), linear-gradient(90deg, var(--erander-brand-soft) 1px, transparent 1px)",
							backgroundSize: "44px 44px",
							maskImage:
								"radial-gradient(ellipse at 70% 85%, var(--erander-shadow-ink) 0%, transparent 72%)",
							WebkitMaskImage:
								"radial-gradient(ellipse at 70% 85%, var(--erander-shadow-ink) 0%, transparent 72%)",
						}}
					/>

					<div className="relative z-10">
						<BrandLogo className="text-content-inverse" />
					</div>

					<motion.div
						key={variant}
						initial={reduceMotion ? false : { opacity: 0, y: 14 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: 0.4 }}
						className="relative z-10 max-w-lg"
					>
						<p className="inline-flex rounded-full bg-[var(--erander-action)] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[color:var(--erander-brand)]">
							{copy.eyebrow}
						</p>
						<p className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight xl:text-[3.25rem]">
							{copy.headline}
						</p>
						<p className="mt-5 max-w-md text-base leading-7 text-[color:color-mix(in_srgb,var(--erander-text-inverse)_70%,transparent)]">
							{copy.body}
						</p>
					</motion.div>

					<div className="relative z-10 hidden [@media(min-height:720px)]:block">
						<RouteScene variant={variant} />
					</div>

					<p className="relative z-10 text-xs text-[color:color-mix(in_srgb,var(--erander-text-inverse)_55%,transparent)]">
						© {new Date().getFullYear()} ERANDER. Get things done.
					</p>
				</aside>

				{/* Form panel */}
				<section className="flex min-h-screen flex-col">
					<div className="flex items-center justify-between px-5 py-5 sm:px-8 lg:justify-end lg:px-12">
						<div className="lg:hidden">
							<BrandLogo />
						</div>

						<BackButton to="/" />
					</div>

					<div className="flex flex-1 items-center justify-center px-5 pb-10 pt-2 sm:px-8 lg:px-12">
						<motion.div
							initial={reduceMotion ? false : { opacity: 0, y: 12 }}
							animate={{ opacity: 1, y: 0 }}
							transition={{ duration: 0.35 }}
							className={`erander-card w-full p-6 hover:[box-shadow:var(--shadow-erander-card)] sm:p-8 ${
								wide ? "max-w-[540px]" : "max-w-[460px]"
							}`}
						>
							{children}
						</motion.div>
					</div>

					<p className={`px-5 pb-6 text-center text-xs leading-5 sm:px-8 ${muted}`}>
						By continuing, you agree to ERANDER’s{" "}
						<Link to="/terms" className={linkClass}>
							Terms
						</Link>{" "}
						and{" "}
						<Link to="/privacy" className={linkClass}>
							Privacy Policy
						</Link>
						.
					</p>
				</section>
			</div>
		</main>
	);
}

/* -------------------------------------------------------------------------- */
/*                                 LOGIN PAGE                                 */
/* -------------------------------------------------------------------------- */

const ACCOUNTS = [
	{ value: "personal", label: "Personal", icon: UserRound },
	{ value: "business", label: "Business", icon: Building2 },
];

function AccountSwitch({ value, onChange }) {
	const reduceMotion = useReducedMotion();

	return (
		<div
			role="radiogroup"
			aria-label="Account type"
			className="mb-7 grid grid-cols-2 rounded-full bg-[var(--erander-surface-muted)] p-1"
		>
			{ACCOUNTS.map((account) => {
				const active = value === account.value;
				const Icon = account.icon;

				return (
					<button
						key={account.value}
						type="button"
						role="radio"
						aria-checked={active}
						onClick={() => onChange(account.value)}
						className={`relative flex min-h-[44px] items-center justify-center gap-2 rounded-full text-sm font-extrabold transition-colors focus:outline-none focus-visible:[box-shadow:var(--ring-action)] ${
							active ? text : muted
						}`}
					>
						{active ? (
							<motion.span
								layoutId="account-switch-pill"
								transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 38 }}
								className="absolute inset-0 rounded-full bg-surface-white shadow-[var(--shadow-erander-card)]"
							/>
						) : null}
						<span className="relative z-10 inline-flex items-center gap-2">
							<Icon size={16} aria-hidden="true" />
							{account.label}
						</span>
					</button>
				);
			})}
		</div>
	);
}

/* Shown only when one business login belongs to several businesses. */
function BusinessPicker({ businesses, value, onChange }) {
	return (
		<fieldset>
			<legend className={`mb-2 text-sm font-bold ${text}`}>Choose a business</legend>
			<div role="radiogroup" className="space-y-2">
				{businesses.map((item) => {
					const selected = value === item.business_id;
					return (
						<button
							key={item.business_id}
							type="button"
							role="radio"
							aria-checked={selected}
							onClick={() => onChange(item.business_id)}
							className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition focus:outline-none focus-visible:[box-shadow:var(--ring-action)] ${
								selected
									? "border-[var(--erander-action)] bg-[var(--erander-action-soft)]"
									: "border-[var(--erander-border)] bg-surface-white hover:border-[var(--erander-border-strong)]"
							}`}
						>
							<span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--erander-surface-muted)] text-[color:var(--erander-brand)]">
								<Building2 size={18} aria-hidden="true" />
							</span>
							<span className="min-w-0 flex-1">
								<span className={`block truncate text-sm font-extrabold ${text}`}>{item.name}</span>
								<span className={`block text-xs capitalize ${muted}`}>
									{String(item.membership_role || "member").replace(/_/g, " ")}
								</span>
							</span>
							{selected ? (
								<span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--erander-brand)] text-[color:var(--erander-action)]">
									<Check size={14} strokeWidth={3} aria-hidden="true" />
								</span>
							) : null}
						</button>
					);
				})}
			</div>
		</fieldset>
	);
}

export function LoginPage({ initialAccount }) {
	const { signIn } = useAuth();
	const { signIn: signInBusiness, businesses } = useBusinessAuth();
	const navigate = useNavigate();
	const location = useLocation();
	const [searchParams, setSearchParams] = useSearchParams();

	const [account, setAccount] = useState(
		initialAccount || (searchParams.get("account") === "business" ? "business" : "personal")
	);
	const isBusiness = account === "business";

	const [form, updateField, setForm] = useFields({
		email: "",
		password: "",
		remember: true,
	});
	const [businessId, setBusinessId] = useState("");
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState("");
	const registrationMessage = location.state?.registrationMessage || "";

	function switchAccount(next) {
		if (next === account) return;
		setAccount(next);
		setError("");
		setBusinessId("");
		const params = new URLSearchParams(searchParams);
		if (next === "business") params.set("account", "business");
		else params.delete("account");
		setSearchParams(params, { replace: true, state: location.state });
	}

	async function handleSubmit(event) {
		event.preventDefault();
		setError("");
		if (loading) return;
		setLoading(true);

		try {
			if (isBusiness) {
				await signInBusiness({
					email: form.email.trim(),
					password: form.password,
					remember: form.remember,
					...(businessId ? { business_id: businessId } : {}),
				});

				toast.success("Business sign-in successful.");
				const from = location.state?.from;
				navigate(
					from ? `${from.pathname || "/business"}${from.search || ""}${from.hash || ""}` : "/business",
					{ replace: true }
				);
			} else {
				await signIn({
					email: form.email.trim(),
					password: form.password,
					remember: form.remember,
				});

				toast.success("Welcome back to ERANDER!");
				const from = location.state?.from;
				const destination = from ? `${from.pathname || "/dashboard"}${from.search || ""}${from.hash || ""}` : "/dashboard";
				navigate(destination, { replace: true });
			}
		} catch (err) {
			const message =
				err.message ||
				(isBusiness ? "Unable to sign in to the business portal." : "Unable to sign in. Please try again.");
			setError(message);
			toast.error(message);
		} finally {
			setLoading(false);
		}
	}

	const needsBusinessChoice = isBusiness && businesses.length > 1;

	return (
		<AuthLayout variant={isBusiness ? "business" : "login"}>
			<AccountSwitch value={account} onChange={switchAccount} />

			<h1 className={`text-3xl font-extrabold tracking-tight ${text}`}>
				{isBusiness ? "Business sign in" : "Sign in"}
			</h1>
			<p className={`mb-7 mt-2 text-sm leading-6 ${muted}`}>
				{isBusiness
					? "Access your organisation's ERANDER workspace."
					: "Welcome back. Enter your details to continue."}
			</p>

			{registrationMessage && isBusiness ? <Banner tone="success">{registrationMessage}</Banner> : null}
			{error ? <Banner>{error}</Banner> : null}

			<form onSubmit={handleSubmit} className="space-y-5">
				<AuthInput
					label={isBusiness ? "Business account email" : "Email address"}
					name="email"
					type="email"
					placeholder={isBusiness ? "name@business.com" : "you@example.com"}
					icon={Mail}
					autoComplete="email"
					value={form.email}
					onChange={updateField}
				/>

				<div>
					<PasswordInput value={form.password} onChange={updateField} />

					<div className="mt-3 flex items-center justify-between gap-3">
				
						
						<CheckRow
	checked={form.remember}
	onChange={(checked) =>
		setForm((current) => ({
			...current,
			remember: checked,
		}))
	}
	className="text-sm"
>
	<span className={muted}>Remember me</span>
</CheckRow>

						<Link to="/forgot-password" className={`text-sm ${linkClass}`}>
							Forgot password?
						</Link>
					</div>
				</div>

				{needsBusinessChoice ? (
					<BusinessPicker businesses={businesses} value={businessId} onChange={setBusinessId} />
				) : null}

				<div className="pt-1">
					<PrimaryButton loading={loading}>
						{isBusiness ? "Sign in to business" : "Sign in"}
					</PrimaryButton>
				</div>
			</form>

			<div className="my-7 flex items-center gap-4">
				<div className="h-px flex-1 bg-[var(--erander-border)]" />
				<span className={`text-xs font-semibold ${muted}`}>
					{isBusiness ? "No business account?" : "New to ERANDER?"}
				</span>
				<div className="h-px flex-1 bg-[var(--erander-border)]" />
			</div>

			<Link
				to={isBusiness ? "/business/register" : "/register"}
				className="btn-secondary min-h-[52px] w-full"
			>
				{isBusiness ? "Register your business" : "Create an account"}
			</Link>

		</AuthLayout>
	);
}

/** /business/login — the same screen, opened on the Business tab. */
export function BusinessLoginPage() {
	return <LoginPage initialAccount="business" />;
}

/* -------------------------------------------------------------------------- */
/*                               REGISTER PAGE                                */
/* -------------------------------------------------------------------------- */

const STEP_LABELS = ["Account type", "Your details"];

export function StepBar({ step, labels = STEP_LABELS }) {
	return (
		<div className="mb-6">
			<div className="flex gap-1.5" aria-hidden="true">
				{labels.map((label, index) => (
					<span
						key={label}
						className="h-1.5 flex-1 rounded-full transition-colors duration-300"
						style={{
							backgroundColor:
								index + 1 <= step ? "var(--erander-action)" : "var(--erander-border)",
						}}
					/>
				))}
			</div>
			<p className={`mt-2 text-xs font-bold ${muted}`}>
				Step {step} of {labels.length} · {labels[step - 1]}
			</p>
		</div>
	);
}

/* One account type as a full-width row: icon, copy and a radio mark. */
function RoleRow({ role, selected, onChange }) {
	const Icon = role.icon;

	return (
		<label
			className={`relative flex cursor-pointer items-center gap-4 rounded-2xl border p-4 transition focus-within:[box-shadow:var(--ring-action)] ${
				selected
					? "border-[var(--erander-action)] bg-[var(--erander-action-soft)]"
					: "border-[var(--erander-border)] bg-surface-white hover:border-[var(--erander-border-strong)]"
			}`}
		>
			<input
				type="radio"
				name="role"
				value={role.value}
				checked={selected}
				onChange={onChange}
				className="sr-only"
			/>

			<span
				className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[color:var(--erander-brand)] ${
					selected ? "bg-surface-white" : "bg-[var(--erander-surface-muted)]"
				}`}
			>
				<Icon size={20} aria-hidden="true" />
			</span>

			<span className="min-w-0 flex-1">
				<span className={`block text-sm font-extrabold ${text}`}>{role.title}</span>
				<span className={`mt-0.5 block text-xs leading-5 ${muted}`}>{role.description}</span>
			</span>

			<span
				aria-hidden="true"
				className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
					selected
						? "border-[var(--erander-brand)] bg-[var(--erander-brand)] text-[color:var(--erander-action)]"
						: "border-[var(--erander-border-strong)] text-transparent"
				}`}
			>
				<Check size={13} strokeWidth={3} />
			</span>
		</label>
	);
}

export function RegisterPage() {
	const reduceMotion = useReducedMotion();
	const [form, updateField, setForm] = useFields({
		firstName: "",
		lastName: "",
		email: "",
		phone: "",
		password: "",
		role: "customer",
		acceptTerms: false,
	});

	const [step, setStep] = useState(1);
	const [registered, setRegistered] = useState(null);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState("");

	// Move focus to the new heading when the step or result changes.
	const headingRef = useRef(null);
	const firstRender = useRef(true);

	useEffect(() => {
		if (firstRender.current) {
			firstRender.current = false;
			return;
		}
		headingRef.current?.focus();
	}, [step, registered]);

	const selectedRole = ROLES.find((role) => role.value === form.role);

	function handleContinue(event) {
		event.preventDefault();
		setStep(2);
	}

	async function handleSubmit(event) {
		event.preventDefault();
		setError("");

		if (!form.acceptTerms) {
			const message = "Please agree to the Terms and Privacy Policy to continue.";
			setError(message);
			toast.error(message);
			return;
		}

		if (loading) return;
		setLoading(true);

		try {
			const result = await apiRequest("/auth/register", {
				method: "POST",
				body: {
					first_name: form.firstName.trim(),
					last_name: form.lastName.trim(),
					email: form.email.trim(),
					phone: form.phone.trim(),
					password: form.password,
					role: form.role,
				},
			});

			const message =
				result?.message || "Registration successful. Please check your email.";

			toast.success(message);
			setRegistered({ message, email: form.email.trim() });
		} catch (err) {
			const message = err.message || "Registration failed. Please try again.";
			setError(message);
			toast.error(message);
		} finally {
			setLoading(false);
		}
	}

	const slide = reduceMotion
		? {}
		: {
				initial: { opacity: 0, x: 16 },
				animate: { opacity: 1, x: 0 },
				exit: { opacity: 0, x: -16 },
				transition: { duration: 0.2 },
			};

	const headingClass = `text-3xl font-extrabold tracking-tight outline-none ${text}`;

	/* Success */
	if (registered) {
		return (
			<AuthLayout variant="register">
				<span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--erander-action-soft)] text-[color:var(--erander-brand)]">
					<Mail size={26} aria-hidden="true" />
				</span>

				<h1 ref={headingRef} tabIndex={-1} className={`mt-6 ${headingClass}`}>
					Check your email
				</h1>

				<p className={`mt-3 text-sm leading-6 ${muted}`}>{registered.message}</p>

				{registered.email ? (
					<p
						className={`mt-4 break-all rounded-2xl bg-[var(--erander-surface-muted)] px-4 py-3 text-sm font-bold ${text}`}
					>
						{registered.email}
					</p>
				) : null}

				<div className="mt-7 space-y-3">
					<Link to="/login" className="btn-green min-h-[52px] w-full">
						Go to sign in
						<ArrowRight size={17} aria-hidden="true" />
					</Link>

					<button
						type="button"
						onClick={() => {
							setRegistered(null);
							setStep(2);
						}}
						className="btn-secondary min-h-[52px] w-full"
					>
						Use a different email
					</button>
				</div>
			</AuthLayout>
		);
	}

	return (
		<AuthLayout variant="register" wide>
			<StepBar step={step} />

			<h1 ref={headingRef} tabIndex={-1} className={headingClass}>
				{step === 1 ? "How will you use ERANDER?" : "Create your account"}
			</h1>

			<AnimatePresence mode="wait" initial={false}>
				{step === 1 ? (
					<motion.form key="role" {...slide} onSubmit={handleContinue} className="mt-2">
						<p className={`mb-6 text-sm leading-6 ${muted}`}>
							Choose what fits today. You can change it later in your profile.
						</p>

						<fieldset>
							<legend className="sr-only">Account type</legend>

							<div className="space-y-3">
								{ROLES.map((role) => (
									<RoleRow
										key={role.value}
										role={role}
										selected={form.role === role.value}
										onChange={updateField}
									/>
								))}
							</div>
						</fieldset>

						<div className="my-6 flex items-center gap-4">
							<div className="h-px flex-1 bg-[var(--erander-border)]" />
							<span className={`text-xs font-semibold ${muted}`}>Or</span>
							<div className="h-px flex-1 bg-[var(--erander-border)]" />
						</div>

						<Link
							to="/business/register"
							className="group flex items-center gap-4 rounded-2xl border border-dashed border-[var(--erander-border-strong)] bg-surface-white p-4 transition hover:border-[var(--erander-action)] hover:bg-[var(--erander-action-soft)]"
						>
							<span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--erander-surface-muted)] text-[color:var(--erander-brand)] transition group-hover:bg-surface-white">
								<Building2 size={20} aria-hidden="true" />
							</span>
							<span className="min-w-0 flex-1">
								<span className={`block text-sm font-extrabold ${text}`}>Register a business</span>
								<span className={`mt-0.5 block text-xs leading-5 ${muted}`}>
									A separate business identity with its own owner account.
								</span>
							</span>
							<ArrowUpRight size={18} className={muted} aria-hidden="true" />
						</Link>

						<div className="mt-6">
							<PrimaryButton>Continue</PrimaryButton>
						</div>
					</motion.form>
				) : (
					<motion.form key="details" {...slide} onSubmit={handleSubmit} className="mt-2">
						<div className="mb-6 flex items-center justify-between gap-3 rounded-2xl bg-[var(--erander-surface-muted)] px-4 py-3">
							<p className={`text-sm ${muted}`}>
								Signing up as <strong className={text}>{selectedRole?.title}</strong>
							</p>
							<button
								type="button"
								onClick={() => setStep(1)}
								className={`text-sm ${linkClass}`}
							>
								Change
							</button>
						</div>

						{error ? <Banner>{error}</Banner> : null}

						<div className="space-y-4">
							<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
								<AuthInput
									label="First name"
									name="firstName"
									placeholder="First name"
									icon={UserRound}
									autoComplete="given-name"
									value={form.firstName}
									onChange={updateField}
								/>
								<AuthInput
									label="Last name"
									name="lastName"
									placeholder="Last name"
									icon={UserRound}
									autoComplete="family-name"
									value={form.lastName}
									onChange={updateField}
								/>
							</div>

							<AuthInput
								label="Email address"
								name="email"
								type="email"
								placeholder="you@example.com"
								icon={Mail}
								autoComplete="email"
								value={form.email}
								onChange={updateField}
							/>

							<AuthInput
								label="Phone number"
								name="phone"
								type="tel"
								placeholder="e.g. 080 1234 5678"
								icon={Phone}
								autoComplete="tel"
								value={form.phone}
								onChange={updateField}
							/>

							<PasswordInput
								label="Create password"
								name="password"
								placeholder="Create a password"
								autoComplete="new-password"
								value={form.password}
								onChange={updateField}
								hint="Use 8+ characters. Pick one you don’t use on other sites."
								meter
							/>

							<label className="flex cursor-pointer items-start gap-3 pt-1">
							<CheckRow
	checked={form.acceptTerms}
	onChange={(checked) =>
		setForm((current) => ({
			...current,
			acceptTerms: checked,
		}))
	}
	className="pt-1"
>
	<span className={`text-xs leading-5 ${muted}`}>
		I agree to the{" "}
		<Link to="/terms" className={linkClass}>
			Terms of Service
		</Link>{" "}
		and{" "}
		<Link to="/privacy" className={linkClass}>
			Privacy Policy
		</Link>
		.
	</span>
</CheckRow>
							</label>
						</div>

						<div className="mt-6">
							<PrimaryButton loading={loading}>Create account</PrimaryButton>
						</div>
					</motion.form>
				)}
			</AnimatePresence>

			<p className={`mt-6 text-center text-sm ${muted}`}>
				Already have an account?{" "}
				<Link to="/login" className={linkClass}>
					Sign in
				</Link>
			</p>
		</AuthLayout>
	);
}
