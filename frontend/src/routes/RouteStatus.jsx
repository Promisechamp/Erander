import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, RefreshCw, ShieldAlert, WifiOff, Wrench } from "lucide-react";

/* Shared full-screen states for route guards (admin, business, customer). */

const SHOW_AFTER_MS = 150; // don't flash a loader on fast checks
const SLOW_AFTER_MS = 8000; // offer a way out on slow ones

const focusRing =
  "focus:outline-none focus-visible:shadow-[var(--ring-action)]";

function Screen({ children, role = "status", busy = false, tint = "default" }) {
  const tintClass =
    tint === "maintenance"
      ? "bg-[radial-gradient(ellipse_at_top,var(--erander-danger-soft),transparent_58%)]"
      : tint === "error"
        ? "bg-[radial-gradient(ellipse_at_top,var(--erander-danger-soft),transparent_55%)]"
        : "bg-[radial-gradient(ellipse_at_top,var(--erander-action-soft),transparent_55%)]";

  return (
    <div
      role={role}
      aria-live={role === "alert" ? "assertive" : "polite"}
      aria-busy={busy || undefined}
      className={`relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--erander-surface)] px-5 py-10 ${tintClass}`}
    >
      {children}
    </div>
  );
}

export function RouteLoader({
  icon: Icon,
  title,
  message = "This only takes a moment.",
  badge = "Security check",
}) {
  const reduce = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const show = window.setTimeout(() => setVisible(true), SHOW_AFTER_MS);
    const late = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(late);
    };
  }, []);

  return (
    <Screen busy tint="default">
      {visible ? (
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="flex w-full max-w-sm flex-col items-center rounded-[1.75rem] border border-[var(--erander-border)] bg-[var(--erander-white)] px-7 py-9 text-center shadow-[var(--shadow-erander-card)]"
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
              <Icon size={22} strokeWidth={2} aria-hidden="true" />
            </span>
          </div>

          <span className="mt-5 inline-flex items-center rounded-full border border-[var(--erander-action-ring)] bg-[var(--erander-action-soft)] px-3 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[var(--erander-brand-text)]">
            {slow ? "Taking longer" : badge}
          </span>

          <h1 className="mt-3 text-lg font-extrabold tracking-tight text-[var(--erander-text)]">
            {title}
          </h1>
          <p className="mt-1.5 text-[13px] leading-5 text-[var(--erander-text-muted)]">
            {slow
              ? "This is taking longer than usual. Check your connection or try again."
              : message}
          </p>

          {slow ? (
            <motion.button
              type="button"
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() => window.location.reload()}
              className={`mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--erander-brand)] px-5 text-sm font-extrabold text-white transition hover:bg-[var(--erander-brand-deep)] ${focusRing}`}
            >
              <RefreshCw size={15} aria-hidden="true" />
              Reload page
            </motion.button>
          ) : null}
        </motion.div>
      ) : (
        <span className="sr-only">{title}…</span>
      )}
    </Screen>
  );
}

export function RouteError({
  variant = "error", // "error" | "maintenance"
  image = "/images/broadcast-lockout.png",
  badge,
  title = "Unable to verify your session",
  message = "We couldn't contact the authentication service. Check your connection and try again.",
  actionLabel = "Try again",
  onRetry = () => window.location.reload(),
  secondaryLabel,
  onSecondary,
}) {
  const reduce = useReducedMotion();
  const [imageFailed, setImageFailed] = useState(false);

  const isMaintenance = variant === "maintenance";
  const showArtwork = isMaintenance && image && !imageFailed;
  const FallbackIcon = isMaintenance ? Wrench : WifiOff;

  return (
    <Screen role="alert" tint={isMaintenance ? "maintenance" : "error"}>
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md overflow-hidden rounded-[1.75rem] border border-[var(--erander-border)] bg-[var(--erander-white)] text-center shadow-[var(--shadow-erander-card)]"
      >
        {showArtwork ? (
          <div className="relative flex flex-col items-center bg-[var(--erander-white)] px-6 pt-5">
            <div
              className="flex h-48 w-full items-center justify-center sm:h-52"
              style={{
                WebkitMaskImage:
                  "linear-gradient(to bottom, #000 66%, transparent 100%)",
                maskImage:
                  "linear-gradient(to bottom, #000 66%, transparent 100%)",
              }}
            >
              <img
                src={image}
                alt=""
                onError={() => setImageFailed(true)}
                className="h-full w-full object-contain"
              />
            </div>
          </div>
        ) : (
          <div className="px-8 pt-8">
            <span
              className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${
                isMaintenance
                  ? "bg-[var(--erander-warning-soft)] text-[var(--erander-warning-text)]"
                  : "bg-[var(--erander-danger-soft)] text-[var(--erander-danger-text)]"
              }`}
            >
              <FallbackIcon size={24} aria-hidden="true" />
            </span>
          </div>
        )}

        <div className={`px-7 pb-8 ${showArtwork ? "pt-1" : "pt-5"}`}>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--erander-danger-border)] bg-[var(--erander-danger-soft)] px-3 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[var(--erander-danger-text)]">
            <ShieldAlert size={11} aria-hidden="true" />
            {badge ?? (isMaintenance ? "Scheduled downtime" : "Connection issue")}
          </span>

          <h1 className="mt-3 text-xl font-extrabold tracking-tight text-[var(--erander-text)]">
            {title}
          </h1>
          <p className="mt-2 text-[13.5px] leading-6 text-[var(--erander-text-muted)]">
            {message}
          </p>

          <div className="mt-6 flex justify-center">
            {secondaryLabel && onSecondary ? (
              <div className="inline-flex w-full max-w-xs overflow-hidden rounded-full bg-[var(--erander-brand)] shadow-[0_8px_20px_-6px_rgb(11_61_46/0.45)]">
                <button
                  type="button"
                  onClick={onSecondary}
                  className={`inline-flex h-11 flex-1 items-center justify-center gap-2 px-4 text-sm font-bold text-white/90 transition hover:bg-[var(--erander-brand-deep)] hover:text-white active:scale-[0.98] ${focusRing}`}
                >
                  <ArrowLeft size={15} aria-hidden="true" />
                  {secondaryLabel}
                </button>

                <span
                  aria-hidden="true"
                  className="my-2.5 w-px shrink-0 bg-white/25"
                />

                <button
                  type="button"
                  onClick={onRetry}
                  className={`inline-flex h-11 flex-1 items-center justify-center gap-2 px-4 text-sm font-extrabold text-white transition hover:bg-[var(--erander-brand-deep)] active:scale-[0.98] ${focusRing}`}
                >
                  <RefreshCw size={15} aria-hidden="true" />
                  {actionLabel}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onRetry}
                className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--erander-brand)] px-6 text-sm font-extrabold text-white shadow-[0_8px_20px_-6px_rgb(11_61_46/0.45)] transition hover:bg-[var(--erander-brand-deep)] active:scale-[0.98] ${focusRing}`}
              >
                <RefreshCw size={15} aria-hidden="true" />
                {actionLabel}
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </Screen>
  );
}
