import { apiRequest } from "../api.js";

function query(params = {}) {
  const search = new URLSearchParams();
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.country) search.set("country", params.country);
  const text = search.toString();
  return text ? `?${text}` : "";
}

export function getAdminAnalyticsReport(report, params = {}, options = {}) {
  return apiRequest(`/admin/analytics/${report}${query(params)}`, {
    method: "GET",
    cache: "no-store",
    signal: options.signal,
  });
}

export const getAdminAnalyticsOverview = (params, options) => getAdminAnalyticsReport("overview", params, options);
export const getAdminAnalyticsGeography = (params, options) => getAdminAnalyticsReport("geography", params, options);
