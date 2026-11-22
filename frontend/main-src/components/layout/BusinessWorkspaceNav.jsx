import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3, Building2, ChevronDown, ChevronRight, ClipboardList,
  CreditCard, Heart, Home, LogOut, Menu, PanelLeftClose, PanelLeftOpen,
  Plus, Settings, Users, X,
} from "lucide-react";
import { toast } from "sonner";
import { useBusinessAuth } from "@/contexts/BusinessAuthContext";
import NotificationBell from "@/components/notifications/NotificationBell";

const GROUPS = [
  { title: "Workspace", items: [
    { to: "/business", label: "Overview", icon: Home, end: true },
    { to: "/business/errands", label: "Business errands", icon: ClipboardList },
    { to: "/business/errands/new", label: "Create errand", icon: Plus, badge: "New" },
    { to: "/business/favorites", label: "Favourite eranders", icon: Heart },
  ]},
  { title: "Finance & reporting", items: [
    { to: "/business/finance", label: "Funding & expenses", icon: CreditCard },
    { to: "/business/reports", label: "Reports", icon: BarChart3 },
  ]},
  { title: "Administration", items: [
    { to: "/business/operations", label: "Staff, budgets & approvals", icon: Users },
    { to: "/business/settings", label: "Business settings", icon: Settings },
  ]},
];

function initials(value) {
  return String(value || "Business").split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "B";
}

export default function BusinessWorkspaceNav() {
  const { business, signOut } = useBusinessAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [rail, setRail] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [desktop, setDesktop] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches);
  const [signingOut, setSigningOut] = useState(false);
  const width = rail ? 76 : 272;
  const active = GROUPS.flatMap((group) => group.items).sort((a,b) => b.to.length - a.to.length).find((item) => item.end ? location.pathname === item.to : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`));

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const update = (event) => setDesktop(event.matches);
    setDesktop(media.matches);
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);

  async function logout() {
    if (signingOut) return;
    setSigningOut(true);
    try { await signOut(); toast.success("Business session ended."); navigate("/business/login", { replace: true }); }
    catch (error) { toast.error(error?.message || "Unable to sign out."); }
    finally { setSigningOut(false); }
  }

  const sidebar = (compact = false, mobile = false) => (
    <div className="flex h-full flex-col bg-white">
      <div className={`flex h-16 shrink-0 items-center border-b border-line-soft ${compact ? "justify-center px-2" : "gap-3 px-5"}`}>
        {business?.logo_url ? <img src={business.logo_url} alt="" className="h-9 w-9 shrink-0 rounded-xl border border-line object-cover" /> : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-pale text-brand"><Building2 size={19} /></span>}
        {!compact && <div className="min-w-0 flex-1"><p className="truncate text-xs font-extrabold text-content">{business?.name || "Business workspace"}</p><p className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-content-subtle">ERANDER Business</p></div>}
        {mobile && <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation" className="ml-auto rounded-lg p-2 text-content-muted hover:bg-surface-muted"><X size={18} /></button>}
      </div>
      <nav className="min-h-0 flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Business workspace navigation">
        {GROUPS.map((group) => <section key={group.title}>
          {!compact && <p className="mb-2 px-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-content-subtle">{group.title}</p>}
          <div className="space-y-1">{group.items.map(({ to, label, icon: Icon, end, badge }) => <NavLink key={to} to={to} end={end} onClick={() => setMobileOpen(false)} title={compact ? label : undefined} className={({ isActive }) => `group relative flex h-10 items-center rounded-lg text-[13px] font-semibold transition ${compact ? "justify-center px-0" : "gap-3 px-3"} ${isActive ? "bg-surface-muted text-content" : "text-content-muted hover:bg-surface-muted hover:text-content"}`}><Icon size={18} strokeWidth={1.9} className="shrink-0" /><span className={compact ? "sr-only" : "truncate"}>{label}</span>{badge && !compact && <span className="ml-auto rounded-full bg-brand-green px-2 py-0.5 text-[9px] font-extrabold text-brand">{badge}</span>}</NavLink>)}</div>
        </section>)}
      </nav>
      {!compact && <div className="border-t border-line-soft p-4"><div className="rounded-2xl bg-brand p-4 text-white"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-brand-green"><Building2 size={18} /></div><p className="mt-3 text-xs font-extrabold">Business operations</p><p className="mt-1 text-[10px] leading-4 text-white/65">Manage errands, staff, approvals and business spending in one place.</p></div><p className="mt-3 px-1 text-[10px] text-content-subtle">ERANDER · Business</p></div>}
    </div>
  );

  return <>
    {desktop ? <aside className="fixed inset-y-0 left-0 z-40 hidden border-r border-line bg-white md:block" style={{ width: `${width}px` }}>{sidebar(rail, false)}</aside> : <><div onClick={() => setMobileOpen(false)} className={`fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px] transition ${mobileOpen ? "visible opacity-100" : "pointer-events-none invisible opacity-0"}`} /><aside className={`fixed inset-y-0 left-0 z-50 w-[288px] max-w-[86vw] shadow-2xl transition-transform md:hidden ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>{sidebar(false, true)}</aside></>}
    {desktop && <button type="button" onClick={() => setRail((value) => !value)} aria-label={rail ? "Expand sidebar" : "Collapse sidebar"} className="fixed top-1/2 z-50 hidden h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-white text-content-muted shadow-md hover:bg-surface-muted md:flex" style={{ left: `${width}px` }}>{rail ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}</button>}
    <header className="fixed left-0 right-0 top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-surface-white/90 px-4 backdrop-blur md:left-[272px] md:px-6" style={desktop ? { left: `${width}px` } : undefined}>
      <div className="flex min-w-0 items-center gap-3">{!desktop && <button type="button" onClick={() => setMobileOpen(true)} aria-label="Open navigation" className="rounded-xl p-2 text-content-muted hover:bg-surface-muted"><Menu size={20} /></button>}<div className="min-w-0"><div className="hidden items-center gap-1.5 text-[10px] font-semibold text-content-subtle sm:flex"><span>ERANDER</span><ChevronRight size={11} /><span>Business</span>{active && <><ChevronRight size={11} /><span className="text-content-muted">{active.label}</span></>}</div><h1 className="truncate text-[15px] font-extrabold tracking-tight">{active?.label || "Business workspace"}</h1></div></div>
      <div className="flex items-center gap-2"><span className="hidden max-w-[190px] truncate text-xs font-bold text-content-muted sm:block">{business?.name || "Business account"}</span><NotificationBell basePath="/business/notifications" /><div className="relative"><button type="button" onClick={() => setAccountOpen((value) => !value)} aria-expanded={accountOpen} className="flex h-10 items-center gap-2 rounded-full p-1.5 hover:bg-surface-muted"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-[11px] font-extrabold text-brand-green">{initials(business?.name)}</span><ChevronDown size={14} className="hidden text-content-subtle sm:block" /></button>{accountOpen && <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-line bg-white p-2 shadow-xl"><div className="border-b border-line-soft px-3 py-2"><p className="truncate text-xs font-extrabold">{business?.name || "Business"}</p><p className="text-[10px] text-content-muted">{business?.membership_role || "Member"} workspace</p></div><button type="button" onClick={logout} disabled={signingOut} className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-bold text-rose-700 hover:bg-rose-50"><LogOut size={15} />{signingOut ? "Signing out…" : "Sign out"}</button></div>}</div></div>
    </header>
  </>;
}
