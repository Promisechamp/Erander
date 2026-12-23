// AdminAnalyticsPage.jsx
// Section navigation lives in the admin sidebar (analytics mode); the active
// section and every filter are kept in the URL so views can be shared and
// survive a refresh.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useParams, useSearchParams } from "react-router-dom";
import { LoaderCircle, RefreshCw } from "lucide-react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getAdminAnalyticsReport } from "@/services/admin/adminAnalyticsApi";
import Checkbox from "@/components/Checkbox";
import RecordsExport from "@/components/data-table/RecordsExport";
import { ANALYTICS_SECTIONS, allowedSections } from "./analyticsConfig";
import { REPORTS, four, buildReportRows, exportCSV, exportJSON, exportTSV } from "./AnalyticsReportSections";
import { AnalyticsToolbar, Note } from "./AnalyticsLayout";

const NO_COUNTRY = new Set(["users", "operations"]);

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function AdminAnalyticsPage() {
  const { admin } = useAdminAuth();
  const { section } = useParams();
  const [params, setParams] = useSearchParams();

  const permitted = useMemo(() => allowedSections(admin), [admin]);
  const current = ANALYTICS_SECTIONS.find((s) => s.key === section);
  const allowed = Boolean(current && permitted.some((s) => s.key === section));

  const filters = useMemo(
    () => ({ from: params.get("from") || "", to: params.get("to") || "", country: params.get("country") || "" }),
    [params],
  );
  const { from, to, country } = filters;

  const setFilters = useCallback((patch) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries(patch).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
      return next;
    }, { replace: true });
  }, [setParams]);

  const [data, setData] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [auto, setAuto] = useState(false);
  const requestId = useRef(0);

  const countryEnabled = !NO_COUNTRY.has(section);
  const effectiveCountry = countryEnabled ? country : "";

  const load = useCallback(async () => {
    const mine = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const response = await getAdminAnalyticsReport(section, { from, to, country: effectiveCountry });
      if (mine !== requestId.current) return;
      setData((prev) => ({ ...prev, [section]: response?.data ?? response }));
    } catch (err) {
      if (mine !== requestId.current) return;
      setError(err?.response?.data?.message || err?.message || "Unable to load this report. Check your administrator permissions.");
    } finally {
      if (mine === requestId.current) setLoading(false);
    }
  }, [section, from, to, effectiveCountry]);

  useEffect(() => {
    if (!allowed) return undefined;
    load();
    return () => { requestId.current += 1; };
  }, [load, allowed]);

  useEffect(() => {
    if (!auto || !allowed) return undefined;
    const timer = window.setInterval(() => { if (!document.hidden) load(); }, 60_000);
    return () => window.clearInterval(timer);
  }, [auto, allowed, load]);

  if (!permitted.length) {
    return <Note>Your administrator role does not include any analytics reports.</Note>;
  }
  if (!allowed) {
    return <Navigate to={`/admin/analytics/${permitted[0].key}${params.toString() ? `?${params}` : ""}`} replace />;
  }

  const d = data[section];
  const Report = REPORTS[section];
  const exportable = Boolean(d && buildReportRows(d).length);
  const effective = { from, to, country: effectiveCountry };

  const handleExport = (format) => {
    if (format === "csv") exportCSV(section, d, effective);
    else if (format === "json") exportJSON(section, d, effective);
    else if (format === "tsv") exportTSV(section, d, effective);
  };

  return (
    <div className="space-y-4 lg:space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-content-muted">{current.description}</p>
          {d?.generatedAt && (
            <p className="mt-1 text-xs text-content-subtle">Updated {new Date(d.generatedAt).toLocaleTimeString()}</p>
          )}
        </div>

        <div className="analytics-no-print flex flex-wrap items-center gap-2">
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-line bg-white px-3 text-xs font-bold text-content-muted">
            <Checkbox
              checked={auto}
              onChange={(e) => setAuto(e.target.checked)}
            />
            Auto-refresh
          </label>

          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-brand px-4 text-sm font-bold text-white disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {loading ? (
              <LoaderCircle size={15} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <RefreshCw size={15} aria-hidden="true" />
            )}
            {loading ? "Refreshing…" : "Refresh"}
          </button>



          <RecordsExport
            rows={exportable ? [d] : []}
            columns={["report"]}
            section="analytics"
            dataset={section}
            noun="report"
            disabled={!exportable}
          />
        </div>
      </header>

      <AnalyticsToolbar filters={filters} onChange={setFilters} countryEnabled={countryEnabled} />

      {error && <div role="alert" className="rounded-2xl border border-danger-border bg-danger-soft p-4 text-sm text-danger-text">{error}</div>}

      {!d ? (
        <div role="status" className="space-y-4">
          <span className="sr-only">Loading report</span>
          <div className={four}>
            {[0, 1, 2, 3].map((i) => <div key={i} className="h-32 animate-pulse rounded-3xl bg-white motion-reduce:animate-none" />)}
          </div>
          <div className="flex h-72 items-center justify-center rounded-3xl bg-white">
            <RefreshCw className="animate-spin text-brand motion-reduce:animate-none" aria-hidden />
          </div>
        </div>
      ) : (
        <div className={`space-y-4 transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
          <Report d={d} filters={filters} />
        </div>
      )}
    </div>
  );
}