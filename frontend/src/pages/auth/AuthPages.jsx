import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import {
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
	UserRound,
} from "lucide-react";
import { EranderLogoHorizontal } from "/public/icons/EranderIcon";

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
			<EranderLogoHorizontal
				size={36}
				color="currentColor"
				dotColor="var(--erander-action)"
				title="ERANDER"
			/>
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
								"radial-gradient(ellipse at 70% 85%, #000 0%, transparent 72%)",
							WebkitMaskImage:
								"radial-gradient(ellipse at 70% 85%, #000 0%, transparent 72%)",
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
