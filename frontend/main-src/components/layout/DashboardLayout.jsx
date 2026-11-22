import { useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Activity, ChevronDown, ChevronRight, ClipboardList, Heart, LayoutDashboard,
  LogOut, Menu, MessageCircle, PanelLeftClose, PanelLeftOpen, Plus, Search,
  Shield, ShoppingBag, UserRound, Wallet, X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import NotificationBell from "@/components/notifications/NotificationBell";

const NAV_GROUPS = [
  { title: "Workspace", items: [
    { label: "Overview", path: "/dashboard", icon: LayoutDashboard, end: true },
    { label: "Available errands", path: "/dashboard/available-errands", icon: Search },
    { label: "My errands", path: "/dashboard/erands", icon: ClipboardList },
    { label: "My offers", path: "/dashboard/my-offers", icon: ShoppingBag },
    { label: "Direct assignments", path: "/dashboard/direct-assignments", icon: Activity },
    { label: "Favourite eranders", path: "/dashboard/favorite-erranders", icon: Heart },
  ]},
  { title: "Account", items: [
    { label: "Messages", path: "/chat", icon: MessageCircle },
    { label: "My wallet", path: "/dashboard/wallet", icon: Wallet },
    { label: "Place an errand", path: "/dashboard/erands/new", icon: Plus },
    { label: "My profile", path: "/dashboard/profile", icon: UserRound },
    { label: "Support", path: "/dashboard/support", icon: Shield },
  ]},
];

function getName(user) {
  return user?.user_metadata?.display_name || [user?.user_metadata?.first_name, user?.user_metadata?.last_name].filter(Boolean).join(" ") || user?.first_name || user?.email?.split("@")[0] || "Your account";
}
function initials(name) { return String(name).split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "U"; }

export default function DashboardLayout({ children, title = "Workspace" }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [rail, setRail] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [desktop, setDesktop] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches);
  const name = getName(user);
  const roles = [...(Array.isArray(user?.app_metadata?.roles) ? user.app_metadata.roles : []), ...(Array.isArray(user?.user_metadata?.roles) ? user.user_metadata.roles : []), user?.app_metadata?.role, user?.user_metadata?.role].filter(Boolean).map((role) => String(role).toLowerCase());
  const canOpenAdmin = roles.some((role) => ["super_admin","admin","finance_admin","support_admin","trust_safety_admin","verification_admin","operations_admin","read_only_auditor"].includes(role));
  const activeItem = useMemo(() => NAV_GROUPS.flatMap((group) => group.items).sort((a,b) => b.path.length - a.path.length).find((item) => item.end ? location.pathname === item.path : location.pathname === item.path || location.pathname.startsWith(`${item.path}/`)), [location.pathname]);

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
    try { await signOut(); toast.success("You've signed out successfully."); navigate("/login", { replace: true }); }
    catch (error) { toast.error(error?.message || "Unable to sign out."); }
    finally { setSigningOut(false); }
  }

  const width = rail ? 76 : 272;
  const sidebar = (compact = false, mobile = false) => (
    <div className="flex h-full flex-col bg-white">
      <div className={`flex h-16 shrink-0 items-center border-b border-line-soft ${compact ? "justify-center px-2" : "gap-3 px-5"}`}>
        <NavLink to="/" onClick={() => setMobileOpen(false)} className="flex min-w-0 items-center gap-3">
          <img src="/images/erander-logo.png" alt="ERANDER" className="h-9 w-auto max-w-[150px] object-contain" />
        </NavLink>
        {mobile && <button type="button" onClick={() => setMobileOpen(false)} className="ml-auto rounded-lg p-2 text-content-muted hover:bg-surface-muted" aria-label="Close navigation"><X size={18} /></button>}
      </div>
      <nav className="min-h-0 flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Workspace navigation">
        {NAV_GROUPS.map((group) => <section key={group.title}>
          {!compact && <p className="mb-2 px-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-content-subtle">{group.title}</p>}
          <div className="space-y-1">{group.items.map((item) => { const Icon = item.icon; return <NavLink key={item.path} to={item.path} end={item.end} onClick={() => setMobileOpen(false)} title={compact ? item.label : undefined} className={({ isActive }) => `group relative flex h-10 items-center rounded-lg text-[13px] font-semibold transition ${compact ? "justify-center px-0" : "gap-3 px-3"} ${isActive ? "bg-surface-muted text-content" : "text-content-muted hover:bg-surface-muted hover:text-content"}`}><Icon size={18} strokeWidth={1.9} className="shrink-0" /><span className={compact ? "sr-only" : "truncate"}>{item.label}</span>{item.path.endsWith("/new") && !compact && <span className="ml-auto rounded-full bg-brand-green px-2 py-0.5 text-[9px] font-extrabold text-brand">New</span>}</NavLink>; })}</div>
        </section>)}
        {canOpenAdmin && <section>{!compact && <p className="mb-2 px-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-content-subtle">Administration</p>}<NavLink to="/admin" onClick={() => setMobileOpen(false)} title={compact ? "Admin workspace" : undefined} className={({isActive}) => `flex h-10 items-center rounded-lg text-[13px] font-semibold ${compact ? "justify-center px-0" : "gap-3 px-3"} ${isActive ? "bg-surface-muted text-content" : "text-content-muted hover:bg-surface-muted hover:text-content"}`}><Shield size={18}/><span className={compact ? "sr-only" : "truncate"}>Admin workspace</span></NavLink></section>}
      </nav>
      {!compact && <div className="border-t border-line-soft p-4"><div className="rounded-2xl bg-brand p-4 text-white"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-brand-green"><Activity size={18} /></div><p className="mt-3 text-xs font-extrabold">Get things done.</p><p className="mt-1 text-[10px] leading-4 text-white/65">Your errands, offers and everyday tasks in one workspace.</p></div><p className="mt-3 px-1 text-[10px] text-content-subtle">ERANDER · Marketplace</p></div>}
    </div>
  );

  return <div className="min-h-screen w-full bg-surface-muted/40 text-content">
    <a href="#workspace-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[90] focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white">Skip to content</a>
    {desktop ? <aside className="fixed inset-y-0 left-0 z-40 hidden border-r border-line bg-white md:block" style={{ width: `${width}px` }}>{sidebar(rail, false)}</aside> : <><div onClick={() => setMobileOpen(false)} className={`fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px] transition ${mobileOpen ? "visible opacity-100" : "pointer-events-none invisible opacity-0"}`} /><aside className={`fixed inset-y-0 left-0 z-50 w-[288px] max-w-[86vw] shadow-2xl transition-transform md:hidden ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>{sidebar(false, true)}</aside></>}
    {desktop && <button type="button" onClick={() => setRail((value) => !value)} aria-label={rail ? "Expand sidebar" : "Collapse sidebar"} className="fixed top-1/2 z-50 hidden h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-white text-content-muted shadow-md hover:bg-surface-muted md:flex" style={{ left: `${width}px` }}>{rail ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}</button>}
    <div className="flex min-h-screen min-w-0 flex-col transition-[margin] duration-300" style={{ marginLeft: desktop ? `${width}px` : 0 }}>
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">{!desktop && <button type="button" onClick={() => setMobileOpen(true)} aria-label="Open navigation" className="rounded-xl p-2 text-content-muted hover:bg-surface-muted"><Menu size={20} /></button>}<div className="min-w-0"><div className="hidden items-center gap-1.5 text-[10px] font-semibold text-content-subtle sm:flex"><span>ERANDER</span><ChevronRight size={11} /><span>Workspace</span>{activeItem && <><ChevronRight size={11} /><span className="text-content-muted">{activeItem.label}</span></>}</div><h1 className="truncate text-[15px] font-extrabold tracking-tight sm:text-base">{activeItem?.label || title}</h1></div></div>
        <div className="flex items-center gap-2"><div className="hidden text-right md:block"><p className="max-w-[180px] truncate text-xs font-bold">{name}</p><p className="text-[10px] text-content-muted">Personal workspace</p></div><NotificationBell basePath="/dashboard/notifications" /><div className="relative"><button type="button" onClick={() => setAccountOpen((value) => !value)} aria-expanded={accountOpen} className="flex h-10 items-center gap-2 rounded-full p-1.5 hover:bg-surface-muted"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-[11px] font-extrabold text-brand-green">{initials(name)}</span><ChevronDown size={14} className="hidden text-content-subtle sm:block" /></button>{accountOpen && <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-line bg-white p-2 shadow-xl"><div className="border-b border-line-soft px-3 py-2"><p className="truncate text-xs font-extrabold">{name}</p><p className="truncate text-[10px] text-content-muted">{user?.email}</p></div><button type="button" onClick={logout} disabled={signingOut} className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-bold text-rose-700 hover:bg-rose-50"><LogOut size={15} />{signingOut ? "Signing out…" : "Sign out"}</button></div>}</div></div>
      </header>
      <main id="workspace-main" className="min-w-0 flex-1">{children || <Outlet />}</main>
    </div>
  </div>;
}
