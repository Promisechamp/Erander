import { getDatabasePool } from "../../config/database.js";
import {
  notifyErrandCustomer,
  notifyUser,
} from "../notifications/notification.service.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

class NegotiationError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function fail(res, error) {
  if (error instanceof NegotiationError) {
    return res.status(error.status).json({ success: false, message: error.message });
  }
  if (error?.code === "23503" || error?.code === "23514") {
    return res.status(400).json({
      success: false,
      message: "The proposed terms conflict with the current errand requirements.",
    });
  }
  console.error("Offer negotiation:", error?.message || error);
  return res.status(500).json({
    success: false,
    message: "Unable to process the negotiation.",
  });
}

function money(value, label) {
  const text = String(value ?? "0").trim();
  if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(text)) {
    throw new NegotiationError(
      `${label} must be a valid non-negative amount with up to two decimals.`
    );
  }
  const [whole, fraction = ""] = text.split(".");
  return `${whole}.${fraction.padEnd(2, "0")}`;
}

function moneyToMinorUnits(value) {
  const [whole, fraction = ""] = String(value).split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

function minorUnitsToMoney(value) {
  const amount = BigInt(value);
  return `${amount / 100n}.${String(amount % 100n).padStart(2, "0")}`;
}

function quantityToThousandths(value) {
  const [whole, fraction = ""] = String(value).split(".");
  return BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, "0"));
}

function getLatestProposerRole(offer) {
  const currentProposer = offer.negotiation_current_proposer || offer.offered_by;
  const history = Array.isArray(offer.negotiation_history)
    ? offer.negotiation_history
    : [];
  const latest = history[history.length - 1];

  if (
    latest &&
    latest.proposer_id === currentProposer &&
    ["customer", "erander"].includes(latest.proposer_role)
  ) {
    return latest.proposer_role;
  }

  return currentProposer === offer.offered_by ? "erander" : "customer";
}

function isSameNegotiatingParty(offer, viewerRole) {
  return getLatestProposerRole(offer) === viewerRole;
}

function notifyOtherNegotiatingParty(offer, viewerRole, notification) {
  const delivery = viewerRole === "customer"
    ? notifyUser({ ...notification, recipientId: offer.offered_by })
    : notifyErrandCustomer({
        requestedBy: offer.requested_by,
        businessId: offer.errand_business_id,
        notification,
      });

  delivery.catch((error) =>
    console.error("Negotiation notification:", error?.message || error),
  );
}

function validateTerms(terms, originals) {
  if (!terms || typeof terms !== "object" || !Array.isArray(terms.items)) {
    throw new NegotiationError("Provide proposed items or a total errand cost.");
  }

  const fees = {
    proposed_service_fee: money(terms.proposed_service_fee, "Service fee"),
    proposed_delivery_fee: money(terms.proposed_delivery_fee, "Delivery fee"),
    proposed_other_fees: money(terms.proposed_other_fees, "Other fees"),
    message:
      typeof terms.message === "string"
        ? terms.message.trim().slice(0, 2000)
        : "",
  };

  // Lump-sum errands (no itemised list).
  if (originals.length === 0) {
    if (terms.items.length > 0) {
      throw new NegotiationError(
        "This errand has no itemised list, so items must be empty."
      );
    }
    return {
      items: [],
      item_total: money(terms.proposed_items_total, "Errand cost"),
      ...fees,
    };
  }

  // Itemised errands.
  if (terms.items.length !== originals.length) {
    throw new NegotiationError(
      "Include every current errand item in your proposal."
    );
  }

  const byId = new Map(originals.map((item) => [item.id, item]));
  const seen = new Set();
  let itemTotalSubminor = 0n;

  const items = terms.items.map((item, index) => {
    if (
      !item ||
      !UUID.test(String(item.erand_item_id || "")) ||
      !byId.has(item.erand_item_id) ||
      seen.has(item.erand_item_id)
    ) {
      throw new NegotiationError(`Item ${index + 1} is invalid.`);
    }
    seen.add(item.erand_item_id);

    const original = byId.get(item.erand_item_id);
    const quantity = String(item.proposed_quantity ?? original.quantity);
    if (!/^\d{1,9}(?:\.\d{1,3})?$/.test(quantity) || Number(quantity) <= 0) {
      throw new NegotiationError(`Quantity for item ${index + 1} is invalid.`);
    }

    const unitPrice = money(item.proposed_unit_price, `Price for item ${index + 1}`);
    const quantityThousandths = quantityToThousandths(quantity);
    const unitPriceMinor = moneyToMinorUnits(unitPrice);
    itemTotalSubminor += quantityThousandths * unitPriceMinor;

    return {
      erand_item_id: item.erand_item_id,
      proposed_quantity: quantity,
      proposed_unit_price: unitPrice,
      notes:
        typeof item.notes === "string" ? item.notes.trim().slice(0, 1000) : "",
    };
  });

  return {
    items,
    item_total: minorUnitsToMoney((itemTotalSubminor + 500n) / 1000n),
    ...fees,
  };
}

async function getCurrentItems(client, erandId) {
  const result = await client.query(
    `SELECT id, quantity, item_name, estimated_unit_price
       FROM public.erand_items
      WHERE erand_id=$1 AND is_current=TRUE
      ORDER BY sort_order, id`,
    [erandId]
  );
  return result.rows;
}

async function writeTerms(client, offer, terms, proposerId, proposerRole) {
  const originals = await getCurrentItems(client, offer.erand_id);
  const normalized = validateTerms(terms, originals);

  const totalMinor =
    moneyToMinorUnits(normalized.item_total) +
    moneyToMinorUnits(normalized.proposed_service_fee) +
    moneyToMinorUnits(normalized.proposed_delivery_fee) +
    moneyToMinorUnits(normalized.proposed_other_fees);
  const proposedTotal = minorUnitsToMoney(totalMinor);

  const offerItems = await client.query(
    `SELECT erand_item_id
       FROM public.erand_offer_items
      WHERE offer_id=$1
      FOR UPDATE`,
    [offer.id],
  );
  const offerItemIds = new Set(offerItems.rows.map((row) => row.erand_item_id));
  if (
    offerItemIds.size !== originals.length ||
    originals.some((item) => !offerItemIds.has(item.id))
  ) {
    throw new NegotiationError(
      "The errand items have changed since this offer was submitted. This offer can no longer be revised; refresh the errand and submit a new offer.",
      409,
    );
  }

  const version = Number(offer.negotiation_version || 1) + 1;
  const history = Array.isArray(offer.negotiation_history)
    ? offer.negotiation_history
    : [];

  const snapshot = {
    version,
    proposer_id: proposerId,
    proposer_role: proposerRole,
    terms: normalized,
    proposed_total: proposedTotal,
    created_at: new Date().toISOString(),
  };

  let nextHistory;
  if (history.length) {
    nextHistory = [...history, snapshot];
  } else {
    const originalItems = await client.query(
      `SELECT erand_item_id, proposed_quantity, proposed_unit_price, notes
         FROM public.erand_offer_items WHERE offer_id=$1`,
      [offer.id]
    );
    const originalProposer = offer.negotiation_current_proposer || offer.offered_by;
    nextHistory = [
      {
        version: 1,
        proposer_id: originalProposer,
        proposer_role:
          originalProposer === offer.offered_by ? "erander" : "customer",
        terms: {
          items: originalItems.rows,
          item_total: offer.proposed_item_total,
          proposed_service_fee: offer.proposed_service_fee,
          proposed_delivery_fee: offer.proposed_delivery_fee,
          proposed_other_fees: offer.proposed_other_fees,
          message: offer.offer_message || "",
        },
        proposed_total: offer.proposed_total,
        created_at: offer.created_at,
      },
      snapshot,
    ];
  }

  const offerUpdate = await client.query(
    `UPDATE public.erand_offers
        SET proposed_item_total=$2,
            proposed_service_fee=$3,
            proposed_delivery_fee=$4,
            proposed_other_fees=$5,
            offer_message=COALESCE($6, offer_message),
            negotiation_history=$7::jsonb,
            negotiation_version=$8,
            negotiation_current_proposer=$9,
            customer_counter_terms=CASE WHEN $10='customer' THEN $11::jsonb ELSE customer_counter_terms END,
            customer_countered_at=CASE WHEN $10='customer' THEN NOW() ELSE customer_countered_at END,
            erander_accepted_at=NULL,
            updated_at=NOW()
      WHERE id=$1`,
    [
      offer.id,
      normalized.item_total,
      normalized.proposed_service_fee,
      normalized.proposed_delivery_fee,
      normalized.proposed_other_fees,
      normalized.message || null,
      JSON.stringify(nextHistory),
      version,
      proposerId,
      proposerRole,
      JSON.stringify(normalized),
    ]
  );
  if (offerUpdate.rowCount !== 1) {
    throw new NegotiationError(
      "The offer could not be updated. Please refresh and try again.",
      409,
    );
  }

  for (const item of normalized.items) {
    const itemUpdate = await client.query(
      `UPDATE public.erand_offer_items
          SET proposed_quantity=$3,
              proposed_unit_price=$4,
              notes=$5,
              updated_at=NOW()
        WHERE offer_id=$1 AND erand_item_id=$2`,
      [
        offer.id,
        item.erand_item_id,
        item.proposed_quantity,
        item.proposed_unit_price,
        item.notes,
      ]
    );
    if (itemUpdate.rowCount !== 1) {
      throw new NegotiationError(
        "One or more offer items could not be updated. No changes were saved; refresh and try again.",
        409,
      );
    }
  }

  return { ...normalized, proposed_total: proposedTotal, version };
}

async function finalizeAgreement(client, offer, errand) {
  if (
    errand.status === "offer_selected" &&
    errand.assigned_erander_id !== offer.offered_by
  ) {
    throw new NegotiationError(
      "Only the erander selected for this direct assignment can have their proposal accepted.",
      409,
    );
  }

  const superseded = await client.query(
    `SELECT id, offered_by
       FROM public.erand_offers
      WHERE erand_id=$1 AND id<>$2 AND status='pending'`,
    [errand.id, offer.id]
  );

  await client.query(
    `UPDATE public.erand_offers
        SET status='superseded', responded_at=NOW(), updated_at=NOW()
      WHERE erand_id=$1 AND id<>$2 AND status='pending'`,
    [errand.id, offer.id]
  );

  const acceptedOffer = await client.query(
    `UPDATE public.erand_offers
        SET status='accepted', responded_at=NOW(), updated_at=NOW()
      WHERE id=$1`,
    [offer.id]
  );
  if (acceptedOffer.rowCount !== 1) {
    throw new NegotiationError("The offer could not be accepted. Refresh and try again.", 409);
  }

  const assignedErrand = await client.query(
    `UPDATE public.erands
        SET accepted_offer_id=$2,
            assigned_erander_id=$3,
            agreement_accepted_at=NOW(),
            status='awaiting_funding',
            updated_at=NOW()
      WHERE id=$1`,
    [errand.id, offer.id, offer.offered_by]
  );
  if (assignedErrand.rowCount !== 1) {
    throw new NegotiationError("The errand could not be assigned. No agreement was saved.", 409);
  }

  await client.query(
    `UPDATE public.erand_direct_assignments
        SET status='accepted',
            responded_at=COALESCE(responded_at, NOW()),
            updated_at=NOW()
      WHERE erand_id=$1
        AND erander_id=$2
        AND status IN ('pending','accepted')`,
    [errand.id, offer.offered_by]
  );

  await client.query(
    `UPDATE public.erand_direct_assignments
        SET status='superseded', updated_at=NOW()
      WHERE erand_id=$1
        AND erander_id<>$2
        AND status IN ('pending','accepted')`,
    [errand.id, offer.offered_by],
  );

  await client.query(`SELECT public.reconcile_erand_funding($1)`, [errand.id]);

  return superseded.rows;
}

/**
 * Shared helper that loads and locks the offer + errand, validates that the
 * caller is a party to this negotiation, and ensures the offer is still
 * actively negotiable.
 *
 * Party checks:
 *   - Personal customer: `errand.requested_by === userId`
 *   - Business customer: `errand.business_id === businessId`
 *     (the business that OWNS the errand — NOT `erand_offers.business_id`,
 *      which identifies the business that SUBMITTED the offer and is
 *      usually NULL for personal eranders)
 *   - Erander who submitted the offer: `offer.offered_by === userId`
 */
async function loadNegotiableOffer(client, offerId, userId, businessId = null) {
  const result = await client.query(
    `SELECT o.*,
            e.requested_by,
            e.business_id AS errand_business_id,
            e.status AS errand_status,
            e.deleted_at,
            e.accepted_offer_id,
            e.agreement_locked_at,
            e.offers_enabled,
            e.expires_at AS errand_expires_at
       FROM public.erand_offers o
       JOIN public.erands e ON e.id = o.erand_id
      WHERE o.id=$1
      FOR UPDATE OF o, e`,
    [offerId]
  );

  const offer = result.rows[0];
  if (!offer) throw new NegotiationError("Offer not found.", 404);

  const isPersonalCustomer =
    !businessId && !offer.errand_business_id && offer.requested_by === userId;
  const isBusinessCustomer = Boolean(
    businessId &&
      offer.errand_business_id &&
      String(offer.errand_business_id) === String(businessId)
  );
  const isCustomer = isPersonalCustomer || isBusinessCustomer;
  const isErander = !businessId && offer.offered_by === userId;

  if (!isCustomer && !isErander) {
    throw new NegotiationError(
      "You are not a party to this negotiation.",
      403
    );
  }

  if (offer.status !== "pending") {
    throw new NegotiationError("This offer is no longer negotiable.", 409);
  }
  if (offer.deleted_at) {
    throw new NegotiationError("This errand has been deleted.", 409);
  }
  if (offer.accepted_offer_id || offer.agreement_locked_at) {
    throw new NegotiationError(
      "An agreement has already been finalized for this errand.",
      409
    );
  }
  if (!["open", "offer_selected"].includes(offer.errand_status)) {
    throw new NegotiationError("This errand is no longer negotiable.", 409);
  }
  if (!offer.offers_enabled) {
    throw new NegotiationError("This errand is no longer accepting offer negotiations.", 409);
  }
  if (offer.expires_at && new Date(offer.expires_at) <= new Date()) {
    throw new NegotiationError("This offer has expired.", 409);
  }
  if (
    offer.errand_expires_at &&
    new Date(offer.errand_expires_at) <= new Date()
  ) {
    throw new NegotiationError("This errand has expired.", 409);
  }

  return {
    offer,
    isCustomer,
    isErander,
    viewerRole: isCustomer ? "customer" : "erander",
  };
}

/**
 * POST /api/v1/erand-offers/:offerId/counter
 * POST /api/v1/business/erands/:id/offers/:offerId/counter
 *
 * Either party can send a new revision as long as they are not the one who
 * sent the latest proposal. Same effect as `respondToNegotiation` with
 * action="revise".
 */
export async function counterOffer(req, res) {
  const userId = req.user?.id;
  const offerId = req.params.offerId;
  const businessId = req.business?.business_id || null;

  if (!userId) {
    return res
      .status(401)
      .json({ success: false, message: "Authentication is required." });
  }
  if (!UUID.test(offerId)) {
    return res
      .status(400)
      .json({ success: false, message: "The offer ID is invalid." });
  }

  let client;
  try {
    client = await getDatabasePool().connect();
    await client.query("BEGIN");
    const { offer, viewerRole } = await loadNegotiableOffer(
      client,
      offerId,
      userId,
      businessId
    );

    // Belt-and-braces: business routes include the errand as :id.
    if (req.params.id && String(req.params.id) !== String(offer.erand_id)) {
      throw new NegotiationError("The offer does not belong to this errand.", 404);
    }

    if (isSameNegotiatingParty(offer, viewerRole)) {
      throw new NegotiationError(
        "Your side sent the latest proposal. Wait for the other party to respond.",
        409
      );
    }

    const terms = await writeTerms(
      client,
      offer,
      req.body?.terms || {},
      userId,
      viewerRole
    );

    await client.query("COMMIT");

    const isCustomerCounter = viewerRole === "customer";
    notifyOtherNegotiatingParty(offer, viewerRole, {
      type: isCustomerCounter
        ? "offer_counter_proposed"
        : "offer_revised_by_erander",
      title: isCustomerCounter
        ? "Customer sent a revised proposal"
        : "Erander sent a revised proposal",
      body:
        "A revised proposal is now waiting for your response. Accept it or send your own revision.",
      actionUrl: isCustomerCounter
        ? `/dashboard/my-offers/${offerId}`
        : "/dashboard/erands",
      entityType: "erand",
      entityId: offer.erand_id,
      data: { offerId, version: terms.version },
      dedupeKey: `offer_counter:${offerId}:${terms.version}`,
    });

    return res.json({
      success: true,
      message: "Your revised proposal has been sent to the other party.",
      data: { terms },
    });
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    return fail(res, error);
  } finally {
    client?.release();
  }
}


/**
 * Rewrites the validated terms onto the latest proposal in place (no new
 * version). Only the party that sent the latest proposal may do this, and only
 * while the other party has not yet responded.
 */
async function rewriteLatestTerms(client, offer, terms, proposerId) {
  const history = Array.isArray(offer.negotiation_history) ? offer.negotiation_history : [];
  if (history.length < 2) {
    throw new NegotiationError(
      "There is no counter proposal to edit yet. Edit your original offer instead.",
      409,
    );
  }
  const latest = history[history.length - 1];
  if (latest.proposer_id !== proposerId) {
    throw new NegotiationError("Only the person who sent the latest proposal can edit it.", 409);
  }

  const originals = await getCurrentItems(client, offer.erand_id);
  const normalized = validateTerms(terms, originals);
  const totalMinor =
    moneyToMinorUnits(normalized.item_total) +
    moneyToMinorUnits(normalized.proposed_service_fee) +
    moneyToMinorUnits(normalized.proposed_delivery_fee) +
    moneyToMinorUnits(normalized.proposed_other_fees);
  const proposedTotal = minorUnitsToMoney(totalMinor);

  const edited = {
    ...latest,
    terms: normalized,
    proposed_total: proposedTotal,
    edited_at: new Date().toISOString(),
    edit_count: Number(latest.edit_count || 0) + 1,
  };
  const nextHistory = [...history.slice(0, -1), edited];

  await client.query(
    `UPDATE public.erand_offers
        SET proposed_item_total=$2,
            proposed_service_fee=$3,
            proposed_delivery_fee=$4,
            proposed_other_fees=$5,
            offer_message=COALESCE($6, offer_message),
            negotiation_history=$7::jsonb,
            customer_counter_terms=CASE WHEN $8='customer' THEN $9::jsonb ELSE customer_counter_terms END,
            customer_countered_at=CASE WHEN $8='customer' THEN NOW() ELSE customer_countered_at END,
            erander_accepted_at=NULL,
            updated_at=NOW()
      WHERE id=$1`,
    [
      offer.id,
      normalized.item_total,
      normalized.proposed_service_fee,
      normalized.proposed_delivery_fee,
      normalized.proposed_other_fees,
      normalized.message || null,
      JSON.stringify(nextHistory),
      latest.proposer_role,
      JSON.stringify(normalized),
    ],
  );

  for (const item of normalized.items) {
    await client.query(
      `UPDATE public.erand_offer_items
          SET proposed_quantity=$3, proposed_unit_price=$4, notes=$5, updated_at=NOW()
        WHERE offer_id=$1 AND erand_item_id=$2`,
      [offer.id, item.erand_item_id, item.proposed_quantity, item.proposed_unit_price, item.notes],
    );
  }

  return { ...normalized, proposed_total: proposedTotal, version: latest.version };
}

/**
 * POST /erand-offers/:offerId/negotiation/edit-latest
 * Edit your own latest counter proposal. Once the other party has replied, the
 * latest proposal belongs to them and your last proposal is locked.
 */
export async function editLatestProposal(req, res) {
  const userId = req.user?.id;
  const offerId = req.params.offerId;
  const businessId = req.business?.business_id || null;

  if (!userId) return res.status(401).json({ success: false, message: "Authentication is required." });
  if (!UUID.test(offerId)) return res.status(400).json({ success: false, message: "The offer ID is invalid." });

  let client;
  try {
    client = await getDatabasePool().connect();
    await client.query("BEGIN");
    const { offer, viewerRole } = await loadNegotiableOffer(client, offerId, userId, businessId);

    if (req.params.id && String(req.params.id) !== String(offer.erand_id)) {
      throw new NegotiationError("The offer does not belong to this errand.", 404);
    }
    if (!isSameNegotiatingParty(offer, viewerRole)) {
      throw new NegotiationError(
        "The other party has already responded, so your last proposal can no longer be edited.",
        409,
      );
    }

    const terms = await rewriteLatestTerms(client, offer, req.body?.terms || {}, userId);
    await client.query("COMMIT");

    notifyOtherNegotiatingParty(offer, viewerRole, {
      type: viewerRole === "customer" ? "offer_counter_proposed" : "offer_revised_by_erander",
      title: viewerRole === "customer" ? "Customer updated their proposal" : "Erander updated their proposal",
      body: "The latest proposal was edited before you replied. Review the updated terms.",
      actionUrl: viewerRole === "customer" ? `/dashboard/my-offers/${offerId}` : "/dashboard/erands",
      entityType: "erand",
      entityId: offer.erand_id,
      data: { offerId, version: terms.version, edited: true },
      dedupeKey: `offer_counter_edit:${offerId}:${terms.version}:${Date.now()}`,
    });

    return res.json({ success: true, message: "Your latest proposal was updated.", data: { terms } });
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    return fail(res, error);
  } finally {
    client?.release();
  }
}

/**
 * POST /api/v1/erand-offers/:offerId/negotiation/respond
 * POST /api/v1/business/erands/:id/offers/:offerId/negotiation/respond
 */
export async function respondToNegotiation(req, res) {
  const userId = req.user?.id;
  const offerId = req.params.offerId;
  const action = String(req.body?.action || "").toLowerCase();
  const businessId = req.business?.business_id || null;

  if (!userId) {
    return res
      .status(401)
      .json({ success: false, message: "Authentication is required." });
  }
  if (!UUID.test(offerId) || !["accept", "revise", "reject"].includes(action)) {
    return res.status(400).json({
      success: false,
      message: "Choose accept, revise or reject for a valid offer.",
    });
  }

  let client;
  let superseded = [];
  try {
    client = await getDatabasePool().connect();
    await client.query("BEGIN");
    const { offer, viewerRole } = await loadNegotiableOffer(
      client,
      offerId,
      userId,
      businessId
    );

    if (req.params.id && String(req.params.id) !== String(offer.erand_id)) {
      throw new NegotiationError("The offer does not belong to this errand.", 404);
    }

    if (action === "revise") {
      if (isSameNegotiatingParty(offer, viewerRole)) {
        throw new NegotiationError(
          "Your side sent the latest proposal. Wait for the other party to respond.",
          409
        );
      }

      const terms = await writeTerms(
        client,
        offer,
        req.body?.terms || {},
        userId,
        viewerRole
      );
      await client.query("COMMIT");

      const isCustomerRevision = viewerRole === "customer";
      notifyOtherNegotiatingParty(offer, viewerRole, {
        type: isCustomerRevision
          ? "offer_counter_proposed"
          : "offer_revised_by_erander",
        title: isCustomerRevision
          ? "Customer sent a revised proposal"
          : "Erander sent a revised proposal",
        body:
          "A revised proposal is now waiting for your response. Accept it or send your own revision.",
        actionUrl: isCustomerRevision
          ? `/dashboard/my-offers/${offerId}`
          : "/dashboard/erands",
        entityType: "erand",
        entityId: offer.erand_id,
        data: { offerId, version: terms.version },
        dedupeKey: `offer_counter:${offerId}:${terms.version}`,
      });

      return res.json({
        success: true,
        message: "Your revised proposal has been sent to the other party.",
        data: { terms },
      });
    }

    if (action === "reject") {
      await client.query(
        `UPDATE public.erand_offers
            SET status='rejected', responded_at=NOW(), updated_at=NOW()
          WHERE id=$1`,
        [offerId]
      );
      await client.query(
        `UPDATE public.erand_direct_assignments
            SET status='cancelled',
                bidding_blocked=CASE WHEN $3='customer' THEN TRUE ELSE bidding_blocked END,
                updated_at=NOW()
          WHERE erand_id=$1 AND erander_id=$2 AND status IN ('pending','accepted')`,
        [offer.erand_id, offer.offered_by, viewerRole]
      );
      await client.query("COMMIT");

      notifyOtherNegotiatingParty(offer, viewerRole, {
        type: "offer_negotiation_rejected",
        title: "Negotiation declined",
        body:
          viewerRole === "customer"
            ? "The customer declined the current negotiation. You can continue exploring other errands."
            : "The erander declined the current negotiation. You can review other offers or choose another erander.",
        actionUrl:
          viewerRole === "customer"
            ? "/dashboard/my-offers"
            : "/dashboard/erands",
        entityType: "erand",
        entityId: offer.erand_id,
        data: { offerId },
        dedupeKey: `offer_negotiation_rejected:${offerId}`,
      });

      return res.json({
        success: true,
        message: "The negotiation has been declined.",
      });
    }

    // action === "accept"
    if (isSameNegotiatingParty(offer, viewerRole) && !(viewerRole === "customer" && offer.erander_accepted_at)) {
      throw new NegotiationError(
        "Your side sent the latest proposal. The other party must accept or revise it.",
        409
      );
    }

    const errandResult = await client.query(
      `SELECT * FROM public.erands WHERE id=$1 FOR UPDATE`,
      [offer.erand_id]
    );
    const errand = errandResult.rows[0];

    if (
      !errand ||
      !["open", "offer_selected"].includes(errand.status) ||
      !errand.offers_enabled ||
      (errand.expires_at && new Date(errand.expires_at) <= new Date())
    ) {
      throw new NegotiationError(
        "This errand is no longer available for agreement confirmation.",
        409
      );
    }

    // An erander accepting a counter only confirms the terms; the customer assigns.
    if (viewerRole === "erander") {
      await client.query(`UPDATE public.erand_offers SET erander_accepted_at=NOW(), updated_at=NOW() WHERE id=$1`, [offerId]);
      await client.query("COMMIT");
      notifyOtherNegotiatingParty(offer, viewerRole, {
        type: "offer_updated",
        title: "Your counter was accepted",
        body: "The erander agreed to your terms. You can now assign the errand.",
        actionUrl: `/dashboard/erands?accepted=${errand.id}`,
        entityType: "erand",
        entityId: errand.id,
        data: { offerId },
        dedupeKey: `counter_accepted:${offerId}:${Date.now()}`,
      });
      return res.json({ success: true, message: "Accepted. The customer can now assign the errand to you.", data: { offerId, errandId: errand.id, status: "pending" } });
    }

    superseded = await finalizeAgreement(client, offer, errand);
    await client.query("COMMIT");

    for (const other of superseded) {
      notifyUser({
        recipientId: other.offered_by,
        type: "offer_not_selected",
        title: "Another offer was selected",
        body: "The customer and erander have agreed on another proposal.",
        actionUrl: "/dashboard/my-offers",
        entityType: "erand",
        entityId: errand.id,
        data: { offerId: other.id },
        dedupeKey: `offer_not_selected:${other.id}`,
      }).catch((e) =>
        console.error("Offer notification:", e?.message)
      );
    }

    notifyOtherNegotiatingParty(offer, viewerRole, {
      type: "offer_agreement_confirmed",
      title: "Agreement confirmed",
      body:
        viewerRole === "customer"
          ? "The customer accepted your latest proposal. The errand is now awaiting funding."
          : "The erander accepted your latest proposal. The errand is now awaiting funding.",
      actionUrl:
        viewerRole === "customer"
          ? "/dashboard/my-offers"
          : "/dashboard/erands",
      entityType: "erand",
      entityId: errand.id,
      data: { offerId },
      dedupeKey: `offer_agreement_confirmed:${offerId}`,
    });

    return res.json({
      success: true,
      message:
        "The agreement is confirmed and the errand is awaiting funding.",
      data: { offerId, errandId: errand.id, status: "awaiting_funding" },
    });
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    return fail(res, error);
  } finally {
    client?.release();
  }
}