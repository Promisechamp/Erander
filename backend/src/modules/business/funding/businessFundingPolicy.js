import { hasBusinessPermission } from "../../../middleware/businessPermissions.js";

function minorUnits(value) {
  const text = String(value ?? "0").trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  return BigInt(whole) * 100n + BigInt((fraction + "00").slice(0, 2));
}

function exceeds(limit, used) {
  const cap = minorUnits(limit);
  const current = minorUnits(used);
  return cap !== null && current !== null && current > cap;
}

function wouldExceed(limit, committed, requested) {
  const cap = minorUnits(limit);
  const current = minorUnits(committed);
  const next = minorUnits(requested);
  return cap !== null && current !== null && next !== null && current + next > cap;
}

export class BusinessFundingPolicyError extends Error {
  constructor(message, status = 409) {
    super(message);
    this.name = "BusinessFundingPolicyError";
    this.status = status;
  }
}

/**
 * Enforces the business member's funding permission and configured limits
 * inside the caller's existing payment transaction. It deliberately does not
 * implement a second wallet: callers use the shared wallets and
 * wallet_transactions tables for business-wallet debits, or the existing
 * Paystack payment pipeline.
 */
export async function authorizeBusinessErrandFunding({ client, errand, userId, amount, currencyCode }) {
  if (!errand?.business_id) return null;

  const businessId = errand.business_id;
  const currency = String(currencyCode || "").trim().toUpperCase();

  // Serialize business-wide budget checks across different members and errands.
  await client.query(`SELECT id FROM public.businesses WHERE id = $1 FOR UPDATE`, [businessId]);

  const membershipResult = await client.query(
    `SELECT id, membership_role, membership_status, permissions
       FROM public.business_members
      WHERE business_id = $1 AND user_id = $2
      FOR UPDATE`,
    [businessId, userId],
  );
  const membership = membershipResult.rows[0];
  if (!membership || membership.membership_status !== "active") {
    throw new BusinessFundingPolicyError("An active business membership is required to fund this errand.", 403);
  }
  if (!hasBusinessPermission(membership, "fund_errands", { defaultRoles: ["owner"] })) {
    throw new BusinessFundingPolicyError("Your business membership does not have permission to fund errands. Ask a business owner or administrator to grant funding permission.", 403);
  }

  const limitResult = await client.query(
    `SELECT per_errand_limit, daily_limit, weekly_limit, monthly_limit
       FROM public.business_member_spending_limits
      WHERE business_id = $1 AND user_id = $2 AND currency_code = $3`,
    [businessId, userId, currency],
  );
  const limits = limitResult.rows[0];
  if (limits) {
    if (limits.per_errand_limit && exceeds(limits.per_errand_limit, amount)) {
      throw new BusinessFundingPolicyError("This errand exceeds your per-errand spending limit. Ask a business administrator to review the limit or fund the errand.");
    }

    const usageResult = await client.query(
      `SELECT
         COALESCE(SUM(o.proposed_total), 0)::text AS all_time,
         COALESCE(SUM(o.proposed_total) FILTER (WHERE e.created_at >= date_trunc('day', NOW())), 0)::text AS daily,
         COALESCE(SUM(o.proposed_total) FILTER (WHERE e.created_at >= date_trunc('week', NOW())), 0)::text AS weekly,
         COALESCE(SUM(o.proposed_total) FILTER (WHERE e.created_at >= date_trunc('month', NOW())), 0)::text AS monthly
       FROM public.erands e
       JOIN public.erand_offers o ON o.id = e.accepted_offer_id AND o.erand_id = e.id
      WHERE e.business_id = $1
        AND e.requested_by = $2
        AND e.currency_code = $3
        AND e.status NOT IN ('draft', 'cancelled', 'expired')
        AND e.id <> $4`,
      [businessId, userId, currency, errand.id],
    );
    const usage = usageResult.rows[0] || {};
    if (limits.daily_limit && wouldExceed(limits.daily_limit, usage.daily, amount)) {
      throw new BusinessFundingPolicyError("This funding request would exceed your daily business spending limit.");
    }
    if (limits.weekly_limit && wouldExceed(limits.weekly_limit, usage.weekly, amount)) {
      throw new BusinessFundingPolicyError("This funding request would exceed your weekly business spending limit.");
    }
    if (limits.monthly_limit && wouldExceed(limits.monthly_limit, usage.monthly, amount)) {
      throw new BusinessFundingPolicyError("This funding request would exceed your monthly business spending limit.");
    }
  }

  const budgetsResult = await client.query(
    `SELECT b.id, b.name, b.amount_limit::text, b.currency_code, b.period,
            COALESCE(SUM(o.proposed_total), 0)::text AS committed_amount
       FROM public.business_budgets b
       LEFT JOIN public.erands e
         ON e.business_id = b.business_id
        AND e.currency_code = b.currency_code
        AND e.status NOT IN ('draft', 'cancelled', 'expired')
        AND e.id <> $3
        AND e.created_at >= GREATEST(
          b.starts_at,
          CASE b.period
            WHEN 'weekly' THEN date_trunc('week', NOW())
            WHEN 'monthly' THEN date_trunc('month', NOW())
            WHEN 'quarterly' THEN date_trunc('quarter', NOW())
            WHEN 'yearly' THEN date_trunc('year', NOW())
            ELSE b.starts_at
          END
        )
        AND (b.ends_at IS NULL OR e.created_at < b.ends_at)
       LEFT JOIN public.erand_offers o ON o.id = e.accepted_offer_id AND o.erand_id = e.id
      WHERE b.business_id = $1
        AND b.currency_code = $2
        AND b.is_active = TRUE
        AND b.starts_at <= NOW()
        AND (b.ends_at IS NULL OR b.ends_at > NOW())
      GROUP BY b.id
      ORDER BY b.id`,
    [businessId, currency, errand.id],
  );

  for (const budget of budgetsResult.rows) {
    if (wouldExceed(budget.amount_limit, budget.committed_amount, amount)) {
      throw new BusinessFundingPolicyError(`The ${budget.name} business budget has been reached. An administrator must review the budget before this errand can be funded.`);
    }
  }

  const policyResult = await client.query(
    `SELECT id, enabled, currency_code, approval_threshold::text,
            require_approval_for_all_errands
       FROM public.business_approval_policies
      WHERE business_id = $1
      FOR UPDATE`,
    [businessId],
  );
  const policy = policyResult.rows[0];
  const thresholdApplies = policy && policy.enabled && policy.currency_code === currency;
  const needsApproval = Boolean(thresholdApplies && (
    policy.require_approval_for_all_errands ||
    (minorUnits(amount) ?? 0n) > (minorUnits(policy.approval_threshold) ?? 0n)
  ));

  if (needsApproval) {
    const approvedResult = await client.query(
      `SELECT id, amount::text, currency_code
         FROM public.business_approval_requests
        WHERE business_id = $1 AND errand_id = $2 AND status = 'approved'
        ORDER BY reviewed_at DESC NULLS LAST, created_at DESC
        LIMIT 1`,
      [businessId, errand.id],
    );
    const approved = approvedResult.rows[0];
    const approvedMatches = approved && approved.currency_code === currency &&
      minorUnits(approved.amount) === minorUnits(amount);

    if (!approvedMatches) {
      // Never create a request here. Approval is requested once, explicitly,
      // through requestFundingApproval before the funding modal is usable.
      const state = await readApprovalState(client, businessId, errand.id, currency, amount);
      return {
        approvalRequired: true,
        approvalStatus: state.status,
        approvalRequestId: state.requestId,
        businessId,
        membershipId: membership.id,
        membershipRole: membership.membership_role,
      };
    }
  }

  return {
    approvalRequired: false,
    approvalStatus: needsApproval ? "approved" : "not_required",
    businessId,
    membershipId: membership.id,
    membershipRole: membership.membership_role,
    approvalPolicyId: policy?.id || null,
  };
}


/** Latest request state for an errand: none | pending | approved | rejected. */
async function readApprovalState(db, businessId, errandId, currency, amount) {
  const result = await db.query(
    `SELECT id, status, amount::text, currency_code, requested_by, reviewed_at, review_note, created_at
       FROM public.business_approval_requests
      WHERE business_id = $1 AND errand_id = $2 AND status IN ('pending', 'approved', 'rejected')
      ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, created_at DESC
      LIMIT 3`,
    [businessId, errandId],
  );
  const rows = result.rows;
  const pending = rows.find((row) => row.status === "pending");
  if (pending) return { status: "pending", requestId: pending.id, request: pending };
  const approved = rows.find((row) => row.status === "approved" && row.currency_code === currency && minorUnits(row.amount) === minorUnits(amount));
  if (approved) return { status: "approved", requestId: approved.id, request: approved };
  // A rejection only counts while it is the latest decision for this amount.
  const rejected = rows.find((row) => row.status === "rejected" && row.currency_code === currency && minorUnits(row.amount) === minorUnits(amount));
  if (rejected) return { status: "rejected", requestId: rejected.id, request: rejected };
  return { status: "none", requestId: null, request: null };
}

/** Read-only approval state for the funding summary (no side effects). */
export async function getFundingApprovalState({ db, errand, amount, currencyCode }) {
  if (!errand?.business_id) return { required: false, status: "not_required", requestId: null, request: null };
  const businessId = errand.business_id;
  const currency = String(currencyCode || "").trim().toUpperCase();
  const policyResult = await db.query(
    `SELECT enabled, currency_code, approval_threshold::text, require_approval_for_all_errands
       FROM public.business_approval_policies WHERE business_id = $1`,
    [businessId],
  );
  const policy = policyResult.rows[0];
  const applies = policy && policy.enabled && policy.currency_code === currency;
  const required = Boolean(applies && (
    policy.require_approval_for_all_errands ||
    (minorUnits(amount) ?? 0n) > (minorUnits(policy.approval_threshold) ?? 0n)
  ));
  if (!required) return { required: false, status: "not_required", requestId: null, request: null };
  const state = await readApprovalState(db, businessId, errand.id, currency, amount);
  return { required: true, ...state };
}

/**
 * Creates the single approval request for an errand's funding. Idempotent:
 * an existing pending request is returned instead of a new one, and an
 * already-approved request for the same amount is never duplicated. A stale
 * approval for a different amount is cancelled so only one approval is ever
 * live per errand.
 */
export async function requestFundingApproval({ client, errand, userId, amount, currencyCode, reason }) {
  const businessId = errand.business_id;
  const currency = String(currencyCode || "").trim().toUpperCase();

  // Serialise concurrent clicks on the same errand.
  await client.query(`SELECT id FROM public.erands WHERE id = $1 FOR UPDATE`, [errand.id]);

  const membership = (await client.query(
    `SELECT id, membership_role, membership_status, permissions
       FROM public.business_members WHERE business_id = $1 AND user_id = $2`,
    [businessId, userId],
  )).rows[0];
  if (!membership || membership.membership_status !== "active") {
    throw new BusinessFundingPolicyError("An active business membership is required to request approval.", 403);
  }
  if (!hasBusinessPermission(membership, "fund_errands", { defaultRoles: ["owner"] })) {
    throw new BusinessFundingPolicyError("Your business membership does not have permission to fund errands.", 403);
  }

  const state = await readApprovalState(client, businessId, errand.id, currency, amount);
  if (state.status === "pending" || state.status === "approved") {
    return { created: false, status: state.status, request: state.request };
  }

  await client.query(
    `UPDATE public.business_approval_requests
        SET status = 'cancelled', updated_at = NOW()
      WHERE business_id = $1 AND errand_id = $2 AND status = 'approved'`,
    [businessId, errand.id],
  );
  const created = await client.query(
    `INSERT INTO public.business_approval_requests
       (business_id, errand_id, requested_by, amount, currency_code, reason)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, status, amount::text, currency_code, requested_by, created_at`,
    [businessId, errand.id, userId, amount, currency, reason || "Approval required before business errand funding."],
  );
  return { created: true, status: "pending", request: created.rows[0] };
}
