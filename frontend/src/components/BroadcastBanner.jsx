
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation } from "react-router-dom";
import {
  BellRing,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Eye,
  Layers,
  Lock,
  Megaphone,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";

import { apiRequest } from "@/services/api";
import Modal from "@/components/Modal";
import RichText from "@/components/rich-text/RichText";
import { EranderLogoHorizontal } from "/public/icons/EranderIcon";

const STORAGE_KEY = "erander_seen_broadcasts";

/* ============================================================
   STORAGE
============================================================ */

const seen = () => {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};

/* ============================================================
   BROADCAST TYPES
============================================================ */

const KINDS = {
  announcement: {
    label: "Update",
    eyebrow: "Erander Broadcast",
    description: "Something new from our team.",
    icon: Megaphone,
    image: "/images/broadcast-announcement.png",
    rail: "bg-[var(--erander-brand)]",
    pill: "bg-[var(--erander-action-soft)] text-[var(--erander-brand-text)] border-[var(--erander-action-ring)]",
    accent: "text-[var(--erander-brand-text)]",
    dot: "bg-[var(--erander-brand)]",
  },

  readonly: {
    label: "Read-only",
    eyebrow: "Scheduled Maintenance",
    description: "Browsing is active, while edits are briefly paused.",
    icon: Eye,
    image: "/images/broadcast-readonly.png",
    rail: "bg-[var(--erander-warning-text)]",
    pill: "bg-[var(--erander-warning-soft)] text-[var(--erander-warning-text)] border-[var(--erander-warning-border)]",
    accent: "text-[var(--erander-warning-text)]",
    dot: "bg-[var(--erander-warning-text)]",
  },

  lockout: {
    label: "Offline",
    eyebrow: "Service Interruption",
    description: "Erander is temporarily locked for urgent maintenance.",
    icon: Lock,
    image: "/images/broadcast-lockout.png",
    rail: "bg-[var(--erander-danger-text)]",
    pill: "bg-[var(--erander-danger-soft)] text-[var(--erander-danger-text)] border-[var(--erander-danger-border)]",
    accent: "text-[var(--erander-danger-text)]",
    dot: "bg-[var(--erander-danger-text)]",
  },
};

const getKind = (item) =>
  !item.maintenance
    ? "announcement"
    : item.maintenance === "full"
      ? "lockout"
      : "readonly";

/* ============================================================
   COUNTDOWN
============================================================ */

function timeLeft(endsAt, now) {
  if (!endsAt) return null;

  const total = Math.floor(
    (new Date(endsAt).getTime() - now) / 1000
  );

  if (!(total > 0)) return null;

  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;

  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;

  return `${m}m ${String(s).padStart(2, "0")}s`;
}

/* ============================================================
   ILLUSTRATION
============================================================ */

function Illustration({ kind, className = "", iconSize = 40 }) {
  const [failed, setFailed] = useState(false);

  const meta = KINDS[kind];
  const Icon = meta.icon;

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center ${meta.accent} ${className}`}
      >
        <Icon
          size={iconSize}
          strokeWidth={1.8}
          aria-hidden="true"
        />
      </div>
    );
  }

  return (
    <img
      src={meta.image}
      alt=""
      onError={() => setFailed(true)}
      className={`object-contain ${className}`}
    />
  );
}

/* ============================================================
   PERMANENT ERANDER SIGNATURE

   Appears at the bottom of every broadcast detail.
   Uses the official horizontal logo.
============================================================ */




export function EranderSignature() {
  return (
    <div className="w-full">
      <div className="flex w-full items-center justify-between gap-4">
        <EranderLogoHorizontal
          size={28}
          color="var(--erander-text-muted)"
          dotColor="var(--erander-text)"
          title="ERANDER"
        />

        <div className="text-right">
          <p className="text-sm font-bold text-content">
            Get things done.
          </p>
          <p className="mt-1 text-xs text-content-muted">
            A message from the ERANDER team
          </p>
        </div>
      </div>

      <div className="mt-4 border-t border-line-soft pt-3 text-center">
        <p className="text-[10px] font-semibold tracking-[0.18em] text-content-muted">
          ERANDER · GET THINGS DONE
        </p>
      </div>
    </div>
  );
}


/* ============================================================
   BROADCAST STRIP
============================================================ */

function BroadcastStrip({
  item,
  onOpen,
  onDismiss,
  now,
  index,
}) {
  const kind = getKind(item);
  const meta = KINDS[kind];

  const left = item.maintenance
    ? timeLeft(item.ends_at, now)
    : null;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: -10, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{
        opacity: 0,
        y: -8,
        scale: 0.98,
        transition: { duration: 0.16 },
      }}
      transition={{
        duration: 0.24,
        delay: Math.min(index * 0.05, 0.2),
        ease: [0.22, 1, 0.36, 1],
      }}
      className="group relative w-full overflow-hidden rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-surface)] shadow-erander-pop"
    >
      {/* Left accent rail */}
      <span
        className={`absolute bottom-0 left-0 top-0 w-1.5 ${meta.rail}`}
        aria-hidden="true"
      />

      <div className="flex items-center gap-3.5 px-3 py-2 pl-4 sm:gap-4 sm:px-4 sm:py-2.5 sm:pl-5">

        {/* Artwork */}
        <button
          type="button"
          onClick={() => onOpen(item.id)}
          aria-label={`Open ${item.title}`}
          className="flex h-12 w-12 shrink-0 items-center justify-center transition-transform duration-200 group-hover:scale-105 sm:h-14 sm:w-14"
        >
          <Illustration
            kind={kind}
            className="h-full w-full rounded-xl"
            iconSize={28}
          />
        </button>

        {/* Information */}
        <button
          type="button"
          onClick={() => onOpen(item.id)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider ${meta.pill}`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${meta.dot} ${
                    item.maintenance ? "animate-pulse" : ""
                  }`}
                />

                {meta.label}
              </span>

              {left && (
                <span
                  className={`inline-flex shrink-0 items-center gap-1 font-mono text-[10.5px] font-semibold tabular-nums ${meta.accent}`}
                >
                  <Clock3 size={10} />
                  {left}
                </span>
              )}
            </div>

            <h4 className="mt-0.5 truncate text-[13.5px] font-semibold text-[var(--erander-text)] sm:text-[14.5px]">
              {item.title}
            </h4>
          </div>

          <ChevronRight
            size={18}
            className="shrink-0 text-[var(--erander-text-muted)] transition-transform duration-200 group-hover:translate-x-0.5"
          />
        </button>

        {/* Dismiss */}
        {!item.maintenance && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDismiss(item.id);
            }}
            aria-label={`Dismiss ${item.title}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--erander-text-muted)] transition hover:bg-[var(--erander-border)]/40 hover:text-[var(--erander-text)]"
          >
            <X size={15} />
          </button>
        )}
      </div>
    </motion.article>
  );
}

/* ============================================================
   BROADCAST MODAL CONTENT
============================================================ */

function BroadcastModalContent({ item, kind, left }) {
  const meta = KINDS[kind];

  return (
    <div className="space-y-4">

      {/* Hero */}
      <div className="relative -mx-4 -mt-4 flex flex-col items-center bg-[var(--erander-white)] px-6 pb-5 pt-2 text-center sm:-mx-6 sm:-mt-6">
        <div
          className="flex h-60 w-full items-center justify-center sm:h-68"
          style={{
            WebkitMaskImage:
              "linear-gradient(to bottom, #000 68%, transparent 100%)",
            maskImage:
              "linear-gradient(to bottom, #000 68%, transparent 100%)",
          }}
        >
          <Illustration
            kind={kind}
            className="h-full w-full"
            iconSize={96}
          />
        </div>

        <span
          className={`relative z-10 -mt-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ${meta.pill}`}
        >
          {kind === "announcement" ? (
            <Sparkles size={11} />
          ) : (
            <span
              className={`h-1.5 w-1.5 animate-pulse rounded-full ${meta.dot}`}
            />
          )}

          {meta.eyebrow}
        </span>

        <h3 className="mt-2.5 text-lg font-bold leading-snug tracking-tight text-[var(--erander-text)] sm:text-xl">
          {item.title}
        </h3>

        <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-[var(--erander-text-muted)]">
          {meta.description}
        </p>
      </div>

      {/* Maintenance countdown */}
      {item.maintenance && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--erander-border)] bg-[var(--erander-surface)] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg border ${meta.pill}`}
            >
              <Clock3 size={15} />
            </div>

            <div>
              <p className="text-[11px] font-medium text-[var(--erander-text-muted)]">
                Status
              </p>

              <p className="text-[12.5px] font-semibold text-[var(--erander-text)]">
                {left ? "Ending soon" : "In progress"}
              </p>
            </div>
          </div>

          {left && (
            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--erander-text-muted)]">
                Remaining
              </p>

              <p
                className={`font-mono text-sm font-bold tabular-nums ${meta.accent}`}
              >
                {left}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Read-only notice */}
      {kind === "readonly" && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--erander-warning-border)] bg-[var(--erander-warning-soft)] px-3.5 py-3">
          <ShieldAlert
            size={15}
            className="mt-0.5 shrink-0 text-[var(--erander-warning-text)]"
          />

          <p className="text-[12px] leading-relaxed text-[var(--erander-warning-text)]">
            You can browse freely, but actions that create or update data are
            paused until maintenance completes.
          </p>
        </div>
      )}

      {/* Message */}
      <div className="rounded-xl border border-[var(--erander-border)] bg-[var(--erander-white)]/60 p-4">
        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--erander-text-muted)]">
          Full Message
        </p>

        <RichText
          html={item.body}
          className="text-[13.5px] leading-7 text-[var(--erander-text)]"
        />
      </div>

      {/* Permanent company signature */}
      <EranderSignature />

    </div>
  );
}

/* ============================================================
   BROADCAST BANNER
============================================================ */

export default function BroadcastBanner() {
  const { pathname } = useLocation();

  const [items, setItems] = useState([]);
  const [hidden, setHidden] = useState(seen);
  const [openId, setOpenId] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const [now, setNow] = useState(Date.now());

  /* ----------------------------------------------------------
     LOAD BROADCASTS
  ---------------------------------------------------------- */

  const load = useCallback(() => {
    apiRequest("/broadcasts")
      .then((r) => setItems(r.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();

    const poll = setInterval(load, 60000);
    const tick = setInterval(() => setNow(Date.now()), 1000);

    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [load]);

  /* ----------------------------------------------------------
     DISMISS
  ---------------------------------------------------------- */

  const dismiss = useCallback((id) => {
    setHidden((previous) => {
      const next = [...new Set([...previous, id])];

      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(next)
        );
      } catch {
        // Storage unavailable.
      }

      return next;
    });
  }, []);

  const closeDetails = useCallback(() => {
    setOpenId(null);
  }, []);

  /* ----------------------------------------------------------
     VISIBILITY
  ---------------------------------------------------------- */

  if (pathname.startsWith("/admin")) return null;

  const visible = items.filter(
    (item) => item.maintenance || !hidden.includes(item.id)
  );

  const displayed = expanded
    ? visible
    : visible.slice(0, 1);

  const hiddenCount = visible.length - displayed.length;

  const open = items.find(
    (item) => item.id === openId
  );

  const kind = open ? getKind(open) : null;

  const openLeft = open
    ? timeLeft(open.ends_at, now)
    : null;

  /* ==========================================================
     RENDER
  ========================================================== */

  return (
    <>
      {/* Broadcast notification area */}

      <AnimatePresence initial={false}>
        {visible.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{
              duration: 0.24,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="sticky top-0 z-40 border-b border-[var(--erander-border)] bg-[var(--erander-surface)]/85 px-3 py-2 backdrop-blur-xl sm:px-4"
          >
            <div className="mx-auto flex max-w-5xl flex-col gap-2">

              <AnimatePresence initial={false}>
                {displayed.map((item, idx) => (
                  <BroadcastStrip
                    key={item.id}
                    item={item}
                    index={idx}
                    now={now}
                    onOpen={setOpenId}
                    onDismiss={dismiss}
                  />
                ))}
              </AnimatePresence>

              {/* Multiple broadcast toggle */}

              {visible.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setExpanded((prev) => !prev)
                  }
                  className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-[var(--erander-border)] bg-[var(--erander-white)]/80 px-3 py-0.5 text-[10.5px] font-semibold text-[var(--erander-text)] shadow-sm transition hover:bg-[var(--erander-white)]"
                >
                  {expanded ? (
                    <>
                      <Layers
                        size={11}
                        className="text-[var(--erander-text-muted)]"
                      />
                      Show less
                    </>
                  ) : (
                    <>
                      <BellRing
                        size={11}
                        className="text-[var(--erander-brand)]"
                      />

                      +{hiddenCount} more{" "}
                      {hiddenCount === 1
                        ? "update"
                        : "updates"}
                    </>
                  )}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Broadcast details modal */}

      <Modal
        isOpen={!!open}
        onClose={closeDetails}
        title="Erander Broadcast"
        size="md"
        position="center"
        resizable={false}
        footer={
          open ? (
											<div className="">
            <button
              type="button"
              className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 font-semibold"
              onClick={() => {
                if (!open.maintenance) {
                  dismiss(open.id);
                }

                closeDetails();
              }}
            >
              <CheckCircle2
                size={16}
                strokeWidth={2.2}
              />

              {open.maintenance ? "Understood" : "Close"}
            </button>
												</div>
          ) : null
        }
      >
        {open && (
          <BroadcastModalContent
            item={open}
            kind={kind}
            left={openLeft}
          />
        )}
      </Modal>
    </>
  );
}
