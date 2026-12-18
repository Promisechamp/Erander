
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  AlertCircle,
  BadgeCheck,
  CalendarDays,
  Clock3,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Star,
  ThumbsUp,
  TimerOff,
  UserRound,
} from "lucide-react";

import DashboardLayout from "@/components/layout/DashboardLayout";
import BackButton from "@/components/BackButton";
import { getPublicBusinessProfile, getPublicProfile } from "@/services/profiles/profilesApi";

const cn = (...classes) => classes.filter(Boolean).join(" ");

const ROLE_LABEL = {
  erander: "Erander",
  customer: "Customer",
  business: "Business",
};

const formatMonthYear = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-NG", {
        month: "long",
        year: "numeric",
      });
};

const formatDate = (value) => {
  if (!value) return "";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-NG", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

const initials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("") || "E";

function Stars({ rating = 0, size = 14 }) {
  const value = Math.max(0, Math.min(5, Number(rating) || 0));

  return (
    <span
      className="inline-flex items-center gap-0.5 text-warning"
      role="img"
      aria-label={`${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((number) => (
        <Star
          key={number}
          size={size}
          fill={number <= Math.round(value) ? "currentColor" : "none"}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

function ProgressBar({ value = 0, tone = "bg-action" }) {
  const percentage = Math.max(0, Math.min(100, Number(value) || 0));

  return (
    <div
      className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted"
      aria-hidden="true"
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-500",
          tone
        )}
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
}

function SectionHeading({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-action-soft text-brand">
          <Icon size={17} aria-hidden="true" />
        </span>

        <div className="min-w-0">
          <h2 className="text-sm font-bold text-content">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-xs leading-5 text-content-muted">
              {description}
            </p>
          ) : null}
        </div>
      </div>

      {action}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, detail, children }) {
  return (
    <article className="min-w-0 rounded-xl border border-line bg-surface-white p-4">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-content-muted">
          <Icon size={15} aria-hidden="true" />
        </span>

        <p className="text-xs font-medium text-content-muted">{label}</p>
      </div>

      <p className="mt-4 text-2xl font-bold leading-none tabular-nums text-content">
        {value}
      </p>

      {detail ? (
        <p className="mt-2 text-xs text-content-muted">{detail}</p>
      ) : null}

      {children ? <div className="mt-3">{children}</div> : null}
    </article>
  );
}

function ProfileSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading profile"
      className="mx-auto max-w-5xl animate-pulse space-y-5 p-3 sm:p-5"
    >
      <div className="h-5 w-20 rounded bg-surface-muted" />

      <div className="rounded-xl border border-line bg-surface-white p-5">
        <div className="flex items-center gap-4">
          <div className="h-20 w-20 shrink-0 rounded-2xl bg-surface-muted" />
          <div className="flex-1 space-y-3">
            <div className="h-5 w-40 rounded bg-surface-muted" />
            <div className="h-3 w-52 max-w-full rounded bg-surface-muted" />
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="h-32 rounded-xl bg-surface-muted"
          />
        ))}
      </div>

      <div className="h-64 rounded-xl bg-surface-muted" />
    </div>
  );
}

function EmptyFeedback() {
  return (
    <div className="mt-5 rounded-xl border border-dashed border-line px-5 py-12 text-center">
      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-content-subtle">
        <MessageSquare size={19} aria-hidden="true" />
      </span>

      <h3 className="mt-3 text-sm font-semibold text-content">
        No public feedback yet
      </h3>

      <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-content-muted">
        Reviews will appear here after completed errands receive feedback.
      </p>
    </div>
  );
}

function ProfileError({ error, onRetry }) {
  return (
    <div className="mx-auto max-w-5xl p-3 sm:p-5">
      <div
        role="alert"
        className="rounded-xl border border-danger-border bg-danger-soft px-5 py-12 text-center"
      >
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-surface-white text-danger">
          <AlertCircle size={23} aria-hidden="true" />
        </span>

        <h2 className="mt-4 text-base font-bold text-danger-text">
          Profile unavailable
        </h2>

        <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-danger-text">
          {error || "This profile could not be found."}
        </p>

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <BackButton>Go back</BackButton>

          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="btn-secondary"
            >
              <RefreshCw size={15} aria-hidden="true" />
              Try again
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function IdentitySection({ profile, roles, name }) {
  return (
    <section className="rounded-xl border border-line bg-surface-white p-5 sm:p-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-4">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden shadow-[0_2px_5px_var(--erander-shadow-ink)] rounded-2xl p-0.5 border border-line bg-brand-surface text-xl font-bold text-brand">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={`${name}'s profile`}
                className="h-full w-full object-cover rounded-2xl"
              />
            ) : (
              initials(name)
            )}
          </div>

          <div className="min-w-0">
            <h1 className="break-words text-xl font-extrabold text-brand-deep tracking-tight text-content sm:text-2xl">
              {name}
            </h1>

            <p className="mt-1 flex items-center gap-1.5 text-xs text-content-muted">
              <CalendarDays size={13} aria-hidden="true" />
              Member since {formatMonthYear(profile.created_at)}
            </p>
          </div>
        </div>

        {roles.length ? (
          <div className="flex flex-wrap gap-2 sm:ml-auto sm:justify-end">
            {roles.map((role) => (
              <span
                key={role}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted px-3 py-1.5 text-xs font-semibold text-content"
              >
                <BadgeCheck
                  size={13}
                  className="text-brand"
                  aria-hidden="true"
                />
                {ROLE_LABEL[role] || role}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <div className="mt-5 flex items-start gap-2 border-t border-line-soft pt-4 text-xs leading-5 text-content-muted">
        <ShieldCheck
          size={15}
          className="mt-0.5 shrink-0 text-content-subtle"
          aria-hidden="true"
        />
        <p>
          {profile.kind === "business"
            ? "Only public business details are shown. Contact details, registration and team information stay private."
            : "Verification status is managed separately by ERANDER and is not displayed on this public profile."}
        </p>
      </div>
    </section>
  );
}

function BusinessAbout({ profile }) {
  const rows = [
    ["Industry", profile.industry],
    ["Business type", profile.business_type],
    ["Company size", profile.company_size],
    ["Established", profile.year_established],
    ["Country", profile.country_code],
    ["Errands completed", profile.completed_errands],
  ].filter(([, value]) => value !== null && value !== undefined && value !== "");

  return (
    <section className="rounded-xl border border-line bg-surface-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-extrabold text-content">About this business</h2>
        {profile.verified ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
            <BadgeCheck size={12} aria-hidden="true" /> Verified business
          </span>
        ) : null}
      </div>
      {profile.description ? (
        <p className="mt-3 whitespace-pre-line text-sm leading-6 text-content-muted">{profile.description}</p>
      ) : null}
      {rows.length ? (
        <dl className="mt-4 grid gap-3 sm:grid-cols-3">
          {rows.map(([label, value]) => (
            <div key={label} className="rounded-xl bg-surface-muted px-3.5 py-3">
              <dt className="text-[11px] font-bold uppercase tracking-wide text-content-subtle">{label}</dt>
              <dd className="mt-1 text-sm font-semibold text-content">{String(value)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {profile.website ? (
        <a
          href={profile.website}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="mt-4 inline-block text-xs font-bold text-brand-navy underline"
        >
          Visit website
        </a>
      ) : null}
    </section>
  );
}

function ReliabilitySection({ reliability }) {
  const timely = Number(reliability?.timely_responses ?? 0);
  const missed = Number(reliability?.missed_responses ?? 0);
  const total = timely + missed;
  const percentage = total
    ? Math.round((timely / total) * 100)
    : null;

  return (
    <section className="rounded-xl border border-line bg-surface-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeading
          icon={Clock3}
          title="Response reliability"
          description="How consistently this erander responds to requests."
        />

        {percentage !== null ? (
          <span className="text-sm font-bold tabular-nums text-content">
            {percentage}%
            <span className="ml-1 text-xs font-medium text-content-muted">
              timely
            </span>
          </span>
        ) : null}
      </div>

      <div className="mt-5">
        <ProgressBar value={percentage ?? 0} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-surface-muted p-3.5">
          <div className="flex items-center gap-2 text-content-muted">
            <Clock3 size={14} aria-hidden="true" />
            <span className="text-xs">Timely responses</span>
          </div>

          <p className="mt-2 text-xl font-bold tabular-nums text-content">
            {timely}
          </p>
        </div>

        <div className="rounded-lg bg-surface-muted p-3.5">
          <div className="flex items-center gap-2 text-content-muted">
            <TimerOff size={14} aria-hidden="true" />
            <span className="text-xs">Missed responses</span>
          </div>

          <p className="mt-2 text-xl font-bold tabular-nums text-content">
            {missed}
          </p>
        </div>
      </div>

      {!total ? (
        <p className="mt-3 text-xs text-content-muted">
          No reliability events recorded yet.
        </p>
      ) : null}
    </section>
  );
}

function RatingBreakdown({ distribution, total }) {
  return (
    <ul className="space-y-2" aria-label="Rating breakdown">
      {[5, 4, 3, 2, 1].map((number) => {
        const count = distribution[number] || 0;
        const percentage = total ? (count / total) * 100 : 0;

        return (
          <li
            key={number}
            className="flex items-center gap-3 text-xs"
          >
            <span className="flex w-7 shrink-0 items-center gap-1 font-semibold tabular-nums text-content-muted">
              {number}
              <Star
                size={11}
                fill="currentColor"
                className="text-warning"
                aria-hidden="true"
              />
            </span>

            <ProgressBar value={percentage} tone="bg-warning" />

            <span className="w-6 shrink-0 text-right tabular-nums text-content-muted">
              {count}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function FeedbackSection({
  reviews,
  rating,
  distribution,
  reviewCount,
}) {
  return (
    <section className="rounded-xl border border-line bg-surface-white p-5 sm:p-6">
      <SectionHeading
        icon={MessageSquare}
        title="Feedback"
        description="Reviews from people who completed errands with this account."
        action={
          reviewCount > 0 ? (
            <span className="text-xs font-medium text-content-muted">
              {reviewCount} {reviewCount === 1 ? "review" : "reviews"}
            </span>
          ) : null
        }
      />

      {!reviews.length ? (
        <EmptyFeedback />
      ) : (
        <>
          <div className="mt-6 grid gap-5 border-b border-line-soft pb-6 sm:grid-cols-[160px_1fr] sm:items-center">
            <div>
              <p className="text-4xl font-bold leading-none tabular-nums text-content">
                {rating.average_rating ?? "—"}
              </p>

              <div className="mt-2">
                <Stars rating={rating.average_rating} size={15} />
              </div>

              <p className="mt-1 text-xs text-content-muted">
                Average rating
              </p>
            </div>

            <RatingBreakdown
              distribution={distribution}
              total={reviews.filter((review) => Number(review.rating) > 0).length}
            />
          </div>

          <ul className="mt-5 divide-y divide-line-soft">
            {reviews.map((review) => (
              <li key={review.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-bold uppercase text-content-muted">
                    {(review.reviewer_role || "U").charAt(0)}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                      <Stars rating={review.rating} />

                      <span className="text-[11px] text-content-muted">
                        <span className="capitalize">
                          {review.reviewer_role || "Member"}
                        </span>
                        {review.created_at ? (
                          <> · {formatDate(review.created_at)}</>
                        ) : null}
                      </span>
                    </div>

                    {review.feedback ? (
                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-content">
                        {review.feedback}
                      </p>
                    ) : (
                      <p className="mt-2 text-xs italic text-content-muted">
                        No written feedback provided.
                      </p>
                    )}

                    {review.reference_code ? (
                      <p className="mt-2 text-[11px] text-content-subtle">
                        Errand {review.reference_code}
                      </p>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export default function PublicProfilePage() {
  const { eranderId, profileId, businessId } = useParams();
  const isBusinessProfile = Boolean(businessId);
  const id = businessId || eranderId || profileId;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;

    setLoading(true);
    setError("");

    try {
      const response = isBusinessProfile ? await getPublicBusinessProfile(id) : await getPublicProfile(id);

      if (requestId !== requestIdRef.current) return;

      setData(response?.data ?? response);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;

      setError(err?.message || "Unable to load this profile.");
      setData(null);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [id, isBusinessProfile]);

  useEffect(() => {
    load();

    return () => {
      requestIdRef.current += 1;
    };
  }, [load]);

  const reviews = data?.reviews || [];

  const distribution = useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

    reviews.forEach((review) => {
      const value = Number(review.rating);

      if (value > 0) {
        const rounded = Math.min(5, Math.max(1, Math.round(value)));
        counts[rounded] += 1;
      }
    });

    return counts;
  }, [reviews]);

  if (loading) {
    return (
      <DashboardLayout title="Public profile">
        <ProfileSkeleton />
      </DashboardLayout>
    );
  }

  if (error || !data?.profile) {
    return (
      <DashboardLayout title="Public profile">
        <ProfileError
          error={error || "This profile is unavailable."}
          onRetry={error ? load : null}
        />
      </DashboardLayout>
    );
  }

  const profile = data.profile;
  const rating = data.rating || {};
  const roles = profile.user_roles || [];
  const isErander = roles.includes("erander");

  const positive = Number(rating.positive_percent ?? 0);
  const reviewCount = Number(rating.review_count ?? 0);
  const name = profile.name || (isBusinessProfile ? "Business" : "ERANDER member");

  return (
    <DashboardLayout
      title={isBusinessProfile ? "Business profile" : "Public profile"}
      description={isBusinessProfile ? "Public business details and feedback." : "Public identity, reliability and feedback."}
    >
      <main className="mx-auto max-w-5xl space-y-5 p-3 sm:p-5">
        <BackButton>Back</BackButton>

        <IdentitySection
          profile={profile}
          roles={roles}
          name={name}
        />

        {isBusinessProfile ? <BusinessAbout profile={profile} /> : null}

        <section
          aria-label="Rating summary"
          className="grid gap-3 sm:grid-cols-3"
        >
          <StatCard
            icon={Star}
            label="Average rating"
            value={
              rating.average_rating != null
                ? `${rating.average_rating}/5`
                : "—"
            }
            detail="Based on public reviews"
          >
            <Stars rating={rating.average_rating} />
          </StatCard>

          <StatCard
            icon={ThumbsUp}
            label="Positive feedback"
            value={`${positive}%`}
            detail="Ratings of 4 or 5 stars"
          >
            <ProgressBar value={positive} />
          </StatCard>

          <StatCard
            icon={MessageSquare}
            label="Reviews received"
            value={reviewCount}
            detail="Feedback from completed errands"
          />
        </section>

        {isErander ? (
          <ReliabilitySection reliability={data.reliability} />
        ) : null}

        <FeedbackSection
          reviews={reviews}
          rating={rating}
          distribution={distribution}
          reviewCount={reviewCount}
        />
      </main>
    </DashboardLayout>
  );
}
