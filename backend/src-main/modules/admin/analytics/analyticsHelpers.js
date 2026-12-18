import { hasAdminPermission } from "../auth/adminPermissions.js";

/* -------------------------------------------------------------------------- */
/* Access                                                                     */
/* -------------------------------------------------------------------------- */

export function assertAnalyticsAccess(req, res, permission) {
	if (!hasAdminPermission(req.admin, permission)) {
		res.status(403).json({
			success: false,
			message: "You do not have permission to view this analytics report.",
		});
		return false;
	}
	return true;
}

/* -------------------------------------------------------------------------- */
/* Report range                                                               */
/* -------------------------------------------------------------------------- */

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

function inputError(message) {
	const error = new Error(message);
	error.statusCode = 400;
	return error;
}

function parseDay(value, label) {
	if (value === undefined || value === null || value === "") return null;

	if (typeof value !== "string" || !DAY_PATTERN.test(value)) {
		throw inputError(`"${label}" must be a date in YYYY-MM-DD format.`);
	}

	const date = new Date(`${value}T00:00:00.000Z`);

	if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
		throw inputError(`"${label}" is not a valid calendar date.`);
	}

	return date;
}

function startOfTodayUtc() {
	const now = new Date();
	return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/**
 * Validates ?from=&to=&country= and derives the comparison ("previous") period.
 * - Dates must be YYYY-MM-DD. Invalid input is rejected with a 400 instead of
 *   being silently ignored (previously a typo returned all-time figures).
 * - A reversed range is swapped.
 * - `to` is inclusive; SQL adds one day to it.
 * - `previous` is the same-length window immediately before `from`. It is only
 *   available when `from` is set, because "all time" has nothing before it.
 */
export function reportRange(req) {
	let from = parseDay(req.query.from, "from");
	let to = parseDay(req.query.to, "to");

	if (from && to && from > to) [from, to] = [to, from];

	const rawCountry = req.query.country;
	let country = null;

	if (rawCountry !== undefined && rawCountry !== null && rawCountry !== "") {
		if (typeof rawCountry !== "string" || !/^[A-Za-z]{2}$/.test(rawCountry)) {
			throw inputError('"country" must be a two-letter ISO country code.');
		}
		country = rawCountry.toUpperCase();
	}

	let previous = null;

	if (from) {
		const end = to || startOfTodayUtc();
		const length = Math.max(1, Math.round((end - from) / DAY_MS) + 1);
		const previousTo = new Date(from.getTime() - DAY_MS);
		const previousFrom = new Date(previousTo.getTime() - (length - 1) * DAY_MS);

		previous = {
			from: previousFrom.toISOString(),
			to: previousTo.toISOString(),
		};
	}

	return {
		from: from ? from.toISOString() : null,
		to: to ? to.toISOString() : null,
		country,
		previous,
	};
}

/* -------------------------------------------------------------------------- */
/* SQL fragments                                                              */
/* -------------------------------------------------------------------------- */

/** created-at style range test. `to` is inclusive of the whole day. */
export function inRange(column, fromParam = "$1", toParam = "$2") {
	return `(${fromParam}::timestamptz IS NULL OR ${column} >= ${fromParam}::timestamptz)
		AND (${toParam}::timestamptz IS NULL OR ${column} < ${toParam}::timestamptz + INTERVAL '1 day')`;
}

/**
 * Country filter for an errand. The country of an errand is ALWAYS the country
 * of its first stop, so every report agrees with Geography (previously some
 * reports matched any stop and others only the first).
 */
export function errandInCountry(errandIdExpr, countryParam = "$3") {
	return `(${countryParam}::text IS NULL OR EXISTS (
		SELECT 1 FROM public.erand_stops cs
		WHERE cs.erand_id = ${errandIdExpr}
			AND cs.sequence_number = 1
			AND upper(cs.country_code) = ${countryParam}::text
	))`;
}

/**
 * CTE that yields a UTC day window for daily charts. It defaults to the last
 * 30 days, never exceeds 366 days and uses UTC so the dates do not shift with
 * the database session time zone.
 */
export const DAY_BOUNDS_CTE = `bounds AS (
	SELECT
		GREATEST(
			COALESCE(($1::timestamptz AT TIME ZONE 'UTC')::date, (NOW() AT TIME ZONE 'UTC')::date - 29),
			COALESCE(($2::timestamptz AT TIME ZONE 'UTC')::date, (NOW() AT TIME ZONE 'UTC')::date) - 365
		) AS d0,
		COALESCE(($2::timestamptz AT TIME ZONE 'UTC')::date, (NOW() AT TIME ZONE 'UTC')::date) AS d1
),
bounds_ts AS (
	SELECT
		(d0::timestamp AT TIME ZONE 'UTC') AS t0,
		((d1 + 1)::timestamp AT TIME ZONE 'UTC') AS t1,
		d0,
		d1
	FROM bounds
),
days AS (
	SELECT gs::date AS report_day
	FROM bounds_ts, generate_series(bounds_ts.d0, bounds_ts.d1, INTERVAL '1 day') AS gs
)`;

export const utcDay = (column) => `(${column} AT TIME ZONE 'UTC')::date`;

/* -------------------------------------------------------------------------- */
/* Maths                                                                      */
/* -------------------------------------------------------------------------- */

export const num = (value) => Number(value || 0);

export function rate(part, whole, digits = 1) {
	const denominator = Number(whole || 0);
	if (!denominator) return 0;
	return Number(((Number(part || 0) / denominator) * 100).toFixed(digits));
}

export function nullableNumber(value, digits = 1) {
	return value === null || value === undefined ? null : Number(Number(value).toFixed(digits));
}

export function change(current, previous) {
	const c = Number(current || 0);
	const p = Number(previous || 0);

	return {
		current: c,
		previous: p,
		changePct: p ? Number((((c - p) / p) * 100).toFixed(1)) : null,
	};
}
