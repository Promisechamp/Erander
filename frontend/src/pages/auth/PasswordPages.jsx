import { useState } from "react";
import { Link } from "react-router-dom";
import PasswordForm from "@/components/PasswordForm";

export function ForgotPasswordPage() {
  return (
    <main className="py-16">
      <PasswordForm title="Forgot your password?" endpoint="forgot-password" fields={["email"]} submitLabel="Email me a reset link" />
      <Link to="/login" className="block text-center text-sm underline">Back to sign in</Link>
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
