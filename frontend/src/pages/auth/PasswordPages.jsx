import { useState } from "react";
import { Link } from "react-router-dom";
import PasswordForm from "./PasswordForm";
import { EranderLogoHorizontal } from "/public/icons/EranderIcon";
import BackButton from "@/components/BackButton";

export function ForgotPasswordPage() {
	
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
  return (
    <main className="py-5">
				 	<div className="flex items-center justify-between px-5 py-5 sm:px-8 lg:justify-end lg:px-12">
						<div className="lg:hidden">
							<BrandLogo />
						</div>

						<BackButton to="/login" children="Back to sign in"/>
					</div>
					
      <div className="p-4">
						  <PasswordForm title="Forgot your password?" endpoint="forgot-password" fields={["email"]} submitLabel="Email me a reset link" />
						</div>
						
						<p className="px-5 pb-6 text-center text-xs text-[color:var(--erander-text-muted)] leading-5 sm:px-8 ">
						By continuing, you agree to ERANDER’s{" "}
						<Link to="/terms" className="font-extrabold text-[color:var(--erander-success-dark)] underline-offset-4 hover:underline">
							Terms
						</Link>{" "}
						and{" "}
						<Link to="/privacy" className="font-extrabold text-[color:var(--erander-success-dark)] underline-offset-4 hover:underline">
							Privacy Policy
						</Link>
						.
					</p>
    </main>
  );
}

export function ResetPasswordPage() {
  const [accessToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("access_token"));
  return (
    <main className="py-16">
      {accessToken ? <PasswordForm title="Set a new password" endpoint="reset-password" fields={["password"]} extra={{ accessToken }} submitLabel="Save password" /> : <p className="p-4 text-center">This reset link is invalid or has expired.</p>}
      <Link to="/login" className="block text-center text-sm underline">Go to sign in</Link>
    </main>
  );
}
