import { Link } from "react-router-dom";
import { ArrowLeft, Building2, ClipboardCheck, ShieldCheck, Users } from "lucide-react";

const POINTS = [
  { icon: ClipboardCheck, title: "Source what you need", text: "Post raw-material and supply errands and receive offers from vetted eranders." },
  { icon: ShieldCheck, title: "Spend with guardrails", text: "Budgets, member limits and approvals keep every purchase accountable." },
  { icon: Users, title: "Work as a team", text: "Invite staff, assign permissions and discuss errands in one workspace." },
];

/**
 * Shared layout for business sign-in, registration and invitation pages:
 * brand panel on large screens, focused form column everywhere.
 */
export default function AuthShell({ eyebrow = "ERANDER Business", title, description, children, footer, width = "max-w-md", icon: Icon = Building2 }) {
  return (
    <main className="grid min-h-screen bg-surface-white text-content lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-brand p-10 text-content-inverse lg:flex xl:p-14">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[var(--erander-inverse-4)]" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-[var(--erander-inverse-4)]" />
        <Link to="/" className="relative inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--erander-inverse-10)]"><Building2 size={18} aria-hidden="true" /></span>
          ERANDER <span className="font-semibold text-[var(--erander-inverse-70)]">Business</span>
        </Link>
        <div className="relative max-w-md">
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight xl:text-4xl">Procurement, delegated to people you can trust.</h2>
          <ul className="mt-9 space-y-6">
            {POINTS.map(({ icon: PointIcon, title: pointTitle, text }) => (
              <li key={pointTitle} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--erander-inverse-10)]"><PointIcon size={18} aria-hidden="true" /></span>
                <div><p className="text-sm font-extrabold">{pointTitle}</p><p className="mt-1 text-sm leading-6 text-[var(--erander-inverse-70)]">{text}</p></div>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-[var(--erander-inverse-70)]">© {new Date().getFullYear()} ERANDER. All rights reserved.</p>
      </aside>

      <div className="flex flex-col px-4 py-6 sm:px-8 lg:px-12">
        <Link to="/" className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-content-muted transition hover:text-content">
          <ArrowLeft size={16} aria-hidden="true" /> Back to ERANDER
        </Link>
        <div className="flex flex-1 items-center justify-center py-8">
          <section className={`w-full ${width}`}>
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-pale text-brand"><Icon size={22} aria-hidden="true" /></span>
            <p className="mt-5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-action-hover">{eyebrow}</p>
            <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-content">{title}</h1>
            {description ? <p className="mt-2 text-sm leading-6 text-content-muted">{description}</p> : null}
            <div className="mt-7">{children}</div>
            {footer ? <div className="mt-7 space-y-2 border-t border-line-soft pt-5 text-center text-sm text-content-muted">{footer}</div> : null}
          </section>
        </div>
      </div>
    </main>
  );
}
