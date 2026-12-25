import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  X,
} from "lucide-react";
import { apiRequest } from "@/services/api";

const LABELS = {
  email: "Email",
  currentPassword: "Current password",
  newPassword: "New password",
  password: "New password",
};

const PLACEHOLDERS = {
  email: "you@example.com",
  currentPassword: "Enter current password",
  newPassword: "At least 8 characters",
  password: "At least 8 characters",
};

const FIELD =
  "w-full rounded-xl border border-line bg-surface-white py-2.5 text-sm text-content outline-none transition placeholder:text-content-subtle focus:border-brand focus:ring-2 focus:ring-brand/15";

/** One form for forgot, reset and change password. */
export default function PasswordForm({
  title,
  endpoint,
  fields,
  extra,
  submitLabel,
}) {
  const [values, setValues] = useState({});
  const [visible, setVisible] = useState({});
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const result = await apiRequest(`/auth/${endpoint}`, {
        method: "POST",
        body: JSON.stringify({ ...values, ...extra }),
        notifyUnauthenticated: false,
      });
      setIsError(false);
      setMessage(result.message || "Done.");
      setValues({});
      setVisible({});
    } catch (error) {
      setIsError(true);
      setMessage(error.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mx-auto w-full max-w-md space-y-4 rounded-2xl border border-line bg-surface-white p-5 text-content shadow-erander-pop sm:p-6"
    >
      <div className="flex items-center gap-2.5 border-b border-line pb-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-pale text-brand">
          <KeyRound size={17} aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-extrabold">{title}</h2>
          <p className="text-xs text-content-muted">
            {fields.includes("currentPassword")
              ? "Confirm your current password to set a new one."
              : fields.includes("password") || fields.includes("newPassword")
              ? "Use at least 8 characters for your new password."
              : "Enter your account email to continue."}
          </p>
        </div>
      </div>

      <div className="space-y-3.5">
        {fields.map((name) => {
          const isEmail = name === "email";
          const isNew = name === "password" || name === "newPassword";
          const show = Boolean(visible[name]);
          const Icon = isEmail ? Mail : Lock;

          return (
            <div key={name} className="space-y-1.5">
              <label
                htmlFor={`password-form-${endpoint}-${name}`}
                className="block text-xs font-bold text-content-muted"
              >
                {LABELS[name] || name}
              </label>
              <div className="relative">
                <Icon
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-content-subtle"
                  aria-hidden="true"
                />
                <input
                  id={`password-form-${endpoint}-${name}`}
                  required
                  type={isEmail ? "email" : show ? "text" : "password"}
                  minLength={isNew ? 8 : undefined}
                  autoComplete={
                    isEmail
                      ? "email"
                      : name === "currentPassword"
                      ? "current-password"
                      : "new-password"
                  }
                  placeholder={PLACEHOLDERS[name]}
                  value={values[name] || ""}
                  onChange={(e) =>
                    setValues({ ...values, [name]: e.target.value })
                  }
                  className={`${FIELD} pl-10 ${isEmail ? "pr-3.5" : "pr-10"}`}
                />
                {!isEmail ? (
                  <button
                    type="button"
                    onClick={() =>
                      setVisible((prev) => ({ ...prev, [name]: !prev[name] }))
                    }
                    aria-label={show ? `Hide ${LABELS[name]}` : `Show ${LABELS[name]}`}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-content-subtle transition hover:bg-surface-muted hover:text-content"
                  >
                    {show ? (
                      <EyeOff size={15} aria-hidden="true" />
                    ) : (
                      <Eye size={15} aria-hidden="true" />
                    )}
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {message ? (
        <div
          role={isError ? "alert" : "status"}
          className={`flex items-start justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            isError
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          <span className="flex items-start gap-2">
            {isError ? (
              <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <span>{message}</span>
          </span>
          <button
            type="button"
            onClick={() => setMessage("")}
            aria-label="Dismiss message"
            className="rounded p-0.5 hover:bg-black/5"
          >
            <X size={13} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <button
        type="submit"
        disabled={busy}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
        ) : null}
        {busy ? "Please wait…" : submitLabel}
      </button>
    </form>
  );
}
