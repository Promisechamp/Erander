import { useCallback, useEffect, useState } from "react";
import { Heart, RefreshCw, UserCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import BusinessWorkspaceNav from "@/components/layout/BusinessWorkspaceNav";
import WorkspaceRecordView from "@/components/layout/WorkspaceRecordView";
import { getBusinessFavoriteErranders, removeBusinessFavoriteErander } from "@/services/business/businessWorkspaceApi";
import { getBusinessErrands } from "@/services/business/businessErrandsApi";
import { createDirectEranderAssignment } from "@/services/offers/offersApi";

export default function BusinessFavoriteErrandersPage() {
  const [favs, setFavs] = useState([]);
  const [errands, setErrands] = useState([]);
  const [chosen, setChosen] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState("");
  const load = useCallback(async (refresh = false) => {
    refresh ? setRefreshing(true) : setLoading(true);
    try { const [a,b] = await Promise.all([getBusinessFavoriteErranders(),getBusinessErrands({limit:100})]); setFavs(a?.data?.favorites || []); setErrands((b?.data?.errands || []).filter((e) => e.status === "open" && !e.accepted_offer_id && !e.assigned_erander_id)); }
    catch (e) { toast.error(e.message || "Unable to load favourites."); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  async function assign(fav) { const id = chosen[fav.erander_id]; if (!id) return toast.error("Select an open business errand."); setBusy(fav.erander_id); try { await createDirectEranderAssignment(id,{erander_id:fav.erander_id}); toast.success("Direct assignment request sent. The erander must accept or decline."); setErrands((items)=>items.filter((item)=>item.id!==id)); setChosen((value)=>({...value,[fav.erander_id]:""})); } catch(e) { toast.error(e.message || "Unable to send request."); } finally { setBusy(""); } }
  async function remove(id) { try { await removeBusinessFavoriteErander(id); setFavs((items)=>items.filter((item)=>item.erander_id!==id)); toast.success("Removed from favourites."); } catch(e) { toast.error(e.message || "Unable to remove favourite."); } }
  const columns = [
    { key: "name", label: "Erander", render: (row) => <span className="font-bold">{row.name || "ERANDER member"}</span> },
    { key: "is_assignable", label: "Availability", render: (row) => <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${row.is_assignable ? "bg-brand-pale text-success-dark" : "bg-surface-muted text-content-muted"}`}>{row.is_assignable ? "Available" : "Unavailable"}</span> },
    { key: "rating", label: "Rating", render: (row) => row.rating ?? row.average_rating ?? "—" },
    { key: "completed_errands", label: "Completed errands", render: (row) => row.completed_errands ?? row.completed_count ?? "—" },
    { key: "categories", label: "Categories", render: (row) => Array.isArray(row.categories) ? row.categories.join(", ") : "—" },
  ];
  return <><BusinessWorkspaceNav/><main className="min-h-screen bg-surface-muted/40 px-4 py-8 pt-24 text-content lg:ml-[272px] sm:px-6 lg:px-8"><div className="mx-auto max-w-[1440px]"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-content-subtle">Business directory</p><h2 className="mt-2 text-2xl font-extrabold sm:text-3xl">Favourite eranders</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-content-muted">Keep trusted eranders close. Requesting a direct assignment sends an invitation; the erander must accept before becoming assigned.</p></div><button type="button" onClick={()=>load(true)} disabled={refreshing} className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 text-xs font-bold"><RefreshCw size={14} className={refreshing?"animate-spin":""}/>Refresh</button></div><div className="mt-7"><WorkspaceRecordView storageKey="business-favourite-eranders" rows={favs} columns={columns} loading={loading} searchPlaceholder="Search favourite eranders" getSearchText={(row)=>[row.name,row.email,row.is_assignable,row.categories].join(" ")} emptyTitle="No favourite eranders yet" emptyDescription="Add eranders to your business favourites to make them easier to find." renderCard={(fav)=><article className="h-full rounded-2xl border border-line bg-white p-5"><div className="flex items-center gap-3">{fav.avatar_url?<img src={fav.avatar_url} alt="" className="h-12 w-12 rounded-full object-cover"/>:<span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted text-content-muted"><UserRound size={20}/></span>}<div className="min-w-0"><p className="truncate text-sm font-extrabold">{fav.name || "ERANDER member"}</p><p className={`mt-1 text-[10px] font-bold ${fav.is_assignable?"text-success-dark":"text-content-muted"}`}>{fav.is_assignable?"Available for assignment":"Currently unavailable"}</p></div></div><div className="mt-4 grid grid-cols-2 gap-2">{[["Rating",fav.rating??fav.average_rating??"—"],["Completed",fav.completed_errands??fav.completed_count??"—"]].map(([label,value])=><div key={label} className="rounded-xl bg-surface-muted/60 p-3"><p className="text-[9px] font-bold uppercase text-content-muted">{label}</p><p className="mt-1 text-sm font-extrabold">{value}</p></div>)}</div>{fav.is_assignable&&<div className="mt-4 space-y-2"><select className="h-10 w-full rounded-xl border border-line bg-white px-3 text-xs" value={chosen[fav.erander_id]||""} onChange={(e)=>setChosen((v)=>({...v,[fav.erander_id]:e.target.value}))}><option value="">Choose an open business errand</option>{errands.map((e)=><option key={e.id} value={e.id}>{e.reference_code} — {e.title}</option>)}</select><button disabled={!chosen[fav.erander_id]||busy===fav.erander_id} onClick={()=>assign(fav)} className="flex w-full items-center justify-center gap-2 rounded-full bg-brand-green px-3 py-2.5 text-xs font-extrabold text-brand disabled:opacity-50"><UserCheck size={14}/>{busy===fav.erander_id?"Sending…":"Request direct assignment"}</button></div>}<button onClick={()=>remove(fav.erander_id)} className="mt-3 w-full rounded-full border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"><Heart size={13} className="mr-1 inline"/>Remove favourite</button></article>}/></div></div></main></>;
}
