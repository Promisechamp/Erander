import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Plus, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import BusinessWorkspaceNav from "@/components/layout/BusinessWorkspaceNav";
import WorkspaceRecordView from "@/components/layout/WorkspaceRecordView";
import { useBusinessAuth } from "@/contexts/BusinessAuthContext";
import { getBusinessErrands } from "@/services/business/businessErrandsApi";
import CategoryWorkspacePanel from "@/features/errands/shared/category-workspaces/CategoryWorkspacePanel";

const STATUS_LABELS = { draft: "Draft", open: "Open for offers", offer_selected: "Offer selected", awaiting_funding: "Awaiting funding", funded: "Funded", in_progress: "In progress", completion_submitted: "Awaiting review", completed: "Completed", cancelled: "Cancelled", disputed: "Disputed", expired: "Expired" };
function formatDate(value) { if (!value) return "—"; const date = new Date(value); return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-NG", { dateStyle: "medium" }); }
function formatMoney(value, currency) { try { return new Intl.NumberFormat("en-NG", { style: "currency", currency: currency || "NGN", maximumFractionDigits: 2 }).format(Number(value || 0)); } catch { return `${currency || ""} ${Number(value || 0).toLocaleString()}`; } }
function statusTone(status) { if (["completed", "funded"].includes(status)) return "bg-brand-pale text-success-dark"; if (["disputed", "cancelled"].includes(status)) return "bg-rose-50 text-rose-700"; if (["awaiting_funding", "completion_submitted"].includes(status)) return "bg-amber-50 text-amber-700"; return "bg-surface-muted text-content-muted"; }

export default function BusinessErrandsPage() {
  const navigate = useNavigate();
  const { business } = useBusinessAuth();
  const [errands, setErrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const verified = business?.verification_status === "verified";
  const canCreate = verified && ["owner", "admin", "manager"].includes(String(business?.membership_role || "").toLowerCase());
  const loadErrands = useCallback(async (quiet = false) => {
    quiet ? setRefreshing(true) : setLoading(true); setError("");
    try { const response = await getBusinessErrands({ page: 1, limit: 100 }); const rows = response?.data?.errands ?? response?.data?.data?.errands ?? []; setErrands(Array.isArray(rows) ? rows : []); }
    catch (e) { setError(e?.message || "We couldn't load your business errands."); if (!quiet) toast.error(e?.message || "Unable to load business errands."); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { loadErrands(); }, [loadErrands]);

  const columns = [
    { key: "reference_code", label: "Reference" },
    { key: "title", label: "Errand", render: (row) => <span className="font-bold">{row.title || "Untitled errand"}</span> },
    { key: "category", label: "Category", render: (row) => String(row.category || "Other").replaceAll("_", " ") },
    { key: "status", label: "Status", render: (row) => <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${statusTone(row.status)}`}>{STATUS_LABELS[row.status] || row.status}</span> },
    { key: "estimated_total", label: "Estimated budget", render: (row) => row.estimated_total == null ? "Not specified" : formatMoney(row.estimated_total, row.currency_code) },
    { key: "created_at", label: "Created", render: (row) => formatDate(row.created_at) },
  ];

  return <><BusinessWorkspaceNav /><main className="min-h-screen bg-surface-muted/40 px-4 py-8 pt-24 text-content lg:ml-[272px] sm:px-6 lg:px-8"><div className="mx-auto max-w-[1440px]">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-content-subtle">Business workspace</p><h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Business errands</h2><p className="mt-2 text-sm text-content-muted">Create and monitor errands submitted under {business?.name || "your business"}.</p></div><div className="flex gap-2"><button type="button" onClick={() => loadErrands(true)} disabled={refreshing} className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 text-xs font-bold hover:bg-surface-muted"><RefreshCw size={14} className={refreshing ? "animate-spin" : ""}/>Refresh</button><button type="button" onClick={() => navigate("/business/errands/new")} disabled={!canCreate} className="inline-flex items-center gap-2 rounded-full bg-brand-green px-4 py-2.5 text-xs font-extrabold text-brand hover:brightness-95 disabled:opacity-50"><Plus size={15}/>Create errand</button></div></div>
    {!verified && <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">Your business verification is currently <b>{business?.verification_status || "pending"}</b>. Errand creation will become available after verification.</div>}
    {!canCreate && verified && <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Your membership does not currently have permission to create business errands.</div>}
    {error && <div role="alert" className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
    <div className="mt-7"><WorkspaceRecordView storageKey="business-errands" rows={errands} columns={columns} loading={loading} searchPlaceholder="Search by title, reference or category" getSearchText={(row) => [row.title,row.reference_code,row.category,row.status].join(" ")} emptyTitle="No business errands yet" emptyDescription="Business errands created by authorised members will appear here. Create your first errand to get started." toolbarActions={null} renderCard={(errand) => <article className="h-full rounded-2xl border border-line bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-[10px] font-extrabold uppercase tracking-wide text-content-subtle">{errand.reference_code || "Business errand"}</p><h3 className="mt-1 break-words text-base font-extrabold">{errand.title || "Untitled errand"}</h3></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${statusTone(errand.status)}`}>{STATUS_LABELS[errand.status] || errand.status}</span></div>{errand.description && <p className="mt-3 line-clamp-2 text-xs leading-5 text-content-muted">{errand.description}</p>}<div className="mt-4"><CategoryWorkspacePanel errand={errand} role="customer" /></div><div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-line-soft pt-4"><div><p className="text-[10px] font-bold uppercase text-content-subtle">Estimated budget</p><p className="mt-1 text-sm font-extrabold">{errand.estimated_total == null ? "Not specified" : formatMoney(errand.estimated_total, errand.currency_code)}</p></div><p className="text-[10px] font-semibold text-content-muted">{formatDate(errand.created_at)}</p></div></article>} /></div>
    {!loading && !errands.length && canCreate && <button type="button" onClick={() => navigate("/business/errands/new")} className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-brand underline underline-offset-4">Create your first business errand <ArrowRight size={13}/></button>}
  </div></main></>;
}
