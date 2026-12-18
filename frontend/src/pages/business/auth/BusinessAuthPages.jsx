
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import {
	ArrowLeft,
	Building2,
	FileText,
	Globe,
	Mail,
	Phone,
	ShieldCheck,
	UserRound,
} from "lucide-react";

import {
	AuthInput,
	AuthLayout,
	Banner,
	PasswordInput,
	PrimaryButton,
	StepBar,
	linkClass,
	muted,
	text,
} from "@/pages/auth/AuthPages";
import CurrencySelect from "@/components/CurrencySelect";
import { useBusinessAuth } from "@/contexts/BusinessAuthContext";
import { registerBusiness } from "@/services/business/businessAuthApi";

/*
 * Business sign in now lives on the shared auth screen (the Business tab of
 * /login), so /business/login keeps working with no route change.
 */
export { BusinessLoginPage } from "@/pages/auth/AuthPages";

const STEPS = ["Your business", "Business owner"];

export function BusinessRegisterPage() {
	const navigate = useNavigate();
	const reduceMotion = useReducedMotion();
	const { refreshBusiness } = useBusinessAuth();

	const [step, setStep] = useState(1);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState("");

	const [form, setForm] = useState({
		name: "",
		legal_name: "",
		email: "",
		phone: "",
		website: "",
		currency_code: "USD",
		first_name: "",
		last_name: "",
		owner_email: "",
		owner_phone: "",
		password: "",
	});

	// Move focus to the heading when the step changes.
	const headingRef = useRef(null);
	const firstRender = useRef(true);

	useEffect(() => {
		if (firstRender.current) {
			firstRender.current = false;
			return;
		}

		headingRef.current?.focus();
	}, [step]);

	function update(event) {
		const { name, value } = event.target;

		setForm((current) => ({
			...current,
			[name]: value,
		}));
	}

	function handleContinue(event) {
		event.preventDefault();
		setStep(2);
	}

	async function submit(event) {
		event.preventDefault();

		if (loading) return;

		setLoading(true);
		setError("");

		try {
			const result = await registerBusiness({
				business: {
					name: form.name.trim(),
					legal_name: form.legal_name.trim() || undefined,
					email: form.email.trim() || undefined,
					phone: form.phone.trim() || undefined,
					website: form.website.trim() || undefined,
					currency_code: form.currency_code,
				},
				owner: {
					first_name: form.first_name.trim(),
					last_name: form.last_name.trim(),
					email: form.owner_email.trim(),
					phone: form.owner_phone.trim(),
					password: form.password,
				},
			});

			const successMessage =
				result.message || "Business registration received.";

			toast.success(successMessage);

			if (result?.data?.confirmationRequired) {
				navigate("/business/login", {
					replace: true,
					state: { registrationMessage: successMessage },
				});
			} else {
				await refreshBusiness();
				navigate("/business", { replace: true });
			}
		} catch (err) {
			const message =
				err.message || "Business registration failed.";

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

	const field = (name) => ({
		name,
		value: form[name],
		onChange: update,
	});

	return (
		<AuthLayout variant="businessRegister" wide>
			<StepBar step={step} labels={STEPS} />

			<h1
				ref={headingRef}
				tabIndex={-1}
				className={`text-3xl font-extrabold tracking-tight outline-none ${text}`}
			>
				{step === 1
					? "Register your business"
					: "Who owns the account?"}
			</h1>

			<AnimatePresence mode="wait" initial={false}>
				{step === 1 ? (
					<motion.form
						key="business"
						{...slide}
						onSubmit={handleContinue}
						className="mt-2"
					>
						<p className={`mb-6 text-sm leading-6 ${muted}`}>
							Create a business profile. Business verification is
							required before you can create business errands.
						</p>

						<div className="space-y-4">
							<AuthInput
								{...field("name")}
								label="Business name"
								icon={Building2}
								placeholder="Your registered or trading name"
								autoComplete="organization"
							/>

							<AuthInput
								{...field("legal_name")}
								label="Legal name"
								icon={FileText}
								placeholder="Optional"
								required={false}
							/>

							<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
								<AuthInput
									{...field("email")}
									label="Business email"
									type="email"
									icon={Mail}
									placeholder="hello@business.com"
									required={false}
								/>

								<AuthInput
									{...field("phone")}
									label="Business phone"
									type="tel"
									icon={Phone}
									placeholder="Optional"
									required={false}
								/>
							</div>

							<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
								<AuthInput
									{...field("website")}
									label="Website"
									type="url"
									icon={Globe}
									placeholder="https://"
									required={false}
								/>

								<div className="min-w-0">
									<label
										htmlFor="currency_code"
										className={`mb-1.5 block text-sm font-semibold ${text}`}
									>
										Business currency
									</label>

									<CurrencySelect
										id="currency_code"
										value={form.currency_code}
										onChange={(currency) =>
											setForm((current) => ({
												...current,
												currency_code: currency,
											}))
										}
										compact={false}
										disabled={loading}
									/>

									<p className={`mt-1.5 text-xs ${muted}`}>
										Your business's default display currency.
									</p>
								</div>
							</div>
						</div>

						<div className="mt-6">
							<PrimaryButton>Continue</PrimaryButton>
						</div>
					</motion.form>
				) : (
					<motion.form
						key="owner"
						{...slide}
						onSubmit={submit}
						className="mt-2"
					>
						<div className="mb-6 flex items-center justify-between gap-3 rounded-2xl bg-[var(--erander-surface-muted)] px-4 py-3">
							<p className={`flex min-w-0 items-center gap-2 text-sm ${muted}`}>
								<Building2
									size={16}
									className="shrink-0"
									aria-hidden="true"
								/>
								<strong className={`truncate ${text}`}>
									{form.name || "Your business"}
								</strong>
							</p>

							<button
								type="button"
								onClick={() => setStep(1)}
								className={`inline-flex shrink-0 items-center gap-1.5 text-sm ${linkClass}`}
							>
								<ArrowLeft size={14} aria-hidden="true" />
								Edit
							</button>
						</div>

						{error ? <Banner>{error}</Banner> : null}

						<div className="space-y-4">
							<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
								<AuthInput
									{...field("first_name")}
									label="First name"
									icon={UserRound}
									placeholder="First name"
									autoComplete="given-name"
								/>

								<AuthInput
									{...field("last_name")}
									label="Last name"
									icon={UserRound}
									placeholder="Last name"
									autoComplete="family-name"
								/>
							</div>

							<AuthInput
								{...field("owner_email")}
								label="Owner's personal email"
								type="email"
								icon={Mail}
								placeholder="you@example.com"
								autoComplete="email"
							/>

							<AuthInput
								{...field("owner_phone")}
								label="Owner's phone"
								type="tel"
								icon={Phone}
								placeholder="e.g. 080 1234 5678"
								autoComplete="tel"
							/>

							<PasswordInput
								label="Create password"
								name="password"
								placeholder="Create a password"
								autoComplete="new-password"
								value={form.password}
								onChange={update}
								hint="Use 8+ characters. Pick one you don’t use on other sites."
								meter
							/>
						</div>

						<p className={`mt-5 flex items-start gap-2.5 rounded-2xl bg-[var(--erander-action-soft)] p-3.5 text-xs leading-5 ${muted}`}>
							<ShieldCheck
								size={17}
								className="mt-0.5 shrink-0 text-[color:var(--erander-brand)]"
								aria-hidden="true"
							/>
							If you are already signed in to your personal
							account, the server uses that verified identity
							and ignores these owner sign-up fields.
						</p>

						<div className="mt-6">
							<PrimaryButton loading={loading}>
								Register business
							</PrimaryButton>
						</div>
					</motion.form>
				)}
			</AnimatePresence>

			<p className={`mt-6 text-center text-sm ${muted}`}>
				Already registered?{" "}
				<Link to="/business/login" className={linkClass}>
					Business sign in
				</Link>
			</p>
		</AuthLayout>
	);
}
