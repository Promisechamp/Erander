import crypto from "node:crypto";
import axios from "axios";
import { getDatabasePool } from "../../config/database.js";
import { notifyUsers } from "../notifications/notification.service.js";
import { processSecurityDepositPaystackWebhook } from "./securityDepositFunding.controller.js";
import { authorizeBusinessErrandFunding, getFundingApprovalState, requestFundingApproval, BusinessFundingPolicyError } from "../business/funding/businessFundingPolicy.js";
import { ensureWalletFinancialAccount, ensureSystemAccount, insertLedgerPair } from "../wallets/wallet.actions.controller.js";

import {
	createPayloadHash,
	initializePaystackTransaction,
	verifyPaystackTransaction,
	verifyPaystackWebhookSignature,
} from "./paystack.service.js";

const PAYMENT_PROVIDER = "paystack";






const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * GET /api/v1/payments/erands/:erandId/funding-summary
 *
 * Retrieves the current funding summary for an errand owned by
 * the authenticated customer.
 *
 * This endpoint does not create a payment or initialize Paystack.
 */



export async function getErrandFundingSummary(req, res) {
  const { erandId } = req.params;
  const userId = req.user?.id;

  if (!UUID_PATTERN.test(String(erandId || ""))) {
    return sendError(res, 400, "A valid errand ID is required.");
  }

  if (!userId) {
    return sendError(res, 401, "Authentication is required.");
  }

  try {
    const pool = getDatabasePool();

    const result = await pool.query(
      `
        SELECT
          e.id AS errand_id,
          e.business_id,
          e.requested_by,
          e.assigned_erander_id,
          e.status AS errand_status,
          e.currency_code AS errand_currency_code,
          e.accepted_offer_id,

          o.id AS offer_id,
          o.status AS offer_status,
          o.currency_code AS offer_currency_code,

          f.currency_code AS funding_currency_code,
          f.required_amount,
          f.eligible_funding_amount,
          f.funding_status,
          f.overpayment_amount,

          pending_payment.id AS pending_payment_id,
          pending_payment.provider_reference AS pending_payment_reference,
          pending_payment.amount AS pending_payment_amount,
          pending_payment.currency_code AS pending_payment_currency,
          pending_payment.status AS pending_payment_status,
          pending_payment.initiated_at AS pending_payment_initiated_at

        FROM public.erands e

        LEFT JOIN public.erand_offers o
          ON o.id = e.accepted_offer_id
         AND o.erand_id = e.id

        CROSS JOIN LATERAL public.calculate_erand_funding(e.id) f

        LEFT JOIN LATERAL (
          SELECT
            p.id,
            p.provider_reference,
            p.amount,
            p.currency_code,
            p.status,
            p.initiated_at,
            p.created_at
          FROM public.erand_payments p
          WHERE p.erand_id = e.id
            AND p.payer_id = e.requested_by
            AND p.payment_provider = 'paystack'
            AND p.status = 'pending'
          ORDER BY
            p.initiated_at DESC,
            p.created_at DESC
          LIMIT 1
        ) pending_payment ON TRUE

        WHERE e.id = $1::uuid
          AND (
            e.requested_by = $2::uuid
            OR e.assigned_erander_id = $2::uuid
            OR (e.business_id IS NOT NULL AND e.business_id = $3::uuid)
          )

        LIMIT 1
      `,
      [erandId, userId, req.business?.business_id || null],
    );

    if (result.rowCount === 0) {
      return sendError(
        res,
        404,
        "Errand not found or you do not have permission to view its funding details.",
      );
    }

    const row = result.rows[0];

    if (!row.accepted_offer_id || !row.offer_id) {
      return sendError(
        res,
        409,
        "An accepted offer is required before this errand can be funded.",
      );
    }

    const currency = String(
      row.funding_currency_code ||
        row.offer_currency_code ||
        row.errand_currency_code ||
        "",
    )
      .trim()
      .toUpperCase();

    if (!currency) {
      return sendError(
        res,
        409,
        "The errand funding currency could not be determined.",
      );
    }

    const agreedTotal = Number(row.required_amount);
    const amountFunded = Number(row.eligible_funding_amount ?? 0);
    const overpaymentAmount = Number(row.overpayment_amount ?? 0);

    if (
      !Number.isFinite(agreedTotal) ||
      !Number.isFinite(amountFunded) ||
      !Number.isFinite(overpaymentAmount)
    ) {
      return sendError(
        res,
        500,
        "The server returned invalid funding amounts.",
      );
    }

    const amountDue = Math.max(agreedTotal - amountFunded, 0);

    const pendingPayment = row.pending_payment_id
      ? {
          paymentId: row.pending_payment_id,
          reference: row.pending_payment_reference,
          amount: Number(row.pending_payment_amount),
          currency: String(
            row.pending_payment_currency || currency,
          )
            .trim()
            .toUpperCase(),
          status: row.pending_payment_status,
          initiatedAt: row.pending_payment_initiated_at,
          errandId: row.errand_id,
        }
      : null;

    const approval = row.business_id
      ? await getFundingApprovalState({
          db: pool,
          errand: { id: row.errand_id, business_id: row.business_id },
          amount: agreedTotal.toFixed(2),
          currencyCode: currency,
        })
      : { required: false, status: "not_required", requestId: null };

    return res.status(200).json({
      success: true,
      message: "Errand funding summary retrieved successfully.",
      data: {
        approval: {
          required: approval.required,
          status: approval.status,
          requestId: approval.requestId,
          reviewNote: approval.request?.review_note || null,
          requestedAt: approval.request?.created_at || null,
          reviewedAt: approval.request?.reviewed_at || null,
        },
        funding: {
          errandId: row.errand_id,
          currency,
          agreedTotal,
          amountFunded,
          amountDue,
          overpaymentAmount,
          fundingStatus: row.funding_status,
          errandStatus: row.errand_status,
        },
        pendingPayment,
      },
    });
  } catch (error) {
    console.error(
      "Failed to retrieve errand funding summary:",
      error,
    );

    return sendError(
      res,
      500,
      "Unable to retrieve the errand funding summary.",
    );
  }
}










function sendError(res, statusCode, message) {
	return res.status(statusCode).json({
		success: false,
		message,
	});
}

function toMinorUnits(amount) {
	const value = Number(amount);

	if (!Number.isFinite(value) || value <= 0) {
		throw new Error("Invalid payment amount.");
	}

	const minorUnits = Math.round(value * 100);

	if (
		!Number.isSafeInteger(minorUnits) ||
		minorUnits <= 0 ||
		Math.abs(value * 100 - minorUnits) > 0.000001
	) {
		throw new Error("Invalid payment amount precision.");
	}

	return minorUnits;
}

function getSafeProviderError(error) {
	const status = error?.response?.status;

	if (status === 400 || status === 422) {
		return "Paystack rejected the transaction request. Check the payment configuration and try again.";
	}

	if (status === 401 || status === 403) {
		return "Paystack authentication failed. Check the backend secret-key configuration.";
	}

	if (status === 429) {
		return "Paystack is temporarily rate-limiting requests. Please try again shortly.";
	}

	return "The payment provider could not complete the request. Please try again.";
}

function isDatabaseError(error) {
	return Boolean(error?.code);
}

async function createOrGetPaymentEvent({
	providerEventId,
	eventType,
	paymentId = null,
	payloadHash = null,
	metadata = {},
}) {
	const pool = getDatabasePool();

	const result = await pool.query(
		`
			INSERT INTO public.erand_payment_events (
				payment_provider,
				provider_event_id,
				event_type,
				payment_id,
				processing_status,
				payload_hash,
				metadata
			)
			VALUES (
				$1,
				$2,
				$3,
				$4,
				'received',
				$5,
				$6::jsonb
			)
			ON CONFLICT (payment_provider, provider_event_id)
			DO UPDATE SET
				updated_at = NOW()
			RETURNING
				id,
				payment_id,
				processing_status
		`,
		[
			PAYMENT_PROVIDER,
			providerEventId,
			eventType,
			paymentId,
			payloadHash,
			JSON.stringify(metadata),
		],
	);

	return result.rows[0];
}

async function claimPaymentEvent(eventId) {
	const pool = getDatabasePool();

	const result = await pool.query(
		"SELECT public.claim_erand_payment_event($1) AS claimed",
		[eventId],
	);

	return result.rows[0]?.claimed === true;
}

async function failPaymentEvent(eventId, reason) {
	const pool = getDatabasePool();

	try {
		await pool.query(
			"SELECT public.fail_erand_payment_event($1, $2)",
			[
				eventId,
				String(reason || "Payment processing failed").slice(0, 1000),
			],
		);
	} catch (error) {
		console.error(
			"Failed to update payment event status:",
			error.message,
		);
	}
}

async function getPaymentByReference(reference) {
	const pool = getDatabasePool();

	const result = await pool.query(
		`
			SELECT
				p.id,
				p.erand_id,
				p.payer_id,
				p.amount,
				p.currency_code,
				p.payment_provider,
				p.provider_reference,
				p.payment_type,
				p.status,
				p.metadata
			FROM public.erand_payments p
			WHERE p.payment_provider = $1
			  AND p.provider_reference = $2
			LIMIT 1
		`,
		[PAYMENT_PROVIDER, reference],
	);

	return result.rows[0] || null;
}

async function validateSuccessfulTransaction(payment, transaction) {
	if (!payment || !transaction) {
		throw new Error(
			"The payment or provider transaction could not be found.",
		);
	}

	if (transaction.status !== "success") {
		throw new Error(
			"The provider has not confirmed a successful payment.",
		);
	}

	if (transaction.reference !== payment.provider_reference) {
		throw new Error(
			"The provider reference does not match the stored payment.",
		);
	}

	if (transaction.currency !== payment.currency_code) {
		throw new Error(
			"The provider currency does not match the stored payment.",
		);
	}

	const expectedMinorUnits = toMinorUnits(payment.amount);
	const receivedMinorUnits = Number(transaction.amount);

	if (
		!Number.isSafeInteger(receivedMinorUnits) ||
		receivedMinorUnits !== expectedMinorUnits
	) {
		throw new Error(
			"The provider amount does not match the stored payment.",
		);
	}

	if (payment.payment_provider !== PAYMENT_PROVIDER) {
		throw new Error("The payment provider does not match.");
	}
}

async function confirmVerifiedPayment({
	eventId,
	payment,
	transaction,
	source,
}) {
	await validateSuccessfulTransaction(payment, transaction);

	const pool = getDatabasePool();

	const amount = (Number(transaction.amount) / 100).toFixed(2);

	const providerConfirmedAt =
		transaction.paid_at &&
		!Number.isNaN(Date.parse(transaction.paid_at))
			? new Date(transaction.paid_at).toISOString()
			: new Date().toISOString();

	const metadata = {
		provider: PAYMENT_PROVIDER,
		transaction_id: transaction.id ?? null,
		transaction_status: transaction.status,
		channel: transaction.channel ?? null,
		gateway_response: transaction.gateway_response ?? null,
	};

	const result = await pool.query(
		`
			SELECT public.confirm_erand_payment(
				$1::uuid,
				$2::uuid,
				$3::text,
				$4::text,
				$5::numeric,
				$6::text,
				$7::timestamptz,
				$8::text,
				$9::text,
				$10::jsonb
			) AS payment_id
		`,
		[
			eventId,
			payment.id,
			PAYMENT_PROVIDER,
			transaction.reference,
			amount,
			transaction.currency,
			providerConfirmedAt,
			source,
			transaction.reference,
			JSON.stringify(metadata),
		],
	);

	const paymentId = result.rows[0]?.payment_id;
	if (paymentId) {
		try {
			const errandResult = await pool.query(
				`SELECT e.id, e.requested_by, e.assigned_erander_id, e.reference_code
				   FROM public.erand_payments p
				   JOIN public.erands e ON e.id = p.erand_id
				  WHERE p.id = $1::uuid LIMIT 1`,
				[paymentId],
			);
			const errand = errandResult.rows[0];
			if (errand) {
				await notifyUsers([errand.requested_by, errand.assigned_erander_id], {
					type: "errand_funded",
					title: "Errand funding confirmed",
					body: `Funding for ${errand.reference_code || "the errand"} has been confirmed. The errand can proceed to the next stage.`,
					actionUrl: "/dashboard/erands",
					entityType: "erand",
					entityId: errand.id,
					data: { paymentId },
					dedupeKey: `errand_funded:${paymentId}`,
				});
			}
		} catch (notificationError) {
			console.error("Errand funding notification failed:", notificationError?.message);
		}
	}
	return paymentId;
}

async function processPaymentEvent({
	event,
	reference,
	source,
}) {
	const pool = getDatabasePool();

	const payment = await getPaymentByReference(reference);

	if (!payment) {
		await failPaymentEvent(
			event.id,
			"No ERANDER payment matches the provider reference.",
		);

		throw new Error(
			"No ERANDER payment matches this payment reference.",
		);
	}

	if (
		event.payment_id &&
		event.payment_id !== payment.id
	) {
		await failPaymentEvent(
			event.id,
			"Payment event references a different payment.",
		);

		throw new Error(
			"The payment event references a different payment.",
		);
	}

	if (event.processing_status === "processed") {
		if (event.payment_id && event.payment_id === payment.id) {
			return {
				paymentId: payment.id,
				alreadyProcessed: true,
			};
		}

		throw new Error(
			"The event is processed but is not associated with the expected payment.",
		);
	}

	const claimed = await claimPaymentEvent(event.id);

	if (!claimed) {
		const latestEvent = await pool.query(
			`
				SELECT processing_status, payment_id
				FROM public.erand_payment_events
				WHERE id = $1
			`,
			[event.id],
		);

		const latest = latestEvent.rows[0];

		if (
			latest?.processing_status === "processed" &&
			latest.payment_id === payment.id
		) {
			return {
				paymentId: payment.id,
				alreadyProcessed: true,
			};
		}

		throw new Error(
			"The payment event is already being processed.",
		);
	}

	try {
		const transaction = await verifyPaystackTransaction(reference);

		await validateSuccessfulTransaction(payment, transaction);

		const confirmedPaymentId = await confirmVerifiedPayment({
			eventId: event.id,
			payment,
			transaction,
			source,
		});

		return {
			paymentId: confirmedPaymentId || payment.id,
			alreadyProcessed: false,
		};
	} catch (error) {
		await failPaymentEvent(event.id, error.message);
		throw error;
	}
}





/**
 * Initialize a Paystack transaction for the authenticated customer.
 *
 * The outstanding amount is calculated using the database's canonical
 * calculate_erand_funding() function so the checkout amount follows the
 * same confirmed-payment and successful-refund rules as the funding summary.
 */


export async function initializePayment(req, res) {
	console.log("[PAYMENT DEBUG] initializePayment reached");
	const { erandId } = req.params;
	const userId = req.user?.id;

	if (!erandId) {
		return sendError(res, 400, "An errand ID is required.");
	}

	if (!userId) {
		return sendError(res, 401, "Authentication is required.");
	}


	const pool = getDatabasePool();

	let payment;
	let client;

	try {
		client = await pool.connect();

		await client.query("BEGIN");

		/*
		 * Lock the errand row while checking ownership, accepted-offer
		 * details, and the outstanding funding balance.
		 *
		 * requested_by is the errand owner's column.
		 * calculate_erand_funding() is the canonical funding calculation.
		 */
		const errandResult = await client.query(
			`
				SELECT
					e.id AS errand_id,
					e.requested_by,
					e.business_id,
					e.status AS errand_status,
					e.currency_code AS errand_currency_code,
					e.accepted_offer_id,

					o.id AS offer_id,
					o.status AS offer_status,
					o.proposed_total AS offer_total,
					o.currency_code AS offer_currency_code,

					f.currency_code AS funding_currency_code,
					f.required_amount AS funding_required_amount,
					f.eligible_funding_amount,
					f.funding_status,
					f.overpayment_amount

				FROM public.erands e

				LEFT JOIN public.erand_offers o
					ON o.id = e.accepted_offer_id
					AND o.erand_id = e.id

				CROSS JOIN LATERAL
					public.calculate_erand_funding(e.id) f

				WHERE e.id = $1::uuid
					AND (e.requested_by = $2 OR (e.business_id IS NOT NULL AND e.business_id = $3::uuid))

				FOR UPDATE OF e
			`,
			[erandId, userId, req.business?.business_id || null],
		);

		const errand = errandResult.rows[0];

		if (!errand) {
			await client.query("ROLLBACK");

			return sendError(
				res,
				404,
				"Errand not found.",
			);
		}

		if (
			!errand.accepted_offer_id ||
			!errand.offer_id ||
			errand.offer_status !== "accepted" ||
			errand.funding_status === "offer_not_accepted" ||
			errand.funding_required_amount == null
		) {
			await client.query("ROLLBACK");

			return sendError(
				res,
				409,
				"An accepted offer is required before this errand can be funded.",
			);
		}

		if (errand.errand_status !== "awaiting_funding") {
			await client.query("ROLLBACK");

			return sendError(
				res,
				409,
				"This errand is not currently awaiting funding.",
			);
		}

		/*
		 * Normalize currency values because PostgreSQL CHAR columns can
		 * contain trailing spaces.
		 */
		const errandCurrency = String(
			errand.errand_currency_code ?? "",
		)
			.trim()
			.toUpperCase();

		const offerCurrency = String(
			errand.offer_currency_code ?? "",
		)
			.trim()
			.toUpperCase();

		const fundingCurrency = String(
			errand.funding_currency_code ?? "",
		)
			.trim()
			.toUpperCase();

		if (
			!fundingCurrency ||
			errandCurrency !== offerCurrency ||
			offerCurrency !== fundingCurrency
		) {
			await client.query("ROLLBACK");

			return sendError(
				res,
				409,
				"The errand, accepted offer, and funding currencies do not match. Please contact support.",
			);
		}

		/*
		 * Use the database function's canonical funding values.
		 * Eligible funding already accounts for the database function's
		 * payment and refund rules.
		 */
		const requiredAmount = Number(
			errand.funding_required_amount,
		);

		const eligibleFundingAmount = Number(
			errand.eligible_funding_amount ?? 0,
		);

		if (
			!Number.isFinite(requiredAmount) ||
			requiredAmount <= 0 ||
			!Number.isFinite(eligibleFundingAmount) ||
			eligibleFundingAmount < 0
		) {
			await client.query("ROLLBACK");

			return sendError(
				res,
				409,
				"The errand funding amount is invalid. Please contact support.",
			);
		}

		const outstandingAmount = Number(
			Math.max(
				requiredAmount - eligibleFundingAmount,
				0,
			).toFixed(2),
		);

		if (outstandingAmount <= 0) {
			await client.query("ROLLBACK");

			return sendError(
				res,
				409,
				"No additional funding is currently required for this errand.",
			);
		}

		let businessFundingAuthorization = null;
		if (errand.business_id) {
			businessFundingAuthorization = await authorizeBusinessErrandFunding({ client, errand, userId, amount: requiredAmount.toFixed(2), currencyCode: fundingCurrency });
			if (businessFundingAuthorization?.approvalRequired) {
				await client.query("COMMIT");
				return res.status(409).json({ success: false, code: "BUSINESS_APPROVAL_REQUIRED", message: businessFundingAuthorization.approvalStatus === "pending" ? "This errand is waiting for business approval. You can fund it once it is approved." : "This business errand needs approval before it can be funded. Request approval first.", data: { approval_status: businessFundingAuthorization.approvalStatus, approval_request_id: businessFundingAuthorization.approvalRequestId } });
			}
		}
		/* Validate that the amount can be represented in the currency's minor units. */
		const amountInMinorUnits = toMinorUnits(
			outstandingAmount,
		);

		if (
			!Number.isSafeInteger(amountInMinorUnits) ||
			amountInMinorUnits <= 0
		) {
			await client.query("ROLLBACK");

			return sendError(
				res,
				400,
				"The outstanding payment amount is invalid.",
			);
		}



		const fundingSource = String(req.body?.funding_source || "paystack").trim().toLowerCase();
		if (fundingSource === "business_wallet") {
			if (!errand.business_id || !businessFundingAuthorization) {
				await client.query("ROLLBACK");
				return sendError(res, 400, "A business wallet can only fund an errand created for that business.");
			}
			if (businessFundingAuthorization.approvalRequired) {
				await client.query("COMMIT");
				return res.status(409).json({success:false,code:"BUSINESS_APPROVAL_REQUIRED",message:"Business approval is required before wallet funding.",data:{approval_status:businessFundingAuthorization.approvalStatus,approval_request_id:businessFundingAuthorization.approvalRequestId}});
			}
			const businessOwner = await client.query(`SELECT created_by FROM public.businesses WHERE id=$1`,[errand.business_id]);
			if (!businessOwner.rowCount) throw new BusinessFundingPolicyError("The business wallet owner could not be found.",404);
			await client.query(`INSERT INTO public.wallets(profile_id,business_id,currency_code)
				VALUES($2,$1,$3) ON CONFLICT (business_id,currency_code) WHERE business_id IS NOT NULL DO NOTHING`,[errand.business_id,businessOwner.rows[0].created_by,fundingCurrency]);
			const walletResult = await client.query(`SELECT id,profile_id,currency_code,available_balance,status
				FROM public.wallets WHERE business_id=$1 AND currency_code=$2 FOR UPDATE`,[errand.business_id,fundingCurrency]);
			const businessWallet = walletResult.rows[0];
			if (!businessWallet || businessWallet.status !== "active") throw new BusinessFundingPolicyError("The business wallet is unavailable in the errand currency.",409);
			const amountMinor = toMinorUnits(outstandingAmount);
			if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) throw new BusinessFundingPolicyError("The outstanding wallet debit is invalid.",400);
			const idempotencyKey = `BIZ:${String(req.get("Idempotency-Key") || `ERRAND:${errand.errand_id}:${businessWallet.id}:${amountMinor}`).slice(0,140)}`;
			const prior = await client.query(`SELECT id,reference,status,amount_minor,currency_code FROM public.wallet_transactions WHERE idempotency_key=$1 FOR UPDATE`,[idempotencyKey]);
			if (prior.rowCount && prior.rows[0].status === "successful") {
				await client.query("COMMIT");
				return res.json({success:true,message:"This business wallet payment has already been processed.",data:{paymentId:null,reference:prior.rows[0].reference,status:"confirmed",fundingSource:"business_wallet",alreadyCompleted:true}});
			}
			if (prior.rowCount) throw new BusinessFundingPolicyError("A previous wallet payment attempt with this idempotency key is still being processed. Refresh the errand funding summary.",409);
			if (BigInt(businessWallet.available_balance) < BigInt(amountMinor)) throw new BusinessFundingPolicyError("The business wallet does not have enough available funds. Fund the business wallet or choose Paystack.",409);
			const reference = `ERW-${crypto.randomUUID().replaceAll("-","").toUpperCase()}`;
			const walletTxResult = await client.query(`INSERT INTO public.wallet_transactions(wallet_id,reference,idempotency_key,type,amount_minor,currency_code,status,description,related_erand_id,metadata)
				VALUES($1,$2,$3,'errand_payment',$4,$5,'pending','Business wallet errand funding',$6,$7::jsonb) RETURNING id`,
				[businessWallet.id,reference,idempotencyKey,amountMinor,fundingCurrency,errand.errand_id,JSON.stringify({business_id:errand.business_id,funding_source:"business_wallet",initiated_by:userId})]);
			const walletTransactionId = walletTxResult.rows[0].id;
			const erandPaymentResult = await client.query(`INSERT INTO public.erand_payments(erand_id,payer_id,payment_type,amount,currency_code,payment_provider,provider_reference,status,metadata)
				VALUES($1,$2,'customer_deposit',$3,$4,'wallet',$5,'pending',$6::jsonb) RETURNING id`,
				[errand.errand_id,userId,outstandingAmount,fundingCurrency,reference,JSON.stringify({funding_source:"business_wallet",business_id:errand.business_id,wallet_id:businessWallet.id,wallet_transaction_id:walletTransactionId})]);
			const erandPaymentId = erandPaymentResult.rows[0].id;
			const eventResult = await client.query(`INSERT INTO public.erand_payment_events(payment_provider,provider_event_id,event_type,payment_id,metadata)
				VALUES('wallet',$1,'wallet.errand_payment',$2,$3::jsonb) ON CONFLICT(payment_provider,provider_event_id) DO UPDATE SET updated_at=NOW() RETURNING id`,
				[reference,erandPaymentId,JSON.stringify({business_id:errand.business_id,wallet_transaction_id:walletTransactionId})]);
			const claimed = await client.query(`SELECT public.claim_erand_payment_event($1) AS claimed`,[eventResult.rows[0].id]);
			if (!claimed.rows[0]?.claimed) throw new BusinessFundingPolicyError("This business wallet payment event is already being processed.",409);
			const walletAccount = await ensureWalletFinancialAccount(client,{id:businessWallet.id,profile_id:businessWallet.profile_id,currency_code:fundingCurrency});
			const clearingAccount = await ensureSystemAccount(client,{code:`WALLET_ERRAND_CLEARING_${fundingCurrency}`,name:`Wallet errand funding clearing (${fundingCurrency})`,type:"payment_clearing",currency:fundingCurrency});
			await client.query(`UPDATE public.wallets SET available_balance=available_balance-$2::bigint,updated_at=NOW() WHERE id=$1 AND available_balance >= $2::bigint`,[businessWallet.id,amountMinor]);
			const balanceCheck = await client.query(`SELECT available_balance FROM public.wallets WHERE id=$1`,[businessWallet.id]);
			if (BigInt(balanceCheck.rows[0]?.available_balance ?? 0) !== BigInt(businessWallet.available_balance)-BigInt(amountMinor)) throw new BusinessFundingPolicyError("The business wallet balance changed during checkout. Please retry.",409);
			await insertLedgerPair(client,{transactionId:walletTransactionId,currency:fundingCurrency,debitAccountId:walletAccount.id,creditAccountId:clearingAccount.id,amountMinor,description:`Business wallet funding for errand ${errand.errand_id}`});
			await client.query(`SELECT public.confirm_erand_payment($1,$2,'wallet',$3,$4,$5,NOW(),'authorized_reconciliation',$3,$6::jsonb)`,
				[eventResult.rows[0].id,erandPaymentId,reference,outstandingAmount,fundingCurrency,JSON.stringify({funding_source:"business_wallet",business_id:errand.business_id,wallet_transaction_id:walletTransactionId})]);
			await client.query(`UPDATE public.wallet_transactions SET status='successful',completed_at=NOW(),updated_at=NOW() WHERE id=$1`,[walletTransactionId]);
			await client.query(`INSERT INTO public.business_funding_authorizations(business_id,errand_id,requester_id,payment_id,amount,currency_code,status,metadata)
				VALUES($1,$2,$3,$4,$5,$6,'settled',$7::jsonb) ON CONFLICT(payment_id) DO UPDATE SET status='settled',updated_at=NOW(),metadata=EXCLUDED.metadata`,
				[errand.business_id,errand.errand_id,userId,erandPaymentId,requiredAmount.toFixed(2),fundingCurrency,JSON.stringify({membership_id:businessFundingAuthorization.membershipId,membership_role:businessFundingAuthorization.membershipRole,authorization_type:"business_wallet_checkout",wallet_transaction_id:walletTransactionId})]);
			await client.query("COMMIT");
			return res.status(200).json({success:true,message:"The errand has been funded from the business wallet.",data:{paymentId:erandPaymentId,reference,status:"confirmed",fundingSource:"business_wallet",amount:outstandingAmount,currency:fundingCurrency}});
		}
		if (fundingSource !== "paystack") {
			await client.query("ROLLBACK");
			return sendError(res,400,"Choose a supported funding source.");
		}
		if (!req.user?.email) {
			await client.query("ROLLBACK");
			return sendError(res,400,"Your account must have an email address before making a Paystack payment.");
		}
		if (fundingCurrency !== "NGN") {
			await client.query("ROLLBACK");
			return sendError(res,400,"Paystack checkout is currently configured for NGN transactions only. Use the wallet funding option where available.");
		}

		/*
		 * Reuse a pending payment only if its amount and currency match
		 * the current outstanding balance.
		 *
		 * Lock the selected payment to prevent concurrent modifications.
		 */
		const pendingResult = await client.query(
			`
				SELECT
					id,
					amount,
					currency_code,
					provider_reference,
					metadata,
					status
				FROM public.erand_payments
				WHERE erand_id = $1
					AND payer_id = $2
					AND payment_provider = $3
					AND status = 'pending'
					AND currency_code = $4
					AND amount = $5
				ORDER BY created_at DESC
				LIMIT 1
				FOR UPDATE
			`,
			[
				erandId,
				userId,
				PAYMENT_PROVIDER,
				fundingCurrency,
				outstandingAmount,
			],
		);

		if (pendingResult.rows.length > 0) {
			payment = pendingResult.rows[0];
		} else {
			const reference = `ERD_${crypto
				.randomUUID()
				.replaceAll("-", "")}`;

			const paymentResult = await client.query(
				`
					INSERT INTO public.erand_payments (
						erand_id,
						payer_id,
						payment_type,
						amount,
						currency_code,
						payment_provider,
						provider_reference,
						status,
						metadata
					)
					VALUES (
						$1,
						$2,
						'customer_deposit',
						$3,
						$4,
						$5,
						$6,
						'pending',
						$7::jsonb
					)
					RETURNING
						id,
						amount,
						currency_code,
						provider_reference,
						metadata,
						status
				`,
				[
					erandId,
					userId,
					outstandingAmount,
					fundingCurrency,
					PAYMENT_PROVIDER,
					reference,
					JSON.stringify({
						provider: PAYMENT_PROVIDER,
						initialization_status: "pending",
					}),
				],
			);

			payment = paymentResult.rows[0];
		}


		if (businessFundingAuthorization && payment?.id) {
			await client.query(
				"INSERT INTO public.business_funding_authorizations (business_id, errand_id, requester_id, payment_id, amount, currency_code, status, metadata) VALUES ($1, $2, $3, $4, $5, $6, 'authorized', $7::jsonb) ON CONFLICT (payment_id) DO UPDATE SET amount = EXCLUDED.amount, currency_code = EXCLUDED.currency_code, status = 'authorized', metadata = EXCLUDED.metadata, updated_at = NOW()",
				[businessFundingAuthorization.businessId, errand.errand_id, userId, payment.id, requiredAmount.toFixed(2), fundingCurrency, JSON.stringify({ membership_id: businessFundingAuthorization.membershipId, membership_role: businessFundingAuthorization.membershipRole, approval_policy_id: businessFundingAuthorization.approvalPolicyId || null, authorization_type: "business_member_paystack_checkout" })],
			);
		}

		await client.query("COMMIT");
	} catch (error) {
		if (client) {
			try {
				await client.query("ROLLBACK");
			} catch {
				// Preserve the original error.
			}
		}

		if (error instanceof BusinessFundingPolicyError) {
			return sendError(res, error.status, error.message);
		}

		console.error(
			"Payment initialization database error:",
			error.message,
		);

		return sendError(
			res,
			500,
			"Unable to prepare the payment. Please try again.",
		);
	} finally {
		client?.release();
	}

	/*
	 * If this payment already has a checkout URL, return it instead of
	 * creating another Paystack transaction.
	 */
	const existingAuthorizationUrl =
		payment.metadata?.authorization_url;

	if (existingAuthorizationUrl) {
		return res.status(200).json({
			success: true,
			message: "An existing payment checkout is available.",
			data: {
				paymentId: payment.id,
				reference: payment.provider_reference,
				amount: Number(payment.amount),
				currency: String(payment.currency_code)
					.trim()
					.toUpperCase(),
				authorization_url: existingAuthorizationUrl,
				authorizationUrl: existingAuthorizationUrl,
				accessCode: payment.metadata?.access_code ?? null,
			},
		});
	}

	/*
	 * Initialize Paystack outside the database transaction so that a
	 * network request does not keep database locks open.
	 */
	try {
		const checkout = await initializePaystackTransaction({
			email: req.user.email,
			amount: payment.amount,
			currency: String(payment.currency_code)
				.trim()
				.toUpperCase(),
			reference: payment.provider_reference,
			metadata: {
				payment_id: payment.id,
				erand_id: erandId,
				customer_id: userId,
				purpose: "erand_funding",
			},
		});

		if (!checkout?.authorizationUrl) {
			throw new Error(
				"Paystack did not return an authorization URL.",
			);
		}

		const updateResult = await pool.query(
			`
				UPDATE public.erand_payments
				SET metadata =
					COALESCE(metadata, '{}'::jsonb) || $2::jsonb,
					updated_at = NOW()
				WHERE id = $1
					AND status = 'pending'
				RETURNING id
			`,
			[
				payment.id,
				JSON.stringify({
					authorization_url: checkout.authorizationUrl,
					access_code: checkout.accessCode ?? null,
					initialization_status: "initialized",
				}),
			],
		);

		if (updateResult.rowCount !== 1) {
			console.error(
				"Paystack initialized, but the payment record could not be updated.",
				{
					paymentId: payment.id,
					reference: payment.provider_reference,
				},
			);

			return sendError(
				res,
				409,
				"The payment status changed during checkout initialization. Please check your payment history before trying again.",
			);
		}

		return res.status(200).json({
			success: true,
			message: "Payment checkout initialized successfully.",
			data: {
				paymentId: payment.id,
				reference: checkout.reference,
				amount: Number(payment.amount),
				currency: String(payment.currency_code)
					.trim()
					.toUpperCase(),
				authorization_url: checkout.authorizationUrl,
				authorizationUrl: checkout.authorizationUrl,
				accessCode: checkout.accessCode ?? null,
			},
		});
	} 
	
	catch (error) {
    console.error("Paystack initialization failed:", {
        message: error.message,
        stack: error.stack,
        responseStatus: error.response?.status,
        responseData: error.response?.data,
        responseDataType: typeof error.response?.data,
        isAxiosError: axios.isAxiosError(error),
    });

    if (axios.isAxiosError(error)) {
        return sendError(
            res,
            502,
            getSafeProviderError(error),
        );
    }

    return sendError(
        res,
        502,
        "Payment checkout initialization failed. Check the backend logs.",
    );
}
}





export async function verifyPayment(req, res) {
	const { paymentId } = req.params;

	if (!paymentId) {
		return sendError(res, 400, "A payment ID is required.");
	}

	const pool = getDatabasePool();

	try {
		const paymentResult = await pool.query(
			`
				SELECT
					p.id,
					p.erand_id,
					p.payer_id,
					p.amount,
					p.currency_code,
					p.payment_provider,
					p.provider_reference,
					p.status
				FROM public.erand_payments p
				WHERE p.id = $1
				  AND p.payer_id = $2
				LIMIT 1
			`,
			[paymentId, req.user.id],
		);

		const payment = paymentResult.rows[0];

		if (!payment) {
			return sendError(res, 404, "Payment not found.");
		}

		if (payment.payment_provider !== PAYMENT_PROVIDER) {
			return sendError(
				res,
				400,
				"This payment does not use Paystack.",
			);
		}

		if (payment.status === "reversed") {
			return sendError(
				res,
				409,
				"This payment has been reversed.",
			);
		}

		const reference = payment.provider_reference;

		if (!reference) {
			return sendError(
				res,
				409,
				"This payment does not have a provider reference.",
			);
		}

		const event = await createOrGetPaymentEvent({
			providerEventId: `api-verification:${reference}`,
			eventType: "api.transaction.verification",
			paymentId: payment.id,
			metadata: {
				source: "authenticated_api_verification",
				reference,
			},
		});

		if (
			event.processing_status === "processed" &&
			event.payment_id === payment.id
		) {
			return res.status(200).json({
				success: true,
				message: "This payment has already been verified.",
				data: {
					paymentId: payment.id,
					status: "confirmed",
					reference,
				},
			});
		}

		const result = await processPaymentEvent({
			event,
			reference,
			source: "provider_api_verification",
		});

		return res.status(200).json({
			success: true,
			message: "Payment verified successfully.",
			data: {
				paymentId: result.paymentId,
				status: "confirmed",
				reference,
			},
		});
	} catch (error) {
		console.error(
			"Payment verification failed:",
			error.message,
		);

		if (error.response?.status) {
			return sendError(
				res,
				502,
				"Paystack could not verify the payment. Please try again.",
			);
		}

		if (
			error.message?.includes("not confirmed") ||
			error.message?.includes("does not match")
		) {
			return sendError(res, 409, error.message);
		}

		
		
		if (isDatabaseError(error)) {
    return res.status(500).json({
        success: false,
        message: error.message,
        code: error.code,
    });
}

		return sendError(
			res,
			502,
			"Payment verification could not be completed. Please try again.",
		);
	}
}

export async function handlePaystackWebhook(req, res) {
	const rawBody = req.body;

	if (!Buffer.isBuffer(rawBody)) {
		return sendError(
			res,
			400,
			"Webhook body was not received in its original format.",
		);
	}

	const signature = req.headers["x-paystack-signature"];

	let signatureValid = false;

	try {
		signatureValid = verifyPaystackWebhookSignature(
			rawBody,
			signature,
		);
	} catch (error) {
		console.error(
			"Paystack webhook configuration error:",
			error.message,
		);

		return sendError(
			res,
			500,
			"Payment webhook configuration is unavailable.",
		);
	}

	if (!signatureValid) {
		return sendError(
			res,
			401,
			"Invalid payment webhook signature.",
		);
	}

	let payload;

	try {
		payload = JSON.parse(rawBody.toString("utf8"));
	} catch {
		return sendError(res, 400, "Invalid webhook JSON.");
	}

	if (payload.event !== "charge.success") {
		return res.status(200).json({
			success: true,
			message: "Webhook event acknowledged.",
		});
	}

	const reference = payload.data?.reference;

	if (!reference) {
		return sendError(
			res,
			400,
			"The successful charge webhook has no payment reference.",
		);
	}

	// Security-deposit payments use a dedicated reference namespace and a
	// separate reserve-ledger workflow; they are not ordinary customer errand
	// payments and must not be looked up in erand_payments.
	if (String(reference).startsWith("SEC-DEP-")) {
		try {
			await processSecurityDepositPaystackWebhook(reference);
			return res.status(200).json({
				success: true,
				message: "Security-deposit payment webhook processed successfully.",
			});
		} catch (error) {
			console.error("Security-deposit Paystack webhook processing failed:", error.message);
			return res.status(500).json({ success: false, message: "Security-deposit webhook processing failed." });
		}
	}

	const transactionId = payload.data?.id;

	const providerEventId =
		transactionId !== undefined && transactionId !== null
			? `charge.success:${transactionId}`
			: `charge.success:${reference}`;

	let event;

	try {
		const payment = await getPaymentByReference(reference);

		event = await createOrGetPaymentEvent({
			providerEventId,
			eventType: "charge.success",
			paymentId: payment?.id || null,
			payloadHash: createPayloadHash(rawBody),
			metadata: {
				event: payload.event,
				reference,
				transaction_id: transactionId ?? null,
				webhook_source: "paystack",
			},
		});

		if (event.processing_status === "processed") {
			return res.status(200).json({
				success: true,
				message: "Duplicate webhook acknowledged.",
			});
		}

		await processPaymentEvent({
			event,
			reference,
			source: "provider_webhook",
		});

		return res.status(200).json({
			success: true,
			message: "Payment webhook processed successfully.",
		});
	} catch (error) {
		console.error(
			"Paystack webhook processing failed:",
			error.message,
		);

		if (event?.id) {
			await failPaymentEvent(event.id, error.message);
		}

		// A non-2xx response allows Paystack to retry.
		return res.status(500).json({
			success: false,
			message: "Payment webhook processing failed.",
		});
	}
}

/**
 * POST /payments/erands/:erandId/funding-approval  (business session)
 * Sends the one approval request for this errand's funding. Safe to call
 * repeatedly: it never creates a second request.
 */
export async function requestErrandFundingApproval(req, res) {
  const { erandId } = req.params;
  const userId = req.user?.id;
  const businessId = req.business?.business_id;
  if (!UUID_PATTERN.test(String(erandId || ""))) return sendError(res, 400, "A valid errand ID is required.");
  if (!userId || !businessId) return sendError(res, 401, "A business session is required.");

  const pool = getDatabasePool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const errandResult = await client.query(
      `SELECT e.id, e.business_id, e.status, f.currency_code, f.required_amount, f.eligible_funding_amount
         FROM public.erands e
         CROSS JOIN LATERAL public.calculate_erand_funding(e.id) f
        WHERE e.id = $1 AND e.business_id = $2 AND e.deleted_at IS NULL`,
      [erandId, businessId],
    );
    const errand = errandResult.rows[0];
    if (!errand) {
      await client.query("ROLLBACK");
      return sendError(res, 404, "Errand not found for this business.");
    }
    if (errand.required_amount === null || errand.required_amount === undefined) {
      await client.query("ROLLBACK");
      return sendError(res, 409, "An accepted offer is required before funding approval can be requested.");
    }
    const currency = String(errand.currency_code).trim().toUpperCase();
    const amount = Number(errand.required_amount).toFixed(2);
    const approval = await getFundingApprovalState({ db: client, errand, amount, currencyCode: currency });
    if (!approval.required) {
      await client.query("ROLLBACK");
      return sendError(res, 409, "This errand does not need approval. You can fund it directly.");
    }
    const result = await requestFundingApproval({ client, errand, userId, amount, currencyCode: currency });
    await client.query("COMMIT");
    return res.status(result.created ? 201 : 200).json({
      success: true,
      message: result.created
        ? "Approval request sent. You can fund this errand once it is approved."
        : result.status === "approved"
          ? "This errand is already approved for funding."
          : "An approval request is already waiting for review. No new request was sent.",
      data: { created: result.created, approval_status: result.status, approval_request_id: result.request?.id || null },
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    if (error instanceof BusinessFundingPolicyError) return sendError(res, error.status, error.message);
    console.error("Failed to request funding approval:", error);
    return sendError(res, 500, "Unable to request approval right now.");
  } finally {
    client.release();
  }
}
