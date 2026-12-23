import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, LocateFixed, MapPin, MessageCircle, RefreshCw, Search, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { getAvailableErranders } from "@/services/errands/eranderDiscoveryApi";
import { getMyAddresses } from "@/services/profiles/profilesApi";
import { useChat } from "@/contexts/ChatContext";
import WorkspacePage from "@/components/ui/WorkspacePage";
import { useWorkspace } from "@/workspaces/WorkspaceContext";

const CATEGORY_LABELS = {
  shopping: "Shopping & groceries", delivery: "Pickup & delivery", confidential: "Confidential errands",
  pickup: "Pickup", home_help: "Home & everyday tasks", personal_assistance: "Personal assistance",
  business_support: "Business services", other: "Other errands",
};
function unwrap(result) { return result?.data ?? result ?? {}; }
function initials(name) { return String(name || "E").split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "E"; }
function presence(value) {
  if (!value) return "Not seen recently";
  const minutes = (Date.now() - new Date(value)) / 60000;
  if (minutes < 3) return "Active now";
  if (minutes < 60) return `Last seen ${Math.round(minutes)}m ago`;
  if (minutes < 1440) return `Last seen ${Math.round(minutes / 60)}h ago`;
  if (minutes < 43200) return `Last seen ${Math.round(minutes / 1440)}d ago`;
  return "Last seen a long time ago";
}

function replyTime(minutes) {
  if (minutes == null) return null;
  if (minutes < 60) return `Typically replies within ${Math.max(5, Math.ceil(minutes / 5) * 5)} mins`;
  if (minutes < 1440) return `Typically replies within ${Math.ceil(minutes / 60)} hours`;
  return "Typically replies after a day or more";
}

function EranderSignals({ person }) {
  const base = window.location.pathname.startsWith("/business") ? "/eranders" : "/dashboard/eranders";
  return (
    <div className="mt-3 space-y-1 text-xs text-content-muted">
      <p className="font-bold text-content">{person.review_count ? `★ ${person.rating.toFixed(1)} (${person.review_count})` : "No ratings yet"}</p>
      <p>{[presence(person.last_seen_at), replyTime(person.reply_minutes)].filter(Boolean).join(" · ")}</p>
      <Link to={`${base}/${person.erander_id}`} className="inline-block font-extrabold underline">See full profile</Link>
    </div>
  );
}

export default function AvailableErrandersPage() {
  const ws = useWorkspace();
  const { errandId } = useParams();
  const { openChat } = useChat();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState({ country: "", state: "", city: "" });
  const [openingChat, setOpeningChat] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  const load = useCallback(async ({ silent = false, filters = {} } = {}) => {
    if (!errandId) { setError("An errand reference is missing."); setLoading(false); return; }
    if (silent) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      const result = unwrap(await getAvailableErranders(errandId, filters));
      setData(result);
      if (result.pagination?.page) setPage(Number(result.pagination.page));
      if (!filters.country && result.location) setLocation(result.location);
    } catch (cause) {
      setError(cause?.message || "We couldn't find available eranders right now.");
    } finally { setLoading(false); setRefreshing(false); }
  }, [errandId]);

  useEffect(() => {
    let active = true;
    async function initializeSearch() {
      let preferredLocation = null;
      try {
        const addressResult = unwrap(await getMyAddresses());
        const addresses = Array.isArray(addressResult.addresses) ? addressResult.addresses : [];
        const primary = addresses.find((address) => address.default === true) || addresses[0];
        if (primary?.country && primary?.state && primary?.city) {
          preferredLocation = { country: primary.country, state: primary.state, city: primary.city };
        }
      } catch {
        // Errand destination remains the safe fallback when no saved location is available.
      }
      if (!active) return;
      if (preferredLocation) {
        setLocation(preferredLocation);
        await load({ filters: preferredLocation });
      } else {
        await load();
      }
    }
    initializeSearch();
    return () => { active = false; };
  }, [load]);

  function applyFilters(event) {
    event.preventDefault();
    setPage(1);
    load({ filters: { search, ...location, page: 1 } });
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      toast.error("Your browser does not support current-location access.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocation((current) => ({ ...current, latitude: coords.latitude, longitude: coords.longitude }));
        toast.success("Current location added for distance-based matching. Review the city and region fields if needed.");
      },
      (cause) => toast.error(cause?.code === 1 ? "Allow location access in your browser to use your current location." : "We couldn't retrieve your current location. You can still search by city."),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    );
  }

  async function startConversation(eranderId) {
    setOpeningChat(eranderId);
    try {
      const chatId = await openChat({ errandId, eranderId, serviceLocation: location });
      if (chatId) toast.success("Conversation opened.");
    } catch (cause) {
      toast.error(cause?.message || "Unable to open this conversation.");
    } finally { setOpeningChat(""); }
  }

  const errand = data?.errand;
  const erranders = Array.isArray(data?.erranders) ? data.erranders : [];

  return (
    <WorkspacePage size="wide">
    <div className="space-y-6">

      <header className="rounded-3xl border border-line bg-surface-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">Erander discovery</p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-content sm:text-3xl">Find the right erander</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-content-muted">We match your errand with eranders who offer this service, cover its location and have declared availability.</p>
          </div>
          {errand && <div className="rounded-2xl bg-surface-muted px-4 py-3 text-sm"><p className="text-xs text-content-muted">Matching category</p><p className="mt-1 font-bold text-content">{CATEGORY_LABELS[errand.category] || errand.category}</p></div>}
        </div>
      </header>

      <form onSubmit={applyFilters} className="grid gap-4 rounded-3xl border border-line bg-surface-white p-5 shadow-sm md:grid-cols-2 xl:grid-cols-4">
        <label className="xl:col-span-2"><span className="mb-1.5 block text-xs font-bold text-content-muted">Search by name</span><div className="flex h-11 items-center gap-2 rounded-xl border border-line bg-surface-white px-3"><Search size={16} className="text-content-subtle"/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search erander profiles" className="min-w-0 flex-1 bg-transparent text-sm outline-none"/></div></label>
        <label><span className="mb-1.5 block text-xs font-bold text-content-muted">Country</span><input value={location.country} onChange={(event) => { setLocation((value) => ({ ...value, country: event.target.value })); }} placeholder="Country" className="h-11 w-full rounded-xl border border-line px-3 text-sm outline-none focus:border-brand"/></label>
        <label><span className="mb-1.5 block text-xs font-bold text-content-muted">State / region</span><input value={location.state} onChange={(event) => { setLocation((value) => ({ ...value, state: event.target.value })); }} placeholder="State or region" className="h-11 w-full rounded-xl border border-line px-3 text-sm outline-none focus:border-brand"/></label>
        <label><span className="mb-1.5 block text-xs font-bold text-content-muted">City</span><input value={location.city} onChange={(event) => { setLocation((value) => ({ ...value, city: event.target.value })); }} placeholder="City where errand takes place" className="h-11 w-full rounded-xl border border-line px-3 text-sm outline-none focus:border-brand"/></label>
        <div className="flex flex-col items-start justify-end gap-2 md:col-span-2 xl:col-span-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs leading-5 text-content-muted">Search starts from your default saved location when available. Change it to the errand destination whenever the work will take place somewhere else. Changing this filter does not update the errand agreement location; update the errand itself before finalising if its destination has changed.</p><button type="button" onClick={useCurrentLocation} className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-line px-3 text-xs font-bold text-content hover:bg-surface-muted"><LocateFixed size={15}/> Use current location</button></div>
        <div className="flex items-end"><button type="submit" disabled={loading} className="h-11 w-full rounded-xl bg-brand-green px-5 text-sm font-extrabold text-brand shadow-sm hover:brightness-95 disabled:opacity-50">Apply filters</button></div>
      </form>

      {error && <div role="alert" className="rounded-2xl border border-[var(--erander-danger)] bg-[color-mix(in_srgb,var(--erander-danger)_10%,transparent)] px-4 py-3 text-sm text-[var(--erander-danger)]">{error}</div>}

      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-extrabold text-content">Available eranders</h2><p className="mt-1 text-sm text-content-muted">{loading ? "Finding suitable eranders…" : `${data?.pagination?.total ?? erranders.length} matching profiles`}</p></div><span className="rounded-full bg-surface-muted px-3 py-1.5 text-xs font-semibold text-content-muted">{location.latitude != null ? "GPS distance matching enabled · " : ""}{location.city || "Errand location"}{location.state ? `, ${location.state}` : ""}</span></div>

      {loading ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-64 animate-pulse rounded-3xl border border-line bg-surface-white"/>)}</div> : erranders.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {erranders.map((person) => (
            <article key={person.erander_id} className="flex min-h-[275px] flex-col rounded-3xl border border-line bg-surface-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-start gap-3">
                {person.avatar_url ? <img src={person.avatar_url} alt="" className="h-14 w-14 rounded-2xl object-cover"/> : <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-pale text-sm font-extrabold text-brand">{initials(person.name)}</div>}
                <div className="min-w-0 flex-1"><h3 className="truncate text-base font-extrabold text-content">{person.name}</h3><p className="mt-1 flex items-center gap-1.5 text-xs text-content-muted"><MapPin size={13}/>{person.service_areas?.[0]?.city}, {person.service_areas?.[0]?.state}{person.service_areas?.[0]?.distance_km != null ? ` · ${person.service_areas[0].distance_km} km away` : ""}</p><p className="mt-1 text-[11px] text-content-subtle">{person.location_is_recent ? "Location recently confirmed" : "Location confirmation may be due"}</p></div>
                {person.is_favorite && <span className="rounded-full bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-700">Favourite</span>}
              </div>
              <EranderSignals person={person} />
              <div className="mt-4 flex flex-wrap gap-1.5">{person.categories.map((category) => <span key={category} className="rounded-full bg-surface-muted px-2.5 py-1 text-[10px] font-semibold text-content-muted">{CATEGORY_LABELS[category] || category}</span>)}</div>
              <div className="mt-4 grid grid-cols-2 gap-2"><div className="rounded-xl bg-[color-mix(in_srgb,var(--erander-surface-muted)_70%,transparent)] p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-content-subtle">Availability</p><p className="mt-1 text-xs font-bold text-content">{person.availability?.length ? "Schedule provided" : "Not set"}</p></div><div className="rounded-xl bg-[color-mix(in_srgb,var(--erander-surface-muted)_70%,transparent)] p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-content-subtle">Service areas</p><p className="mt-1 text-xs font-bold text-content">{person.service_areas?.length ? `${person.service_areas.length} area${person.service_areas.length === 1 ? "" : "s"}` : "Profile provided"}</p></div></div>
              <div className="mt-auto flex items-center gap-2 pt-5"><button type="button" onClick={() => startConversation(person.erander_id)} disabled={openingChat === person.erander_id} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-brand-green px-3 text-sm font-extrabold text-brand hover:brightness-95 disabled:opacity-50"><MessageCircle size={16}/>{openingChat === person.erander_id ? "Opening…" : "Message erander"}</button></div>
            </article>
          ))}
        </div>
      ) : <div className="rounded-3xl border border-dashed border-line bg-surface-white px-6 py-14 text-center"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-muted text-content-muted"><Users size={24}/></div><h3 className="mt-4 text-lg font-extrabold text-content">No matching eranders yet</h3><p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-content-muted">We couldn't find an erander who matches this category, service location and availability. Try another location or check back later.</p><button type="button" onClick={() => { setSearch(""); load(); }} className="mt-5 rounded-xl border border-line px-4 py-2.5 text-sm font-bold text-content hover:bg-surface-muted">Reset search</button></div>}
      {!loading && (data?.pagination?.totalPages || 0) > 1 ? (
        <div className="flex items-center justify-between rounded-2xl border border-line bg-surface-white px-4 py-3">
          <p className="text-xs font-semibold text-content-muted">Page {page} of {data.pagination.totalPages}</p>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => load({ filters: { search, ...location, page: page - 1 } })} className="rounded-lg border border-line px-3 py-2 text-xs font-bold text-content disabled:opacity-40">Previous</button>
            <button type="button" disabled={!data.pagination.hasNextPage} onClick={() => load({ filters: { search, ...location, page: page + 1 } })} className="rounded-lg border border-line px-3 py-2 text-xs font-bold text-content disabled:opacity-40">Next</button>
          </div>
        </div>
      ) : null}
      <div className="rounded-2xl border border-line bg-[color-mix(in_srgb,var(--erander-surface-muted)_60%,transparent)] p-4 text-xs leading-5 text-content-muted"><div className="flex items-start gap-2"><ShieldCheck size={16} className="mt-0.5 shrink-0"/><p>Search results use the erander's declared service areas and availability. Private residential addresses and internal response-reliability scores are never shown.</p></div></div>
    </div>
    </WorkspacePage>
  );
}
