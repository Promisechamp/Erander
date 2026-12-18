import { getDatabasePool } from "../../config/database.js";
import { hasBusinessPermission } from "../../middleware/businessPermissions.js";
import { hasAdminPermission } from "../admin/auth/adminPermissions.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Small "needs attention" counters for the sidebar of each workspace.
 * Each counter is independent: a failing query yields 0 for that item only,
 * so one bad count never blanks the navigation.
 */
async function safe(name, db, sql, params = []) {
  try {
    const result = await db.query(sql, params);
    return Number(result.rows[0]?.n || 0);
  } catch (error) {
    console.error(`Nav count '${name}' failed:`, error?.message);
    return 0;
  }
}

const respond = (res, counts) => {
  res.set("Cache-Control", "no-store");
  return res.json({ success: true, data: { counts } });
};

/* ------------------------------ personal ------------------------------ */

export async function getPersonalNavCounts(req, res, next) {
  try {
    const db = getDatabasePool();
    const me = req.user.id;
    const [notifications, messages, support, directAssignments, myOffers, myErrands] = await Promise.all([
      safe("notifications", db, `SELECT count(*) AS n FROM public.user_notifications n
        WHERE n.recipient_id = $1 AND n.read_at IS NULL
          AND COALESCE(n.data->>'business_id', '') = ''
          AND NOT EXISTS (SELECT 1 FROM public.erands e WHERE e.id = n.entity_id AND e.business_id IS NOT NULL)`, [me]),
      safe("messages", db, `SELECT count(*) AS n FROM public.erand_chat_participants cp
        JOIN public.erand_chats c ON c.id = cp.chat_id AND c.chat_type = 'customer_erander'
        WHERE cp.profile_id = $1 AND cp.hidden_at IS NULL AND cp.archived_at IS NULL
          AND EXISTS (SELECT 1 FROM public.erand_chat_messages m WHERE m.chat_id = cp.chat_id AND m.sender_id <> cp.profile_id
                       AND (cp.last_read_at IS NULL OR m.created_at > cp.last_read_at))`, [me]),
      safe("support", db, `SELECT count(*) AS n FROM public.support_tickets
        WHERE user_id = $1 AND business_id IS NULL AND status = 'awaiting_user'`, [me]),
      safe("direct_assignments", db, `SELECT count(*) AS n FROM public.erand_direct_assignments
        WHERE erander_id = $1 AND status = 'pending' AND expires_at > NOW()`, [me]),
      safe("my_offers", db, `SELECT count(*) AS n FROM public.erand_offers o
        WHERE o.offered_by = $1 AND o.status = 'pending'
          AND o.negotiation_current_proposer IS NOT NULL AND o.negotiation_current_proposer <> $1`, [me]),
      safe("my_errands", db, `SELECT count(*) AS n FROM public.erands e
        WHERE e.requested_by = $1 AND e.business_id IS NULL AND e.deleted_at IS NULL
          AND (e.status = 'awaiting_funding'
            OR EXISTS (SELECT 1 FROM public.erand_offers o WHERE o.erand_id = e.id AND o.status = 'pending'
                        AND COALESCE(o.negotiation_current_proposer, o.offered_by) <> $1))`, [me]),
    ]);
    return respond(res, {
      notifications, messages, support,
      direct_assignments: directAssignments,
      my_offers: myOffers,
      my_errands: myErrands,
    });
  } catch (error) { return next(error); }
}

/* ------------------------------ business ------------------------------ */

export async function getBusinessNavCounts(req, res, next) {
  try {
    const businessId = req.business?.business_id;
    if (!UUID.test(String(businessId || ""))) return respond(res, {});
    const db = getDatabasePool();
    const me = req.user.id;
    const can = (permission, roles) => hasBusinessPermission(req.business, permission, { defaultRoles: roles });
    const canApprove = can("manage_approvals", ["owner", "admin"]);
    const canMembers = can("manage_members", ["owner", "admin"]);

    const [notifications, messages, support, errands, approvals, members] = await Promise.all([
      safe("notifications", db, `SELECT count(*) AS n FROM public.user_notifications n
        WHERE n.recipient_id = $1 AND n.read_at IS NULL
          AND (n.data->>'business_id' = $2::text
            OR EXISTS (SELECT 1 FROM public.erands e WHERE e.id = n.entity_id AND e.business_id = $2::uuid))`, [me, businessId]),
      safe("messages", db, `SELECT count(*) AS n FROM public.erand_chats c
        JOIN public.erand_chat_participants cp ON cp.chat_id = c.id AND cp.profile_id = $1
        JOIN public.erands e ON e.id = c.erand_id AND e.business_id = $2::uuid
        WHERE cp.hidden_at IS NULL AND cp.archived_at IS NULL
          AND EXISTS (SELECT 1 FROM public.erand_chat_messages m WHERE m.chat_id = c.id AND m.sender_id <> cp.profile_id
                       AND (cp.last_read_at IS NULL OR m.created_at > cp.last_read_at))`, [me, businessId]),
      safe("support", db, `SELECT count(*) AS n FROM public.support_tickets
        WHERE business_id = $1::uuid AND status = 'awaiting_user'`, [businessId]),
      safe("errands", db, `SELECT count(*) AS n FROM public.erands e
        WHERE e.business_id = $1::uuid AND e.deleted_at IS NULL
          AND (e.status = 'awaiting_funding'
            OR EXISTS (SELECT 1 FROM public.erand_offers o WHERE o.erand_id = e.id AND o.status = 'pending'
                        AND COALESCE(o.negotiation_current_proposer, o.offered_by) <> $2))`, [businessId, me]),
      canApprove
        ? safe("approvals", db, `SELECT count(*) AS n FROM public.business_approval_requests
            WHERE business_id = $1::uuid AND status = 'pending'`, [businessId])
        : Promise.resolve(0),
      canMembers
        ? safe("members", db, `SELECT count(*) AS n FROM public.business_membership_invitations
            WHERE business_id = $1::uuid AND status = 'pending' AND expires_at > NOW()`, [businessId])
        : Promise.resolve(0),
    ]);
    return respond(res, { notifications, messages, support, errands, approvals, members });
  } catch (error) { return next(error); }
}

/* -------------------------------- admin -------------------------------- */

export async function getAdminNavCounts(req, res, next) {
  try {
    const db = getDatabasePool();
    const admin = req.admin;
    const gated = (permission, name, sql) =>
      hasAdminPermission(admin, permission) ? safe(name, db, sql) : Promise.resolve(0);

    const [verification, disputes, chats, withdrawals, fundReleases, securityDeposits, reconciliation, support] = await Promise.all([
      gated("verification:read", "verification", `SELECT count(*) AS n FROM public.businesses WHERE verification_status = 'pending'`),
      gated("disputes:read", "disputes", `SELECT count(*) AS n FROM public.erands WHERE status = 'disputed' AND deleted_at IS NULL`),
      gated("chats:read", "chats", `SELECT count(*) AS n FROM public.erand_chat_reports WHERE status IN ('open', 'under_review')`),
      gated("withdrawals:read", "withdrawals", `SELECT count(*) AS n FROM public.withdrawal_requests WHERE status = 'pending'`),
      gated("finance:read", "fund_releases", `SELECT count(*) AS n FROM public.erand_fund_release_requests WHERE status = 'pending'`),
      gated("security_deposits:read", "security_deposits", `SELECT count(*) AS n FROM public.erander_security_deposit_claims WHERE status = 'submitted'`),
      gated("reconciliation:read", "reconciliation", `SELECT count(*) AS n FROM public.financial_reconciliation_issues WHERE status = 'open'`),
      gated("support:read", "support", `SELECT count(*) AS n FROM public.support_tickets WHERE status IN ('open', 'in_progress')`),
    ]);
    return respond(res, { verification, disputes, chats, withdrawals, fund_releases: fundReleases, security_deposits: securityDeposits, reconciliation, support });
  } catch (error) { return next(error); }
}
