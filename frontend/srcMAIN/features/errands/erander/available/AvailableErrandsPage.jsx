import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Building2,
  CircleArrowOutUpRight,
  User,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock3,
  Compass,
  Download,
  Image as ImageIcon,
  Loader2,
  Package,
  RefreshCw,
  Search,
  Tag,
  Users,
  Wallet,
  X,
  MapPin,
  Sparkles,
} from "lucide-react";

import DashboardLayout from "@/components/layout/DashboardLayout";
import Modal from "@/components/Modal";
import Select from "@/components/Select";
import { apiRequest } from "@/services/api";
import { getMyErandOffers } from "@/services/offers/offersApi";

/* -------------------------------------------------------------------------- */
/*                                  CONSTANTS                                 */
/* -------------------------------------------------------------------------- */

const EASE = [0.22, 1, 0.36, 1];
const PAGE_SIZE = 12;

const CATEGORIES = [
  { value: "", label: "All errands" },
  { value: "shopping", label: "Shopping" },
  { value: "delivery", label: "Delivery" },
  { value: "confidential", label: "Confidential docs" },
  { value: "pickup", label: "Pickup" },
  { value: "home_help", label: "Home help" },
  { value: "personal_assistance", label: "Personal assistance" },
  { value: "business_support", label: "Business support" },
  { value: "other", label: "Other" },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Recently posted" },
  { value: "oldest", label: "Oldest first" },
  { value: "budget_high", label: "Highest budget" },
  { value: "budget_low", label: "Lowest budget" },
  { value: "schedule", label: "Scheduled soonest" },
];

const sectionReveal = (i = 0) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: {
    duration: 0.4,
    delay: 0.035 + i * 0.045,
    ease: EASE,
  },
});

const cn = (...classes) => classes.filter(Boolean).join(" ");

/* -------------------------------------------------------------------------- */
/*                                   HELPERS                                  */
/* -------------------------------------------------------------------------- */

function formatMoney(amount, currency = "NGN") {
  const value = Number(amount);

  if (!Number.isFinite(value)) return "Not specified";

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString("en-NG")}`;
  }
}

function formatDate(value, options = {}) {
  if (!value) return "Not specified";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not specified";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...options,
  }).format(date);
}

function formatRelative(value) {
  if (!value) return "Recently posted";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Recently posted";

  const seconds = Math.max(
    0,
    Math.round((Date.now() - date.getTime()) / 1000)
  );

  if (seconds < 60) return "Just now";

  const minutes = Math.round(seconds / 60);

  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.round(minutes / 60);

  if (hours < 24) return `${hours}h ago`;

  const days = Math.round(hours / 24);

  if (days < 7) return `${days}d ago`;

  return formatDate(value, { year: undefined });
}

const formatCategory = (category) =>
  CATEGORIES.find((item) => item.value === category)?.label || "Other";

const getErrorMessage = (error) =>
  error?.message || "We couldn't load available errands. Please try again.";

function getAttachmentFilename(attachment, index = 0) {
  const filename = attachment?.original_filename?.trim();

  if (filename) return filename;

  const mimeType = attachment?.mime_type || "";
  const extension = mimeType.split("/")[1] || "jpg";

  return `errand-photo-${index + 1}.${extension}`;
}

/**
 * Pull a normalized list of offers out of whatever shape the
 * /erand-offers/mine endpoint returns.
 */
function normalizeOffersResponse(result) {
  const data = result?.data ?? result ?? {};
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.offers)) return data.offers;
  if (Array.isArray(data.items)) return data.items;
  return [];
}

function getOfferErrandId(offer) {
  return (
    offer?.erand_id ||
    offer?.errand_id ||
    offer?.errand?.id ||
    offer?.erand?.id ||
    ""
  );
}

function getOfferId(offer) {
  return offer?.id || offer?.offer_id || "";
}

/* -------------------------------------------------------------------------- */
/*                               IMAGE DOWNLOAD                               */
/* -------------------------------------------------------------------------- */

async function downloadErrandImage(attachment, index = 0) {
  if (!attachment?.url) {
    toast.error("This image is currently unavailable.");
    return;
  }

  const filename = getAttachmentFilename(attachment, index);

  try {
    const response = await fetch(attachment.url);

    if (!response.ok) {
      throw new Error("Unable to retrieve this image.");
    }

    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

    toast.success("Image downloaded.");
  } catch (error) {
    console.error("Errand image download failed:", error);
    toast.error("Couldn't download this image. Please try again.");
  }
}

/* -------------------------------------------------------------------------- */
/*                                  SKELETON                                  */
/* -------------------------------------------------------------------------- */

function Pulse({ className = "", rounded = "rounded-lg", onHero = false }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse",
        onHero
          ? "bg-[var(--hero-ghost-hover)]"
          : "bg-[var(--erander-surface-muted)]",
        rounded,
        className
      )}
    />
  );
}

function SkeletonCard() {
  return (
    <article className="overflow-hidden rounded-2xl border border-[var(--erander-border)] bg-surface-white">
      <div className="p-5">
        <div className="flex items-center justify-between">
          <Pulse className="h-6 w-24" rounded="rounded-full" />
          <Pulse className="h-3 w-14" />
        </div>

        <Pulse className="mt-5 h-6 w-4/5" />
        <Pulse className="mt-3 h-3 w-24" />

        <div className="mt-5 space-y-2">
          <Pulse className="h-3 w-full" />
          <Pulse className="h-3 w-3/4" />
        </div>
      </div>

      <Pulse className="h-48 w-full" rounded="rounded-none" />

      <div className="space-y-4 p-5">
        <Pulse className="h-8 w-40" />

        <div className="grid grid-cols-3 gap-3">
          <Pulse className="h-10" />
          <Pulse className="h-10" />
          <Pulse className="h-10" />
        </div>

        <Pulse className="h-11 w-full" rounded="rounded-full" />
      </div>
    </article>
  );
}

function PageSkeleton() {
  return (
    <div
      className="space-y-7"
      role="status"
      aria-label="Loading available errands"
    >
      <span className="sr-only">Loading available errands…</span>

      <div className="relative h-1 w-full overflow-hidden rounded-full bg-[var(--erander-surface-muted)]">
        <motion.div
          className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-[var(--erander-action)]"
          initial={{ x: "-100%" }}
          animate={{ x: "300%" }}
          transition={{
            duration: 1.3,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
      </div>

      <section className="dash-hero relative rounded-[1.5rem] p-6 sm:p-9">
        <Pulse onHero className="h-3 w-32" />
        <Pulse onHero className="mt-6 h-9 w-64" />
        <Pulse onHero className="mt-3 h-4 w-full max-w-lg" />
        <Pulse
          onHero
          className="mt-7 h-12 w-full max-w-2xl"
          rounded="rounded-full"
        />
      </section>

      <section className="flex gap-3 overflow-hidden">
        {Array.from({ length: 6 }, (_, i) => (
          <Pulse
            key={i}
            className="h-9 w-24 shrink-0"
            rounded="rounded-full"
          />
        ))}
      </section>

      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <SkeletonCard key={i} />
        ))}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              NOTICE                                         */
/* -------------------------------------------------------------------------- */

function Notice({
  tone = "success",
  icon: Icon = AlertCircle,
  children,
}) {
  const toneClass =
    tone === "danger"
      ? "border-[var(--erander-danger-border)] bg-[var(--erander-danger-soft)] text-[var(--erander-danger-text)]"
      : "border-[var(--erander-border)] bg-[color-mix(in_srgb,var(--erander-action-soft)_60%,transparent)] text-[var(--erander-success-dark)]";

  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-2xl border p-4 text-sm leading-6",
        toneClass
      )}
    >
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              EMPTY STATE                                   */
/* -------------------------------------------------------------------------- */

function EmptyState({ onReset, hasFilters }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-[var(--erander-border-strong)] bg-surface-white px-6 py-20 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--erander-action-soft)] text-[var(--erander-brand-text)]">
        <Compass size={28} aria-hidden="true" />
      </span>

      <h3 className="mt-5 text-xl font-extrabold tracking-tight text-[var(--erander-text)]">
        {hasFilters ? "No errands found" : "No opportunities just yet"}
      </h3>

      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[var(--erander-text-muted)]">
        {hasFilters
          ? "We couldn't find requests matching your search. Try changing your keywords or category."
          : "New customer requests will appear here as soon as they're posted. Check back again soon."}
      </p>

      {hasFilters && (
        <button
          type="button"
          onClick={onReset}
          className="btn-secondary mt-6"
        >
          <X size={15} />
          Clear search and filters
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              IMAGE PLACEHOLDER                             */
/* -------------------------------------------------------------------------- */

function ImagePlaceholder({ className = "" }) {
  return (
    <div
      className={cn(
        "flex h-full w-full items-center justify-center bg-[var(--erander-surface-muted)] text-[var(--erander-text-subtle)]",
        className
      )}
    >
      <ImageIcon size={26} aria-hidden="true" />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                            ERRAND IMAGE COLLAGE                            */
/* -------------------------------------------------------------------------- */

function ErrandImageCollage({ attachments = [], onView }) {
  const media = Array.isArray(attachments)
    ? attachments.filter((attachment) => attachment?.url)
    : [];

  const [failedImages, setFailedImages] = useState([]);

  useEffect(() => {
    setFailedImages([]);
  }, [attachments]);

  if (!media.length) return null;

  const visibleMedia = media.slice(0, 3);
  const remainingCount = media.length - visibleMedia.length;

  const renderImage = (attachment, index, extraClass = "") => {
    const key = attachment.id || attachment.url;
    const failed = failedImages.includes(key);

    return (
      <div
        key={key}
        className={cn(
          "relative min-h-0 min-w-0 overflow-hidden bg-[var(--erander-surface-muted)]",
          extraClass
        )}
      >
        {failed ? (
          <ImagePlaceholder />
        ) : (
          <img
            src={attachment.url}
            alt={
              attachment.original_filename ||
              `Errand photo ${index + 1}`
            }
            loading="lazy"
            decoding="async"
            onError={() =>
              setFailedImages((current) =>
                current.includes(key) ? current : [...current, key]
              )
            }
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.035]"
          />
        )}

        {index === 2 && remainingCount > 0 && (
          <div className="absolute inset-0 flex items-center justify-center bg-[color-mix(in_srgb,var(--erander-dark)_55%,transparent)]">
            <span className="text-xl font-extrabold text-content-inverse">
              +{remainingCount}
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <button
      type="button"
      onClick={onView}
      aria-label={`View errand and ${media.length} attached photos`}
      className="group relative block w-full overflow-hidden bg-[var(--erander-surface-muted)] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--erander-action)]"
    >
      <div className="relative aspect-[16/9] w-full">
        {media.length === 1 ? (
          <div className="absolute inset-0">
            {renderImage(media[0], 0)}
          </div>
        ) : (
          <div className="absolute inset-0 grid grid-cols-[1.65fr_1fr] gap-1">
            <div className="min-h-0 overflow-hidden">
              {renderImage(visibleMedia[0], 0, "h-full")}
            </div>

            <div className="grid min-h-0 grid-rows-2 gap-1 overflow-hidden">
              {visibleMedia[1]
                ? renderImage(visibleMedia[1], 1)
                : <ImagePlaceholder />}

              {visibleMedia[2]
                ? renderImage(visibleMedia[2], 2)
                : <ImagePlaceholder />}
            </div>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-[color:color-mix(in_srgb,var(--erander-dark)_65%,transparent)] to-transparent px-4 pb-3 pt-10">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-content-inverse">
            <ImageIcon size={14} />
            {media.length} {media.length === 1 ? "photo" : "photos"}
          </span>

          <span className="rounded-full bg-white/95 px-3 py-1.5 text-[10px] font-extrabold text-[#0b3d2e] shadow-sm">
            View photos
          </span>
        </div>
      </div>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*                           FULL PHOTO GALLERY                               */
/* -------------------------------------------------------------------------- */

function ErrandPhotoGallery({ attachments = [] }) {
  const media = Array.isArray(attachments)
    ? attachments.filter((attachment) => attachment?.url)
    : [];

  const [failedImages, setFailedImages] = useState([]);

  useEffect(() => {
    setFailedImages([]);
  }, [attachments]);

  if (!media.length) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--erander-border)] bg-[var(--erander-surface)] px-5 py-8 text-center">
        <ImageIcon size={25} className="text-[var(--erander-text-subtle)]" />
        <p className="mt-3 text-sm font-bold text-[var(--erander-text)]">
          No photos attached
        </p>
        <p className="mt-1 text-xs text-[var(--erander-text-muted)]">
          The customer hasn't added any images.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {media.map((attachment, index) => {
        const key = attachment.id || attachment.url;
        const failed = failedImages.includes(key);

        return (
          <article
            key={key}
            className="min-w-0 overflow-hidden rounded-2xl border border-[var(--erander-border)] bg-surface-white"
          >
            <div className="flex min-h-[180px] items-center justify-center bg-[var(--erander-surface-muted)] p-2 sm:min-h-[220px]">
              {failed ? (
                <div className="flex flex-col items-center gap-2 py-8 text-center text-[var(--erander-text-subtle)]">
                  <ImageIcon size={28} />
                  <span className="text-xs font-semibold">
                    Image unavailable
                  </span>
                </div>
              ) : (
                <img
                  src={attachment.url}
                  alt={
                    attachment.original_filename ||
                    `Errand photo ${index + 1}`
                  }
                  loading="lazy"
                  decoding="async"
                  onError={() =>
                    setFailedImages((current) =>
                      current.includes(key) ? current : [...current, key]
                    )
                  }
                  className="block max-h-[420px] w-full object-contain"
                />
              )}
            </div>

            <div className="flex min-w-0 items-center justify-between gap-3 border-t border-[var(--erander-border-soft)] px-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[var(--erander-text)]">
                  {attachment.original_filename ||
                    `Errand photo ${index + 1}`}
                </p>

                <p className="mt-0.5 text-[10px] text-[var(--erander-text-subtle)]">
                  {attachment.size_bytes
                    ? `${(
                        Number(attachment.size_bytes) /
                        (1024 * 1024)
                      ).toFixed(2)} MB`
                    : "Image attachment"}
                </p>
              </div>

              <button
                type="button"
                disabled={failed}
                onClick={() => downloadErrandImage(attachment, index)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--erander-border)] bg-surface-white px-3 py-2 text-[11px] font-extrabold text-[var(--erander-brand-text)] transition hover:bg-[var(--erander-action-soft)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Download size={14} />
                Download
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               ERRAND CARD                                  */
/* -------------------------------------------------------------------------- */

function BiddersBadge({ count, className = "" }) {
  const n = Number(count) || 0;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-[var(--erander-surface-muted)] px-2.5 py-1 text-[11px] font-bold text-[var(--erander-text-muted)] ${className}`}>
      {n === 0 ? "No bids yet" : `${n} erander${n === 1 ? "" : "s"} bidding`}
    </span>
  );
}

function isVerifiedPoster(poster) {
  return (
    poster?.kind === "business" &&
    (poster.verified === true ||
      poster.is_verified === true ||
      poster.verification_status === "verified")
  );
}

function PosterCard({ poster, variant = "compact", className = "" }) {
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = poster?.avatar_url || poster?.logo_url || "";

  useEffect(() => {
    setImageFailed(false);
  }, [imageUrl]);

  if (!poster?.id) return null;

  const isBusiness = poster.kind === "business";
  const verified = isVerifiedPoster(poster);
  const full = variant === "full";
  const name = poster.name || (isBusiness ? "Business" : "Customer");

  const target = isBusiness
    ? `/businesses/${encodeURIComponent(poster.id)}`
    : `/profiles/${encodeURIComponent(poster.id)}`;

  return (
    <Link
      to={target}
      //target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => event.stopPropagation()}
      title="Open public profile in a new tab"
      aria-label={`Open ${name}'s public profile in a new tab${
        verified ? " (verified business)" : ""
      }`}
      className={cn(
        "group/poster flex min-w-0 items-center gap-3 rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-surface)] transition hover:border-[var(--erander-border-strong)] hover:bg-[var(--erander-surface-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)]",
        full ? "p-3.5" : "p-2.5",
        className
      )}
    >
      <span
        className={cn(
          "relative flex shrink-0 items-center justify-center overflow-hidden border border-[var(--erander-border)] bg-white",
          isBusiness ? "rounded-xl" : "rounded-full",
          full ? "h-12 w-12" : "h-10 w-10"
        )}
      >
        {imageUrl && !imageFailed ? (
          <img
            src={imageUrl}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setImageFailed(true)}
            className={cn(
              "h-full w-full",
              isBusiness ? "object-contain p-0.5" : "object-cover"
            )}
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-[var(--erander-action-soft)] text-[var(--erander-brand-text)]">
            {isBusiness ? (
              <Building2 size={full ? 22 : 18} aria-hidden="true" />
            ) : (
              <User size={full ? 22 : 18} aria-hidden="true" />
            )}
          </span>
        )}
      </span>

      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-bold uppercase tracking-wide text-[var(--erander-text-subtle)]">
          {isBusiness ? "Posted by business" : "Posted by"}
        </span>

        <span className="mt-0.5 flex min-w-0 items-center gap-1.5">
          <span
            className={cn(
              "truncate font-extrabold text-[var(--erander-text)]",
              full ? "text-base" : "text-sm"
            )}
          >
            {name}
          </span>

          {verified && (
            <span
              title="Verified business"
              className="inline-flex shrink-0 text-[var(--erander-action)]"
            >
              <BadgeCheck size={full ? 16 : 14} aria-hidden="true" />
              <span className="sr-only">Verified business</span>
            </span>
          )}
        </span>

        {full && (
          <span className="mt-0.5 block text-xs text-[var(--erander-text-muted)]">
            {isBusiness
              ? verified
                ? "Verified business · view profile before you bid"
                : "Business account · view profile before you bid"
              : "Customer · view profile before you bid"}
          </span>
        )}
      </span>

      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--erander-border)] bg-surface-white text-[var(--erander-text-muted)] transition group-hover/poster:border-[var(--erander-brand)] group-hover/poster:text-[var(--erander-brand-text)]">
        <CircleArrowOutUpRight size={14} aria-hidden="true" />
      </span>
    </Link>
  );
}

function ErrandCard({ errand, onView, appliedOffer }) {
  const itemCount = Array.isArray(errand.items)
    ? errand.items.length
    : 0;

  const offerCount = Number(errand.offer_count || 0);

  const attachments = Array.isArray(errand.media_attachments)
    ? errand.media_attachments
    : [];

  const applied = Boolean(appliedOffer);

  return (
    <li className="min-w-0">
      <motion.article
        whileHover={{ y: -3 }}
        transition={{ duration: 0.22, ease: EASE }}
        className="group flex h-full flex-col overflow-hidden rounded-[1.25rem] border border-[var(--erander-border)] bg-surface-white transition-shadow duration-300 hover:border-[var(--erander-border-strong)] hover:shadow-[var(--shadow-erander-card-hover)]"
      >
        <div className="p-5 pb-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-[var(--erander-action-soft)] px-3 py-1.5 text-[10px] font-extrabold text-[var(--erander-success-dark)]">
                <Tag size={11} />
                <span className="truncate">
                  {formatCategory(errand.category)}
                </span>
              </span>

              {applied && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#0b6e52] px-2.5 py-1 text-[10px] font-extrabold text-white">
                  <CheckCircle2 size={11} />
                  Applied
                </span>
              )}
            </div>

            <span className="shrink-0 text-[11px] font-medium text-[var(--erander-text-subtle)]">
              {formatRelative(errand.created_at)}
            </span>
          </div>

          <h2 className="mt-4 line-clamp-2 break-words text-lg font-extrabold leading-6 tracking-tight text-[var(--erander-text)] transition-colors group-hover:text-[var(--erander-brand-text)]">
            {errand.title || "Untitled errand"}
          </h2>

          <p className="mt-1 text-[10px] font-semibold tracking-wide text-[var(--erander-text-subtle)]">
            {errand.reference_code || "Errand request"}
          </p>

          <PosterCard poster={errand.poster} className="mt-3" />
          <BiddersBadge count={errand.bidders_count} className="mt-3" />

          <p className="mt-3 line-clamp-2 min-h-[3rem] break-words text-[13px] leading-6 text-[var(--erander-text-muted)]">
            {errand.description || "No additional description provided."}
          </p>
        </div>

        {attachments.length > 0 && (
          <ErrandImageCollage
            attachments={attachments}
            onView={() => onView(errand)}
          />
        )}

        <div className="flex flex-1 flex-col px-5 pb-5 pt-4">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[var(--erander-text-subtle)]">
                Estimated customer budget
              </p>

              <p className="mt-1 break-words text-2xl font-extrabold tracking-tight tabular-nums text-[var(--erander-brand-text)]">
                {formatMoney(
                  errand.estimated_total ?? errand.estimated_budget,
                  errand.currency_code
                )}
              </p>
            </div>

            <span className="mb-1 shrink-0 rounded-full bg-[var(--erander-surface-muted)] px-2.5 py-1 text-[10px] font-bold text-[var(--erander-text-muted)]">
              Customer estimate
            </span>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2 border-y border-[var(--erander-border-soft)] py-3">
            <div className="min-w-0">
              <span className="flex items-center gap-1 text-[10px] text-[var(--erander-text-subtle)]">
                <CalendarClock size={12} />
                Schedule
              </span>

              <p className="mt-1 truncate text-xs font-bold text-[var(--erander-text)]">
                {errand.scheduled_for
                  ? formatDate(errand.scheduled_for, {
                      year: undefined,
                    })
                  : "Flexible"}
              </p>
            </div>

            <div className="min-w-0">
              <span className="flex items-center gap-1 text-[10px] text-[var(--erander-text-subtle)]">
                <Package size={12} />
                Items
              </span>

              <p className="mt-1 truncate text-xs font-bold text-[var(--erander-text)]">
                {itemCount}
              </p>
            </div>

            <div className="min-w-0">
              <span className="flex items-center gap-1 text-[10px] text-[var(--erander-text-subtle)]">
                <Users size={12} />
                Offers
              </span>

              <p className="mt-1 truncate text-xs font-bold text-[var(--erander-text)]">
                {offerCount}
              </p>
            </div>
          </div>

          <div className="mt-auto pt-4">
            <button
              type="button"
              onClick={() => onView(errand)}
              className={cn(
                "flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-extrabold text-white transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] focus-visible:ring-offset-2",
                applied
                  ? "bg-[#0b6e52] hover:bg-[var(--erander-brand)]"
                  : "bg-[var(--erander-brand)] hover:bg-[#0b6e52]"
              )}
            >
              {applied ? (
                <>
                  <CheckCircle2 size={15} />
                  Applied · View errand
                </>
              ) : (
                <>
                  View errand
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </div>
        </div>
      </motion.article>
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/*                              DETAILS MODAL                                 */
/* -------------------------------------------------------------------------- */

function InfoTile({ icon: Icon, label, children }) {
  return (
    <div className="min-w-0 rounded-2xl bg-[color-mix(in_srgb,var(--erander-surface-muted)_70%,transparent)] p-4">
      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-[var(--erander-text-muted)]">
        <Icon size={13} />
        {label}
      </p>

      <p className="mt-1.5 break-words text-sm font-bold text-[var(--erander-text)]">
        {children}
      </p>
    </div>
  );
}

function ErrandDetailsModal({
  errand,
  appliedOffer,
  onClose,
  onPrepareOffer,
  onViewMyOffer,
}) {
  const items = Array.isArray(errand?.items)
    ? errand.items
    : [];

  const offerCount = Number(errand?.offer_count || 0);

  const mediaAttachments = Array.isArray(errand?.media_attachments)
    ? errand.media_attachments
    : [];

  const applied = Boolean(appliedOffer);

  return (
    <Modal
      isOpen={Boolean(errand)}
      onClose={onClose}
      icon={ClipboardList}
      title={errand?.title || "Untitled errand"}
      subtitle={errand ? formatCategory(errand.category) : ""}
      description={errand?.reference_code || ""}
      size="md"
      position="center"
      sizeStorageKey="user.availableErrand"
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary"
          >
            Close
          </button>

          {applied ? (
            <button
              type="button"
              onClick={() => errand && onViewMyOffer(appliedOffer)}
              className="btn-green"
            >
              <CheckCircle2 size={16} />
              View your offer
            </button>
          ) : (
            <button
              type="button"
              onClick={() => errand && onPrepareOffer(errand)}
              className="btn-green"
            >
              Prepare an offer
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      }
    >
      {errand && (
        <div className="space-y-6 pb-1">
          {applied && (
            <Notice tone="success" icon={CheckCircle2}>
              <p className="text-sm font-extrabold text-[var(--erander-brand-text)]">
                You've already applied
              </p>
              <p className="mt-1 text-xs leading-5 text-[var(--erander-success-dark)]">
                You submitted an offer on this errand. You can review or
                edit your offer from My Offers while the customer is still
                deciding.
              </p>
            </Notice>
          )}

          <div className="space-y-3">
            <PosterCard poster={errand.poster} variant="full" />
            <BiddersBadge count={errand.bidders_count} />
          </div>

          <div className="rounded-2xl border border-[var(--erander-border)] bg-[color-mix(in_srgb,var(--erander-action-soft)_60%,transparent)] p-5">
            <p className="text-xs font-semibold text-[var(--erander-success-dark)]">
              Customer's estimated budget
            </p>

            <p className="mt-1 break-words text-3xl font-extrabold tracking-tight tabular-nums text-[var(--erander-brand-text)] sm:text-4xl">
              {formatMoney(
                errand.estimated_total ?? errand.estimated_budget,
                errand.currency_code
              )}
            </p>

            <p className="mt-2 text-xs leading-5 text-[color-mix(in_srgb,var(--erander-success-dark)_80%,transparent)]">
              This is an estimate, not a confirmed offer. Your fees and
              the final agreed amount may differ.
            </p>
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-[var(--erander-text)]">
                  <ImageIcon size={16} className="text-[var(--erander-brand-text)]" />
                  Errand photos
                </h3>

                <p className="mt-1 text-xs text-[var(--erander-text-muted)]">
                  Customer reference images.
                </p>
              </div>

              <span className="shrink-0 rounded-full bg-[var(--erander-surface-muted)] px-3 py-1.5 text-xs font-bold text-[var(--erander-text-muted)]">
                {mediaAttachments.length}{" "}
                {mediaAttachments.length === 1 ? "photo" : "photos"}
              </span>
            </div>

            <ErrandPhotoGallery attachments={mediaAttachments} />
          </section>

          <div className="grid gap-3 sm:grid-cols-3">
            <InfoTile icon={CalendarClock} label="Schedule">
              {errand.scheduled_for
                ? formatDate(errand.scheduled_for, {
                    weekday: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  })
                : "Flexible"}
            </InfoTile>

            <InfoTile icon={Clock3} label="Offer deadline">
              {errand.expires_at
                ? formatDate(errand.expires_at, {
                    hour: "numeric",
                    minute: "2-digit",
                  })
                : "Not specified"}
            </InfoTile>

            <InfoTile icon={Users} label="Offers so far">
              {offerCount} {offerCount === 1 ? "offer" : "offers"}
            </InfoTile>
          </div>

          <section className="space-y-2">
            <h3 className="text-sm font-extrabold text-[var(--erander-text)]">
              Description
            </h3>

            <p className="whitespace-pre-wrap break-words text-sm leading-7 text-[var(--erander-text-muted)]">
              {errand.description ||
                "The customer did not provide a description."}
            </p>
          </section>

          <section className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-[var(--erander-text)]">
              Requested items

              <span className="rounded-full bg-[var(--erander-surface-muted)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--erander-text-muted)]">
                {items.length}
              </span>
            </h3>

            {items.length === 0 ? (
              <p className="rounded-2xl bg-[color-mix(in_srgb,var(--erander-surface-muted)_60%,transparent)] p-4 text-sm leading-6 text-[var(--erander-text-muted)]">
                No itemized list was provided. Read the description
                carefully before preparing an offer.
              </p>
            ) : (
              <ul className="space-y-2">
                {items.map((item, index) => (
                  <li
                    key={item.id || `${item.item_name}-${index}`}
                    className="rounded-2xl border border-[var(--erander-border)] p-4"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="break-words text-sm font-extrabold text-[var(--erander-text)]">
                          {item.item_name || `Item ${index + 1}`}
                        </p>

                        {item.description && (
                          <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-5 text-[var(--erander-text-muted)]">
                            {item.description}
                          </p>
                        )}

                        <p className="mt-2 text-xs text-[var(--erander-text-muted)]">
                          Quantity{" "}
                          <b className="text-[var(--erander-text)]">
                            {item.quantity}
                            {item.unit ? ` ${item.unit}` : ""}
                          </b>
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-[11px] text-[var(--erander-text-subtle)]">
                          Est. unit price
                        </p>

                        <p className="mt-0.5 text-sm font-extrabold tabular-nums text-[var(--erander-text)]">
                          {formatMoney(
                            item.estimated_unit_price,
                            errand.currency_code
                          )}
                        </p>

                        {item.pricing_type && (
                          <p className="mt-0.5 text-[11px] capitalize text-[var(--erander-text-subtle)]">
                            {String(item.pricing_type).replaceAll("_", " ")}
                          </p>
                        )}
                      </div>
                    </div>

                    {item.customer_notes && (
                      <div className="mt-3 rounded-xl bg-[color-mix(in_srgb,var(--erander-surface-muted)_60%,transparent)] p-3">
                        <p className="text-[11px] font-bold text-[var(--erander-text-muted)]">
                          Customer's notes
                        </p>

                        <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-5 text-[var(--erander-text)]">
                          {item.customer_notes}
                        </p>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <Notice tone="success" icon={CheckCircle2}>
            <p className="text-sm font-extrabold text-[var(--erander-brand-text)]">
              Before you submit an offer
            </p>

            <p className="mt-1 text-xs leading-5 text-[var(--erander-success-dark)]">
              Review the scope, item prices and schedule, and include
              every fee in your proposal. The customer's estimate isn't
              permission to spend more than they approve.
            </p>
          </Notice>
        </div>
      )}
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    PAGE                                    */
/* -------------------------------------------------------------------------- */

export default function AvailableErrandsPage() {
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  const [errands, setErrands] = useState([]);
  const [appliedByErrandId, setAppliedByErrandId] = useState({});

  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedErrand, setSelectedErrand] = useState(null);

  /* ------------------------------------------------------------------------ */
  /*                              SEARCH DEBOUNCE                             */
  /* ------------------------------------------------------------------------ */

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);

    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  /* ------------------------------------------------------------------------ */
  /*                         LOAD MY OFFERS (APPLIED MAP)                     */
  /* ------------------------------------------------------------------------ */

  const loadAppliedOffers = useCallback(async () => {
    try {
      const result = await getMyErandOffers({ limit: 200 });
      const offers = normalizeOffersResponse(result);

      const map = {};
      for (const offer of offers) {
        const errandId = getOfferErrandId(offer);
        if (!errandId) continue;
        // Prefer pending offers, but track the latest one per errand.
        map[errandId] = offer;
      }

      setAppliedByErrandId(map);
    } catch (offerError) {
      // Non-fatal — the marketplace still works without the applied badge.
      console.warn("Could not load applied offers:", offerError?.message);
      setAppliedByErrandId({});
    }
  }, []);

  /* ------------------------------------------------------------------------ */
  /*                              LOAD ERRANDS                                */
  /* ------------------------------------------------------------------------ */

  const loadErrands = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(PAGE_SIZE),
          sort,
        });

        if (search) params.set("search", search);
        if (category) params.set("category", category);

        const response = await apiRequest(
          `/erands/available?${params.toString()}`
        );

        const data = response?.data;

        if (!data || !Array.isArray(data.errands)) {
          throw new Error(
            "The server returned an unexpected available-errands response."
          );
        }

        setErrands(data.errands);

        setPagination(
          data.pagination || {
            page,
            limit: PAGE_SIZE,
            total: data.errands.length,
            totalPages: data.errands.length ? 1 : 0,
            hasNextPage: false,
            hasPreviousPage: false,
          }
        );

        // Refresh the applied map in the background so newly applied
        // errands are reflected the next time the user returns here.
        loadAppliedOffers();
      } catch (loadError) {
        const message = getErrorMessage(loadError);

        setError(message);

        if (silent) toast.error(message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [page, sort, search, category, loadAppliedOffers]
  );

  useEffect(() => {
    loadErrands();
  }, [loadErrands]);

  /* ------------------------------------------------------------------------ */
  /*                               DERIVED DATA                               */
  /* ------------------------------------------------------------------------ */

  const hasFilters = Boolean(
    search || category || sort !== "newest"
  );

  const totalLabel = useMemo(() => {
    const total = Number(pagination.total || 0);

    return `${total.toLocaleString("en-NG")} ${
      total === 1 ? "errand" : "errands"
    }`;
  }, [pagination.total]);

  /* ------------------------------------------------------------------------ */
  /*                                HANDLERS                                  */
  /* ------------------------------------------------------------------------ */

  function resetFilters() {
    setSearchInput("");
    setSearch("");
    setCategory("");
    setSort("newest");
    setPage(1);
  }

  function handlePrepareOffer(errand) {
    setSelectedErrand(null);

    navigate(`/dashboard/available-errands/${errand.id}/offer`, {
      state: { errand },
    });
  }

  function handleViewMyOffer(offer) {
    setSelectedErrand(null);
    const offerId = getOfferId(offer);

    if (offerId) {
      navigate(`/dashboard/my-offers/${encodeURIComponent(offerId)}`);
    } else {
      navigate("/dashboard/my-offers");
    }
  }

  /* ------------------------------------------------------------------------ */
  /*                              LOADING STATE                               */
  /* ------------------------------------------------------------------------ */

  if (loading) {
    return (
      <DashboardLayout>
        <main className="erander-container space-y-7 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
          <PageSkeleton />
        </main>
      </DashboardLayout>
    );
  }

  /* ------------------------------------------------------------------------ */
  /*                               MAIN PAGE                                  */
  /* ------------------------------------------------------------------------ */

  return (
    <DashboardLayout>
      <main className="erander-container space-y-7 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">

        {/* MARKETPLACE HEADER */}
        <motion.header
          {...sectionReveal(0)}
          className="dash-hero relative isolate rounded-[1.5rem] px-5 py-8 sm:px-9 sm:py-10"
        >
          <div
            aria-hidden="true"
            className="dash-hero-ring pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full"
          />

          <div
            aria-hidden="true"
            className="dash-hero-ring pointer-events-none absolute -right-5 -top-12 h-60 w-60 rounded-full"
          />

          <div
            aria-hidden="true"
            className="dash-hero-glow pointer-events-none absolute -bottom-24 right-1/3 h-64 w-64 rounded-full blur-3xl"
          />

          <div className="relative">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="dash-hero-tile inline-flex items-center gap-2 rounded-full px-3 py-1.5">
                <span className="dash-hero-dot h-2 w-2 rounded-full" />
                <span className="dash-hero-subtle text-[10px] font-extrabold uppercase tracking-[0.14em]">
                  Erander marketplace
                </span>
              </div>

              <button
                type="button"
                onClick={() => loadErrands({ silent: true })}
                disabled={refreshing}
                aria-busy={refreshing}
                className="dash-hero-ghost inline-flex min-h-9 items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-bold disabled:opacity-50"
              >
                {refreshing ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <RefreshCw size={14} />
                )}
                Refresh
              </button>
            </div>

            <div className="mt-7 max-w-2xl">
              <div className="mb-3 inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.15em] text-[var(--erander-action)]">
                <Sparkles size={14} />
                Discover opportunities
              </div>

              <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-[2.75rem]">
                Find errands.
                <br className="hidden sm:block" />
                Make things happen.
              </h1>

              <p className="dash-hero-muted mt-3 max-w-lg text-sm leading-7 sm:text-[15px]">
                Discover customer requests, explore what needs to be
                done and submit an offer that gets you noticed.
              </p>
            </div>
          </div>
        </motion.header>

        {/* SEARCH */}
        <motion.section
          {...sectionReveal(1)}
          aria-label="Search errands"
          className="relative z-10"
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setSearch(searchInput.trim());
              setPage(1);
            }}
            className="relative"
          >
            <Search
              size={20}
              aria-hidden="true"
              className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[var(--erander-text-subtle)]"
            />

            <label htmlFor="errand-search" className="sr-only">
              Search available errands
            </label>

            <input
              id="errand-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="What kind of errand are you looking for?"
              className="h-14 w-full rounded-full border border-[var(--erander-border)] bg-surface-white pl-14 pr-14 text-sm font-medium text-[var(--erander-text)] shadow-[var(--shadow-erander-card)] outline-none transition placeholder:text-[var(--erander-text-subtle)] focus:border-[var(--erander-brand)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--erander-action)_20%,transparent)] sm:h-16 sm:text-base"
            />

            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                aria-label="Clear search"
                className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full p-2 text-[var(--erander-text-subtle)] hover:bg-[var(--erander-surface-muted)]"
              >
                <X size={17} />
              </button>
            )}
          </form>
        </motion.section>

        {/* CATEGORY DISCOVERY */}
        <motion.section
          {...sectionReveal(2)}
          aria-label="Browse errand categories"
          className="space-y-4"
        >
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-[var(--erander-text)]">
                Explore categories
              </h2>

              <p className="mt-1 text-xs text-[var(--erander-text-muted)]">
                Find requests that match what you do best.
              </p>
            </div>

            {category && (
              <button
                type="button"
                onClick={() => {
                  setCategory("");
                  setPage(1);
                }}
                className="text-xs font-bold text-[var(--erander-brand-text)] hover:underline"
              >
                Clear category
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Filter by category"
            className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {CATEGORIES.map((item) => {
              const active = item.value === category;

              return (
                <button
                  key={item.value || "all"}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setCategory(item.value);
                    setPage(1);
                  }}
                  className={cn(
                    "shrink-0 rounded-full border px-4 py-2.5 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)]",
                    active
                      ? "border-[var(--erander-brand)] bg-[var(--erander-brand)] text-white shadow-sm"
                      : "border-[var(--erander-border)] bg-surface-white text-[var(--erander-text-muted)] hover:border-[var(--erander-brand)] hover:text-[var(--erander-brand-text)]"
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </motion.section>

        {/* RESULTS TOOLBAR */}
        <motion.section
          {...sectionReveal(3)}
          className="flex flex-col gap-3 border-b border-[var(--erander-border)] pb-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-[var(--erander-text)]">
              {category
                ? `${formatCategory(category)} errands`
                : "Explore available errands"}
            </h2>

            <p className="mt-1 text-xs text-[var(--erander-text-muted)]" aria-live="polite">
              {refreshing ? "Updating opportunities…" : `${totalLabel} available`}
            </p>
          </div>

          <div className="flex items-center gap-2">

            <Select
              value={sort}
              onChange={(value) => {
                setSort(value || "newest");
                setPage(1);
              }}
              options={SORT_OPTIONS}
              ariaLabel="Sort available errands"
              searchable={false}
              clearable={false}
              className="min-w-[175px]"
            />
          </div>
        </motion.section>

        {/* RESULTS */}
        <motion.section
          {...sectionReveal(4)}
          aria-label="Available errands"
        >
          {error ? (
            <div
              role="alert"
              className="flex flex-col items-center rounded-3xl border border-[var(--erander-danger-border)] bg-[var(--erander-danger-soft)] px-6 py-12 text-center"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-white text-[var(--erander-danger)]">
                <AlertCircle size={26} />
              </span>

              <h3 className="mt-4 text-base font-extrabold text-[var(--erander-danger-text)]">
                We couldn't load errands
              </h3>

              <p className="mt-1 max-w-md break-words text-sm leading-6 text-[var(--erander-danger-text)]">
                {error}
              </p>

              <button
                type="button"
                onClick={() => loadErrands()}
                className="btn-secondary mt-5"
              >
                <RefreshCw size={15} />
                Try again
              </button>
            </div>
          ) : errands.length === 0 ? (
            <EmptyState
              onReset={resetFilters}
              hasFilters={hasFilters}
            />
          ) : (
            <>
              <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {errands.map((errand) => (
                  <ErrandCard
                    key={errand.id}
                    errand={errand}
                    onView={setSelectedErrand}
                    appliedOffer={appliedByErrandId[errand.id] || null}
                  />
                ))}
              </ul>

              {/* PAGINATION */}
              {pagination.totalPages > 1 && (
                <nav
                  aria-label="Available errands pagination"
                  className="mt-8 flex flex-col gap-4 border-t border-[var(--erander-border)] pt-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <p className="text-sm text-[var(--erander-text-muted)]">
                    Page{" "}
                    <span className="font-extrabold text-[var(--erander-text)]">
                      {pagination.page}
                    </span>{" "}
                    of{" "}
                    <span className="font-extrabold text-[var(--erander-text)]">
                      {pagination.totalPages}
                    </span>
                  </p>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setPage((current) => Math.max(1, current - 1))
                      }
                      disabled={!pagination.hasPreviousPage}
                      className="btn-secondary"
                    >
                      <ArrowLeft size={14} />
                      Previous
                    </button>

                    <button
                      type="button"
                      onClick={() => setPage((current) => current + 1)}
                      disabled={!pagination.hasNextPage}
                      className="btn-primary"
                    >
                      Next
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </nav>
              )}
            </>
          )}
        </motion.section>

        {/* MARKETPLACE GUIDANCE */}
        <motion.div {...sectionReveal(5)}>
          <Notice tone="success" icon={Wallet}>
            <p className="text-sm font-extrabold text-[var(--erander-brand-text)]">
              Stand out with a thoughtful offer
            </p>

            <p className="mt-0.5 text-xs leading-5 text-[var(--erander-success-dark)]">
              Understand the customer's requirements, consider item
              costs and transportation, and make your service fees
              transparent. A well-prepared offer builds confidence.
            </p>
          </Notice>
        </motion.div>
      </main>

      {/* ERRAND DETAILS */}
      <ErrandDetailsModal
        errand={selectedErrand}
        appliedOffer={
          selectedErrand ? appliedByErrandId[selectedErrand.id] || null : null
        }
        onClose={() => setSelectedErrand(null)}
        onPrepareOffer={handlePrepareOffer}
        onViewMyOffer={handleViewMyOffer}
      />
    </DashboardLayout>
  );
}