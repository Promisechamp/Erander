import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Mail, ShieldAlert, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import {
	AuthInput,
	AuthLayout,
	Banner,
	PasswordInput,
	PrimaryButton,
	linkClass,
	muted,
	text,
} from "@/pages/auth/AuthPages";
import { CheckRow } from "@/components/ui";
import { useAdminAuth } from "@/contexts/AdminAuthContext";

export default function AdminLoginPage() {
	const { signIn, isAuthenticated, loading } = useAdminAuth();
	const navigate = useNavigate();
	const location = useLocation();
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [remember, setRemember] = useState(true);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState("");

	if (!loading && isAuthenticated) return <Navigate to="/admin" replace />;

	async function handleSubmit(event) {
		event.preventDefault();
		if (submitting) return;
		setError("");
		setSubmitting(true);

		try {
			await signIn({ email: email.trim(), password, remember });
			toast.success("Welcome to the ERANDER admin workspace.");
			navigate(location.state?.from?.pathname || "/admin", { replace: true });
		} catch (err) {
			const message = err.message || "Unable to sign in.";
			setError(message);
			toast.error(message);
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<AuthLayout variant="admin">
			<span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--erander-brand)] text-[color:var(--erander-action)]">
				<ShieldCheck size={24} aria-hidden="true" />
			</span>

			<p className="mt-5 text-[11px] font-black uppercase tracking-[0.18em] text-[color:var(--erander-success-dark)]">
				Administrator sign in
			</p>
			<h1 className={`mt-1.5 text-3xl font-extrabold tracking-tight ${text}`}>Welcome back</h1>
			<p className={`mb-7 mt-2 text-sm leading-6 ${muted}`}>
				Use the account assigned to your administrator role.
			</p>

			{error ? <Banner>{error}</Banner> : null}

			<form onSubmit={handleSubmit} className="space-y-5">
				<AuthInput
					label="Work email"
					name="email"
					type="email"
					placeholder="admin@erander.com"
					icon={Mail}
					autoComplete="username"
					value={email}
					onChange={(event) => setEmail(event.target.value)}
				/>

				<PasswordInput
					name="password"
					value={password}
					onChange={(event) => setPassword(event.target.value)}
				/>

				<CheckRow checked={remember} onChange={setRemember} className="!text-sm">
					<span className={muted}>Keep me signed in on this device</span>
				</CheckRow>

				<div className="pt-1">
					<PrimaryButton loading={submitting}>Sign in to admin</PrimaryButton>
				</div>
			</form>


			<p className={`mt-6 border-t border-[var(--erander-border-soft)] pt-5 text-center text-sm ${muted}`}>
				Not an administrator?{" "}
				<Link to="/login" className={linkClass}>
					Go to user sign in
				</Link>
			</p>
		</AuthLayout>
	);
}
