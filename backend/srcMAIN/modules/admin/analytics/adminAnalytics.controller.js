import { getDatabasePool } from "../../../config/database.js";
import {
	DAY_BOUNDS_CTE,
	assertAnalyticsAccess,
	change,
	errandInCountry,
	inRange,
	nullableNumber,
	num,
	rate,
	reportRange,
	utcDay,
} from "./analyticsHelpers.js";

/**
 * Every report is declared as `report(permission, build)`:
 * - permission check, range validation (400 on bad input) and error handling
 *   live in one place;
 * - `build(pool, range)` returns the report payload;
 * - the active range is echoed back as `range`.
 */
function report(permission, build) {
	return async (req, res, next) => {
		if (!assertAnalyticsAccess(req, res, permission)) return;

		try {
			const range = reportRange(req);
			const data = await build(getDatabasePool(), range);

			res.set("Cache-Control", "no-store");
			res.json({
				success: true,
				data: {
					...data,
					generatedAt: new Date().toISOString(),
					range: { from: range.from, to: range.to, country: range.country },
				},
			});
		} catch (error) {
			next(error);
		}
	};
}

/** Marketplace-activity window used by "active" metrics (defaults to 30 days). */
const activeWindow = (column) => `${column} >= COALESCE($1::timestamptz, NOW() - INTERVAL '29 days')
	AND ($2::timestamptz IS NULL OR ${column} < $2::timestamptz + INTERVAL '1 day')`;

/* ========================================================================== */
/* OVERVIEW                                                                   */
/* ========================================================================== */

async function periodCounts(pool, from, to, country) {
	const [users, businesses, errands, payments] = await Promise.all([
		pool.query(
			`SELECT COUNT(*)::bigint AS total FROM public.profiles WHERE ${inRange("created_at")}`,
			[from, to],
		),
		pool.query(
			`SELECT COUNT(*)::bigint AS total
			FROM public.businesses
			WHERE ${inRange("created_at")}
				AND ($3::text IS NULL OR upper(country_code) = $3::text)`,
			[from, to, country],
		),
		pool.query(
			`SELECT
				COUNT(*) FILTER (WHERE e.status <> 'draft')::bigint AS posted,
				COUNT(*) FILTER (WHERE e.status = 'completed')::bigint AS completed
			FROM public.erands e
			WHERE e.deleted_at IS NULL
				AND ${inRange("e.created_at")}
				AND ${errandInCountry("e.id")}`,
			[from, to, country],
		),
		pool.query(
			`SELECT COUNT(*) FILTER (WHERE p.status = 'confirmed')::bigint AS confirmed
			FROM public.erand_payments p
			WHERE ${inRange("p.created_at")}
				AND ${errandInCountry("p.erand_id")}`,
			[from, to, country],
		),
	]);

	return {
		newUsers: num(users.rows[0]?.total),
		newBusinesses: num(businesses.rows[0]?.total),
		errandsPosted: num(errands.rows[0]?.posted),
		errandsCompleted: num(errands.rows[0]?.completed),
		confirmedPayments: num(payments.rows[0]?.confirmed),
	};
}

export const getAnalyticsOverview = report(
	"analytics:overview",
	async (pool, { from, to, country, previous }) => {
		const userRange = inRange("created_at");

		const [users, businesses, errands, payments, trend, current, prior] = await Promise.all([
			pool.query(
				`SELECT
					COUNT(*) FILTER (WHERE ${userRange})::bigint AS total,
					COUNT(*) FILTER (WHERE ${userRange} AND account_status = 'active')::bigint AS active,
					COUNT(*) FILTER (WHERE ${userRange} AND user_roles @> '["customer"]'::jsonb)::bigint AS customers,
					COUNT(*) FILTER (WHERE ${userRange} AND user_roles @> '["erander"]'::jsonb)::bigint AS eranders,
					COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days')::bigint AS new_30d
				FROM public.profiles`,
				[from, to],
			),

			pool.query(
				`SELECT
					COUNT(*)::bigint AS total,
					COUNT(*) FILTER (WHERE account_status = 'active')::bigint AS active,
					COUNT(*) FILTER (WHERE verification_status = 'verified')::bigint AS verified,
					COUNT(*) FILTER (WHERE verification_status = 'pending')::bigint AS pending
				FROM public.businesses
				WHERE ${inRange("created_at")}
					AND ($3::text IS NULL OR upper(country_code) = $3::text)`,
				[from, to, country],
			),

			pool.query(
				`SELECT
					COUNT(*) FILTER (WHERE status <> 'draft')::bigint AS total,
					COUNT(*) FILTER (WHERE status = 'draft')::bigint AS drafts,
					COUNT(*) FILTER (WHERE status = 'open')::bigint AS open,
					COUNT(*) FILTER (
						WHERE status IN ('offer_selected', 'awaiting_funding', 'funded', 'in_progress', 'completion_submitted')
					)::bigint AS in_progress,
					COUNT(*) FILTER (WHERE status = 'completed')::bigint AS completed,
					COUNT(*) FILTER (WHERE status = 'cancelled')::bigint AS cancelled,
					COUNT(*) FILTER (WHERE status = 'expired')::bigint AS expired,
					COUNT(*) FILTER (WHERE status = 'disputed')::bigint AS disputed,
					COUNT(*) FILTER (WHERE status <> 'draft' AND listed_publicly)::bigint AS publicly_listed
				FROM public.erands
				WHERE deleted_at IS NULL
					AND ${inRange("created_at")}
					AND ${errandInCountry("erands.id")}`,
				[from, to, country],
			),

			pool.query(
				`SELECT
					p.currency_code,
					COUNT(*) FILTER (WHERE p.status = 'confirmed')::bigint AS confirmed_count,
					COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'confirmed'), 0)::numeric AS confirmed_amount,
					COUNT(*) FILTER (WHERE p.status = 'failed')::bigint AS failed_count
				FROM public.erand_payments p
				WHERE ${inRange("p.created_at")}
					AND ${errandInCountry("p.erand_id")}
				GROUP BY p.currency_code
				ORDER BY p.currency_code`,
				[from, to, country],
			),

			pool.query(
				`WITH ${DAY_BOUNDS_CTE},
				agg AS (
					SELECT ${utcDay("e.created_at")} AS report_day, COUNT(*)::bigint AS count
					FROM public.erands e, bounds_ts b
					WHERE e.deleted_at IS NULL
						AND e.status <> 'draft'
						AND e.created_at >= b.t0
						AND e.created_at < b.t1
						AND ${errandInCountry("e.id")}
					GROUP BY 1
				)
				SELECT to_char(days.report_day, 'YYYY-MM-DD') AS report_day, COALESCE(agg.count, 0)::bigint AS count
				FROM days
				LEFT JOIN agg USING (report_day)
				ORDER BY days.report_day`,
				[from, to, country],
			),

			previous ? periodCounts(pool, from, to, country) : null,
			previous ? periodCounts(pool, previous.from, previous.to, country) : null,
		]);

		const u = users.rows[0] || {};
		const b = businesses.rows[0] || {};
		const e = errands.rows[0] || {};
		const total = num(e.total);
		const completed = num(e.completed);

		return {
			users: {
				total: num(u.total),
				active: num(u.active),
				customers: num(u.customers),
				eranders: num(u.eranders),
				newLast30Days: num(u.new_30d),
			},

			businesses: {
				total: num(b.total),
				active: num(b.active),
				verified: num(b.verified),
				pendingVerification: num(b.pending),
			},

			errands: {
				total,
				drafts: num(e.drafts),
				open: num(e.open),
				inProgress: num(e.in_progress),
				completed,
				cancelled: num(e.cancelled),
				expired: num(e.expired),
				disputed: num(e.disputed),
				publiclyListed: num(e.publicly_listed),
				completionRate: rate(completed, total),
			},

			paymentsByCurrency: payments.rows.map((x) => ({
				currencyCode: x.currency_code,
				confirmedCount: num(x.confirmed_count),
				confirmedAmount: String(x.confirmed_amount || 0),
				failedCount: num(x.failed_count),
			})),

			errandCreationTrend: trend.rows.map((x) => ({
				date: x.report_day,
				count: num(x.count),
			})),

			comparison:
				current && prior
					? {
							previousRange: previous,
							metrics: {
								newUsers: change(current.newUsers, prior.newUsers),
								newBusinesses: change(current.newBusinesses, prior.newBusinesses),
								errandsPosted: change(current.errandsPosted, prior.errandsPosted),
								errandsCompleted: change(current.errandsCompleted, prior.errandsCompleted),
								confirmedPayments: change(current.confirmedPayments, prior.confirmedPayments),
							},
						}
					: null,
		};
	},
);

/* ========================================================================== */
/* GEOGRAPHY                                                                  */
/* ========================================================================== */

export const getAnalyticsGeography = report(
	"analytics:geography",
	async (pool, { from, to, country }) => {
		const params = [from, to, country];

		const [businesses, errands, userRoles, cities, usersByAddressCountry] = await Promise.all([
			pool.query(
				`SELECT
					upper(country_code) AS country_code,
					COUNT(*)::bigint AS businesses,
					COUNT(*) FILTER (WHERE verification_status = 'verified')::bigint AS verified_businesses
				FROM public.businesses
				WHERE country_code IS NOT NULL
					AND ${inRange("created_at")}
					AND ($3::text IS NULL OR upper(country_code) = $3::text)
				GROUP BY 1
				ORDER BY businesses DESC
				LIMIT 50`,
				params,
			),

			pool.query(
				`SELECT
					upper(s.country_code) AS country_code,
					COUNT(DISTINCT e.id)::bigint AS errands,
					COUNT(DISTINCT e.id) FILTER (WHERE e.status = 'completed')::bigint AS completed
				FROM public.erands e
				JOIN public.erand_stops s ON s.erand_id = e.id AND s.sequence_number = 1
				WHERE e.deleted_at IS NULL
					AND e.status <> 'draft'
					AND s.country_code IS NOT NULL
					AND ${inRange("e.created_at")}
					AND ($3::text IS NULL OR upper(s.country_code) = $3::text)
				GROUP BY 1
				ORDER BY errands DESC
				LIMIT 50`,
				params,
			),

			pool.query(
				`SELECT role, COUNT(*)::bigint AS total
				FROM public.profiles p
				CROSS JOIN LATERAL jsonb_array_elements_text(p.user_roles) AS role_rows(role)
				GROUP BY role
				ORDER BY role`,
			),

			pool.query(
				`SELECT
					COALESCE(NULLIF(BTRIM(s.city), ''), 'Unknown city') AS city,
					upper(s.country_code) AS country_code,
					COUNT(DISTINCT e.id)::bigint AS errands,
					COUNT(DISTINCT e.id) FILTER (WHERE e.status = 'completed')::bigint AS completed
				FROM public.erand_stops s
				JOIN public.erands e ON e.id = s.erand_id
				WHERE s.sequence_number = 1
					AND NULLIF(BTRIM(s.city), '') IS NOT NULL
					AND e.deleted_at IS NULL
					AND e.status <> 'draft'
					AND ${inRange("e.created_at")}
					AND ($3::text IS NULL OR upper(s.country_code) = $3::text)
				GROUP BY 1, 2
				ORDER BY errands DESC
				LIMIT 30`,
				params,
			),

			pool.query(
				`SELECT
					INITCAP(LOWER(BTRIM(addr.value->>'country'))) AS country,
					COUNT(DISTINCT p.id)::bigint AS users,
					COUNT(DISTINCT p.id) FILTER (WHERE p.account_status = 'active')::bigint AS active_accounts,
					COUNT(DISTINCT p.id) FILTER (
						WHERE EXISTS (
								SELECT 1 FROM public.erands e
								WHERE e.requested_by = p.id
									AND e.deleted_at IS NULL
									AND ${activeWindow("e.created_at")}
							)
							OR EXISTS (
								SELECT 1 FROM public.erand_offers o
								WHERE o.offered_by = p.id
									AND ${activeWindow("o.created_at")}
							)
					)::bigint AS marketplace_active_users
				FROM public.profiles p
				CROSS JOIN LATERAL jsonb_array_elements(p.addresses) AS addr(value)
				WHERE NULLIF(BTRIM(addr.value->>'country'), '') IS NOT NULL
					AND ${inRange("p.created_at")}
				GROUP BY 1
				ORDER BY marketplace_active_users DESC, users DESC
				LIMIT 50`,
				[from, to],
			),
		]);

		return {
			businessesByCountry: businesses.rows.map((r) => ({
				countryCode: r.country_code,
				businesses: num(r.businesses),
				verified: num(r.verified_businesses),
			})),

			errandsByCountry: errands.rows.map((r) => ({
				countryCode: r.country_code,
				errands: num(r.errands),
				completed: num(r.completed),
				completionRate: rate(r.completed, r.errands),
			})),

			userRoleTotals: userRoles.rows.map((r) => ({ role: r.role, total: num(r.total) })),

			citiesByErrands: cities.rows.map((r) => ({
				city: r.city,
				countryCode: r.country_code,
				errands: num(r.errands),
				completed: num(r.completed),
			})),

			usersBySavedAddressCountry: usersByAddressCountry.rows.map((r) => ({
				country: r.country,
				users: num(r.users),
				activeAccounts: num(r.active_accounts),
				marketplaceActiveUsers: num(r.marketplace_active_users),
			})),

			note:
				"User geography comes from the country text in saved profile addresses (normalised for case and whitespace, not ISO-standardised). Marketplace-active means the member created an errand or submitted an offer in the selected period (last 30 days by default). Users without a saved country are excluded and a profile with addresses in several countries appears in each. Errand and city geography use the first saved stop of each non-draft errand.",
		};
	},
);

/* ========================================================================== */
/* ERRANDS                                                                    */
/* ========================================================================== */

export const getAnalyticsErrands = report(
	"analytics:errands",
	async (pool, { from, to, country }) => {
		const params = [from, to, country];
		const scope = `e.deleted_at IS NULL AND ${inRange("e.created_at")} AND ${errandInCountry("e.id")}`;

		const [funnel, categories, statuses, daily, liquidity] = await Promise.all([
			pool.query(
				`SELECT
					COUNT(*)::bigint AS created,
					COUNT(*) FILTER (WHERE e.status = 'draft')::bigint AS drafts,
					COUNT(*) FILTER (WHERE e.status <> 'draft')::bigint AS eligible,
					COUNT(*) FILTER (
						WHERE e.status <> 'draft'
							AND EXISTS (SELECT 1 FROM public.erand_offers o WHERE o.erand_id = e.id)
					)::bigint AS with_offers,
					COUNT(*) FILTER (WHERE e.status <> 'draft' AND e.assigned_erander_id IS NOT NULL)::bigint AS assigned,
					COUNT(*) FILTER (WHERE e.status = 'completed')::bigint AS completed,
					COUNT(*) FILTER (WHERE e.status = 'cancelled')::bigint AS cancelled,
					COUNT(*) FILTER (WHERE e.status = 'disputed')::bigint AS disputed,
					COUNT(*) FILTER (WHERE e.status = 'expired')::bigint AS expired,
					COUNT(*) FILTER (WHERE e.status <> 'draft' AND e.listed_publicly)::bigint AS public_count,
					COUNT(*) FILTER (WHERE e.status <> 'draft' AND NOT e.listed_publicly)::bigint AS private_count,
					COUNT(*) FILTER (WHERE e.status <> 'draft' AND e.business_id IS NULL)::bigint AS personal_count,
					COUNT(*) FILTER (WHERE e.status <> 'draft' AND e.business_id IS NOT NULL)::bigint AS business_count
				FROM public.erands e
				WHERE ${scope}`,
				params,
			),

			pool.query(
				`SELECT
					e.category,
					COUNT(*)::bigint AS errands,
					COUNT(*) FILTER (WHERE e.status = 'completed')::bigint AS completed,
					COUNT(*) FILTER (WHERE e.status = 'cancelled')::bigint AS cancelled
				FROM public.erands e
				WHERE ${scope} AND e.status <> 'draft'
				GROUP BY e.category
				ORDER BY errands DESC`,
				params,
			),

			pool.query(
				`SELECT e.status, COUNT(*)::bigint AS total
				FROM public.erands e
				WHERE ${scope}
				GROUP BY e.status
				ORDER BY total DESC`,
				params,
			),

			pool.query(
				`WITH ${DAY_BOUNDS_CTE},
				agg AS (
					SELECT
						${utcDay("e.created_at")} AS report_day,
						COUNT(*)::bigint AS created,
						COUNT(*) FILTER (WHERE e.status = 'completed')::bigint AS completed,
						COUNT(*) FILTER (WHERE e.status = 'cancelled')::bigint AS cancelled
					FROM public.erands e, bounds_ts b
					WHERE e.deleted_at IS NULL
						AND e.status <> 'draft'
						AND e.created_at >= b.t0
						AND e.created_at < b.t1
						AND ${errandInCountry("e.id")}
					GROUP BY 1
				)
				SELECT
					to_char(days.report_day, 'YYYY-MM-DD') AS report_day,
					COALESCE(agg.created, 0)::bigint AS created,
					COALESCE(agg.completed, 0)::bigint AS completed,
					COALESCE(agg.cancelled, 0)::bigint AS cancelled
				FROM days
				LEFT JOIN agg USING (report_day)
				ORDER BY days.report_day`,
				params,
			),

			pool.query(
				`WITH offer_times AS (
					SELECT
						e.id,
						e.created_at,
						MIN(o.created_at) AS first_offer,
						MIN(o.responded_at) FILTER (WHERE o.status IN ('accepted', 'rejected')) AS first_response,
						MIN(o.responded_at) FILTER (WHERE o.status = 'accepted') AS accepted_at
					FROM public.erands e
					LEFT JOIN public.erand_offers o ON o.erand_id = e.id
					WHERE ${scope} AND e.status <> 'draft'
					GROUP BY e.id, e.created_at
				)
				SELECT
					COUNT(*) FILTER (WHERE first_offer IS NOT NULL)::bigint AS errands_with_offers,
					ROUND(AVG(EXTRACT(EPOCH FROM (first_offer - created_at)) / 3600)::numeric, 2) AS avg_hours_to_first_offer,
					ROUND(AVG(EXTRACT(EPOCH FROM (first_response - created_at)) / 3600)::numeric, 2) AS avg_hours_to_first_response,
					ROUND(AVG(EXTRACT(EPOCH FROM (accepted_at - created_at)) / 3600)::numeric, 2) AS avg_hours_to_accepted_offer
				FROM offer_times`,
				params,
			),
		]);

		const f = funnel.rows[0] || {};
		const eligible = num(f.eligible);
		const l = liquidity.rows[0] || {};

		return {
			funnel: {
				created: num(f.created),
				drafts: num(f.drafts),
				eligible,
				withOffers: num(f.with_offers),
				assigned: num(f.assigned),
				completed: num(f.completed),
				cancelled: num(f.cancelled),
				disputed: num(f.disputed),
				expired: num(f.expired),
				publiclyListed: num(f.public_count),
				private: num(f.private_count),
				personalErrands: num(f.personal_count),
				businessErrands: num(f.business_count),
				withoutOffers: Math.max(0, eligible - num(f.with_offers)),
				offerRate: rate(f.with_offers, eligible),
				assignmentRate: rate(f.assigned, eligible),
				cancellationRate: rate(f.cancelled, eligible),
				disputeRate: rate(f.disputed, eligible),
				expiryRate: rate(f.expired, eligible),
				// Of errands that were assigned to an erander, how many were completed.
				completionRate: rate(f.completed, f.assigned),
			},

			byCategory: categories.rows.map((x) => ({
				category: x.category,
				errands: num(x.errands),
				completed: num(x.completed),
				cancelled: num(x.cancelled),
				completionRate: rate(x.completed, x.errands),
			})),

			byStatus: statuses.rows.map((x) => ({ status: x.status, total: num(x.total) })),

			// Outcomes of the errands created on each day (a creation-day cohort).
			daily: daily.rows.map((x) => ({
				date: x.report_day,
				created: num(x.created),
				completed: num(x.completed),
				cancelled: num(x.cancelled),
			})),

			liquidity: {
				errandsWithOffers: num(l.errands_with_offers),
				averageHoursToFirstOffer: nullableNumber(l.avg_hours_to_first_offer, 2),
				averageHoursToFirstResponse: nullableNumber(l.avg_hours_to_first_response, 2),
				averageHoursToAcceptedOffer: nullableNumber(l.avg_hours_to_accepted_offer, 2),
			},
		};
	},
);

/* ========================================================================== */
/* ERANDERS                                                                   */
/* ========================================================================== */

export const getAnalyticsEranders = report(
	"analytics:eranders",
	async (pool, { from, to, country }) => {
		const params = [from, to, country];

		const [summary, offers, offersByStatus, earnings, top] = await Promise.all([
			pool.query(
				`SELECT
					COUNT(*) FILTER (WHERE ${inRange("p.created_at")})::bigint AS total,
					COUNT(*) FILTER (WHERE ${inRange("p.created_at")} AND p.account_status = 'active')::bigint AS active,
					COUNT(*) FILTER (WHERE ${inRange("p.created_at")} AND s.account_status = 'active')::bigint AS security_active
				FROM public.profiles p
				LEFT JOIN public.erander_security_deposit_accounts s ON s.erander_id = p.id
				WHERE p.user_roles @> '["erander"]'::jsonb`,
				[from, to],
			),

			pool.query(
				`SELECT
					COUNT(*)::bigint AS total_offers,
					COUNT(*) FILTER (WHERE o.status = 'accepted')::bigint AS accepted,
					COUNT(*) FILTER (WHERE o.status IN ('accepted', 'rejected'))::bigint AS responded,
					COUNT(DISTINCT o.offered_by)::bigint AS offer_makers,
					COUNT(DISTINCT o.offered_by) FILTER (WHERE o.status = 'accepted')::bigint AS successful_eranders
				FROM public.erand_offers o
				JOIN public.erands e ON e.id = o.erand_id
				WHERE e.deleted_at IS NULL
					AND ${inRange("o.created_at")}
					AND ${errandInCountry("e.id")}`,
				params,
			),

			pool.query(
				`SELECT o.status, COUNT(*)::bigint AS total
				FROM public.erand_offers o
				JOIN public.erands e ON e.id = o.erand_id
				WHERE e.deleted_at IS NULL
					AND ${inRange("o.created_at")}
					AND ${errandInCountry("e.id")}
				GROUP BY o.status
				ORDER BY total DESC`,
				params,
			),

			pool.query(
				`SELECT
					wt.currency_code,
					COUNT(*)::bigint AS transactions,
					COALESCE(SUM(wt.amount_minor), 0)::numeric AS earnings_minor
				FROM public.wallet_transactions wt
				WHERE wt.type = 'errand_earning'
					AND wt.status = 'successful'
					AND ${inRange("wt.created_at")}
					AND ${errandInCountry("wt.related_erand_id")}
				GROUP BY wt.currency_code
				ORDER BY wt.currency_code`,
				params,
			),

			pool.query(
				`SELECT
					p.id,
					COALESCE(
						NULLIF(p.display_name, ''),
						NULLIF(TRIM(CONCAT_WS(' ', p.first_name, p.last_name)), ''),
						p.email,
						p.phone,
						p.id::text
					) AS display_name,
					COALESCE(offer_stats.offers, 0)::bigint AS offers,
					COALESCE(offer_stats.accepted, 0)::bigint AS accepted_offers,
					COALESCE(done.completed, 0)::bigint AS completed_errands
				FROM public.profiles p
				LEFT JOIN (
					SELECT ofr.offered_by,
						COUNT(*) AS offers,
						COUNT(*) FILTER (WHERE ofr.status = 'accepted') AS accepted
					FROM public.erand_offers ofr
					JOIN public.erands e ON e.id = ofr.erand_id
					WHERE e.deleted_at IS NULL
						AND ${inRange("ofr.created_at")}
						AND ${errandInCountry("e.id")}
					GROUP BY ofr.offered_by
				) offer_stats ON offer_stats.offered_by = p.id
				LEFT JOIN (
					SELECT e.assigned_erander_id, COUNT(*) AS completed
					FROM public.erands e
					WHERE e.status = 'completed'
						AND e.deleted_at IS NULL
						AND e.assigned_erander_id IS NOT NULL
						AND ${inRange("e.updated_at")}
						AND ${errandInCountry("e.id")}
					GROUP BY e.assigned_erander_id
				) done ON done.assigned_erander_id = p.id
				WHERE p.user_roles @> '["erander"]'::jsonb
					AND (COALESCE(offer_stats.offers, 0) > 0 OR COALESCE(done.completed, 0) > 0)
				ORDER BY completed_errands DESC, accepted_offers DESC, offers DESC
				LIMIT 10`,
				params,
			),
		]);

		const s = summary.rows[0] || {};
		const o = offers.rows[0] || {};
		const total = num(o.total_offers);
		const makers = num(o.offer_makers);

		return {
			eranders: {
				total: num(s.total),
				active: num(s.active),
				securityDepositActive: num(s.security_active),
				offerMakers: makers,
				erandersWithAcceptedOffers: num(o.successful_eranders),
			},

			offers: {
				total,
				accepted: num(o.accepted),
				responded: num(o.responded),
				responseRate: rate(o.responded, total),
				acceptanceRate: rate(o.accepted, o.responded),
				averageOffersPerOfferMaker: makers ? Number((total / makers).toFixed(1)) : 0,
			},

			offersByStatus: offersByStatus.rows.map((x) => ({ status: x.status, total: num(x.total) })),

			earningsByCurrency: earnings.rows.map((x) => ({
				currencyCode: x.currency_code,
				successfulEarningsMinor: String(x.earnings_minor),
				transactions: num(x.transactions),
			})),

			topEranders: top.rows.map((x) => ({
				id: x.id,
				name: x.display_name,
				offers: num(x.offers),
				acceptedOffers: num(x.accepted_offers),
				completedErrands: num(x.completed_errands),
			})),

			note: "Erander registration totals are global; the country filter applies to offers, earnings and the leaderboard through each errand's first stop.",
		};
	},
);

/* ========================================================================== */
/* BUSINESSES                                                                 */
/* ========================================================================== */

export const getAnalyticsBusinesses = report(
	"analytics:businesses",
	async (pool, { from, to, country }) => {
		const params = [from, to, country];
		const scope = `${inRange("created_at")} AND ($3::text IS NULL OR upper(country_code) = $3::text)`;

		const [summary, byCountry, byCurrency, byIndustry, bySubscription, activity, top] = await Promise.all([
			pool.query(
				`SELECT
					COUNT(*)::bigint AS total,
					COUNT(*) FILTER (WHERE account_status = 'active')::bigint AS active,
					COUNT(*) FILTER (WHERE account_status <> 'active')::bigint AS restricted,
					COUNT(*) FILTER (WHERE verification_status = 'verified')::bigint AS verified,
					COUNT(*) FILTER (WHERE verification_status = 'pending')::bigint AS pending,
					COUNT(*) FILTER (WHERE verification_status = 'rejected')::bigint AS rejected
				FROM public.businesses
				WHERE ${scope}`,
				params,
			),

			pool.query(
				`SELECT
					upper(country_code) AS country_code,
					COUNT(*)::bigint AS businesses,
					COUNT(*) FILTER (WHERE verification_status = 'verified')::bigint AS verified
				FROM public.businesses
				WHERE country_code IS NOT NULL AND ${scope}
				GROUP BY 1
				ORDER BY businesses DESC
				LIMIT 30`,
				params,
			),

			pool.query(
				`SELECT default_currency AS currency_code, COUNT(*)::bigint AS businesses
				FROM public.businesses
				WHERE ${scope}
				GROUP BY default_currency
				ORDER BY businesses DESC`,
				params,
			),

			pool.query(
				`SELECT COALESCE(NULLIF(BTRIM(industry), ''), 'Unspecified') AS industry, COUNT(*)::bigint AS businesses
				FROM public.businesses
				WHERE ${scope}
				GROUP BY 1
				ORDER BY businesses DESC
				LIMIT 20`,
				params,
			),

			pool.query(
				`SELECT subscription_tier, subscription_status, COUNT(*)::bigint AS businesses
				FROM public.businesses
				WHERE ${scope}
				GROUP BY subscription_tier, subscription_status
				ORDER BY businesses DESC`,
				params,
			),

			pool.query(
				`SELECT
					COUNT(*) FILTER (WHERE e.status <> 'draft')::bigint AS errands,
					COUNT(DISTINCT e.business_id) FILTER (WHERE e.status <> 'draft')::bigint AS active_businesses,
					COUNT(*) FILTER (WHERE e.status = 'completed')::bigint AS completed
				FROM public.erands e
				WHERE e.business_id IS NOT NULL
					AND e.deleted_at IS NULL
					AND ${inRange("e.created_at")}
					AND ($3::text IS NULL OR EXISTS (
						SELECT 1 FROM public.businesses b
						WHERE b.id = e.business_id AND upper(b.country_code) = $3::text
					))`,
				params,
			),

			pool.query(
				`SELECT
					b.id,
					b.name,
					upper(b.country_code) AS country_code,
					COUNT(e.id) FILTER (WHERE e.status <> 'draft')::bigint AS errands,
					COUNT(e.id) FILTER (WHERE e.status = 'completed')::bigint AS completed
				FROM public.businesses b
				JOIN public.erands e ON e.business_id = b.id
				WHERE e.deleted_at IS NULL
					AND ${inRange("e.created_at")}
					AND ($3::text IS NULL OR upper(b.country_code) = $3::text)
				GROUP BY b.id, b.name, b.country_code
				HAVING COUNT(e.id) FILTER (WHERE e.status <> 'draft') > 0
				ORDER BY errands DESC, completed DESC
				LIMIT 10`,
				params,
			),
		]);

		const s = summary.rows[0] || {};
		const a = activity.rows[0] || {};

		return {
			businesses: {
				total: num(s.total),
				active: num(s.active),
				restricted: num(s.restricted),
				verified: num(s.verified),
				pendingVerification: num(s.pending),
				rejectedVerification: num(s.rejected),
				businessesCreatingErrands: num(a.active_businesses),
				errandsCreated: num(a.errands),
				errandsCompleted: num(a.completed),
			},

			byCountry: byCountry.rows.map((x) => ({
				countryCode: x.country_code,
				total: num(x.businesses),
				verified: num(x.verified),
			})),

			byCurrency: byCurrency.rows.map((x) => ({
				currencyCode: x.currency_code,
				businesses: num(x.businesses),
			})),

			byIndustry: byIndustry.rows.map((x) => ({ industry: x.industry, businesses: num(x.businesses) })),

			bySubscription: bySubscription.rows.map((x) => ({
				tier: x.subscription_tier,
				status: x.subscription_status,
				businesses: num(x.businesses),
			})),

			topBusinesses: top.rows.map((x) => ({
				id: x.id,
				name: x.name,
				countryCode: x.country_code,
				errands: num(x.errands),
				completed: num(x.completed),
				completionRate: rate(x.completed, x.errands),
			})),
		};
	},
);

/* ========================================================================== */
/* FINANCIAL                                                                  */
/* ========================================================================== */

export const getAnalyticsFinancial = report(
	"analytics:financial",
	async (pool, { from, to, country }) => {
		const params = [from, to, country];

		const [payments, platformFees, ledger, wallets, withdrawals, claims, refunds, overpayments, reconciliation] =
			await Promise.all([
				pool.query(
					`SELECT
						p.currency_code,
						COUNT(*) FILTER (WHERE p.status = 'confirmed')::bigint AS confirmed_count,
						COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'confirmed'), 0)::numeric AS confirmed_amount,
						COUNT(*) FILTER (WHERE p.status = 'failed')::bigint AS failed_count,
						COUNT(*) FILTER (WHERE p.status = 'reversed')::bigint AS reversed_count
					FROM public.erand_payments p
					WHERE ${inRange("p.created_at")}
						AND ${errandInCountry("p.erand_id")}
					GROUP BY p.currency_code
					ORDER BY p.currency_code`,
					params,
				),

				pool.query(
					`SELECT
						es.currency_code,
						COUNT(*)::bigint AS count,
						COALESCE(SUM(es.amount), 0)::numeric AS amount
					FROM public.erand_settlements es
					WHERE es.settlement_type = 'platform_fee'
						AND es.status = 'succeeded'
						AND ${inRange("es.created_at")}
						AND ${errandInCountry("es.erand_id")}
					GROUP BY es.currency_code
					ORDER BY es.currency_code`,
					params,
				),

				pool.query(
					`SELECT
						wt.currency_code,
						wt.type,
						COUNT(*)::bigint AS count,
						COALESCE(SUM(wt.amount_minor), 0)::numeric AS amount_minor
					FROM public.wallet_transactions wt
					JOIN public.wallets w ON w.id = wt.wallet_id
					WHERE wt.status = 'successful'
						AND ${inRange("wt.created_at")}
						AND (
							$3::text IS NULL
							OR (
								w.business_id IS NOT NULL
								AND EXISTS (
									SELECT 1 FROM public.businesses b
									WHERE b.id = w.business_id AND upper(b.country_code) = $3::text
								)
							)
							OR (w.business_id IS NULL AND ${errandInCountry("wt.related_erand_id")})
						)
					GROUP BY wt.currency_code, wt.type
					ORDER BY wt.currency_code, wt.type`,
					params,
				),

				pool.query(
					`SELECT
						w.currency_code,
						CASE WHEN w.business_id IS NULL THEN 'personal' ELSE 'business' END AS wallet_type,
						COUNT(*)::bigint AS wallets,
						COALESCE(SUM(w.available_balance), 0)::numeric AS available_minor,
						COALESCE(SUM(w.pending_balance), 0)::numeric AS pending_minor,
						COALESCE(SUM(w.reserved_balance), 0)::numeric AS reserved_minor
					FROM public.wallets w
					WHERE w.status <> 'closed'
					GROUP BY 1, 2
					ORDER BY 1, 2`,
				),

				pool.query(
					`SELECT
						wr.currency_code,
						wr.status,
						COUNT(*)::bigint AS count,
						COALESCE(SUM(wr.amount_minor), 0)::numeric AS amount_minor,
						COALESCE(SUM(wr.fee_minor), 0)::numeric AS fee_minor
					FROM public.withdrawal_requests wr
					WHERE ${inRange("wr.created_at")}
						AND (
							$3::text IS NULL
							OR EXISTS (
								SELECT 1 FROM public.businesses b
								WHERE b.id = wr.business_id AND upper(b.country_code) = $3::text
							)
						)
					GROUP BY wr.currency_code, wr.status
					ORDER BY wr.currency_code, wr.status`,
					params,
				),

				pool.query(
					`SELECT
						c.currency_code,
						c.status,
						COUNT(*)::bigint AS count,
						COALESCE(SUM(c.requested_amount_minor), 0)::numeric AS requested_minor,
						COALESCE(SUM(c.approved_amount_minor), 0)::numeric AS approved_minor
					FROM public.erander_security_deposit_claims c
					WHERE ${inRange("c.created_at")}
						AND ${errandInCountry("c.erand_id")}
					GROUP BY c.currency_code, c.status
					ORDER BY c.currency_code, c.status`,
					params,
				),

				pool.query(
					`SELECT
						r.currency_code,
						r.status,
						COUNT(*)::bigint AS count,
						COALESCE(SUM(r.amount), 0)::numeric AS amount
					FROM public.erand_refunds r
					JOIN public.erand_payments p ON p.id = r.payment_id
					WHERE ${inRange("r.created_at")}
						AND ${errandInCountry("p.erand_id")}
					GROUP BY r.currency_code, r.status
					ORDER BY r.currency_code, r.status`,
					params,
				),

				pool.query(
					`SELECT
						c.currency_code,
						c.status,
						COUNT(*)::bigint AS count,
						COALESCE(SUM(c.overpayment_amount), 0)::numeric AS amount
					FROM public.erand_overpayment_cases c
					WHERE ${inRange("c.created_at")}
						AND ${errandInCountry("c.erand_id")}
					GROUP BY c.currency_code, c.status
					ORDER BY c.currency_code, c.status`,
					params,
				),

				pool.query(
					`SELECT
						i.severity,
						i.status,
						COUNT(*)::bigint AS count
					FROM public.financial_reconciliation_issues i
					WHERE ${inRange("i.created_at")}
					GROUP BY i.severity, i.status
					ORDER BY
						CASE i.severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
						i.status`,
					[from, to],
				),
			]);

		const confirmedByCurrency = new Map(payments.rows.map((x) => [x.currency_code, Number(x.confirmed_amount)]));

		return {
			paymentsByCurrency: payments.rows.map((x) => ({
				currencyCode: x.currency_code,
				confirmedCount: num(x.confirmed_count),
				confirmedAmount: String(x.confirmed_amount),
				failedCount: num(x.failed_count),
				reversedCount: num(x.reversed_count),
				failureRate: rate(x.failed_count, num(x.confirmed_count) + num(x.failed_count)),
			})),

			platformRevenueByCurrency: platformFees.rows.map((x) => {
				const confirmed = confirmedByCurrency.get(x.currency_code) || 0;

				return {
					currencyCode: x.currency_code,
					settlements: num(x.count),
					platformFeeRevenue: String(x.amount),
					// Platform fees as a share of confirmed customer payments in the same currency.
					takeRatePercent: confirmed ? Number(((Number(x.amount) / confirmed) * 100).toFixed(2)) : null,
				};
			}),

			successfulWalletLedger: ledger.rows.map((x) => ({
				currencyCode: x.currency_code,
				type: x.type,
				count: num(x.count),
				amountMinor: String(x.amount_minor),
			})),

			walletBalances: wallets.rows.map((x) => ({
				currencyCode: x.currency_code,
				walletType: x.wallet_type,
				wallets: num(x.wallets),
				availableMinor: String(x.available_minor),
				pendingMinor: String(x.pending_minor),
				reservedMinor: String(x.reserved_minor),
			})),

			withdrawalsByStatus: withdrawals.rows.map((x) => ({
				currencyCode: x.currency_code,
				status: x.status,
				count: num(x.count),
				amountMinor: String(x.amount_minor),
				feeMinor: String(x.fee_minor),
			})),

			securityClaims: claims.rows.map((x) => ({
				currencyCode: x.currency_code,
				status: x.status,
				count: num(x.count),
				requestedMinor: String(x.requested_minor),
				approvedMinor: String(x.approved_minor),
			})),

			refundsByStatus: refunds.rows.map((x) => ({
				currencyCode: x.currency_code,
				status: x.status,
				count: num(x.count),
				amount: String(x.amount),
			})),

			overpaymentCases: overpayments.rows.map((x) => ({
				currencyCode: String(x.currency_code || "").trim(),
				status: x.status,
				count: num(x.count),
				amount: String(x.amount),
			})),

			reconciliationIssues: reconciliation.rows.map((x) => ({
				severity: x.severity,
				status: x.status,
				count: num(x.count),
			})),

			important:
				"Platform fee revenue comes only from succeeded erand_settlements rows of type platform_fee. All values are grouped by currency and must never be added across currencies. Customer payments, refunds and overpayments are in major units; wallet, withdrawal and deposit-claim amounts are minor units (shown here in major units). Wallet balances are platform-wide snapshots, not period flows, because personal wallets have no country. Reconciliation issues ignore the country filter.",
		};
	},
);

/* ========================================================================== */
/* TRUST & SAFETY                                                             */
/* ========================================================================== */

export const getAnalyticsTrustSafety = report(
	"analytics:trust_safety",
	async (pool, { from, to, country }) => {
		const params = [from, to, country];

		const [errands, claims, businesses, accounts, businessAccounts, depositAccounts, chatReports, chatSummary] =
			await Promise.all([
				pool.query(
					`SELECT e.status, COUNT(*)::bigint AS total
					FROM public.erands e
					WHERE e.status IN ('disputed', 'cancelled')
						AND e.deleted_at IS NULL
						AND ${inRange("e.created_at")}
						AND ${errandInCountry("e.id")}
					GROUP BY e.status`,
					params,
				),

				pool.query(
					`SELECT
						c.status,
						COUNT(*)::bigint AS total,
						ROUND(
							(AVG(EXTRACT(EPOCH FROM (c.trust_safety_decided_at - c.submitted_at)) / 3600)
								FILTER (WHERE c.trust_safety_decided_at IS NOT NULL))::numeric,
							1
						) AS avg_hours_to_decision
					FROM public.erander_security_deposit_claims c
					WHERE ${inRange("c.submitted_at")}
						AND ${errandInCountry("c.erand_id")}
					GROUP BY c.status`,
					params,
				),

				pool.query(
					`SELECT verification_status, COUNT(*)::bigint AS total
					FROM public.businesses
					WHERE ${inRange("created_at")}
						AND ($3::text IS NULL OR upper(country_code) = $3::text)
					GROUP BY verification_status`,
					params,
				),

				pool.query(
					`SELECT account_status, COUNT(*)::bigint AS total
					FROM public.profiles
					WHERE account_status IN ('suspended', 'deactivated')
						AND ${inRange("updated_at")}
					GROUP BY account_status`,
					[from, to],
				),

				pool.query(
					`SELECT account_status, COUNT(*)::bigint AS total
					FROM public.businesses
					WHERE account_status IN ('suspended', 'deactivated')
						AND ${inRange("updated_at")}
						AND ($3::text IS NULL OR upper(country_code) = $3::text)
					GROUP BY account_status`,
					params,
				),

				pool.query(
					`SELECT account_status, COUNT(*)::bigint AS total
					FROM public.erander_security_deposit_accounts
					GROUP BY account_status
					ORDER BY total DESC`,
				),

				pool.query(
					`SELECT r.reason_code, r.status, COUNT(*)::bigint AS total
					FROM public.erand_chat_reports r
					JOIN public.erand_chats ch ON ch.id = r.chat_id
					WHERE ${inRange("r.created_at")}
						AND ${errandInCountry("ch.erand_id")}
					GROUP BY r.reason_code, r.status
					ORDER BY total DESC`,
					params,
				),

				pool.query(
					`SELECT
						COUNT(*)::bigint AS total,
						COUNT(*) FILTER (WHERE r.status IN ('open', 'under_review'))::bigint AS unresolved,
						ROUND(
							(AVG(EXTRACT(EPOCH FROM (r.reviewed_at - r.created_at)) / 3600)
								FILTER (WHERE r.reviewed_at IS NOT NULL))::numeric,
							1
						) AS avg_hours_to_review
					FROM public.erand_chat_reports r
					JOIN public.erand_chats ch ON ch.id = r.chat_id
					WHERE ${inRange("r.created_at")}
						AND ${errandInCountry("ch.erand_id")}`,
					params,
				),
			]);

		const cs = chatSummary.rows[0] || {};

		return {
			errandIncidents: errands.rows.map((x) => ({ status: x.status, count: num(x.total) })),

			securityDepositClaims: claims.rows.map((x) => ({
				status: x.status,
				count: num(x.total),
				averageHoursToDecision: nullableNumber(x.avg_hours_to_decision),
			})),

			businessVerifications: businesses.rows.map((x) => ({
				status: x.verification_status,
				count: num(x.total),
			})),

			accountRestrictions: accounts.rows.map((x) => ({ status: x.account_status, count: num(x.total) })),

			businessRestrictions: businessAccounts.rows.map((x) => ({
				status: x.account_status,
				count: num(x.total),
			})),

			securityDepositAccounts: depositAccounts.rows.map((x) => ({
				status: x.account_status,
				count: num(x.total),
			})),

			chatReports: chatReports.rows.map((x) => ({
				reasonCode: x.reason_code,
				status: x.status,
				count: num(x.total),
			})),

			chatReportSummary: {
				total: num(cs.total),
				unresolved: num(cs.unresolved),
				averageHoursToReview: nullableNumber(cs.avg_hours_to_review),
			},

			note:
				"These are recorded operational events, not confirmed fraud findings. Chat safety reports are user-submitted allegations. Account restrictions are counted by the date the account record last changed, because restriction dates are not stored separately. Deposit-account statuses are a current snapshot.",
		};
	},
);

/* ========================================================================== */
/* RETENTION                                                                  */
/* ========================================================================== */

export const getAnalyticsRetention = report(
	"analytics:retention",
	async (pool, { from, to, country }) => {
		const result = await pool.query(
			`WITH activity AS (
				SELECT e.requested_by AS user_id, e.created_at AS activity_at, 'customer'::text AS role
				FROM public.erands e
				WHERE e.deleted_at IS NULL AND e.status <> 'draft'

				UNION ALL

				SELECT o.offered_by, o.created_at, 'erander'::text
				FROM public.erand_offers o

				UNION ALL

				SELECT e.assigned_erander_id, e.updated_at, 'erander'::text
				FROM public.erands e
				WHERE e.assigned_erander_id IS NOT NULL AND e.status = 'completed'

				UNION ALL

				SELECT e.business_id, e.created_at, 'business'::text
				FROM public.erands e
				WHERE e.business_id IS NOT NULL AND e.deleted_at IS NULL AND e.status <> 'draft'
			),

			first_activity AS (
				SELECT user_id, role, MIN(activity_at) AS first_at
				FROM activity
				GROUP BY user_id, role
			),

			cohorts AS (
				SELECT
					f.user_id,
					f.role,
					to_char(date_trunc('month', f.first_at AT TIME ZONE 'UTC'), 'YYYY-MM') AS cohort_month,
					f.first_at,
					EXISTS (
						SELECT 1 FROM activity a
						WHERE a.user_id = f.user_id AND a.role = f.role
							AND a.activity_at >= f.first_at + INTERVAL '30 days'
							AND a.activity_at < f.first_at + INTERVAL '60 days'
					) AS returned_30_60,
					EXISTS (
						SELECT 1 FROM activity a
						WHERE a.user_id = f.user_id AND a.role = f.role
							AND a.activity_at >= f.first_at + INTERVAL '60 days'
							AND a.activity_at < f.first_at + INTERVAL '90 days'
					) AS returned_60_90
				FROM first_activity f
				WHERE (
						(f.role = 'business' AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = f.user_id))
						OR (f.role <> 'business' AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = f.user_id))
					)
					AND ${inRange("f.first_at")}
					AND (
						$3::text IS NULL
						OR EXISTS (
							SELECT 1
							FROM public.erands e
							JOIN public.erand_stops s ON s.erand_id = e.id AND s.sequence_number = 1
							WHERE (e.requested_by = f.user_id OR e.assigned_erander_id = f.user_id OR e.business_id = f.user_id)
								AND upper(s.country_code) = $3::text
						)
						OR EXISTS (
							SELECT 1
							FROM public.erand_offers o
							JOIN public.erand_stops s ON s.erand_id = o.erand_id AND s.sequence_number = 1
							WHERE o.offered_by = f.user_id AND upper(s.country_code) = $3::text
						)
					)
			)

			SELECT
				role,
				cohort_month,
				COUNT(*)::bigint AS cohort_size,
				COUNT(*) FILTER (WHERE first_at + INTERVAL '60 days' <= NOW())::bigint AS eligible_30_60,
				COUNT(*) FILTER (WHERE returned_30_60 AND first_at + INTERVAL '60 days' <= NOW())::bigint AS retained_30_60,
				COUNT(*) FILTER (WHERE first_at + INTERVAL '90 days' <= NOW())::bigint AS eligible_60_90,
				COUNT(*) FILTER (WHERE returned_60_90 AND first_at + INTERVAL '90 days' <= NOW())::bigint AS retained_60_90
			FROM cohorts
			GROUP BY role, cohort_month
			ORDER BY cohort_month, role`,
			[from, to, country],
		);

		return {
			cohorts: result.rows.map((x) => {
				const eligible30 = num(x.eligible_30_60);
				const eligible60 = num(x.eligible_60_90);

				return {
					role: x.role,
					cohortMonth: x.cohort_month,
					cohortSize: num(x.cohort_size),
					eligible30To60: eligible30,
					eligible60To90: eligible60,
					returnedDays30To60: num(x.retained_30_60),
					returnedDays60To90: num(x.retained_60_90),
					// null = the return window has not finished yet for anyone in this cohort.
					retention30To60Rate: eligible30 ? rate(x.retained_30_60, eligible30) : null,
					retention60To90Rate: eligible60 ? rate(x.retained_60_90, eligible60) : null,
				};
			}),

			definition:
				"Retention uses each participant's first marketplace activity (posting an errand, submitting an offer or completing one, or a business posting an errand), not account registration. Only participants whose return window has fully elapsed are counted in a rate, so recent cohorts show a dash instead of a misleading 0%. Country filtering uses the first stop of the errands a participant took part in.",
		};
	},
);

/* ========================================================================== */
/* USERS                                                                      */
/* ========================================================================== */

export const getAnalyticsUsers = report("analytics:users", async (pool, { from, to }) => {
	const params = [from, to];
	const R = inRange("created_at");

	const [summary, trend, baseline, activity] = await Promise.all([
		pool.query(
			`SELECT
				COUNT(*) FILTER (WHERE ${R})::bigint AS total,
				COUNT(*) FILTER (WHERE ${R} AND account_status = 'active')::bigint AS active,
				COUNT(*) FILTER (WHERE ${R} AND user_roles @> '["customer"]'::jsonb)::bigint AS customers,
				COUNT(*) FILTER (WHERE ${R} AND user_roles @> '["erander"]'::jsonb)::bigint AS eranders,
				COUNT(*) FILTER (WHERE ${R} AND user_roles @> '["customer"]'::jsonb AND user_roles @> '["erander"]'::jsonb)::bigint AS both_roles,
				COUNT(*) FILTER (WHERE ${R} AND account_status = 'suspended')::bigint AS suspended,
				COUNT(*) FILTER (WHERE ${R} AND account_status = 'deactivated')::bigint AS deactivated,
				COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days')::bigint AS new_last_30_days
			FROM public.profiles`,
			params,
		),

		pool.query(
			`WITH ${DAY_BOUNDS_CTE},
			agg AS (
				SELECT
					${utcDay("p.created_at")} AS report_day,
					COUNT(*) FILTER (WHERE p.user_roles @> '["customer"]'::jsonb)::bigint AS customers,
					COUNT(*) FILTER (WHERE p.user_roles @> '["erander"]'::jsonb)::bigint AS eranders,
					COUNT(*)::bigint AS registrations
				FROM public.profiles p, bounds_ts b
				WHERE p.created_at >= b.t0 AND p.created_at < b.t1
				GROUP BY 1
			)
			SELECT
				to_char(days.report_day, 'YYYY-MM-DD') AS report_day,
				COALESCE(agg.customers, 0)::bigint AS customers,
				COALESCE(agg.eranders, 0)::bigint AS eranders,
				COALESCE(agg.registrations, 0)::bigint AS registrations
			FROM days
			LEFT JOIN agg USING (report_day)
			ORDER BY days.report_day`,
			params,
		),

		// Accounts that already existed before the first charted day, so the
		// frontend can draw a true cumulative-growth line.
		pool.query(
			`WITH ${DAY_BOUNDS_CTE}
			SELECT COUNT(*)::bigint AS total
			FROM public.profiles p, bounds_ts b
			WHERE p.created_at < b.t0`,
			params,
		),

		pool.query(
			`SELECT
				(
					SELECT COUNT(DISTINCT requested_by) FROM public.erands
					WHERE deleted_at IS NULL AND status <> 'draft' AND ${inRange("created_at")}
				)::bigint AS customers_created_errands,
				(
					SELECT COUNT(DISTINCT offered_by) FROM public.erand_offers
					WHERE ${inRange("created_at")}
				)::bigint AS eranders_submitted_offers,
				(
					SELECT COUNT(DISTINCT assigned_erander_id) FROM public.erands
					WHERE status = 'completed' AND deleted_at IS NULL AND ${inRange("updated_at")}
				)::bigint AS eranders_completed,
				(
					SELECT COUNT(*) FROM public.profiles p
					WHERE p.user_roles @> '["erander"]'::jsonb
						AND NOT EXISTS (SELECT 1 FROM public.erands e WHERE e.assigned_erander_id = p.id)
				)::bigint AS eranders_never_assigned`,
			params,
		),
	]);

	const s = summary.rows[0] || {};
	const a = activity.rows[0] || {};

	return {
		users: {
			total: num(s.total),
			active: num(s.active),
			customers: num(s.customers),
			eranders: num(s.eranders),
			bothRoles: num(s.both_roles),
			suspended: num(s.suspended),
			deactivated: num(s.deactivated),
			newLast30Days: num(s.new_last_30_days),
			customersCreatedErrands: num(a.customers_created_errands),
			erandersSubmittedOffers: num(a.eranders_submitted_offers),
			erandersCompleted: num(a.eranders_completed),
			erandersNeverAssigned: num(a.eranders_never_assigned),
		},

		registrationBaseline: num(baseline.rows[0]?.total),

		registrationTrend: trend.rows.map((x) => ({
			date: x.report_day,
			customers: num(x.customers),
			eranders: num(x.eranders),
			registrations: num(x.registrations),
		})),
	};
});

/* ========================================================================== */
/* OPERATIONS (support, fund releases, direct assignments, reviews)           */
/* ========================================================================== */

export const getAnalyticsOperations = report("analytics:operations", async (pool, { from, to }) => {
	const params = [from, to];
	const OPEN_SET = "('open', 'in_progress', 'awaiting_user')";

	const [ticketSummary, ticketsByStatus, ticketsByPriority, ticketsByCategory, ticketTrend, releases, assignments, reviewsByRole, ratings] =
		await Promise.all([
			pool.query(
				`SELECT
					COUNT(*)::bigint AS total,
					COUNT(*) FILTER (WHERE status IN ${OPEN_SET})::bigint AS backlog,
					COUNT(*) FILTER (WHERE status IN ${OPEN_SET} AND priority IN ('high', 'urgent'))::bigint AS urgent_backlog,
					ROUND(
						(AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600)
							FILTER (WHERE resolved_at IS NOT NULL))::numeric,
						1
					) AS avg_hours_to_resolve,
					ROUND(
						(MAX(EXTRACT(EPOCH FROM (NOW() - created_at)) / 3600)
							FILTER (WHERE status IN ${OPEN_SET}))::numeric,
						1
					) AS oldest_open_hours
				FROM public.support_tickets
				WHERE ${inRange("created_at")}`,
				params,
			),

			pool.query(
				`SELECT status, COUNT(*)::bigint AS total
				FROM public.support_tickets WHERE ${inRange("created_at")}
				GROUP BY status ORDER BY total DESC`,
				params,
			),

			pool.query(
				`SELECT priority, COUNT(*)::bigint AS total
				FROM public.support_tickets WHERE ${inRange("created_at")}
				GROUP BY priority
				ORDER BY CASE priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'normal' THEN 3 ELSE 4 END`,
				params,
			),

			pool.query(
				`SELECT category, COUNT(*)::bigint AS total,
					COUNT(*) FILTER (WHERE status IN ${OPEN_SET})::bigint AS open
				FROM public.support_tickets WHERE ${inRange("created_at")}
				GROUP BY category ORDER BY total DESC LIMIT 15`,
				params,
			),

			pool.query(
				`WITH ${DAY_BOUNDS_CTE},
				agg AS (
					SELECT ${utcDay("t.created_at")} AS report_day,
						COUNT(*)::bigint AS opened,
						COUNT(*) FILTER (WHERE t.resolved_at IS NOT NULL)::bigint AS resolved
					FROM public.support_tickets t, bounds_ts b
					WHERE t.created_at >= b.t0 AND t.created_at < b.t1
					GROUP BY 1
				)
				SELECT to_char(days.report_day, 'YYYY-MM-DD') AS report_day,
					COALESCE(agg.opened, 0)::bigint AS opened,
					COALESCE(agg.resolved, 0)::bigint AS resolved
				FROM days LEFT JOIN agg USING (report_day)
				ORDER BY days.report_day`,
				params,
			),

			pool.query(
				`SELECT
					status,
					COUNT(*)::bigint AS total,
					ROUND(
						(AVG(EXTRACT(EPOCH FROM (released_at - requested_at)) / 3600)
							FILTER (WHERE status = 'released' AND released_at IS NOT NULL))::numeric,
						1
					) AS avg_hours_to_release,
					COUNT(*) FILTER (
						WHERE status IN ('pending', 'approved', 'processing')
							AND requested_at < NOW() - INTERVAL '48 hours'
					)::bigint AS waiting_over_48h
				FROM public.erand_fund_release_requests
				WHERE ${inRange("requested_at")}
				GROUP BY status
				ORDER BY total DESC`,
				params,
			),

			pool.query(
				`SELECT status, COUNT(*)::bigint AS total
				FROM public.erand_direct_assignments
				WHERE ${inRange("created_at")}
				GROUP BY status ORDER BY total DESC`,
				params,
			),

			pool.query(
				`SELECT
					reviewee_role,
					COUNT(*)::bigint AS reviews,
					ROUND(AVG(rating)::numeric, 2) AS average_rating,
					COUNT(*) FILTER (WHERE visibility = 'hidden')::bigint AS hidden
				FROM public.user_reviews
				WHERE ${inRange("created_at")}
				GROUP BY reviewee_role ORDER BY reviewee_role`,
				params,
			),

			pool.query(
				`SELECT rating, COUNT(*)::bigint AS total
				FROM public.user_reviews
				WHERE ${inRange("created_at")}
				GROUP BY rating ORDER BY rating`,
				params,
			),
		]);

	const t = ticketSummary.rows[0] || {};
	const assignmentTotal = assignments.rows.reduce((sum, x) => sum + num(x.total), 0);
	const acceptedAssignments = num(assignments.rows.find((x) => x.status === "accepted")?.total);
	const answeredAssignments = assignments.rows
		.filter((x) => ["accepted", "declined"].includes(x.status))
		.reduce((sum, x) => sum + num(x.total), 0);

	return {
		support: {
			total: num(t.total),
			backlog: num(t.backlog),
			urgentBacklog: num(t.urgent_backlog),
			averageHoursToResolve: nullableNumber(t.avg_hours_to_resolve),
			oldestOpenHours: nullableNumber(t.oldest_open_hours),
		},

		ticketsByStatus: ticketsByStatus.rows.map((x) => ({ status: x.status, total: num(x.total) })),
		ticketsByPriority: ticketsByPriority.rows.map((x) => ({ priority: x.priority, total: num(x.total) })),
		ticketsByCategory: ticketsByCategory.rows.map((x) => ({
			category: x.category,
			total: num(x.total),
			open: num(x.open),
		})),
		ticketTrend: ticketTrend.rows.map((x) => ({
			date: x.report_day,
			opened: num(x.opened),
			resolved: num(x.resolved),
		})),

		fundReleases: releases.rows.map((x) => ({
			status: x.status,
			total: num(x.total),
			averageHoursToRelease: nullableNumber(x.avg_hours_to_release),
			waitingOver48h: num(x.waiting_over_48h),
		})),

		directAssignments: {
			total: assignmentTotal,
			acceptanceRate: rate(acceptedAssignments, answeredAssignments),
			byStatus: assignments.rows.map((x) => ({ status: x.status, total: num(x.total) })),
		},

		reviewsByRole: reviewsByRole.rows.map((x) => ({
			role: x.reviewee_role,
			reviews: num(x.reviews),
			averageRating: nullableNumber(x.average_rating, 2),
			hidden: num(x.hidden),
		})),

		ratingDistribution: [1, 2, 3, 4, 5].map((rating) => ({
			rating: `${rating} star${rating === 1 ? "" : "s"}`,
			total: num(ratings.rows.find((x) => Number(x.rating) === rating)?.total),
		})),

		note: "Support backlog counts tickets that are open, in progress or awaiting the user. Ticket volume is by creation date; the country filter does not apply to support, fund releases, assignments or reviews.",
	};
});
