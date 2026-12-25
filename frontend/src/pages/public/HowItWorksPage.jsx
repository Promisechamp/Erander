import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowUpRight,
  BriefcaseBusiness,
  HelpCircle,
  Loader2,
  Percent,
  ReceiptText,
  ShieldCheck,
  User,
  Wallet,
} from "lucide-react";
import { EranderIconMono, EranderLogoHorizontal } from "/public/icons/EranderIcon";
import { apiRequest } from "@/services/api";
import BackButton from "@/components/BackButton";
import CreateSupportTicket from "@/pages/support/CreateSupportTicket";

const cn = (...c) => c.filter(Boolean).join(" ");
const pct = (v) => (v === undefined || v === null ? "Not yet published" : `${v}%`);
const words = (s) =>
  String(s || "").replaceAll("_", " ").replace(/^\w/, (c) => c.toUpperCase());

function AskButton({ onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="shrink-0 rounded-full p-1.5 text-[var(--erander-text-subtle)] transition hover:bg-[var(--erander-surface-muted)] hover:text-[var(--erander-text)]"
    >
      <HelpCircle size={15} aria-hidden="true" />
    </button>
  );
}

function RateCard({ title, map }) {
  const rows = Object.entries(map || {});
  if (!rows.length) return null;
  return (
    <div className="erander-card p-4">
      <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--erander-text-muted)]">
        {title}
      </h4>
      <ul className="mt-2 divide-y divide-[var(--erander-border-soft)] text-sm">
        {rows.map(([k, v]) => (
          <li key={k} className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0">
            <span className="min-w-0 text-[var(--erander-text)]">{words(k)}</span>
            <span className="shrink-0 rounded-full bg-[var(--erander-action-soft)] px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-[var(--erander-success-dark)]">
              {v}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, note, onAsk }) {
  return (
    <div className="stat-card">
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[var(--erander-text-muted)]">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]">
            <Icon size={14} aria-hidden="true" />
          </span>
          {label}
        </p>
        <AskButton onClick={onAsk} label={`Ask support about ${label}`} />
      </div>
      <p className="mt-3 text-4xl font-extrabold tabular-nums tracking-tight text-[var(--erander-brand-text)]">
        {value}
      </p>
      <p className="mt-1.5 text-xs leading-5 text-[var(--erander-text-muted)]">{note}</p>
    </div>
  );
}

const ROLE_TABS = [
  { key: "customer", label: "As a customer", short: "Customer", icon: User },
  { key: "erander", label: "As an erander", short: "", icon: EranderLogoHorizontal },
  { key: "business", label: "As a business", short: "Business", icon: BriefcaseBusiness },
];

export default function HowItWorksPage() {
  const [role, setRole] = useState("customer");
  const [info, setInfo] = useState(null);
  const [failed, setFailed] = useState(false);
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [selectedLessonQuestion, setSelectedLessonQuestion] = useState(null);

  useEffect(() => {
    apiRequest("/platform-info")
      .then((r) => setInfo(r.data))
      .catch(() => setFailed(true));
  }, []);

  const fee = info?.["finance.commission_policy"] || {};
  const deposit = info?.["security_deposit.policy"] || {};
  const expenses = info?.["finance.expense_policy"]?.allowed_reimbursable_types || [];
  const limits = Object.entries(info?.["finance.compensation_limits"]?.category_limits || {});
  const depositPct = pct(deposit.required_reservation_percent);

  const activeRoleTab = useMemo(
    () => ROLE_TABS.find((t) => t.key === role) || ROLE_TABS[0],
    [role]
  );

  const agree = [
    ["Agree the terms", "Eranders send offers, or you invite eranders directly. Accept, decline or send a counter proposal. An erander accepting your counter does not assign the errand: you choose who to assign."],
    ["Fund the errand", "Once you assign an erander, the agreement is locked. Pay the agreed total through ERANDER."],
    ["Wait for the security deposit", `The erander secures ${depositPct} of the agreed total before work starts.`],
    ["Follow the work", "Execution funds are released in full after an admin approves the erander’s request. Use chat for updates."],
    ["Confirm completion", "Check the work the erander submits, then confirm it. If something is wrong, raise a dispute or support ticket before confirming."],
  ];

  const steps = {
    customer: [
      ["Create your account", "Register, verify your details and set your preferences."],
      ["Post an errand", "Describe the task, items, budget, locations and deadline. List it publicly or assign it directly."],
      ...agree,
    ],
    business: [
      ["Register your business", "Create a business account, complete verification and invite your team with the right permissions."],
      ["Post a business errand", "Create the errand in your business workspace. If your approval rules apply, an approver signs it off first."],
      ...agree,
    ],
    erander: [
      ["Create your account", "Register, verify your identity and complete your profile."],
      ["Find work", "Browse available errands or respond to direct invitations."],
      ["Send an offer", "Quote your service, delivery and other charges. You can accept or revise a customer’s counter proposal."],
      ["Get assigned and secure the errand", `After the customer assigns and funds it, provide a security deposit of ${depositPct} of the agreed total (NGN or USD). The deposit is not a fee.`],
      ["Request funds and do the errand", "Ask for release of execution funds. After admin approval, start the errand and keep the customer updated."],
      ["Submit completion", "Submit your work and wait for the customer to confirm."],
      ["Get paid", "Earnings show as pending after execution funds are released, and become available after completion unless held for a dispute or review. Then you can withdraw."],
    ],
  };

  const hasOverrides =
    Object.keys(fee.category_overrides || {}).length > 0 ||
    Object.keys(fee.country_overrides || {}).length > 0 ||
    Object.keys(fee.business_plan_overrides || {}).length > 0;

  const openLessonSupportModal = ({ section, title, summary = "" }) => {
    setSelectedLessonQuestion({ track: activeRoleTab.label, section, title, summary });
    setLessonModalOpen(true);
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-4 text-[var(--erander-text)] sm:px-6 sm:py-10">
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/"
          aria-label="ERANDER home"
          className="inline-flex shrink-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] focus-visible:ring-offset-2"
        >
          <EranderLogoHorizontal
            size={24}
            color="var(--erander-brand-text)"
            dotColor="var(--erander-action)"
            title="ERANDER"
            className="h-7 w-auto"
          />
        </Link>

        <BackButton to="/">Back to Erander</BackButton>
      </div>

      {/* HERO */}
      <motion.header
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="erander-card mt-5 px-6 py-7 sm:px-8 sm:py-9"
      >
        <div className="flex items-start justify-between gap-4">
          <p className="inline-flex items-center gap-2 rounded-full bg-[var(--erander-action-soft)] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--erander-success-dark)]">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--erander-action)]" />
            Guide
          </p>
          <button
            type="button"
            onClick={() =>
              openLessonSupportModal({
                section: "General",
                title: `${activeRoleTab.label} guide question`,
              })
            }
            className="btn-secondary shrink-0 !px-4 !py-2 !text-xs sm:!text-sm"
          >
            <HelpCircle size={15} aria-hidden="true" />
            Ask support
          </button>
        </div>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[var(--erander-text)] sm:text-4xl">
          How it works
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--erander-text-muted)]">
          Whether you’re posting errands, managing a team, or completing tasks as an
          erander, here’s how agreements, funding, deposits, and payouts work on ERANDER.
        </p>

        <div
          role="group"
          aria-label="Choose your role"
          className="mt-6 grid grid-cols-3 gap-1 rounded-full bg-[var(--erander-surface-muted)] p-1"
        >
          {ROLE_TABS.map(({ key, label, short, icon: Icon }) => {
            const active = role === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                aria-label={label}
                onClick={() => setRole(key)}
                className={cn(
                  "relative flex items-center justify-center gap-2 rounded-full px-3 py-2.5 text-xs font-extrabold transition sm:text-sm",
                  active
                    ? "text-[var(--erander-text-inverse)]"
                    : "text-[var(--erander-text-muted)] hover:text-[var(--erander-text)]"
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="role-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-[var(--erander-brand)] shadow-sm"
                  />
                ) : null}
                <Icon size={15} className="relative shrink-0" aria-hidden="true" />
                <span className="relative hidden sm:inline">{label}</span>
                <span className="relative sm:hidden">{short}</span>
              </button>
            );
          })}
        </div>
      </motion.header>

      {/* STEPS */}
      <section aria-label="Step-by-step process" className="mt-10">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="section-title">Step by step</h2>
            <p className="section-subtitle">
              Tap the help icon on any step to ask support about it.
            </p>
          </div>
          <span className="shrink-0 text-[11px] font-extrabold uppercase tracking-wider text-[var(--erander-text-subtle)]">
            {steps[role].length} steps
          </span>
        </div>

        <AnimatePresence mode="wait">
          <motion.ol
            key={role}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="erander-card mt-4 px-4 py-5 sm:px-6"
          >
            {steps[role].map(([title, description], index) => (
              <li key={title} className="relative flex gap-4 pb-7 last:pb-0">
                {index < steps[role].length - 1 ? (
                  <span
                    aria-hidden="true"
                    className="absolute left-[17px] top-10 h-[calc(100%-32px)] w-px bg-[var(--erander-border)]"
                  />
                ) : null}
                <span
                  aria-hidden="true"
                  className={cn(
                    "z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold tabular-nums",
                    index === steps[role].length - 1
                      ? "bg-[var(--erander-action)] text-[#062b21]"
                      : "bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]"
                  )}
                >
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1 pt-1.5">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-base font-extrabold leading-6 text-[var(--erander-text)]">
                      {title}
                    </h3>
                    <AskButton
                      onClick={() =>
                        openLessonSupportModal({
                          section: `Step ${index + 1}`,
                          title,
                          summary: description,
                        })
                      }
                      label={`Ask support about ${title}`}
                    />
                  </div>
                  <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--erander-text-muted)]">
                    {description}
                  </p>
                </div>
              </li>
            ))}
          </motion.ol>
        </AnimatePresence>
      </section>

      {/* FEES AND DEPOSITS */}
      <section aria-label="Fees and deposits" className="mt-12">
        <h2 className="section-title">Fees and deposits</h2>
        <p className="section-subtitle">Current live rates published on ERANDER.</p>

        {failed ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[var(--erander-danger-border)] bg-[var(--erander-danger-soft)] p-4 text-sm font-semibold text-[var(--erander-danger-text)]"
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>Current rates couldn’t be loaded. Refresh to try again.</p>
          </div>
        ) : !info ? (
          <div className="erander-card mt-4 flex items-center gap-2 p-6 text-sm font-bold text-[var(--erander-text-muted)]">
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            Loading current rates…
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <StatCard
                icon={Percent}
                label="Standard commission"
                value={pct(fee.default_rate_percent)}
                note="Of what the erander keeps as pay. Approved reimbursable expenses are excluded."
                onAsk={() =>
                  openLessonSupportModal({
                    section: "Fees and deposits",
                    title: `Standard commission (${pct(fee.default_rate_percent)})`,
                    summary: "Of what the erander keeps as pay. Approved reimbursable expenses are excluded.",
                  })
                }
              />
              <StatCard
                icon={Wallet}
                label="Erander security deposit"
                value={depositPct}
                note="Of the agreed total, secured before work starts. This deposit is not a fee."
                onAsk={() =>
                  openLessonSupportModal({
                    section: "Fees and deposits",
                    title: `Erander security deposit (${depositPct})`,
                    summary: "Of the agreed total, secured before work starts. This deposit is not a fee.",
                  })
                }
              />
            </div>

            {hasOverrides ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <RateCard title="Rates by category" map={fee.category_overrides} />
                <RateCard title="Rates by country" map={fee.country_overrides} />
                <RateCard title="Rates by business plan" map={fee.business_plan_overrides} />
              </div>
            ) : null}

            {expenses.length > 0 ? (
              <div className="erander-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <h4 className="flex items-center gap-2 text-sm font-extrabold text-[var(--erander-text)]">
                    <ReceiptText size={16} className="text-[var(--erander-success-dark)]" aria-hidden="true" />
                    Reimbursable expenses
                  </h4>
                  <AskButton
                    onClick={() =>
                      openLessonSupportModal({
                        section: "Fees and deposits",
                        title: "Reimbursable expenses",
                        summary: `Require evidence and customer approval. Allowed types: ${expenses.map(words).join(", ")}.`,
                      })
                    }
                    label="Ask support about Reimbursable expenses"
                  />
                </div>
                <p className="mt-1 text-xs text-[var(--erander-text-muted)]">
                  Require evidence and customer approval.
                </p>
                <div className="mt-3.5 flex flex-wrap gap-2">
                  {expenses.map((item) => (
                    <span
                      key={item}
                      className="rounded-full bg-[var(--erander-surface-muted)] px-3 py-1 text-xs font-bold text-[var(--erander-text)]"
                    >
                      {words(item)}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {limits.length > 0 ? (
              <div className="erander-card p-5">
                <h4 className="text-sm font-extrabold text-[var(--erander-text)]">
                  Pay limits by category
                </h4>
                <ul className="mt-2 divide-y divide-[var(--erander-border-soft)] text-sm">
                  {limits.map(([k, l]) => {
                    const text =
                      [
                        l.max_amount_minor != null &&
                          `up to ${(l.max_amount_minor / 100).toLocaleString()}`,
                        l.max_percent_of_item_budget != null &&
                          `up to ${l.max_percent_of_item_budget}% of the item budget`,
                      ]
                        .filter(Boolean)
                        .join(", ") || "Reviewed case by case";
                    return (
                      <li
                        key={k}
                        className="flex flex-col gap-0.5 py-2.5 first:pt-1 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                      >
                        <span className="font-semibold text-[var(--erander-text)]">{words(k)}</span>
                        <span className="text-xs font-bold tabular-nums text-[var(--erander-text-muted)] sm:text-sm">
                          {text}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </section>

      {/* SAFETY */}
      <section
        aria-label="Safety"
        className="mt-12 rounded-2xl border border-[var(--erander-info-border)] bg-[var(--erander-info-soft)] p-5 sm:p-6"
      >
        <div className="flex items-start gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--erander-white)] text-[var(--erander-info-text)] shadow-[var(--shadow-erander-card)]">
            <ShieldCheck size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-extrabold text-[var(--erander-text)]">Safety</h2>
            <p className="mt-1 text-sm leading-6 text-[var(--erander-text-muted)]">
              Keep payment and chat on ERANDER. Chats are not end-to-end encrypted and
              admins may review them.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {[
                ["Terms", "/terms"],
                ["Privacy Policy", "/privacy"],
              ].map(([label, to]) => (
                <Link key={to} to={to} className="btn-secondary !px-3.5 !py-2 !text-xs">
                  {label}
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <CreateSupportTicket
        open={lessonModalOpen}
        onClose={() => setLessonModalOpen(false)}
        lessonQuestion={selectedLessonQuestion}
      />
    </main>
  );
}