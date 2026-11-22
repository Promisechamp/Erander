import { useCallback, useEffect, useState } from "react";
import { BarChart3, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import BusinessWorkspaceNav from "@/components/layout/BusinessWorkspaceNav";
import WorkspaceRecordView from "@/components/layout/WorkspaceRecordView";
import { getBusinessFinanceSummary } from "@/services/business/businessWorkspaceApi";

function money(value, currency) { try { return new Intl.NumberFormat("en-NG", { style: "currency", currency: currency || "NGN", maximumFractionDigits: 2 }).format(Number(value || 0)); } catch { return `${currency || ""} ${value || 0}`; } }
const label = (value) => String(value || "Other").replaceAll("_", " ").replace(/\b\w/g, (m) => m.toUpperCase());

export default function BusinessReportsPage() {
  const [categories, setCategories] = useState([]);
  const [summary, setSummary] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async (quiet = false) => { quiet ? setRefreshing(true) : setLoading(true); setError(""); try { const r = await getBusinessFinanceSummary(); setCategories(r?.data?.categories || []); setSummary(r?.data?.summary || []); } catch (e) { setError(e.message || "Unable to load reports."); if (!quiet) toast.error(e.message || "Unable to load reports."); } finally { setLoading(false); setRefreshing(false); } }, []);
  useEffect(() => { load(); }, [load]);
  const columns = [
    { key: "category", label: "Errand category", render: (row) => <span className="font-bold">{label(row.category)}</span> },
    { key: "currency_code", label: "Currency" },
    { key: "confirmed_total", label: "Confirmed spend", render: (row) => <b>{money(row.confirmed_total,row.currency_code)}</b> },
    { key: "pending_total", label: "Pending payments", render: (row) => money(row.pending_total,row.currency_code) },
    { key: "errands_count", label: "Errands" },
  ];
  return <><BusinessWorkspaceNav /><main className="min-h-screen bg-surface-muted/40 px-4 py-8 pt-24 text-content lg:ml-[272px] sm:px-6 lg:px-8"><div className="mx-auto max-w-[1440px]"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-content-subtle">Business intelligence</p><h2 className="mt-2 text-2xl font-extrabold sm:text-3xl">Spending reports</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-content-muted">Review confirmed and pending payments by currency and errand category. Amounts are never silently converted between currencies.</p></div><button type="button" onClick={() => load(true)} disabled={refreshing} className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 text-xs font-bold"><RefreshCw size={14} className={refreshing ? "animate-spin" : ""}/>Refresh</button></div>{error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}<section className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{summary.map((row)=><article key={row.currency_code} className="rounded-2xl border border-line bg-white p-5"><p className="text-[10px] font-extrabold uppercase tracking-wide text-content-subtle">{row.currency_code} confirmed spend</p><p className="mt-2 text-xl font-extrabold">{money(row.confirmed_total,row.currency_code)}</p><p className="mt-2 text-xs text-content-muted">{row.confirmed_count} confirmed payment(s) · {row.pending_count} pending</p></article>)}{!loading&&!summary.length&&<div className="rounded-2xl border border-dashed border-line bg-white p-6 text-sm text-content-muted sm:col-span-2 xl:col-span-4">No reportable payment activity yet.</div>}</section><div className="mt-7"><WorkspaceRecordView storageKey="business-spending-by-category" rows={categories} columns={columns} loading={loading} searchPlaceholder="Search categories or currency" getSearchText={(row)=>[row.category,row.currency_code].join(" ")} emptyTitle="No spending data yet" emptyDescription="Category-level spending appears after payments are recorded." renderCard={(row)=><article className="rounded-2xl border border-line bg-white p-5"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-pale text-brand"><BarChart3 size={18}/></span><div><p className="text-sm font-extrabold">{label(row.category)}</p><p className="text-[10px] font-bold text-content-muted">{row.currency_code}</p></div></div><p className="mt-5 text-[10px] font-bold uppercase tracking-wide text-content-muted">Confirmed spend</p><p className="mt-1 text-xl font-extrabold">{money(row.confirmed_total,row.currency_code)}</p><div className="mt-3 flex justify-between border-t border-line-soft pt-3 text-xs"><span className="text-content-muted">Pending</span><b>{money(row.pending_total,row.currency_code)}</b></div><p className="mt-2 text-[11px] text-content-muted">{row.errands_count} errand(s)</p></article>}/></div></div></main></>;
}
