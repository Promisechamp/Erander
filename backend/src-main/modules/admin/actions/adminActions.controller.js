import { createClient } from "@supabase/supabase-js";
import { notifyAccountStatus, notifyBusinessVerification } from "../../notifications/notification.events.js";
import { getDatabasePool } from "../../../config/database.js";
import { hasAdminPermission } from "../auth/adminPermissions.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ADMIN_ROLES = ["super_admin", "finance_admin", "support_admin", "trust_safety_admin", "verification_admin", "operations_admin", "read_only_auditor"];

function fail(res, status, message, code = "ADMIN_ACTION_FAILED") {
  return res.status(status).json({ success: false, message, code });
}

function text(value, max = 1000) {
  return String(value ?? "").trim().slice(0, max);
}

function requirePermission(req, res, permission) {
  if (!hasAdminPermission(req.admin, permission)) {
    fail(res, 403, `You do not have permission to perform this action (${permission}).`, "ADMIN_PERMISSION_REQUIRED");
    return false;
  }
  return true;
}

function adminSupabase(req) {
  const accessToken = req.adminAccessToken;
  if (!accessToken) throw new Error("The administrator access token is not available for this operation. Sign in again.");
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase client configuration is incomplete.");
  return createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

async function writeAudit(client, req, { action, entityType, entityId, reason, before = {}, after = {}, metadata = {} }) {
  await client.query(
    `INSERT INTO public.audit_logs
       (actor_id, action, entity_type, entity_id, reason, before_data, after_data, metadata)
     VALUES ($1::uuid, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb)`,
    [req.admin.id, action, entityType, String(entityId), reason, JSON.stringify(before), JSON.stringify(after), JSON.stringify(metadata)]
  );
}

function rpcError(error) {
  const message = text(error?.message || error?.details || "The database operation failed.", 500);
  return message.replace(/\s+/g, " ");
}

export async function getProfileAdminRoles(req, res, next) {
  if (!requirePermission(req, res, "admin_roles:manage")) return;
  const { profileId } = req.params;
  if (!UUID.test(profileId)) return fail(res, 400, "A valid profile ID is required.", "INVALID_PROFILE_ID");
  try {
    const result = await getDatabasePool().query(
      `SELECT id, role_code, assignment_status, reason, assigned_at, assigned_by, revoked_at, revoked_by
         FROM public.admin_role_assignments
        WHERE profile_id = $1::uuid
        ORDER BY role_code`,
      [profileId]
    );
    return res.json({ success: true, data: { assignments: result.rows, availableRoles: ADMIN_ROLES } });
  } catch (error) { return next(error); }
}

export async function setProfileAdminRole(req, res) {
  if (!requirePermission(req, res, "admin_roles:manage")) return;
  const { profileId, roleCode } = req.params;
  const activate = req.body?.activate === true;
  const reason = text(req.body?.reason, 1000);
  if (!UUID.test(profileId)) return fail(res, 400, "A valid profile ID is required.", "INVALID_PROFILE_ID");
  if (!ADMIN_ROLES.includes(roleCode)) return fail(res, 400, "Choose a valid administrator role.", "INVALID_ADMIN_ROLE");
  if (reason.length < 5) return fail(res, 400, "A reason of at least five characters is required.", "ADMIN_REASON_REQUIRED");
  try {
    const { data, error } = await adminSupabase(req).rpc("set_admin_role_assignment", {
      p_profile_id: profileId, p_role_code: roleCode, p_activate: activate, p_reason: reason,
    });
    if (error) return fail(res, 409, rpcError(error), "ADMIN_ROLE_ASSIGNMENT_REJECTED");
    return res.json({ success: true, message: `Administrator role ${activate ? "assigned" : "revoked"}.`, data: { assignmentId: data } });
  } catch (error) { return fail(res, 500, rpcError(error)); }
}

export async function updateProfileAccountStatus(req, res, next) {
  if (!requirePermission(req, res, "users:restrict")) return;
  const { profileId } = req.params;
  const status = text(req.body?.status, 30);
  const reason = text(req.body?.reason, 1000);
  if (!UUID.test(profileId)) return fail(res, 400, "A valid profile ID is required.", "INVALID_PROFILE_ID");
  if (!["active", "suspended", "deactivated"].includes(status)) return fail(res, 400, "Choose active, suspended or deactivated.", "INVALID_ACCOUNT_STATUS");
  if (reason.length < 10) return fail(res, 400, "A reason of at least ten characters is required.", "ADMIN_REASON_REQUIRED");
  const pool = getDatabasePool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const found = await client.query("SELECT id, account_status FROM public.profiles WHERE id = $1::uuid FOR UPDATE", [profileId]);
    if (!found.rows[0]) { await client.query("ROLLBACK"); return fail(res, 404, "User profile not found.", "PROFILE_NOT_FOUND"); }
    const before = found.rows[0];
    if (before.account_status === status) { await client.query("ROLLBACK"); return fail(res, 409, "The account already has this status.", "STATUS_UNCHANGED"); }
    if (status !== "active") {
      const targetAdmin = await client.query(
        `SELECT 1 FROM public.admin_role_assignments
          WHERE profile_id = $1::uuid AND role_code = 'super_admin' AND assignment_status = 'active' LIMIT 1`,
        [profileId]
      );
      if (targetAdmin.rows[0]) {
        const count = await client.query(
          `SELECT COUNT(*)::int AS total FROM public.admin_role_assignments
            WHERE role_code = 'super_admin' AND assignment_status = 'active'
              AND profile_id <> $1::uuid`,
          [profileId]
        );
        if (Number(count.rows[0]?.total || 0) === 0) {
          await client.query("ROLLBACK");
          return fail(res, 409, "The last active super administrator cannot be suspended or deactivated.", "LAST_SUPER_ADMIN_PROTECTED");
        }
      }
    }
    const updated = await client.query(
      `UPDATE public.profiles SET account_status = $2, updated_at = NOW()
        WHERE id = $1::uuid RETURNING id, account_status, updated_at`, [profileId, status]
    );
    await writeAudit(client, req, { action: "profile.account_status.updated", entityType: "profile", entityId: profileId, reason, before, after: updated.rows[0] });
    await client.query("COMMIT");
    notifyAccountStatus({ profileId, status, reason });
    return res.json({ success: true, message: `User account ${status}.`, data: { profile: updated.rows[0] } });
  } catch (error) { await client.query("ROLLBACK").catch(() => {}); return next(error); }
  finally { client.release(); }
}

export async function updateBusinessVerification(req, res, next) {
  if (!requirePermission(req, res, "verification:manage")) return;
  const { businessId } = req.params;
  const status = text(req.body?.status, 30);
  const reason = text(req.body?.reason, 1000);
  if (!UUID.test(businessId)) return fail(res, 400, "A valid business ID is required.", "INVALID_BUSINESS_ID");
  if (!["pending", "verified", "rejected"].includes(status)) return fail(res, 400, "Choose a valid verification status.", "INVALID_VERIFICATION_STATUS");
  if (reason.length < 10) return fail(res, 400, "A reason of at least ten characters is required.", "ADMIN_REASON_REQUIRED");
  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    const found = await client.query("SELECT id, verification_status FROM public.businesses WHERE id = $1::uuid FOR UPDATE", [businessId]);
    if (!found.rows[0]) { await client.query("ROLLBACK"); return fail(res, 404, "Business not found.", "BUSINESS_NOT_FOUND"); }
    const before = found.rows[0];
    const updated = await client.query(
      `UPDATE public.businesses SET verification_status = $2, updated_at = NOW()
        WHERE id = $1::uuid RETURNING id, name, verification_status, updated_at`, [businessId, status]
    );
    await writeAudit(client, req, { action: "business.verification.updated", entityType: "business", entityId: businessId, reason, before, after: updated.rows[0] });
    await client.query("COMMIT");
    notifyBusinessVerification({ businessId, name: updated.rows[0].name, status, reason });
    return res.json({ success: true, message: `Business verification status set to ${status}.`, data: { business: updated.rows[0] } });
  } catch (error) { await client.query("ROLLBACK").catch(() => {}); return next(error); }
  finally { client.release(); }
}

export async function toggleErrandOffers(req, res, next) {
  if (!requirePermission(req, res, "errands:manage")) return;
  const { erandId } = req.params;
  const enabled = req.body?.enabled === true;
  const reason = text(req.body?.reason, 1000);
  if (!UUID.test(erandId)) return fail(res, 400, "A valid errand ID is required.", "INVALID_ERRAND_ID");
  if (reason.length < 10) return fail(res, 400, "A reason of at least ten characters is required.", "ADMIN_REASON_REQUIRED");
  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    const found = await client.query(
      `SELECT id, status, offers_enabled, agreement_locked_at, deleted_at
         FROM public.erands WHERE id = $1::uuid FOR UPDATE`, [erandId]
    );
    const before = found.rows[0];
    if (!before || before.deleted_at) { await client.query("ROLLBACK"); return fail(res, 404, "Active errand not found.", "ERRAND_NOT_FOUND"); }
    if (before.agreement_locked_at || !["draft", "open"].includes(before.status)) {
      await client.query("ROLLBACK");
      return fail(res, 409, "Offers can only be changed before an agreement is locked and while the errand is draft or open.", "ERRAND_NOT_EDITABLE");
    }
    const updated = await client.query(
      `UPDATE public.erands SET offers_enabled = $2, updated_at = NOW()
        WHERE id = $1::uuid RETURNING id, status, offers_enabled, updated_at`, [erandId, enabled]
    );
    await writeAudit(client, req, { action: "errand.offers.toggled", entityType: "errand", entityId: erandId, reason, before, after: updated.rows[0] });
    await client.query("COMMIT");
    return res.json({ success: true, message: `Errand offers ${enabled ? "enabled" : "paused"}.`, data: { errand: updated.rows[0] } });
  } catch (error) { await client.query("ROLLBACK").catch(() => {}); return next(error); }
  finally { client.release(); }
}

export async function reviewSecurityDepositClaim(req, res) {
  if (!requirePermission(req, res, "security_deposits:review")) return;
  const { claimId } = req.params;
  const decision = text(req.body?.decision, 20);
  const reason = text(req.body?.reason, 1000);
  const approvedAmountMinor = req.body?.approvedAmountMinor == null || req.body?.approvedAmountMinor === "" ? null : Number(req.body.approvedAmountMinor);
  if (!UUID.test(claimId)) return fail(res, 400, "A valid claim ID is required.", "INVALID_CLAIM_ID");
  if (!["approved", "rejected"].includes(decision)) return fail(res, 400, "Choose approve or reject.", "INVALID_CLAIM_DECISION");
  if (reason.length < 10) return fail(res, 400, "A decision reason of at least ten characters is required.", "ADMIN_REASON_REQUIRED");
  if (decision === "approved" && (!Number.isSafeInteger(approvedAmountMinor) || approvedAmountMinor <= 0)) return fail(res, 400, "Enter a valid approved amount in minor units.", "INVALID_APPROVED_AMOUNT");
  if (decision === "rejected" && approvedAmountMinor !== null) return fail(res, 400, "A rejected claim cannot have an approved amount.", "INVALID_APPROVED_AMOUNT");
  try {
    const { data, error } = await adminSupabase(req).rpc("review_erander_security_deposit_claim", {
      p_claim_id: claimId, p_decision: decision, p_reason: reason, p_approved_amount_minor: approvedAmountMinor,
    });
    if (error) return fail(res, 409, rpcError(error), "SECURITY_CLAIM_REVIEW_REJECTED");
    await getDatabasePool().query(
      `INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, reason, after_data)
       VALUES ($1::uuid, $2, 'security_deposit_claim', $3, $4, $5::jsonb)`,
      [req.admin.id, `security_deposit.claim.${decision}`, claimId, reason, JSON.stringify({ decision, approvedAmountMinor })]
    );
    return res.json({ success: true, message: `Security-deposit claim ${decision}.`, data: { claimId: data } });
  } catch (error) { return fail(res, 500, rpcError(error)); }
}

export async function settleSecurityDepositClaim(req, res) {
  if (!requirePermission(req, res, "security_deposits:settle")) return;
  const { claimId } = req.params;
  if (!UUID.test(claimId)) return fail(res, 400, "A valid claim ID is required.", "INVALID_CLAIM_ID");
  try {
    const { data, error } = await adminSupabase(req).rpc("settle_erander_security_deposit_claim", { p_claim_id: claimId });
    if (error) return fail(res, 409, rpcError(error), "SECURITY_CLAIM_SETTLEMENT_REJECTED");
    await getDatabasePool().query(
      `INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, reason, after_data)
       VALUES ($1::uuid, 'security_deposit.claim.settled', 'security_deposit_claim', $2, 'Settlement through approved security-deposit claim workflow', $3::jsonb)`,
      [req.admin.id, claimId, JSON.stringify({ transactionId: data })]
    );
    return res.json({ success: true, message: "Approved security-deposit claim settled through the ledger workflow.", data: { transactionId: data } });
  } catch (error) { return fail(res, 500, rpcError(error)); }
}

export async function releaseSecurityDepositReservation(req, res) {
  if (!requirePermission(req, res, "security_deposits:settle")) return;
  const { reservationId } = req.params;
  const reason = text(req.body?.reason, 1000);
  if (!UUID.test(reservationId)) return fail(res, 400, "A valid reservation ID is required.", "INVALID_RESERVATION_ID");
  if (reason.length < 10) return fail(res, 400, "A review reason of at least ten characters is required.", "ADMIN_REASON_REQUIRED");
  try {
    const { data, error } = await adminSupabase(req).rpc("reviewed_release_erander_security_deposit", {
      p_reservation_id: reservationId, p_review_reason: reason,
    });
    if (error) return fail(res, 409, rpcError(error), "SECURITY_DEPOSIT_RELEASE_REJECTED");
    await getDatabasePool().query(
      `INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, reason, after_data)
       VALUES ($1::uuid, 'security_deposit.reservation.released', 'security_deposit_reservation', $2, $3, $4::jsonb)`,
      [req.admin.id, reservationId, reason, JSON.stringify({ transactionId: data })]
    );
    return res.json({ success: true, message: "Security deposit released through the reviewed ledger workflow.", data: { transactionId: data } });
  } catch (error) { return fail(res, 500, rpcError(error)); }
}

async function runProcurementIntegrityReconciliation(req, currencyCode) {
  const pool = getDatabasePool();
  const client = await pool.connect();
  let runId = null;
  let checked = 0;
  let issueCount = 0;
  const counts = {};
  const addIssues = async (rows, type, severity, describe) => {
    for (const row of rows) {
      const issueReference = `PRC-${randomReference()}`;
      const details = describe(row);
      await client.query(
        `INSERT INTO public.financial_reconciliation_issues
           (reconciliation_run_id, issue_reference, issue_type, severity, status, currency_code,
            expected_amount_minor, actual_amount_minor, difference_amount_minor, description, metadata)
         VALUES ($1::uuid, $2, $3, $4, 'open', $5,
                 $6::bigint, $7::bigint, $8::bigint, $9, $10::jsonb)`,
        [runId.id, issueReference, type, typeof severity === 'function' ? severity(row) : severity,
          row.currency_code || null, details.expectedMinor ?? null, details.actualMinor ?? null,
          details.differenceMinor ?? null, details.description,
          JSON.stringify({ business_id: row.business_id || null, errand_id: row.errand_id || null,
            errand_reference: row.reference_code || null, item_id: row.item_id || null,
            attachment_ids: row.attachment_ids || null, supplier_name: row.supplier_name || null,
            item_name: row.item_name || null, evidence: details.metadata || {} })],
      );
      issueCount += 1;
      counts[type] = (counts[type] || 0) + 1;
    }
  };

  try {
    runId = (await client.query(
      `INSERT INTO public.financial_reconciliation_runs
         (reference, run_type, status, currency_code, started_by, started_at, metadata)
       VALUES ($1, 'procurement_integrity', 'running', $2, $3::uuid, NOW(), $4::jsonb)
       RETURNING id, reference`,
      [`PRC-${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        currencyCode, req.admin.id, JSON.stringify({ automatic_corrections: false, threshold_policy: { price_deviation_percent: 50, quantity_deviation_percent: 50, fund_difference_percent: 10, fund_difference_min_minor: 5000 } })],
    )).rows[0];
    await client.query('BEGIN');
    const scanned = await client.query(
      `SELECT
         (SELECT COUNT(*) FROM public.erand_media_attachments m JOIN public.erands e ON e.id=m.errand_id
           WHERE e.business_id IS NOT NULL AND e.deleted_at IS NULL AND m.attachment_purpose='receipt'
             AND ($1::text IS NULL OR e.currency_code=$1))
       + (SELECT COUNT(*) FROM public.erand_items i JOIN public.erands e ON e.id=i.erand_id
           WHERE e.business_id IS NOT NULL AND e.deleted_at IS NULL AND i.is_current=TRUE
             AND i.procurement_status IN ('submitted','approved') AND i.actual_unit_price IS NOT NULL
             AND ($1::text IS NULL OR e.currency_code=$1))
       + (SELECT COUNT(*) FROM public.erand_fund_release_requests fr JOIN public.erands e ON e.id=fr.erand_id
           WHERE fr.status='released' AND e.business_id IS NOT NULL AND e.deleted_at IS NULL
             AND ($1::text IS NULL OR e.currency_code=$1)) AS total`, [currencyCode]);
    checked = Number(scanned.rows[0]?.total || 0);

    // Exact SHA-256 receipt matches across different errands in the same business.
    const duplicateReceipts = await client.query(
      `SELECT e.business_id, e.currency_code, m.sha256,
              COUNT(DISTINCT m.errand_id)::int AS errands_count,
              ARRAY_AGG(DISTINCT e.reference_code) AS errand_references,
              ARRAY_AGG(DISTINCT m.id::text) AS attachment_ids,
              MIN(m.created_at) AS first_seen_at, MAX(m.created_at) AS last_seen_at
         FROM public.erand_media_attachments m
         JOIN public.erands e ON e.id=m.errand_id
        WHERE e.business_id IS NOT NULL AND e.deleted_at IS NULL
          AND m.media_scope='errand' AND m.attachment_purpose='receipt'
          AND ($1::text IS NULL OR e.currency_code=$1)
        GROUP BY e.business_id,e.currency_code,m.sha256
       HAVING COUNT(DISTINCT m.errand_id) > 1`, [currencyCode]);
    await addIssues(duplicateReceipts.rows, 'duplicate_receipt_evidence', 'high', (r) => ({
      description: `The same receipt image hash appears in ${r.errands_count} different business errands (${r.errand_references.join(', ')}). This may be legitimate reuse or duplicate evidence and requires human review.`,
      metadata: { sha256: r.sha256, errands_count: r.errands_count, references: r.errand_references, first_seen_at: r.first_seen_at, last_seen_at: r.last_seen_at },
    }));

    // Repeated same-item/supplier/quantity/price submissions within 48 hours.
    const repeatedPurchases = await client.query(
      `SELECT e.business_id,e.currency_code,LOWER(TRIM(i.item_name)) AS item_name,
              i.unit,i.supplier_name_snapshot AS supplier_name,i.actual_quantity,
              i.actual_unit_price,COUNT(*)::int AS records_count,
              ARRAY_AGG(DISTINCT e.reference_code) AS errand_references,
              ARRAY_AGG(DISTINCT i.id::text) AS item_ids,
              MIN(i.procurement_submitted_at) AS first_seen_at,MAX(i.procurement_submitted_at) AS last_seen_at,
              (i.actual_quantity*i.actual_unit_price*100)::bigint AS actual_minor
         FROM public.erand_items i JOIN public.erands e ON e.id=i.erand_id
        WHERE e.business_id IS NOT NULL AND e.deleted_at IS NULL AND i.is_current=TRUE
          AND i.procurement_status IN ('submitted','approved')
          AND i.actual_quantity IS NOT NULL AND i.actual_unit_price IS NOT NULL
          AND i.procurement_submitted_at >= NOW()-INTERVAL '48 hours'
          AND ($1::text IS NULL OR e.currency_code=$1)
        GROUP BY e.business_id,e.currency_code,LOWER(TRIM(i.item_name)),i.unit,
                 i.supplier_name_snapshot,i.actual_quantity,i.actual_unit_price
       HAVING COUNT(DISTINCT e.id)>1 AND MAX(i.procurement_submitted_at)-MIN(i.procurement_submitted_at)<=INTERVAL '48 hours'`,
      [currencyCode]);
    await addIssues(repeatedPurchases.rows, 'repeated_purchase_record', 'medium', (r) => ({
      actualMinor: r.actual_minor,
      description: `The same item, supplier, quantity and unit price were recorded in ${r.records_count} separate errands within 48 hours (${r.errand_references.join(', ')}). Confirm these are separate genuine purchases.`,
      metadata: { records_count: r.records_count, references: r.errand_references, item_ids: r.item_ids, first_seen_at: r.first_seen_at, last_seen_at: r.last_seen_at },
    }));

    // Compare each submitted/approved purchase against at least three earlier approved purchases.
    const priceAnomalies = await client.query(
      `SELECT e.business_id,e.id AS errand_id,e.reference_code,e.currency_code,i.id AS item_id,
              i.item_name,i.unit,i.supplier_name_snapshot AS supplier_name,i.actual_unit_price,
              h.median_price::numeric(14,2) AS median_price,h.history_count,
              ROUND(i.actual_unit_price*100)::bigint AS actual_minor,
              ROUND(h.median_price*100)::bigint AS expected_minor,
              ROUND((i.actual_unit_price-h.median_price)*100)::bigint AS difference_minor
         FROM public.erand_items i JOIN public.erands e ON e.id=i.erand_id
         JOIN LATERAL (
           SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY old.actual_unit_price) AS median_price,
                  COUNT(*)::int AS history_count
             FROM (
               SELECT prior.actual_unit_price
                 FROM public.erand_items prior JOIN public.erands pe ON pe.id=prior.erand_id
                WHERE pe.business_id=e.business_id AND pe.currency_code=e.currency_code
                  AND pe.deleted_at IS NULL AND prior.is_current=TRUE
                  AND prior.procurement_status='approved' AND prior.actual_unit_price>0
                  AND LOWER(TRIM(prior.item_name))=LOWER(TRIM(i.item_name))
                  AND LOWER(TRIM(prior.unit))=LOWER(TRIM(i.unit))
                  AND prior.procurement_submitted_at<i.procurement_submitted_at
                ORDER BY prior.procurement_submitted_at DESC LIMIT 10
             ) old
         ) h ON h.history_count>=3
        WHERE e.business_id IS NOT NULL AND e.deleted_at IS NULL AND i.is_current=TRUE
          AND i.procurement_status IN ('submitted','approved') AND i.actual_unit_price>0
          AND i.procurement_submitted_at>=NOW()-INTERVAL '90 days'
          AND ($1::text IS NULL OR e.currency_code=$1)
          AND (i.actual_unit_price>=h.median_price*1.5 OR i.actual_unit_price<=h.median_price*0.5)`, [currencyCode]);
    await addIssues(priceAnomalies.rows, 'procurement_price_anomaly', (r) => Number(r.actual_unit_price) >= Number(r.median_price)*2 ? 'high' : 'medium', (r) => ({
      expectedMinor: r.expected_minor, actualMinor: r.actual_minor, differenceMinor: r.difference_minor,
      description: `${r.item_name} (${r.unit}) was recorded at ${r.actual_unit_price} ${r.currency_code}, compared with a median of ${r.median_price} from ${r.history_count} earlier approved purchases. The difference exceeds the 50% review threshold; verify market movement, unit consistency and receipt evidence.`,
      metadata: { median_price: r.median_price, history_count: r.history_count, supplier_name: r.supplier_name },
    }));

    // Large differences between accepted quantity and reported actual quantity.
    const quantityAnomalies = await client.query(
      `SELECT e.business_id,e.id AS errand_id,e.reference_code,e.currency_code,i.id AS item_id,
              i.item_name,i.unit,i.supplier_name_snapshot AS supplier_name,
              COALESCE(oi.proposed_quantity,i.quantity) AS expected_quantity,
              i.actual_quantity,i.actual_unit_price
         FROM public.erand_items i JOIN public.erands e ON e.id=i.erand_id
         LEFT JOIN public.erand_offer_items oi ON oi.offer_id=e.accepted_offer_id AND oi.erand_item_id=i.id
        WHERE e.business_id IS NOT NULL AND e.deleted_at IS NULL AND i.is_current=TRUE
          AND i.procurement_status IN ('submitted','approved') AND i.actual_quantity IS NOT NULL
          AND COALESCE(oi.proposed_quantity,i.quantity)>0
          AND i.procurement_submitted_at>=NOW()-INTERVAL '90 days'
          AND ($1::text IS NULL OR e.currency_code=$1)
          AND (i.actual_quantity>=COALESCE(oi.proposed_quantity,i.quantity)*1.5
            OR i.actual_quantity<=COALESCE(oi.proposed_quantity,i.quantity)*0.5)`, [currencyCode]);
    await addIssues(quantityAnomalies.rows, 'procurement_quantity_anomaly', 'medium', (r) => ({
      description: `${r.item_name} (${r.unit}) has an actual quantity of ${r.actual_quantity}, compared with the accepted quantity of ${r.expected_quantity}. The difference exceeds the 50% review threshold. Confirm substitutions, partial fulfilment, unit conversion or data-entry errors.`,
      metadata: { expected_quantity: r.expected_quantity, actual_quantity: r.actual_quantity, actual_unit_price: r.actual_unit_price, supplier_name: r.supplier_name },
    }));

    // Compare released execution funds with fully reviewed item purchases. This is a review prompt,
    // not proof of misuse: release amounts can also include service earnings or other agreed costs.
    const fundVariances = await client.query(
      `WITH released AS (
         SELECT fr.id AS release_request_id,fr.erand_id,fr.metadata,
                e.business_id,e.reference_code,e.currency_code,
                CASE WHEN fr.metadata->>'execution_funds_minor' ~ '^[0-9]+$' THEN (fr.metadata->>'execution_funds_minor')::bigint ELSE NULL END AS released_minor,
                COUNT(i.id)::int AS item_count,
                COUNT(i.id) FILTER (WHERE i.procurement_status='approved')::int AS approved_count,
                ROUND(COALESCE(SUM(i.actual_quantity*i.actual_unit_price) FILTER (WHERE i.procurement_status='approved'),0)*100)::bigint AS approved_spend_minor
           FROM public.erand_fund_release_requests fr
           JOIN public.erands e ON e.id=fr.erand_id
           LEFT JOIN public.erand_items i ON i.erand_id=e.id AND i.is_current=TRUE AND i.retired_at IS NULL
          WHERE fr.status='released' AND e.business_id IS NOT NULL AND e.deleted_at IS NULL
            AND fr.metadata->>'execution_funds_minor' ~ '^[0-9]+$'
            AND ($1::text IS NULL OR e.currency_code=$1)
          GROUP BY fr.id,e.id,e.business_id,e.reference_code,e.currency_code,fr.metadata
       )
       SELECT business_id,erand_id,reference_code,currency_code,release_request_id,
              released_minor,approved_spend_minor,
              (released_minor-approved_spend_minor)::bigint AS difference_minor,
              item_count,approved_count
         FROM released
        WHERE item_count>0 AND approved_count=item_count
          AND ABS(released_minor-approved_spend_minor)>=GREATEST(5000,ROUND(released_minor*0.10))`, [currencyCode]);
    await addIssues(fundVariances.rows, 'execution_fund_variance', 'medium', (r) => ({
      expectedMinor: r.released_minor, actualMinor: r.approved_spend_minor, differenceMinor: r.difference_minor,
      description: `The released execution-fund amount and approved item purchase total differ by ${Math.abs(Number(r.difference_minor))/100} ${r.currency_code} for ${r.reference_code}. Review whether the difference represents unspent funds, service earnings, fees, transport or other agreed costs, or missing purchase records. This is not by itself evidence of fraud.`,
      metadata: { release_request_id: r.release_request_id, released_minor: r.released_minor, approved_spend_minor: r.approved_spend_minor, item_count: r.item_count },
    }));

    const status = issueCount ? 'completed_with_issues' : 'completed';
    const summary = { records_checked: checked, issues_found: issueCount, issues_by_type: counts, automatic_corrections: false,
      notes: ['Findings are risk indicators requiring human review, not fraud determinations.', 'No funds, balances, procurement records or errand statuses were changed.', 'Execution-fund differences are indicative because released funds may cover costs beyond itemised purchases.'] };
    await client.query(
      `UPDATE public.financial_reconciliation_runs
          SET status=$2,completed_at=NOW(),total_records_checked=$3,total_issues_found=$4,
              total_issues_resolved=0,summary=$5::jsonb,updated_at=NOW()
        WHERE id=$1::uuid`, [runId.id,status,checked,issueCount,JSON.stringify(summary)]);
    await client.query(
      `INSERT INTO public.audit_logs
         (event_category, actor_id, action, entity_type, entity_id, reason, after_data, metadata)
       VALUES ('procurement', $1::uuid, 'procurement.integrity_reconciliation.completed', 'reconciliation_run', $2, $3, $4::jsonb, $5::jsonb)`,
      [req.admin.id, runId.id, 'Administrator ran procurement integrity checks. No automatic corrections were made.',
        JSON.stringify({ status, recordsChecked: checked, issuesFound: issueCount, issuesByType: counts }),
        JSON.stringify({ currency_code: currencyCode, automatic_corrections: false })],
    );
    await client.query('COMMIT');
    return { runId: runId.id, reference: runId.reference, status, recordsChecked: checked, issuesFound: issueCount, issuesByType: counts };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (runId?.id) await pool.query(`UPDATE public.financial_reconciliation_runs SET status='failed',completed_at=NOW(),failure_reason=$2,updated_at=NOW() WHERE id=$1::uuid`, [runId.id, text(error?.message || 'Procurement integrity checks failed.', 1000)]).catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

function randomReference() {
  return `${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
}

export async function runFinancialReconciliation(req, res) {
  if (!requirePermission(req, res, "reconciliation:manage")) return;
  const runType = text(req.body?.runType || "full_reconciliation", 40);
  const currencyCode = req.body?.currencyCode ? text(req.body.currencyCode, 3).toUpperCase() : null;
  if (!["wallet_balances", "ledger_integrity", "full_reconciliation", "procurement_integrity"].includes(runType)) return fail(res, 400, "Choose a valid reconciliation run type.", "INVALID_RECONCILIATION_TYPE");
  if (currencyCode && !/^[A-Z]{3}$/.test(currencyCode)) return fail(res, 400, "Currency must be a three-letter code.", "INVALID_CURRENCY");
  try {
    if (runType === "procurement_integrity") {
      const data = await runProcurementIntegrityReconciliation(req, currencyCode);
      return res.json({ success: true, message: "Procurement integrity checks completed. Review the generated findings; no automatic corrections were made.", data });
    }
    const { data, error } = await adminSupabase(req).rpc("run_erander_financial_reconciliation", {
      p_run_type: runType, p_currency_code: currencyCode,
    });
    if (error) return fail(res, 409, rpcError(error), "RECONCILIATION_RUN_REJECTED");
    await getDatabasePool().query(
      `INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, reason, after_data)
       VALUES ($1::uuid, 'finance.reconciliation.started', 'reconciliation_run', $2, 'Administrator initiated financial reconciliation', $3::jsonb)`,
      [req.admin.id, String(data), JSON.stringify({ runType, currencyCode })]
    );
    return res.json({ success: true, message: "Financial reconciliation completed. Review the generated run and issues.", data: { runId: data } });
  } catch (error) { return fail(res, 500, rpcError(error)); }
}

export async function resolveReconciliationIssue(req, res, next) {
  if (!requirePermission(req, res, "reconciliation:manage")) return;
  const { issueId } = req.params;
  const status = text(req.body?.status, 20);
  const reason = text(req.body?.reason, 1000);
  if (!UUID.test(issueId)) return fail(res, 400, "A valid issue ID is required.", "INVALID_ISSUE_ID");
  if (!["resolved", "ignored", "investigating"].includes(status)) return fail(res, 400, "Choose resolved, ignored or investigating.", "INVALID_ISSUE_STATUS");
  if (reason.length < 10) return fail(res, 400, "A resolution note of at least ten characters is required.", "ADMIN_REASON_REQUIRED");
  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    const found = await client.query("SELECT id, status, resolution_notes FROM public.financial_reconciliation_issues WHERE id = $1::uuid FOR UPDATE", [issueId]);
    if (!found.rows[0]) { await client.query("ROLLBACK"); return fail(res, 404, "Reconciliation issue not found.", "ISSUE_NOT_FOUND"); }
    const before = found.rows[0];
    const updated = await client.query(
      `UPDATE public.financial_reconciliation_issues
          SET status = $2, resolution_notes = $3,
              resolved_by = CASE WHEN $2 = 'resolved' THEN $4::uuid ELSE resolved_by END,
              resolved_at = CASE WHEN $2 = 'resolved' THEN NOW() ELSE resolved_at END,
              updated_at = NOW()
        WHERE id = $1::uuid
        RETURNING id, issue_reference, status, resolution_notes, resolved_by, resolved_at, updated_at`,
      [issueId, status, reason, req.admin.id]
    );
    await writeAudit(client, req, { action: "reconciliation.issue.updated", entityType: "reconciliation_issue", entityId: issueId, reason, before, after: updated.rows[0] });
    await client.query("COMMIT");
    return res.json({ success: true, message: `Reconciliation issue marked ${status}.`, data: { issue: updated.rows[0] } });
  } catch (error) { await client.query("ROLLBACK").catch(() => {}); return next(error); }
  finally { client.release(); }
}

export async function listAdminActionAuditLogs(req, res, next) {
  if (!requirePermission(req, res, "audit_logs:read")) return;
  const page = Math.max(1, Math.min(Number.parseInt(req.query.page, 10) || 1, 100000));
  const limit = Math.max(1, Math.min(Number.parseInt(req.query.limit, 10) || 20, 100));
  const search = text(req.query.search, 100);
  const values = [];
  let where = "";
  if (search) {
    values.push(`%${search.replace(/[\\%_]/g, "\\$&")}%`);
    where = `WHERE (action ILIKE $1 ESCAPE '\\' OR entity_type ILIKE $1 ESCAPE '\\' OR entity_id ILIKE $1 ESCAPE '\\' OR reason ILIKE $1 ESCAPE '\\' OR actor_id::text ILIKE $1 ESCAPE '\\')`;
  }
  try {
    const pool = getDatabasePool();
    const count = await pool.query(`SELECT COUNT(*)::bigint AS total FROM public.audit_logs ${where}`, values);
    const total = Number(count.rows[0]?.total || 0);
    const result = await pool.query(
      `SELECT id, actor_id, action, entity_type, entity_id, reason, before_data, after_data, metadata, created_at
         FROM public.audit_logs ${where}
        ORDER BY created_at DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limit, (page - 1) * limit]
    );
    return res.json({ success: true, data: { items: result.rows, columns: ["id", "actor_id", "action", "entity_type", "entity_id", "reason", "before_data", "after_data", "metadata", "created_at"], page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)), permissions: req.admin.permissions || [] } });
  } catch (error) { return next(error); }
}
