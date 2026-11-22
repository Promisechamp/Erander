import { useNavigate } from "react-router-dom";
import { ArrowRight, BadgeCheck, BriefcaseBusiness, ClipboardList, CreditCard, Heart, Plus, Settings, Users } from "lucide-react";
import BusinessWorkspaceNav from "@/components/layout/BusinessWorkspaceNav";
import { useBusinessAuth } from "@/contexts/BusinessAuthContext";

const shortcuts = [
  { title: "Business errands", description: "Review active, upcoming and completed requests.", to: "/business/errands", icon: ClipboardList },
  { title: "Create an errand", description: "Request support for your business operations.", to: "/business/errands/new", icon: Plus },
  { title: "Funding & expenses", description: "Review confirmed and pending business payments.", to: "/business/finance", icon: CreditCard },
  { title: "Staff, budgets & approvals", description: "Manage workspace access and spending controls.", to: "/business/operations", icon: Users },
  { title: "Favourite eranders", description: "Keep trusted service providers within reach.", to: "/business/favorites", icon: Heart },
  { title: "Business settings", description: "Update your organisation's identity and branding.", to: "/business/settings", icon: Settings },
];

export default function BusinessHomePage() {
  const { business } = useBusinessAuth();
  const navigate = useNavigate();
  const verified = business?.verification_status === "verified" || business?.verification_status === "approved";
  return <><BusinessWorkspaceNav/><main className="min-h-screen bg-surface-muted/40 px-4 py-8 pt-24 text-content lg:ml-[272px] sm:px-6 lg:px-8"><div className="mx-auto max-w-[1440px]"><section className="overflow-hidden rounded-3xl bg-brand p-6 text-white shadow-erander-card sm:p-8"><div className="flex flex-wrap items-start justify-between gap-5"><div className="max-w-2xl"><p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-green">ERANDER business workspace</p><h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-4xl">Welcome to {business?.name || "your business"}</h2><p className="mt-3 text-sm leading-6 text-white/70">Coordinate everyday business errands, trusted eranders, approvals and spending from one workspace.</p></div><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-brand-green">{business?.logo_url ? <img src={business.logo_url} alt="" className="h-full w-full rounded-2xl object-cover"/> : <BriefcaseBusiness size={26}/>}</div></div><div className="mt-7 flex flex-wrap gap-3"><span className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-[11px] font-bold ${verified?"bg-brand-green/15 text-brand-green":"bg-amber-400/15 text-amber-200"}`}><BadgeCheck size={14}/>{verified?"Business verified":"Verification pending"}</span><span className="rounded-full bg-white/10 px-3 py-2 text-[11px] font-bold text-white/80">{String(business?.membership_role || "member").replaceAll("_"," ")} access</span></div></section>
    {!verified && <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">Your business account is awaiting verification. You can review the workspace, but business errand creation and funding remain subject to verification and your assigned permissions.</div>}
    <div className="mt-8 flex items-center justify-between gap-3"><div><h3 className="text-lg font-extrabold">Workspace shortcuts</h3><p className="mt-1 text-xs text-content-muted">Jump into the areas you use most.</p></div></div>
    <section className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{shortcuts.map(({title,description,to,icon:Icon})=><button key={to} type="button" onClick={()=>navigate(to)} className="group flex min-h-36 items-start gap-4 rounded-2xl border border-line bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-erander-card"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-pale text-brand"><Icon size={19}/></span><span className="min-w-0 flex-1"><span className="block text-sm font-extrabold">{title}</span><span className="mt-1 block text-xs leading-5 text-content-muted">{description}</span><span className="mt-4 inline-flex items-center gap-1 text-[11px] font-extrabold text-brand">Open section <ArrowRight size={13} className="transition group-hover:translate-x-1"/></span></span></button>)}</section>
  </div></main></>;
}
