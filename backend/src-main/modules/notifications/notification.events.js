import { getDatabasePool } from "../../config/database.js";
import { notifyUser, notifyUsers } from "./notification.service.js";

/**
 * Business approvers: the people named in the approval policy, or (when no
 * policy names anyone) every active owner, admin and manager.
 */
export async function getBusinessApproverIds(businessId, excludeUserId = null) {
  const db = getDatabasePool();
  const policy = await db.query(
    `SELECT approver_user_ids FROM public.business_approval_policies WHERE business_id = $1 LIMIT 1`,
    [businessId],
  );
  const named = policy.rows[0]?.approver_user_ids;
  if (Array.isArray(named) && named.length) return named.filter((id) => id !== excludeUserId);

  const members = await db.query(
    `SELECT user_id FROM public.business_members
      WHERE business_id = $1 AND membership_status = 'active'
        AND (membership_role IN ('owner', 'admin', 'manager') OR permissions ? 'manage_approvals')`,
    [businessId],
  );
  return members.rows.map((row) => row.user_id).filter((id) => id !== excludeUserId);
}

export function notifyApprovalRequested({ businessId, requestId, requesterId, amount, currency }) {
  return getBusinessApproverIds(businessId, requesterId)
    .then((ids) =>
      notifyUsers(ids, {
        type: "business_approval_requested",
        title: "Approval needed",
        body: `A team member asked for approval of ${currency} ${amount}. Review it so the work can continue.`,
        actionUrl: "/business/approvals",
        entityType: "business_approval_request",
        entityId: requestId,
        data: { business_id: businessId, request_id: requestId },
        dedupeKey: `business_approval_requested:${requestId}`,
      }),
    )
    .catch((error) => console.error("Approval request notification:", error?.message));
}

export function notifyApprovalDecision({ requesterId, requestId, businessId, decision, note }) {
  if (!requesterId) return Promise.resolve();
  const approved = decision === "approved";
  return notifyUser({
    recipientId: requesterId,
    type: approved ? "business_approval_approved" : "business_approval_rejected",
    title: approved ? "Your request was approved" : "Your request was not approved",
    body: note
      ? `${approved ? "Approved" : "Not approved"}: ${note}`
      : approved
        ? "You can now go ahead and fund the errand."
        : "Open the request to see what to change.",
    actionUrl: "/business/approvals",
    entityType: "business_approval_request",
    entityId: requestId,
    data: { business_id: businessId, request_id: requestId, decision },
    dedupeKey: `business_approval_decision:${requestId}:${decision}`,
  }).catch((error) => console.error("Approval decision notification:", error?.message));
}

/** Tell the owner and admins of a business when its verification status changes. */
export async function notifyBusinessVerification({ businessId, name, status, reason }) {
  try {
    const members = await getDatabasePool().query(
      `SELECT user_id FROM public.business_members
        WHERE business_id = $1 AND membership_status = 'active' AND membership_role IN ('owner', 'admin')`,
      [businessId],
    );
    const label = { verified: "verified", rejected: "not verified", pending: "back under review" }[status] || status;
    return notifyUsers(
      members.rows.map((row) => row.user_id),
      {
        type: "business_verification",
        title: `${name || "Your business"} is ${label}`,
        body: reason || "Open your business dashboard for details.",
        actionUrl: "/business",
        entityType: "business",
        entityId: businessId,
        dedupeKey: `business_verification:${businessId}:${status}:${Date.now()}`,
      },
    );
  } catch (error) {
    console.error("Business verification notification:", error?.message);
    return null;
  }
}

export function notifyAccountStatus({ profileId, status, reason }) {
  const copy = {
    active: ["Your account is active again", "Your ERANDER account has been reactivated."],
    suspended: ["Your account was suspended", "Your account has been suspended. Contact support if you think this is a mistake."],
    deactivated: ["Your account was deactivated", "Your account has been deactivated."],
  }[status];
  if (!copy) return Promise.resolve();
  return notifyUser({
    recipientId: profileId,
    type: "account_status",
    title: copy[0],
    body: reason ? `${copy[1]} Reason: ${reason}` : copy[1],
    actionUrl: "/dashboard/support",
    entityType: "profile",
    entityId: profileId,
    dedupeKey: `account_status:${profileId}:${status}:${Date.now()}`,
  }).catch((error) => console.error("Account status notification:", error?.message));
}
