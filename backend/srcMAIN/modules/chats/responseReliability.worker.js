import { getDatabasePool } from "../../config/database.js";

const INTERVAL_MS = 60 * 1000;
const DELIVERY_CONFIRMATION_GRACE_MINUTES = 5;
let timer = null;
let running = false;

/**
 * Evaluates response sessions using their precomputed availability-aware deadline.
 * Only sessions with a successfully persisted in-app notification are eligible.
 */
export async function runResponseReliabilityEvaluation() {
  if (running) return { skipped: true, reason: "worker_busy" };
  running = true;
  const db = getDatabasePool();
  try {
    const excluded = await db.query(
      `UPDATE public.erander_response_sessions
          SET status = 'excluded',
              notification_status = 'failed',
              excluded_reason = 'notification_confirmation_timeout',
              notification_error = 'The notification could not be confirmed within the delivery grace period.',
              evaluated_at = now()
        WHERE status = 'pending_delivery'
          AND created_at <= now() - ($1::text || ' minutes')::interval
        RETURNING id`,
      [DELIVERY_CONFIRMATION_GRACE_MINUTES]
    );

    // Marking a session missed and applying its private score adjustment must
    // be atomic. If the event write fails, the status update rolls back too,
    // allowing the next worker pass to retry safely. This also works when more
    // than one API instance runs the worker: PostgreSQL updates each row once.
    const evaluated = await db.query(
      `WITH expired AS (
         UPDATE public.erander_response_sessions
            SET status = 'missed', evaluated_at = now()
          WHERE status = 'pending'
            AND notification_status = 'delivered'
            AND response_due_at IS NOT NULL
            AND response_due_at <= now()
          RETURNING id
       ), outcomes AS (
         SELECT public.erander_record_response_outcome(
                  id,
                  'missed_response',
                  jsonb_build_object(
                    'reason', 'availability_aware_response_deadline_expired',
                    'evaluated_at', now()
                  )
                ) AS recorded
           FROM expired
       )
       SELECT COUNT(*)::integer AS evaluated_count,
              COUNT(*) FILTER (WHERE recorded)::integer AS events_recorded
         FROM outcomes`
    );

    return {
      notificationTimeoutsExcluded: excluded.rowCount,
      missedResponsesEvaluated: Number(evaluated.rows[0]?.evaluated_count || 0),
      reliabilityEventsRecorded: Number(evaluated.rows[0]?.events_recorded || 0),
    };
  } catch (error) {
    console.error("ERANDER response reliability worker failed:", error?.message || error);
    return { error: true };
  } finally {
    running = false;
  }
}

export function startResponseReliabilityWorker() {
  if (timer || process.env.ENABLE_RESPONSE_RELIABILITY_WORKER === "false") return;
  void runResponseReliabilityEvaluation();
  timer = setInterval(() => void runResponseReliabilityEvaluation(), INTERVAL_MS);
  timer.unref?.();
}

export function stopResponseReliabilityWorker() {
  if (timer) clearInterval(timer);
  timer = null;
}
