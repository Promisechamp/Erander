import { randomUUID } from "node:crypto";
import { getDatabasePool } from "../../config/database.js";
import { notifyUsers } from "../notifications/notification.service.js";
import { hasBusinessPermission } from "../../middleware/businessPermissions.js";

class ProcurementError extends Error {
  constructor(status, message, code = null) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function fail(status, message, code) {
  throw new ProcurementError(status, message, code);
}

function validUuid(value) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function sendError(res, error) {
  if (error instanceof ProcurementError) {
    return res.status(error.status).json({ success: false, message: error.message, ...(error.code ? { code: error.code } : {}) });
  }
  if (["23503", "23514", "22P02", "22003"].includes(error?.code)) {
    return res.status(409).json({ success: false, message: "The procurement update conflicts with the current errand data." });
  }
  console.error("ERANDER procurement workflow error:", error);
  return res.status(500).json({ success: false, message: "We couldn't update the procurement record. Please try again." });
}

async function getLockedItem(client, errandId, itemId) {
  const result = await client.query(
    `SELECT i.*, e.requested_by, e.business_id, e.assigned_erander_id,
            e.status AS errand_status, e.agreement_locked_at, e.reference_code,
            e.currency_code, oi.proposed_quantity AS accepted_quantity,
            oi.proposed_unit_price AS accepted_unit_price
       FROM public.erand_items i
       JOIN public.erands e ON e.id = i.erand_id
       LEFT JOIN public.erand_offer_items oi
         ON oi.offer_id = e.accepted_offer_id AND oi.erand_item_id = i.id
      WHERE i.id = $1::uuid AND i.erand_id = $2::uuid
        AND i.is_current = TRUE AND i.retired_at IS NULL
      FOR UPDATE OF i, e`,
    [itemId, errandId],
  );
  const item = result.rows[0];
  if (!item || item.deleted_at) fail(404, "The current errand item could not be found.", "ITEM_NOT_FOUND");
  return item;
}

function parseNonnegative(value, label, { allowZero = true } = {}) {
  if (value === undefined || value === null || value === "") fail(400, `${label} is required.`, "FIELD_REQUIRED");
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || (!allowZero && number === 0)) {
    fail(400, `${label} must be a valid ${allowZero ? "non-negative" : "positive"} number.`, "INVALID_NUMBER");
  }
  return number;
}

async function notifyBusinessMembers(client, businessId, fallbackUserId, payload) {
  let recipients = [fallbackUserId];
  if (businessId) {
    try {
      const result = await client.query(
        `SELECT user_id FROM public.business_members
          WHERE business_id = $1::uuid AND membership_status = 'active'`,
        [businessId],
      );
      recipients = result.rows.map((row) => row.user_id);
    } catch (error) {
      console.error("Unable to resolve business procurement notification recipients:", error?.message);
      return;
    }
  }
  notifyUsers(recipients, payload).catch((error) => console.error("Procurement notification failed:", error?.message));
}

/** Assigned erander records the actual purchased quantity and unit price.
 * Original requested and accepted values are never overwritten. */
export async function submitItemPurchase(req, res) {
  const userId = req.user?.id;
  const { id: errandId, itemId } = req.params;
  if (!userId || !validUuid(errandId) || !validUuid(itemId)) {
    return res.status(400).json({ success: false, message: "Valid errand and item IDs are required." });
  }

  let quantity;
  let unitPrice;
  let notes;
  let supplierName;
  try {
    supplierName = typeof req.body?.supplier_name === "string" ? req.body.supplier_name.trim() : "";
    if (supplierName.length > 180) fail(400, "Supplier name must be 180 characters or fewer.", "SUPPLIER_NAME_TOO_LONG");
  } catch (error) { return sendError(res, error); }
  try {
    quantity = parseNonnegative(req.body?.actual_quantity, "Actual quantity");
    unitPrice = parseNonnegative(req.body?.actual_unit_price, "Actual unit price");
    notes = typeof req.body?.actual_purchase_notes === "string" ? req.body.actual_purchase_notes.trim() : "";
    if (notes.length > 2000) fail(400, "Purchase notes must be 2,000 characters or fewer.", "NOTES_TOO_LONG");
  } catch (error) {
    return sendError(res, error);
  }

  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    const item = await getLockedItem(client, errandId, itemId);
    if (item.assigned_erander_id !== userId) fail(403, "Only the assigned erander can record this purchase.", "NOT_ASSIGNED_ERANDER");
    const profile = await client.query(
      `SELECT account_status, user_roles FROM public.profiles WHERE id = $1::uuid FOR SHARE`, [userId]
    );
    const roles = Array.isArray(profile.rows[0]?.user_roles) ? profile.rows[0].user_roles : [];
    if (profile.rows[0]?.account_status !== "active" || !roles.includes("erander")) {
      fail(403, "An active erander account is required to record purchases.", "ACTIVE_ERANDER_REQUIRED");
    }
    if (!item.agreement_locked_at) fail(409, "The accepted errand agreement must be locked before purchase details can be recorded.", "AGREEMENT_NOT_LOCKED");
    const canSubmit = item.errand_status === "in_progress"
      || (item.errand_status === "completion_submitted" && item.procurement_status !== "approved");
    if (!canSubmit) fail(409, "Purchase details can only be submitted while the errand is in progress or awaiting customer review.", "ERRAND_NOT_EXECUTING");
    if (item.procurement_status === "approved") fail(409, "This item has already been approved and cannot be changed.", "ITEM_ALREADY_APPROVED");
    const agreedQuantity = Number(item.accepted_quantity ?? item.quantity);
    const agreedPrice = item.accepted_unit_price == null
      ? (item.estimated_unit_price == null ? null : Number(item.estimated_unit_price))
      : Number(item.accepted_unit_price);
    const quantityChanged = Number.isFinite(agreedQuantity) && Math.abs(quantity - agreedQuantity) > 0.0005;
    const priceChanged = agreedPrice != null && Number.isFinite(agreedPrice) && Math.abs(unitPrice - agreedPrice) > 0.005;
    if ((quantityChanged || priceChanged) && !notes) {
      fail(400, "Explain the quantity or price difference from the accepted offer in purchase notes.", "VARIANCE_EXPLANATION_REQUIRED");
    }

    let supplierId = null;
    let supplierSnapshot = null;
    if (supplierName && item.business_id) {
      const businessResult = await client.query(
        `SELECT supplier_directory FROM public.businesses WHERE id=$1::uuid FOR UPDATE`, [item.business_id]
      );
      if (!businessResult.rowCount) fail(404, "The business supplier directory could not be found.", "BUSINESS_NOT_FOUND");
      const directory = Array.isArray(businessResult.rows[0].supplier_directory) ? businessResult.rows[0].supplier_directory : [];
      let supplier = directory.find((entry) => String(entry?.name || "").trim().toLowerCase() === supplierName.toLowerCase() && entry?.status !== "inactive");
      if (!supplier) {
        if (directory.length >= 500) fail(409, "The business supplier directory has reached its 500-supplier limit. Ask a business administrator to manage the directory.", "SUPPLIER_DIRECTORY_FULL");
        supplier = { id: randomUUID(), name: supplierName, status: "active", created_at: new Date().toISOString(), created_from_purchase: true };
        directory.push(supplier);
        await client.query(`UPDATE public.businesses SET supplier_directory=$2::jsonb WHERE id=$1::uuid`, [item.business_id, JSON.stringify(directory)]);
      }
      supplierId = supplier.id;
      supplierSnapshot = supplier.name;
    }

    const updated = await client.query(
      `UPDATE public.erand_items
          SET actual_quantity = $2::numeric,
              actual_unit_price = $3::numeric,
              actual_purchase_notes = NULLIF($4, ''),
              supplier_id = $5::uuid,
              supplier_name_snapshot = $6,
              procurement_status = 'submitted',
              procurement_submitted_at = NOW(),
              procurement_reviewed_by = NULL,
              procurement_reviewed_at = NULL,
              procurement_dispute_reason = NULL,
              updated_at = NOW()
        WHERE id = $1::uuid
        RETURNING id, item_name, quantity, unit, estimated_unit_price,
                  actual_quantity, actual_unit_price, actual_purchase_notes, supplier_id, supplier_name_snapshot,
                  procurement_status, procurement_submitted_at,
                  procurement_reviewed_by, procurement_reviewed_at,
                  procurement_dispute_reason`,
      [itemId, quantity, unitPrice, notes, supplierId, supplierSnapshot],
    );
    await client.query(
      `INSERT INTO public.audit_logs
         (event_category, actor_id, action, entity_type, entity_id, before_data, after_data, metadata)
       VALUES ('procurement', $1::uuid, 'purchase_details_submitted', 'erand_item', $2::text, $3::jsonb, $4::jsonb, $5::jsonb)`,
      [userId, itemId, JSON.stringify({ procurement_status: item.procurement_status, actual_quantity: item.actual_quantity, actual_unit_price: item.actual_unit_price }),
       JSON.stringify({ procurement_status: 'submitted', actual_quantity: quantity, actual_unit_price: unitPrice, actual_purchase_notes: notes || null, supplier_id: supplierId, supplier_name: supplierSnapshot }),
       JSON.stringify({ errand_id: errandId, business_id: item.business_id || null, currency_code: item.currency_code })],
    );
    await client.query("COMMIT");

    await notifyBusinessMembers(client, item.business_id, item.requested_by, {
      type: "procurement_item_submitted",
      title: "Purchase details submitted",
      body: `${item.item_name} on ${item.reference_code} is ready for review.`,
      actionUrl: item.business_id ? "/business/erands" : "/dashboard/erands",
      entityType: "erand",
      entityId: errandId,
      dedupeKey: `procurement_item_submitted:${itemId}:${updated.rows[0].procurement_submitted_at}`,
      data: { item_id: itemId, business_id: item.business_id || null },
    });

    return res.json({ success: true, message: "Purchase details submitted for customer review.", data: { item: updated.rows[0] } });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    return sendError(res, error);
  } finally {
    client.release();
  }
}

/** Business customer approves or disputes one submitted procurement item. */
export async function reviewItemPurchase(req, res) {
  const userId = req.user?.id;
  const businessId = req.business?.business_id;
  const { id: errandId, itemId } = req.params;
  if (!userId || !businessId || !validUuid(errandId) || !validUuid(itemId)) {
    return res.status(400).json({ success: false, message: "A valid business session, errand and item are required." });
  }
  const decision = String(req.body?.decision || "").trim().toLowerCase();
  const reason = typeof req.body?.dispute_reason === "string" ? req.body.dispute_reason.trim() : "";
  if (!["approved", "disputed"].includes(decision)) return res.status(400).json({ success: false, message: "Choose approve or dispute." });
  if (decision === "disputed" && (!reason || reason.length > 2000)) return res.status(400).json({ success: false, message: "A dispute reason of up to 2,000 characters is required." });

  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    const item = await getLockedItem(client, errandId, itemId);
    if (item.business_id !== businessId) fail(404, "This errand does not belong to the active business.", "ERRAND_NOT_FOUND");
    if (item.errand_status !== "completion_submitted") fail(409, "Procurement items can be reviewed after the erander submits completion.", "ERRAND_NOT_READY_FOR_REVIEW");
    if (item.procurement_status !== "submitted") fail(409, "Only submitted purchase details can be reviewed.", "ITEM_NOT_SUBMITTED");

    // High-value purchases or unusually large price variances require an explicitly
    // configured business approver, in addition to the normal procurement permission.
    const policyResult = await client.query(
      `SELECT enabled, currency_code, approver_user_ids, procurement_amount_threshold, procurement_variance_threshold_percent
         FROM public.business_approval_policies WHERE business_id=$1::uuid`, [businessId]
    );
    const policy = policyResult.rows[0];
    if (policy?.enabled) {
      const actualTotal = Number(item.actual_quantity || 0) * Number(item.actual_unit_price || 0);
      const agreedUnitPrice = item.accepted_unit_price == null ? item.estimated_unit_price : item.accepted_unit_price;
      const agreedTotal = agreedUnitPrice == null ? null : Number(item.accepted_quantity ?? item.quantity) * Number(agreedUnitPrice);
      const variancePercent = agreedTotal > 0 ? ((actualTotal - agreedTotal) / agreedTotal) * 100 : null;
      const amountLimit = Number(policy.procurement_amount_threshold || 0);
      const varianceLimit = Number(policy.procurement_variance_threshold_percent || 0);
      const amountThresholdApplies = item.currency_code === policy.currency_code;
      const requiresElevatedApproval = (amountThresholdApplies && amountLimit > 0 && actualTotal >= amountLimit)
        || (varianceLimit > 0 && variancePercent != null && variancePercent >= varianceLimit);
      if (requiresElevatedApproval) {
        const allowedApprovers = Array.isArray(policy.approver_user_ids) ? policy.approver_user_ids : [];
        const isApprover = hasBusinessPermission(req.business, "manage_approvals")
          && (!allowedApprovers.length || allowedApprovers.includes(userId));
        if (!isApprover) fail(403, "This purchase exceeds the business procurement approval threshold. An authorised business approver must review it.", "PROCUREMENT_ELEVATED_APPROVAL_REQUIRED");
      }
    }

    const updated = await client.query(
      `UPDATE public.erand_items
          SET procurement_status = $2,
              procurement_reviewed_by = $3::uuid,
              procurement_reviewed_at = NOW(),
              procurement_dispute_reason = CASE WHEN $2 = 'disputed' THEN $4 ELSE NULL END,
              updated_at = NOW()
        WHERE id = $1::uuid
        RETURNING id, item_name, quantity, unit, estimated_unit_price,
                  actual_quantity, actual_unit_price, actual_purchase_notes, supplier_id, supplier_name_snapshot,
                  procurement_status, procurement_submitted_at,
                  procurement_reviewed_by, procurement_reviewed_at,
                  procurement_dispute_reason`,
      [itemId, decision, userId, reason || null],
    );
    await client.query(
      `INSERT INTO public.audit_logs
         (event_category, actor_id, action, entity_type, entity_id, reason, before_data, after_data, metadata)
       VALUES ('procurement', $1::uuid, $2, 'erand_item', $3::text, $4, $5::jsonb, $6::jsonb, $7::jsonb)`,
      [userId, decision === 'approved' ? 'purchase_details_approved' : 'purchase_details_disputed', itemId,
       reason || null, JSON.stringify({ procurement_status: item.procurement_status }),
       JSON.stringify({ procurement_status: decision, dispute_reason: reason || null }),
       JSON.stringify({ errand_id: errandId, business_id: businessId })],
    );
    await client.query("COMMIT");

    notifyUsers([item.assigned_erander_id], {
      type: decision === "approved" ? "procurement_item_approved" : "procurement_item_disputed",
      title: decision === "approved" ? "Purchase details approved" : "Purchase details disputed",
      body: decision === "approved"
        ? `${item.item_name} on ${item.reference_code} was approved.`
        : `${item.item_name} on ${item.reference_code} was disputed: ${reason}`,
      actionUrl: "/dashboard/my-offers",
      entityType: "erand",
      entityId: errandId,
      dedupeKey: `procurement_item_review:${itemId}:${updated.rows[0].procurement_reviewed_at}`,
      data: { item_id: itemId, decision },
    }).catch((error) => console.error("Procurement review notification failed:", error?.message));

    return res.json({ success: true, message: decision === "approved" ? "Purchase details approved." : "Purchase details disputed. The erander can revise the submission.", data: { item: updated.rows[0] } });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    return sendError(res, error);
  } finally {
    client.release();
  }
}
