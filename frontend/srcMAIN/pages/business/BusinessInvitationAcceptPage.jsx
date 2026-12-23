import { useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { CheckCircle2, LockKeyhole, UserRound } from "lucide-react";
import AuthShell from "./components/AuthShell";
import { Btn, Field, Notice, TextInput } from "@/components/ui";
import { acceptBusinessInvitation, acceptExistingBusinessInvitation } from "@/services/business/businessWorkspaceApi";
import { useBusinessAuth } from "@/contexts/BusinessAuthContext";
import { useAuth } from "@/contexts/AuthContext";

export default function BusinessInvitationAcceptPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { refreshBusiness } = useBusinessAuth();
  const { user, loading: authLoading, signOut } = useAuth();
  const token = params.get("token") || "";
  const [form, setForm] = useState({ first_name: "", last_name: "", phone: "", password: "", confirm_password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  async function accept(event) {
    event.preventDefault();
    setError("");
    if (form.password !== form.confirm_password) return setError("Your passwords do not match.");
    if (form.password.length < 8) return setError("Choose a password with at least 8 characters.");
    setBusy(true);
    try {
      const result = await acceptBusinessInvitation(token, { first_name: form.first_name, last_name: form.last_name, phone: form.phone, password: form.password });
      setMessage(result?.message || "Your account is ready and you have joined the business workspace.");
      await refreshBusiness();
      window.setTimeout(() => navigate("/business", { replace: true }), 700);
    } catch (e) { setError(e.message || "Unable to accept this invitation."); }
    finally { setBusy(false); }
  }
  async function acceptExisting() {
    setError(""); setBusy(true);
    try {
      const result = await acceptExistingBusinessInvitation(token);
      setMessage(result?.message || "You have joined the business workspace.");
      await refreshBusiness();
      window.setTimeout(() => navigate("/business", { replace: true }), 700);
    } catch (e) { setError(e.message || "Unable to accept this invitation."); }
    finally { setBusy(false); }
  }

  const disabled = !token || busy || !!message;

  return (
    <AuthShell
      icon={UserRound}
      title="Join the business workspace"
      description="Join using your existing ERANDER account, or create a new account if you are new to ERANDER."
    >
      {!token ? <Notice tone="warning" className="mb-5">This invitation link is missing its token. Open the full link from your invitation email.</Notice> : null}
      {error ? <Notice tone="danger" className="mb-5">{error}</Notice> : null}
      {message ? <Notice tone="success" icon={CheckCircle2} className="mb-5">{message}</Notice> : null}
      {authLoading ? <Notice tone="info">Checking your ERANDER sign-in…</Notice> : null}

      {user && !authLoading ? (
        <div className="rounded-2xl border border-line bg-surface-muted p-5">
          <p className="text-sm font-extrabold text-content">Signed in as {user.email || "your ERANDER account"}</p>
          <p className="mt-1 text-xs leading-5 text-content-muted">The invitation can only be accepted if this account uses the email address it was sent to.</p>
          <Btn className="mt-4 w-full" size="lg" onClick={acceptExisting} disabled={disabled} loading={busy}>{busy ? "Accepting invitation…" : "Accept with this account"}</Btn>
          <Btn className="mt-2 w-full" variant="secondary" disabled={busy} onClick={async () => { await signOut(); navigate("/login"); }}>Use a different ERANDER account</Btn>
        </div>
      ) : null}

      {!user && !authLoading ? (
        <>
          <p className="mb-5 rounded-xl bg-surface-muted p-3 text-xs leading-5 text-content-muted">
            Already have an ERANDER account? <Link to="/login" className="font-extrabold text-action-hover underline">Sign in first</Link>, then reopen this invitation link to join without creating another account.
          </p>
          <form onSubmit={accept} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="First name" required><TextInput name="first_name" value={form.first_name} onChange={update} required maxLength={80} /></Field>
              <Field label="Last name" required><TextInput name="last_name" value={form.last_name} onChange={update} required maxLength={80} /></Field>
            </div>
            <Field label="Phone number" required><TextInput name="phone" type="tel" value={form.phone} onChange={update} required maxLength={30} /></Field>
            <Field label="Create password" required hint="At least 8 characters"><TextInput name="password" type="password" autoComplete="new-password" value={form.password} onChange={update} required minLength={8} maxLength={128} /></Field>
            <Field label="Confirm password" required><TextInput name="confirm_password" type="password" autoComplete="new-password" value={form.confirm_password} onChange={update} required /></Field>
            <Btn type="submit" size="lg" className="w-full" icon={LockKeyhole} disabled={disabled} loading={busy}>{busy ? "Creating account…" : "Create account and accept invitation"}</Btn>
          </form>
        </>
      ) : null}
    </AuthShell>
  );
}
