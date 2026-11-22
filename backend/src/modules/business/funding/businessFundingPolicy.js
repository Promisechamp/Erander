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

export class BusinessFundingPolicyError extends Error {
  constructor(message, status = 409) {
    super(message);
    this.name = "BusinessFundingPolicyError";
    this.status = status;
  }
}

/**
 * Enforces the business member's funding permission and configured limits
 * inside the caller's existing payment transaction. This does not debit or
 * reuse a personal ERANDER wallet. The payment continues through the existing
 * provider checkout and is recorded against the business errand.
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
  const permissions = membership.permissions || {};
  const canFund = membership.membership_role === "owner" || permissions.fund_errands === true;
  if (!canFund) {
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
        AND e.status NOT IN ('draft', 'cancelled', 'expired')`,
      [businessId, userId, currency],
    );
    const usage = usageResult.rows[0] || {};
    if (limits.daily_limit && exceeds(limits.daily_limit, usage.daily)) {
      throw new BusinessFundingPolicyError("This funding request would exceed your daily business spending limit.");
    }
    if (limits.weekly_limit && exceeds(limits.weekly_limit, usage.weekly)) {
      throw new BusinessFundingPolicyError("This funding request would exceed your weekly business spending limit.");
    }
    if (limits.monthly_limit && exceeds(limits.monthly_limit, usage.monthly)) {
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
    [businessId, currency],
  );

  for (const budget of budgetsResult.rows) {
    if (exceeds(budget.amount_limit, budget.committed_amount)) {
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
      const existingPending = await client.query(
        `SELECT id FROM public.business_approval_requests
          WHERE business_id = $1 AND errand_id = $2 AND status = 'pending'
          ORDER BY created_at DESC LIMIT 1`,
        [businessId, errand.id],
      );
      let approvalRequestId = existingPending.rows[0]?.id || null;
      if (!approvalRequestId) {
        const created = await client.query(
          `INSERT INTO public.business_approval_requests
             (business_id, errand_id, requested_by, amount, currency_code, reason)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id`,
          [businessId, errand.id, userId, amount, currency, "Approval required before business errand funding."]
        );
        approvalRequestId = created.rows[0]?.id || null;
      }
      return {
        approvalRequired: true,
        approvalRequestId,
        businessId,
        membershipId: membership.id,
        membershipRole: membership.membership_role,
      };
    }
  }

  return {
    approvalRequired: false,
    businessId,
    membershipId: membership.id,
    membershipRole: membership.membership_role,
    approvalPolicyId: policy?.id || null,
  };
}
