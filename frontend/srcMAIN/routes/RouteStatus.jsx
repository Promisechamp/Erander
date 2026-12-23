import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  RefreshCw,
  WifiOff,
  Wrench,
  ShieldCheck,
  Clock3,
  ArrowRight,
} from "lucide-react";

/* Shared full-screen states for route guards (admin, business, customer). */

const SHOW_AFTER_MS = 150;
const SLOW_AFTER_MS = 8000;

const focusRing =
  "focus:outline-none focus-visible:shadow-[var(--ring-action)]";

function Screen({ children, role = "status", busy = false }) {
  return (
    <div
      role={role}
      aria-live={role === "alert" ? "assertive" : "polite"}
      aria-busy={busy || undefined}
      className="flex min-h-screen items-center justify-center bg-[var(--erander-surface)] px-5 py-10"
    >
      {children}
    </div>
  );
}

/* -------------------------------------------------------
   ROUTE LOADER
------------------------------------------------------- */

export function RouteLoader({
  icon: Icon,
  title = "Getting things ready",
  message = "This only takes a moment.",
}) {
  const reduce = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const show = window.setTimeout(
      () => setVisible(true),
      SHOW_AFTER_MS
    );

    const late = window.setTimeout(
      () => setSlow(true),
      SLOW_AFTER_MS
    );

    return () => {
      window.clearTimeout(show);
      window.clearTimeout(late);
    };
  }, []);

  return (
    <Screen busy>
      {visible ? (
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="flex w-full max-w-xs flex-col items-center text-center"
        >
          <div className="relative flex h-20 w-20 items-center justify-center">
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-full border-2 border-[var(--erander-border)]"
            />
            <span
              aria-hidden="true"
              className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[var(--erander-action)] motion-reduce:animate-none"
            />
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--erander-action-soft)] text-[var(--erander-brand-text)]">
              {Icon ? <Icon size={22} aria-hidden="true" /> : <RefreshCw size={22} aria-hidden="true" />}
            </span>
          </div>

          <h1 className="mt-6 text-base font-extrabold tracking-tight text-[var(--erander-text)]">
            {title}
          </h1>

          <p className="mt-1.5 text-[13px] leading-5 text-[var(--erander-text-muted)]">
            {slow
              ? "This is taking longer than usual. Check your connection or try again."
              : message}
          </p>

          {slow && (
            <motion.button
              type="button"
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() => window.location.reload()}
              className={`mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-[var(--erander-action)] px-5 text-xs font-extrabold text-[#062b21] transition hover:bg-[#2fe0aa] ${focusRing}`}
            >
              <RefreshCw size={14} aria-hidden="true" />
              Reload page
            </motion.button>
          )}
        </motion.div>
      ) : (
        <span className="sr-only">{title}…</span>
      )}
    </Screen>
  );
}

/* -------------------------------------------------------
   MAINTENANCE SCREEN
------------------------------------------------------- */

export function MaintenanceScreen({
  title = "We're making Erander better.",
  message = "Erander is temporarily unavailable while we carry out scheduled maintenance and improvements.",
  estimatedTime = "",
  onRetry,
}) {
  const reduce = useReducedMotion();
  const [checking, setChecking] = useState(false);

  const handleRetry = async () => {
    if (checking) return;

    if (onRetry) {
      setChecking(true);

      try {
        await onRetry();
      } finally {
        setChecking(false);
      }

      return;
    }

    window.location.reload();
  };

  return (
    <Screen>
      <motion.main
        initial={reduce ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md"
      >
        <div className="overflow-hidden rounded-[2rem] border border-[var(--erander-border)] bg-[var(--erander-white)] shadow-[var(--shadow-erander-card)]">
          {/* Brand header */}
          <div className="relative overflow-hidden bg-[var(--erander-brand)] px-7 pb-12 pt-8 text-white">
            <div
              aria-hidden="true"
              className="absolute -right-12 -top-16 h-48 w-48 rounded-full border-[28px] border-white/[0.06]"
            />
            <div
              aria-hidden="true"
              className="absolute -bottom-20 -left-12 h-44 w-44 rounded-full border-[24px] border-white/[0.05]"
            />

            <div className="relative flex items-center justify-between">
              <span className="text-xl font-black tracking-tight">
                Erander<span className="text-[var(--erander-action)]">.</span>
              </span>

              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white/90">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Maintenance
              </span>
            </div>

            <div className="relative mt-12 flex justify-center">
              <div className="relative flex h-28 w-28 items-center justify-center">
                <motion.div
                  aria-hidden="true"
                  animate={reduce ? undefined : { rotate: 360 }}
                  transition={{
                    duration: 18,
                    repeat: Infinity,
                    ease: "linear",
                  }}
                  className="absolute inset-0 rounded-[2rem] border border-dashed border-white/30"
                />

                <div className="flex h-20 w-20 items-center justify-center rounded-[1.6rem] bg-white/10 text-[var(--erander-action)] shadow-xl backdrop-blur-sm">
                  <Wrench size={36} strokeWidth={1.7} />
                </div>

                <span className="absolute -right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full border-4 border-[var(--erander-brand)] bg-[var(--erander-action)] text-[#062b21]">
                  <ShieldCheck size={15} />
                </span>
              </div>
            </div>
          </div>

          {/* Main content */}
          <div className="px-7 pb-8 pt-8 text-center sm:px-9">
            <h1 className="text-2xl font-black tracking-tight text-[var(--erander-text)]">
              {title}
            </h1>

            <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-[var(--erander-text-muted)]">
              {message}
            </p>

            <div className="mt-7 rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-surface)] p-4 text-left">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--erander-action-soft)] text-[var(--erander-brand-text)]">
                  <ShieldCheck size={18} />
                </span>

                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[var(--erander-text)]">
                    Your account is safe
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[var(--erander-text-muted)]">
                    Your account information and existing data remain secure.
                    You can return when maintenance is complete.
                  </p>
                </div>
              </div>

              {estimatedTime && (
                <div className="mt-4 flex items-center gap-3 border-t border-[var(--erander-border)] pt-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--erander-action-soft)] text-[var(--erander-brand-text)]">
                    <Clock3 size={18} />
                  </span>

                  <div>
                    <p className="text-xs font-extrabold text-[var(--erander-text)]">
                      Expected availability
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--erander-text-muted)]">
                      {estimatedTime}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={checking}
              onClick={handleRetry}
              className={`mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--erander-action)] px-6 text-sm font-extrabold text-[#062b21] transition hover:bg-[#2fe0aa] disabled:cursor-wait disabled:opacity-70 ${focusRing}`}
            >
              <RefreshCw
                size={16}
                className={checking ? "animate-spin" : ""}
                aria-hidden="true"
              />
              {checking ? "Checking availability..." : "Check again"}
              {!checking && <ArrowRight size={16} aria-hidden="true" />}
            </button>

            <p className="mt-5 text-[11px] leading-5 text-[var(--erander-text-muted)]">
              Thank you for your patience. We'll be back shortly.
            </p>
          </div>
        </div>

        <p className="mt-6 text-center text-[10px] font-medium tracking-wide text-[var(--erander-text-muted)]">
          © {new Date().getFullYear()} Erander. All rights reserved.
        </p>
      </motion.main>
    </Screen>
  );
}

/* -------------------------------------------------------
   ROUTE ERROR
------------------------------------------------------- */

export function RouteError({
  title = "Unable to verify your session",
  message = "We couldn't contact the authentication service. Check your connection and try again.",
  onRetry = () => window.location.reload(),
}) {
  const reduce = useReducedMotion();

  return (
    <Screen role="alert">
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-sm rounded-3xl border border-[var(--erander-border)] bg-[var(--erander-white)] p-8 text-center shadow-[var(--shadow-erander-card)]"
      >
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--erander-danger-soft)] text-[var(--erander-danger-text)]">
          <WifiOff size={24} aria-hidden="true" />
        </span>

        <h1 className="mt-5 text-lg font-extrabold tracking-tight text-[var(--erander-text)]">
          {title}
        </h1>

        <p className="mt-2 text-[13px] leading-5 text-[var(--erander-text-muted)]">
          {message}
        </p>

        <button
          type="button"
          onClick={onRetry}
          className={`mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--erander-action)] px-5 text-sm font-extrabold text-[#062b21] transition hover:bg-[#2fe0aa] ${focusRing}`}
        >
          <RefreshCw size={15} aria-hidden="true" />
          Try again
        </button>
      </motion.div>
    </Screen>
  );
}