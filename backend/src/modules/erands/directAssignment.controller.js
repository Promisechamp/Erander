import { getDatabasePool } from "../../config/database.js";
import {
  notifyErrandCustomer,
  notifyUser,
} from "../notifications/notification.service.js";
import { hasBusinessPermission } from "../../middleware/businessPermissions.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
class AssignmentError extends Error { constructor(message, status = 400) { super(message); this.status = status; } }
function fail(res, error) {
  if (error instanceof AssignmentError) return res.status(error.status).json({ success: false, message: error.message });
  if (error?.code === "23505") return res.status(409).json({ success: false, message: "There is already an assignment request for this errand and erander." });
  if (error?.code === "23503" || error?.code === "23514") return res.status(400).json({ success: false, message: "The assignment conflicts with current errand or account rules." });
  console.error("Direct assignment:", error?.message || error);
  return res.status(500).json({ success: false, message: "Unable to process the direct assignment." });
}
async function authorize(client, errand, userId, req) {
  if (!errand.business_id) {
    if (req.business || errand.requested_by !== userId) throw new AssignmentError("You are not authorized to assign this errand.", 403);
    return null;
  }
  if (!req.business?.business_id || req.business.business_id !== errand.business_id) {
    throw new AssignmentError("Business errands must be managed from their business workspace.", 403);
  }
  const r = await client.query(`SELECT membership_role,membership_status,permissions FROM public.business_members WHERE business_id=$1 AND user_id=$2`, [errand.business_id, userId]);
  const m = r.rows[0];
  if (!m || !hasBusinessPermission(m, "create_errands", { defaultRoles: ["owner", "admin", "manager"] })) throw new AssignmentError("You do not have permission to assign errands for this business.", 403);
  return errand.business_id;
}

export async function createDirectAssignment(req, res) {
  const userId = req.user?.id, erandId = req.params.erandId || req.params.id, eranderId = String(req.body?.erander_id || "");
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  if (!UUID.test(erandId) || !UUID.test(eranderId) || eranderId === userId) return res.status(400).json({ success: false, message: "A valid errand and different erander account are required." });
  const c = await getDatabasePool().connect();
  try {
    await c.query("BEGIN");
    const er = await c.query(`SELECT * FROM public.erands WHERE id=$1 FOR UPDATE`, [erandId]);
    const e = er.rows[0];
    if (!e || e.deleted_at) throw new AssignmentError("Errand not found.", 404);
    const businessId = await authorize(c, e, userId, req);
    if (e.status !== "open" || e.accepted_offer_id || e.assigned_erander_id || e.agreement_locked_at) throw new AssignmentError("This errand is no longer available for direct assignment.", 409);
    if (e.expires_at && new Date(e.expires_at) <= new Date()) throw new AssignmentError("This errand has expired.", 409);
    const profile = await c.query(`SELECT id,account_status,user_roles FROM public.profiles WHERE id=$1 FOR SHARE`, [eranderId]);
    const p = profile.rows[0];
    if (!p || p.account_status !== "active" || !Array.isArray(p.user_roles) || !p.user_roles.includes("erander")) throw new AssignmentError("The selected account is not an active erander.", 404);
    const priorOffer = await c.query(`SELECT 1 FROM public.erand_offers WHERE erand_id=$1 AND offered_by=$2 LIMIT 1`, [erandId, eranderId]);
    if (priorOffer.rowCount) throw new AssignmentError("This erander has already submitted an offer. Accept their offer to assign them without another acceptance step.", 409);
    await c.query(`UPDATE public.erand_direct_assignments da SET status='expired',updated_at=NOW() WHERE da.erand_id=$1 AND da.status='accepted' AND da.expires_at<=NOW() AND NOT EXISTS (SELECT 1 FROM public.erand_offers o WHERE o.erand_id=da.erand_id AND o.offered_by=da.erander_id)`, [erandId]);
    await c.query(`UPDATE public.erand_direct_assignments SET status='expired',updated_at=NOW() WHERE erand_id=$1 AND status='pending' AND expires_at<=NOW()`, [erandId]);
    const message = typeof req.body?.message === "string" ? req.body.message.trim().slice(0, 1000) || null : null;
    const inserted = await c.query(`INSERT INTO public.erand_direct_assignments(erand_id,erander_id,assigned_by,business_id,message) VALUES($1,$2,$3,$4,$5) RETURNING id,erand_id,erander_id,status,expires_at,created_at`, [erandId, eranderId, userId, businessId, message]);
    await c.query("COMMIT");
    notifyUser({ recipientId: eranderId, type: "direct_assignment_received", title: "Customer selected you", body: "This customer trusts you with this errand. You don't have to accept: review it, accept the prices, appeal the price or terms, or decline.", actionUrl: "/dashboard/direct-assignments", entityType: "erand", entityId: erandId, data: { directAssignmentId: inserted.rows[0].id }, dedupeKey: `direct_assignment_received:${inserted.rows[0].id}` }).catch((e) => console.error("Assignment notification:", e?.message));
    return res.status(201).json({ success: true, message: "The assignment request has been sent. The erander must review and respond.", data: { assignment: inserted.rows[0] } });
  } catch (error) { await c.query("ROLLBACK").catch(() => {}); return fail(res, error); }
  finally { c.release(); }
}

export async function respondToDirectAssignment(req, res) {
  const userId = req.user?.id, { assignmentId } = req.params, decision = String(req.body?.decision || "").toLowerCase();
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  if (!UUID.test(assignmentId) || !["accept", "decline", "repropose"].includes(decision)) return res.status(400).json({ success: false, message: "Choose Accept, Reject or Re-propose for a valid assignment." });
  const c = await getDatabasePool().connect(); let notice;
  try {
    await c.query("BEGIN");
    const ar = await c.query(`SELECT * FROM public.erand_direct_assignments WHERE id=$1 FOR UPDATE`, [assignmentId]);
    const assignment = ar.rows[0];
    if (!assignment) throw new AssignmentError("Assignment request not found.", 404);
    if (assignment.erander_id !== userId) throw new AssignmentError("You cannot respond to this assignment.", 403);
    if (assignment.status !== "pending") throw new AssignmentError("This assignment request has already been resolved.", 409);
    if (new Date(assignment.expires_at) <= new Date()) {
      await c.query(`UPDATE public.erand_direct_assignments SET status='expired',updated_at=NOW() WHERE id=$1`, [assignmentId]);
      await c.query("COMMIT");
      return res.status(409).json({ success: false, message: "This assignment request has expired." });
    }
    const er = await c.query(`SELECT * FROM public.erands WHERE id=$1 FOR UPDATE`, [assignment.erand_id]);
    const errand = er.rows[0];
    if (!errand || errand.deleted_at || errand.status !== "open" || errand.accepted_offer_id || errand.assigned_erander_id || errand.agreement_locked_at) {
      await c.query(`UPDATE public.erand_direct_assignments SET status='cancelled',updated_at=NOW() WHERE id=$1`, [assignmentId]);
      await c.query("COMMIT");
      return res.status(409).json({ success: false, message: "This errand is no longer available; the request was cancelled." });
    }
    if (decision === "decline") {
      await c.query(`UPDATE public.erand_direct_assignments SET status='declined',response_action=NULL,responded_at=NOW(),updated_at=NOW() WHERE id=$1`, [assignmentId]);
      notice = { recipientId: assignment.assigned_by, type: "direct_assignment_declined", title: "Direct assignment declined", body: "The selected erander declined. You can select another erander or review other offers." };
    } else {
      await c.query(`UPDATE public.erand_direct_assignments SET status='accepted',response_action=$2,responded_at=NOW(),updated_at=NOW() WHERE id=$1`, [assignmentId, decision]);
      notice = { recipientId: assignment.assigned_by, type: "direct_assignment_response", title: decision === "accept" ? "Erander accepted your selection" : "Erander wants to re-propose", body: decision === "accept" ? "The erander accepted your item prices and is preparing service, delivery and other fees. The errand is not assigned until the latest proposal is accepted." : "The erander will send revised item prices and fees. The errand is not assigned until the latest proposal is accepted." };
    }
    await c.query("COMMIT");
    const { recipientId, ...noticePayload } = notice;
    const notification = {
      ...noticePayload,
      actionUrl: "/dashboard/erands",
      entityType: "erand",
      entityId: assignment.erand_id,
      data: { directAssignmentId: assignmentId, decision },
      dedupeKey: `direct_assignment_response:${assignmentId}:${decision}`,
    };
    const notificationDelivery = assignment.business_id
      ? notifyErrandCustomer({
          requestedBy: recipientId,
          businessId: assignment.business_id,
          notification,
        })
      : notifyUser({ ...notification, recipientId });
    notificationDelivery.catch((e) => console.error("Assignment response notification:", e?.message));
    return res.json({ success: true, message: decision === "decline" ? "You declined the assignment request." : decision === "accept" ? "You accepted the customer's item prices. Add your fees and submit the proposal for customer approval." : "You chose to re-propose. Enter your item prices and fees for customer review.", data: { assignment_id: assignmentId, status: decision === "decline" ? "declined" : "accepted", response_action: decision, errand_status: "open" } });
  } catch (error) { await c.query("ROLLBACK").catch(() => {}); return fail(res, error); }
  finally { c.release(); }
}

export async function listMyDirectAssignments(req, res) {
  if (!req.user?.id) return res.status(401).json({ success: false, message: "Authentication required." });
  try {
    const result = await getDatabasePool().query(`SELECT da.id,da.erand_id,da.status,da.response_action,da.message,da.expires_at,da.created_at,da.responded_at,da.updated_at,
      e.reference_code,e.title,e.category,e.status AS errand_status,e.currency_code,p.id AS customer_id,COALESCE(p.display_name,concat_ws(' ',p.first_name,p.last_name)) AS customer_name,
      o.id AS offer_id,o.status AS offer_status,o.offered_by,o.proposed_total,o.proposed_item_total,o.proposed_service_fee,o.proposed_delivery_fee,o.proposed_other_fees,o.offer_message,
      o.created_at AS offer_created_at,o.negotiation_history,o.negotiation_current_proposer,o.negotiation_version,
      da.bidding_blocked,e.listed_publicly,
      (SELECT count(*)::int FROM (SELECT offered_by AS erander FROM public.erand_offers b WHERE b.erand_id=da.erand_id AND b.status='pending' UNION SELECT erander_id FROM public.erand_direct_assignments d WHERE d.erand_id=da.erand_id AND d.status='accepted' AND d.expires_at>NOW()) q) AS bidders_count
      FROM public.erand_direct_assignments da
      JOIN public.erands e ON e.id=da.erand_id
      JOIN public.profiles p ON p.id=e.requested_by
      LEFT JOIN LATERAL (SELECT * FROM public.erand_offers x WHERE x.erand_id=da.erand_id AND x.offered_by=da.erander_id ORDER BY x.created_at DESC LIMIT 1) o ON TRUE
      WHERE da.erander_id=$1 ORDER BY da.created_at DESC LIMIT 100`, [req.user.id]);
    return res.json({ success: true, data: { assignments: result.rows } });
  } catch (error) { return fail(res, error); }
}


/* -------------------------------------------------------------------------- */
/*  Customer side: see invited eranders, withdraw one, and bidding settings    */
/* -------------------------------------------------------------------------- */

async function loadOwnedErrand(client, errandId, userId, req, { lock = false } = {}) {
  const result = await client.query(
    `SELECT * FROM public.erands WHERE id=$1 ${lock ? "FOR UPDATE" : ""}`,
    [errandId],
  );
  const errand = result.rows[0];
  if (!errand || errand.deleted_at) throw new AssignmentError("Errand not found.", 404);
  await authorize(client, errand, userId, req);
  return errand;
}

/** GET /erands/:erandId/direct-assignments — invited eranders and where each one stands. */
export async function listErrandDirectAssignments(req, res) {
  const userId = req.user?.id;
  const erandId = req.params.erandId || req.params.id;
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  if (!UUID.test(erandId)) return res.status(400).json({ success: false, message: "A valid errand is required." });
  const client = await getDatabasePool().connect();
  try {
    const errand = await loadOwnedErrand(client, erandId, userId, req);
    const result = await client.query(
      `SELECT da.id, da.erander_id, da.status, da.response_action, da.message, da.bidding_blocked,
              da.expires_at, da.created_at, da.responded_at,
              COALESCE(NULLIF(BTRIM(p.display_name), ''), NULLIF(BTRIM(CONCAT_WS(' ', p.first_name, p.last_name)), ''), 'Erander') AS erander_name,
              p.avatar_url AS erander_avatar_url,
              o.id AS offer_id, o.status AS offer_status, o.proposed_total, o.negotiation_version
         FROM public.erand_direct_assignments da
         JOIN public.profiles p ON p.id = da.erander_id
         LEFT JOIN public.erand_offers o ON o.erand_id = da.erand_id AND o.offered_by = da.erander_id
        WHERE da.erand_id = $1
        ORDER BY da.created_at DESC`,
      [erandId],
    );
    const bidders = await client.query(
      `SELECT count(DISTINCT offered_by)::int AS n FROM public.erand_offers WHERE erand_id=$1 AND status='pending'`,
      [erandId],
    );
    return res.json({
      success: true,
      data: {
        assignments: result.rows,
        bidders_count: bidders.rows[0]?.n ?? 0,
        settings: { listed_publicly: errand.listed_publicly !== false, offers_enabled: errand.offers_enabled !== false },
      },
    });
  } catch (error) { return fail(res, error); }
  finally { client.release(); }
}

/** POST /direct-assignments/:assignmentId/cancel — customer withdraws an invitation and stops that erander from bidding. */
export async function cancelDirectAssignment(req, res) {
  const userId = req.user?.id;
  const { assignmentId } = req.params;
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  if (!UUID.test(assignmentId)) return res.status(400).json({ success: false, message: "A valid assignment is required." });
  const c = await getDatabasePool().connect();
  let assignment;
  try {
    await c.query("BEGIN");
    const found = await c.query(`SELECT * FROM public.erand_direct_assignments WHERE id=$1 FOR UPDATE`, [assignmentId]);
    assignment = found.rows[0];
    if (!assignment) throw new AssignmentError("Assignment request not found.", 404);
    const errand = await loadOwnedErrand(c, assignment.erand_id, userId, req, { lock: true });
    if (errand.accepted_offer_id || errand.assigned_erander_id || errand.agreement_locked_at) {
      throw new AssignmentError("An erander has already been selected, so invitations are locked.", 409);
    }
    if (!["pending", "accepted"].includes(assignment.status)) {
      throw new AssignmentError("This invitation is already closed.", 409);
    }
    await c.query(`UPDATE public.erand_direct_assignments SET status='cancelled', bidding_blocked=TRUE, updated_at=NOW() WHERE id=$1`, [assignmentId]);
    await c.query(
      `UPDATE public.erand_offers SET status='rejected', responded_at=NOW(), updated_at=NOW()
        WHERE erand_id=$1 AND offered_by=$2 AND status='pending'`,
      [assignment.erand_id, assignment.erander_id],
    );
    await c.query("COMMIT");
  } catch (error) { await c.query("ROLLBACK").catch(() => {}); c.release(); return fail(res, error); }
  c.release();
  notifyUser({
    recipientId: assignment.erander_id,
    type: "direct_assignment_cancelled",
    title: "Customer closed bidding for you",
    body: "The customer withdrew your invitation, so you can no longer bid on this errand.",
    actionUrl: "/dashboard/direct-assignments",
    entityType: "erand",
    entityId: assignment.erand_id,
    dedupeKey: `direct_assignment_cancelled:${assignmentId}`,
  }).catch((e) => console.error("Assignment cancel notification:", e?.message));
  return res.json({ success: true, message: "Invitation withdrawn. This erander can no longer bid." });
}

/**
 * PATCH /erands/:erandId/bidding-settings
 * { listed_publicly?: boolean, offers_enabled?: boolean }
 * Lets the customer unlist an errand from public offers, or stop all bidding.
 */
export async function updateBiddingSettings(req, res) {
  const userId = req.user?.id;
  const erandId = req.params.erandId || req.params.id;
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  if (!UUID.test(erandId)) return res.status(400).json({ success: false, message: "A valid errand is required." });
  const { listed_publicly: listed, offers_enabled: enabled } = req.body || {};
  if (listed !== undefined && typeof listed !== "boolean") return res.status(400).json({ success: false, message: "listed_publicly must be true or false." });
  if (enabled !== undefined && typeof enabled !== "boolean") return res.status(400).json({ success: false, message: "offers_enabled must be true or false." });
  if (listed === undefined && enabled === undefined) return res.status(400).json({ success: false, message: "Nothing to update." });
  const c = await getDatabasePool().connect();
  try {
    await c.query("BEGIN");
    const errand = await loadOwnedErrand(c, erandId, userId, req, { lock: true });
    if (errand.accepted_offer_id || errand.assigned_erander_id || errand.agreement_locked_at || errand.status !== "open") {
      throw new AssignmentError("Bidding settings can only be changed while the errand is open and no erander is selected.", 409);
    }
    const updated = await c.query(
      `UPDATE public.erands
          SET listed_publicly = COALESCE($2, listed_publicly),
              offers_enabled = COALESCE($3, offers_enabled),
              updated_at = NOW()
        WHERE id = $1
        RETURNING id, listed_publicly, offers_enabled`,
      [erandId, listed ?? null, enabled ?? null],
    );
    await c.query("COMMIT");
    return res.json({ success: true, message: "Bidding settings saved.", data: { settings: updated.rows[0] } });
  } catch (error) { await c.query("ROLLBACK").catch(() => {}); return fail(res, error); }
  finally { c.release(); }
}
