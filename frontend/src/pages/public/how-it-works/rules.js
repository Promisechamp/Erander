/**
 * Every value a Super Admin (or Finance Admin) can change is read here from
 * GET /platform-info. Lessons must take rates and lists from this object and
 * never write them out.
 */
import { useEffect, useState } from "react";
import { apiRequest } from "@/services/api";

export const words = (value) => String(value).replaceAll("_", " ");

const isNumber = (value) => value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));

function buildRules(data, state) {
  const commission = data?.["finance.commission_policy"] || {};
  const deposit = data?.["security_deposit.policy"] || {};
  const release = data?.["funding.release_policy"] || {};
  const missing = state === "loading" ? "…" : state === "failed" ? "(rate unavailable)" : "(not yet published)";
  const pct = (value) => (isNumber(value) ? `${Number(value)}%` : missing);
  const rate = isNumber(commission.default_rate_percent) ? Number(commission.default_rate_percent) : null;
  const depositPercent = isNumber(deposit.required_reservation_percent) ? Number(deposit.required_reservation_percent) : null;

  return {
    state,
    pct,
    commissionRate: rate,
    commission: pct(rate),
    categoryRates: Object.entries(commission.category_overrides || {}),
    countryRates: Object.entries(commission.country_overrides || {}),
    depositPercent,
    deposit: pct(depositPercent),
    depositIsNotFee: deposit.deposit_is_not_a_fee === true,
    partialRelease: release.allow_partial_release === true,
    expenses: data?.["finance.expense_policy"]?.allowed_reimbursable_types || [],
    limits: Object.entries(data?.["finance.compensation_limits"]?.category_limits || {}),
    features: Array.isArray(data?.features) ? data.features : [],
  };
}

export function usePlatformRules() {
  const [result, setResult] = useState({ data: null, state: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setResult({ data: null, state: "loading" });
    apiRequest("/platform-info")
      .then((response) => live && setResult({ data: response.data, state: "ready" }))
      .catch(() => live && setResult({ data: null, state: "failed" }));
    return () => { live = false; };
  }, [attempt]);

  return { rules: buildRules(result.data, result.state), retry: () => setAttempt((n) => n + 1) };
}
