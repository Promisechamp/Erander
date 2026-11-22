import { useCallback, useEffect, useState } from "react";
import { ArrowDownToLine, CreditCard, RefreshCw, Wallet } from "lucide-react";
import { toast } from "sonner";
import BusinessWorkspaceNav from "@/components/layout/BusinessWorkspaceNav";
import WorkspaceRecordView from "@/components/layout/WorkspaceRecordView";
import { getBusinessFinanceSummary } from "@/services/business/businessWorkspaceApi";

function money(value, currency) {
  try { return new Intl.NumberFormat("en-NG", { style: "currency", currency: currency || "NGN", maximumFractionDigits: 2 }).format(Number(value || 0)); }
  catch { return `${currency || ""} ${Number(value || 0).toLocaleString()}`; }
}
function date(value) { return value ? new Date(value).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" }) : "—"; }
function statusClass(status) {
  if (status === "confirmed") return "bg-brand-pale text-success-dark";
  if (status === "pending") return "bg-amber-50 text-amber-700";
  if (status === "reversed" || status === "failed") return "bg-rose-50 text-rose-700";
  return "bg-surface-muted text-content-muted";
}

export default function BusinessFinancePage() {
  const [data, setData] = useState({ summary: [], transactions: [], categories: [] });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async (quiet = false) => {
    quiet ? setRefreshing(true) : setLoading(true);
    setError("");
    try {
      const response = await getBusinessFinanceSummary();
      setData(response?.data || { summary: [], transactions: [], categories: [] });
    } catch (e) {
      setError(e?.message || "Unable to load business funding activity.");
      if (!quiet) toast.error(e?.message || "Unable to load business funding activity.");
    } finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const columns = [
    { key: "reference_code", label: "Errand", render: (row) => <span className="font-bold">{row.reference_code || row.title || "Errand"}</span> },
    { key: "payer_name", label: "Paid by" },
    { key: "amount", label: "Amount", render: (row) => <span className="font-extrabold tabular-nums">{money(row.amount, row.currency_code)}</span> },
    { key: "status", label: "Payment status", render: (row) => <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${statusClass(row.status)}`}>{row.status}</span> },
    { key: "created_at", label: "Date", render: (row) => date(row.created_at) },
  ];

  return <><BusinessWorkspaceNav /><main className="min-h-screen bg-surface-muted/40 px-4 py-8 pt-24 text-content lg:ml-[272px] sm:px-6 lg:px-8">
    <div className="mx-auto max-w-[1440px]">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-content-subtle">Business finance</p><h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Funding & expenses</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-content-muted">Review payments made for business errands. Business payments continue through the existing payment provider; personal ERANDER wallet balances are not used as business funds.</p></div><button type="button" onClick={() => load(true)} disabled={refreshing} className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 text-xs font-bold text-content-muted hover:bg-surface-muted disabled:opacity-60"><RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />Refresh</button></div>
      {error && <div role="alert" className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}
      <section className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(loading ? [] : data.summary).map((item) => <article key={item.currency_code} className="rounded-2xl border border-line bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-pale text-brand"><CreditCard size={18} /></span><span className="text-[10px] font-extrabold uppercase tracking-wide text-content-subtle">{item.currency_code}</span></div><p className="mt-4 text-[11px] font-bold uppercase tracking-wide text-content-muted">Confirmed payments</p><p className="mt-1 text-xl font-extrabold tabular-nums">{money(item.confirmed_total, item.currency_code)}</p><div className="mt-3 flex justify-between border-t border-line-soft pt-3 text-[11px]"><span className="text-content-muted">Pending</span><b>{money(item.pending_total, item.currency_code)}</b></div></article>)}
        {!loading && !data.summary.length && <article className="rounded-2xl border border-dashed border-line bg-white p-5 sm:col-span-2 xl:col-span-4"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-muted text-content-muted"><Wallet size={18} /></span><div><p className="text-sm font-extrabold">No business payments recorded yet</p><p className="mt-1 text-xs text-content-muted">Payments will appear here after a business errand enters the funding stage.</p></div></div></article>}
      </section>
      <div className="mt-7"><WorkspaceRecordView storageKey="business-finance-transactions" rows={data.transactions} columns={columns} loading={loading} searchPlaceholder="Search reference, payer or status" getSearchText={(row) => [row.reference_code,row.title,row.payer_name,row.provider_reference,row.status,row.category].join(" ")} emptyTitle="No funding activity yet" emptyDescription="Business errand payment records will appear here." renderCard={(row) => <article className="h-full rounded-2xl border border-line bg-white p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-[10px] font-extrabold uppercase tracking-wide text-content-subtle">{row.reference_code || "Business errand"}</p><h3 className="mt-1 truncate text-sm font-extrabold">{row.title || "Errand payment"}</h3></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${statusClass(row.status)}`}>{row.status}</span></div><p className="mt-4 text-xl font-extrabold tabular-nums">{money(row.amount,row.currency_code)}</p><div className="mt-3 flex items-center justify-between border-t border-line-soft pt-3 text-[11px] text-content-muted"><span>{row.payer_name || "Business member"}</span><span>{date(row.created_at)}</span></div>{row.provider_reference && <p className="mt-2 break-all text-[10px] text-content-subtle">Ref: {row.provider_reference}</p>}</article>} /></div>
      <p className="mt-4 flex items-start gap-2 rounded-xl border border-sky-100 bg-sky-50 p-3 text-xs leading-5 text-sky-800"><ArrowDownToLine size={15} className="mt-0.5 shrink-0" />This page reports actual payment records. It does not represent a stored-value business wallet or a credit facility.</p>
    </div>
  </main></>;
}
