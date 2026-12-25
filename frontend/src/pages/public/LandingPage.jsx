import { useState } from "react";
import { useForcedTheme } from "@/contexts/ThemeContext";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight, ArrowUpRight, BadgeCheck, Banknote, CheckCircle2,
  CircleHelp, ClipboardList, Clock3, Globe2, Handshake, MapPin, Menu,
  MessageCircle, Minus, PackageCheck, Plus, Search, ShieldCheck,
  Sparkles, Truck, Users, X,
} from "lucide-react";
import { EranderIcon, EranderLogoHorizontal } from "/public/icons/EranderIcon";

/* =========================================================
   LOGO
========================================================= */

function Logo({ light = false }) {
  return (
    <a href="#home" aria-label="ERANDER homepage"
      className="inline-flex shrink-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] focus-visible:ring-offset-2">
      <EranderLogoHorizontal size={30} title="ERANDER"
        color={light ? "#FFFFFF" : "var(--erander-brand)"}
        dotColor="var(--erander-action)" />
    </a>
  );
}

/* =========================================================
   DATA
========================================================= */

const navigation = [
  { label: "Services", href: "#services" },
  { label: "How it works", href: "/how-it-works" },
  { label: "Earn with us", href: "#earn" },
  { label: "Trust", href: "#trust" },
  { label: "FAQs", href: "#faqs" },
];

const suggestions = [
  "Pick up a parcel and deliver it across town",
  "Buy groceries from the market",
  "Return a package for me",
  "Queue and collect my document",
];

const categories = [
  { icon: Truck, title: "Pickup & delivery",
    description: "Parcels, purchases, documents and everyday essentials moved across town, without you making the trip." },
  { icon: Banknote, title: "Shopping assistance",
    description: "Need something sourced or purchased? Let someone handle the queue, the market and the details." },
  { icon: Clock3, title: "Everyday errands",
    description: "Delegate the little tasks that keep taking time out of your day." },
  { icon: PackageCheck, title: "Returns & drop-offs",
    description: "Get packages returned and important items delivered where they belong." },
  { icon: MapPin, title: "Local assistance",
    description: "Find practical help from people who know your neighbourhood." },
  { icon: Sparkles, title: "Something different",
    description: "Describe what you need. Find someone whose time and skills fit." },
];

const steps = [
  { number: "01", icon: ClipboardList, title: "Describe the task",
    description: "Tell us what needs doing, where it needs to happen, and when you need it done." },
  { number: "02", icon: Users, title: "Compare your options",
    description: "Review offers from Eranders and choose the person who fits your needs." },
  { number: "03", icon: Handshake, title: "Agree on the details",
    description: "Confirm the price, timing, and expectations before work begins." },
  { number: "04", icon: CheckCircle2, title: "Consider it done",
    description: "Follow progress, confirm completion, and get on with your day." },
];

const trustPillars = [
  { icon: ShieldCheck, title: "Clarity upfront",
    description: "Make the scope, timing, and agreed price clear before work starts." },
  { icon: MessageCircle, title: "Connected communication",
    description: "Keep important messages and task updates connected to the errand." },
  { icon: BadgeCheck, title: "Accountability",
    description: "Keep a record of what was agreed and how the task progresses." },
  { icon: CircleHelp, title: "Room to resolve issues",
    description: "Establish clear ways to raise concerns when things don't go to plan." },
];

const faqs = [
  { question: "What exactly is ERANDER?",
    answer: "ERANDER is an errands marketplace that connects people who need tasks completed with people willing to do them. Customers describe their needs, Eranders can submit offers, and both parties agree on the details before work begins." },
  { question: "How much does it cost to use ERANDER?",
    answer: "The cost of an errand depends on the task and the agreement between the customer and the Erander. Applicable platform fees and payment terms should be clearly disclosed before a transaction is confirmed." },
  { question: "How does ERANDER handle payments?",
    answer: "The platform is designed around clear agreements and accountable transactions. Specific payment-provider integrations, fund-handling arrangements, fees, and dispute procedures must be confirmed in the live product before they are advertised as available." },
  { question: "Can I become an Erander?",
    answer: "Yes. The marketplace is designed to let people offer their time and skills, find suitable errands, submit offers, and earn by completing agreed tasks. Any onboarding and verification requirements will be communicated during registration." },
  { question: "Where will ERANDER be available?",
    answer: "ERANDER is being developed with Nigeria as an initial market, with an architecture intended to support additional countries, languages, and currencies as the platform expands." },
];

/* =========================================================
   PRIMITIVES
========================================================= */

function ActionButton({ children, href = "/register", variant = "primary", className = "" }) {
  const styles = {
    primary: "bg-[var(--erander-brand)] text-[var(--erander-text-inverse)] hover:bg-[var(--erander-brand-hover)] shadow-[0_10px_24px_-10px_rgba(11,61,46,0.55)]",
    accent: "bg-[var(--erander-action)] text-[#062b21] hover:bg-[var(--erander-action-hover)] shadow-[0_10px_24px_-10px_rgba(0,196,140,0.7)]",
  };
  return (
    <a href={href}
      className={`group inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-extrabold transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] focus-visible:ring-offset-2 ${styles[variant]} ${className}`}>
      {children}
      <ArrowUpRight size={16} aria-hidden="true"
        className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    </a>
  );
}

function Eyebrow({ children, light = false }) {
  return (
    <p className={`flex items-center gap-3 text-[11px] font-extrabold uppercase tracking-[0.22em] ${
      light ? "text-[var(--erander-action)]" : "text-[var(--erander-success-dark)]"
    }`}>
      <span aria-hidden="true" className="h-px w-10 bg-current opacity-50" />
      {children}
    </p>
  );
}

const fadeUp = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
};

/* =========================================================
   HERO PREVIEW (unchanged, you liked it)
========================================================= */

function HeroPreview({ task }) {
  return (
    <div className="relative mx-auto w-full max-w-[540px]">
      <div aria-hidden="true"
        className="absolute -inset-6 rounded-[2.5rem] bg-[radial-gradient(60%_60%_at_30%_20%,rgba(0,196,140,0.28),transparent_70%),radial-gradient(50%_50%_at_85%_90%,rgba(11,61,46,0.18),transparent_70%)] blur-2xl" />

      <motion.div animate={{ y: [0, -6, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -left-3 -top-5 z-10 hidden items-center gap-2.5 rounded-2xl bg-[var(--erander-white)] px-3.5 py-2.5 shadow-[0_16px_40px_-16px_rgba(11,61,46,0.35)] ring-1 ring-[var(--erander-border-soft)] sm:flex">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]">
          <CheckCircle2 size={15} aria-hidden="true" />
        </span>
        <span className="text-xs font-extrabold">Price agreed upfront</span>
      </motion.div>

      <motion.div animate={{ y: [0, 6, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay: 1 }}
        className="absolute -bottom-5 -right-3 z-10 hidden items-center gap-2.5 rounded-2xl bg-[var(--erander-brand)] px-3.5 py-2.5 shadow-[0_16px_40px_-16px_rgba(11,61,46,0.6)] sm:flex">
        <EranderIcon size={20} color="#FFFFFF" aria-hidden="true" />
        <span className="text-xs font-extrabold text-white">Consider it done</span>
      </motion.div>

      <div className="relative overflow-hidden rounded-[1.75rem] bg-[var(--erander-white)] shadow-[0_32px_80px_-28px_rgba(11,61,46,0.35)] ring-1 ring-[var(--erander-border-soft)]">
        <div className="flex items-center justify-between border-b border-[var(--erander-border-soft)] px-5 py-3.5">
          <div className="flex items-center gap-2" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--erander-border)]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--erander-border)]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--erander-action)]" />
          </div>
          <span className="rounded-full bg-[var(--erander-surface-muted)] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--erander-text-muted)]">
            Illustration
          </span>
        </div>

        <div className="p-6 sm:p-7">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[var(--erander-text-subtle)]">
            Your errand
          </p>
          <AnimatePresence mode="wait">
            <motion.h3 key={task}
              initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="mt-2 min-h-[56px] text-xl font-extrabold leading-snug tracking-tight">
              {task || "What do you need help with today?"}
            </motion.h3>
          </AnimatePresence>

          <div className="mt-5 space-y-3">
            {[
              [MapPin, "Pickup & destination shared on selection"],
              [ShieldCheck, "Scope, timing & price confirmed first"],
              [MessageCircle, "Updates kept together in one thread"],
            ].map(([Icon, text]) => (
              <div key={text} className="flex items-center gap-3 rounded-xl bg-[var(--erander-surface-muted)] px-4 py-3 text-[13px] font-semibold">
                <Icon size={16} aria-hidden="true" className="shrink-0 text-[var(--erander-success-dark)]" />
                {text}
              </div>
            ))}
          </div>

          <div className="mt-5 flex items-center justify-between rounded-2xl bg-[var(--erander-brand)] px-5 py-4">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[var(--erander-action)]">
                Next step
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-white">
                Review offers from Eranders
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--erander-action)] text-[#062b21]">
              <ArrowRight size={18} aria-hidden="true" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   PAGE
========================================================= */

export default function LandingPage() {
  useForcedTheme("light");
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeFaq, setActiveFaq] = useState(0);
  const [task, setTask] = useState(suggestions[0]);
  const [activeService, setActiveService] = useState(0);

  return (
    <div className="min-h-screen overflow-x-clip bg-[var(--erander-white)] text-[var(--erander-text)] selection:bg-[var(--erander-action-soft)]">
      {/* HEADER */}
      <header className="sticky top-0 z-50 px-4 pt-3 sm:px-6 lg:px-10">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between rounded-full bg-[var(--erander-white)]/85 px-5 shadow-[0_10px_36px_-16px_rgba(11,61,46,0.25)] ring-1 ring-[var(--erander-border-soft)] backdrop-blur-xl sm:px-6">
          <Logo />
          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {navigation.map((item) => (
              <a key={item.label} href={item.href}
                className="rounded-full px-3.5 py-2 text-[13px] font-bold text-[var(--erander-text-muted)] transition-colors hover:bg-[var(--erander-surface-muted)] hover:text-[var(--erander-text)]">
                {item.label}
              </a>
            ))}
          </nav>
          <div className="hidden items-center gap-2 lg:flex">
            <a href="/login" className="rounded-full px-4 py-2 text-sm font-extrabold transition-colors hover:text-[var(--erander-success-dark)]">
              Log in
            </a>
            <ActionButton href="/register" className="!min-h-[42px] !px-5 !py-2">
              Get started
            </ActionButton>
          </div>
          <button type="button" onClick={() => setMenuOpen((p) => !p)}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen} aria-controls="mobile-nav"
            className="flex h-10 w-10 items-center justify-center rounded-full ring-1 ring-[var(--erander-border)] lg:hidden">
            {menuOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
          </button>
        </div>

        <AnimatePresence>
          {menuOpen && (
            <motion.nav id="mobile-nav" aria-label="Mobile navigation"
              initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="mx-auto mt-2 max-w-[1280px] rounded-3xl bg-[var(--erander-white)] p-4 shadow-xl ring-1 ring-[var(--erander-border-soft)] lg:hidden">
              {navigation.map((item) => (
                <a key={item.label} href={item.href} onClick={() => setMenuOpen(false)}
                  className="block rounded-2xl px-4 py-3 text-sm font-bold hover:bg-[var(--erander-surface-muted)]">
                  {item.label}
                </a>
              ))}
              <div className="mt-3 flex gap-3 border-t border-[var(--erander-border-soft)] pt-4">
                <a href="/login" onClick={() => setMenuOpen(false)}
                  className="flex min-h-[48px] flex-1 items-center justify-center rounded-full text-sm font-extrabold ring-1 ring-[var(--erander-border)]">
                  Log in
                </a>
                <ActionButton href="/register" className="flex-1">Get started</ActionButton>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main>
        {/* ============ HERO (kept) ============ */}
        <section id="home" className="relative px-5 pb-24 pt-14 sm:px-8 lg:px-12 lg:pb-32 lg:pt-20">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(11,61,46,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(11,61,46,0.05)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(70%_60%_at_50%_0%,black,transparent)]" />
            <div className="absolute -top-40 left-1/2 h-[480px] w-[820px] -translate-x-1/2 rounded-full bg-[var(--erander-action)]/15 blur-[110px]" />
          </div>

          <div className="relative mx-auto grid max-w-[1280px] items-center gap-16 lg:grid-cols-[1.05fr_0.95fr]">
            <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>
              <Eyebrow>Make time for what matters</Eyebrow>
              <h1 className="mt-7 text-[2.9rem] font-extrabold leading-[1.0] tracking-[-0.045em] sm:text-6xl lg:text-[4.4rem]">
                Your day.
                <br />Your priorities.
                <br />
                <span className="bg-gradient-to-r from-[var(--erander-brand)] to-[var(--erander-action)] bg-clip-text text-transparent">
                  Our next move.
                </span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-7 text-[var(--erander-text-muted)] sm:text-lg sm:leading-8">
                Life doesn&apos;t slow down. From local deliveries to everyday
                tasks, ERANDER connects you with people who can help you get
                things done.
              </p>

              <form
                onSubmit={(e) => { e.preventDefault(); window.location.href = "/register"; }}
                className="mt-8 flex items-center gap-2 rounded-full bg-[var(--erander-white)] p-1.5 shadow-[0_20px_50px_-20px_rgba(11,61,46,0.35)] ring-1 ring-[var(--erander-border)] focus-within:ring-2 focus-within:ring-[var(--erander-action)]">
                <Search size={18} aria-hidden="true" className="ml-3 shrink-0 text-[var(--erander-success-dark)]" />
                <label htmlFor="hero-task" className="sr-only">Describe your errand</label>
                <input id="hero-task" value={task} onChange={(e) => setTask(e.target.value)}
                  placeholder="What do you need help with today?"
                  className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none placeholder:text-[var(--erander-text-subtle)]" />
                <button type="submit"
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-[var(--erander-brand)] px-5 text-sm font-extrabold text-white transition-colors hover:bg-[var(--erander-brand-hover)]">
                  Post an errand
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </form>

              <div className="mt-4 flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <button key={s} type="button" onClick={() => setTask(s)} aria-pressed={task === s}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                      task === s
                        ? "bg-[var(--erander-brand)] text-white"
                        : "bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)] hover:text-[var(--erander-text)]"
                    }`}>
                    {s}
                  </button>
                ))}
              </div>

              <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
                {[
                  [ShieldCheck, "Clear agreements"],
                  [MessageCircle, "Connected updates"],
                  [Handshake, "Better coordination"],
                ].map(([Icon, label]) => (
                  <span key={label} className="inline-flex items-center gap-2 text-[13px] font-extrabold">
                    <Icon size={16} aria-hidden="true" className="text-[var(--erander-success-dark)]" />
                    {label}
                  </span>
                ))}
                <a href="/how-it-works" className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-[var(--erander-success-dark)] hover:underline">
                  How it works <ArrowRight size={14} aria-hidden="true" />
                </a>
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.65, delay: 0.12 }}>
              <HeroPreview task={task} />
            </motion.div>
          </div>
        </section>

        {/* ============ SERVICES: index list, not cards ============ */}
        <section id="services" className="scroll-mt-28 px-5 py-20 sm:px-8 lg:px-12 lg:py-32">
          <div className="mx-auto max-w-[1280px]">
            <div className="grid gap-8 lg:grid-cols-[1fr_1fr] lg:items-end">
              <motion.div {...fadeUp} transition={{ duration: 0.45 }}>
                <Eyebrow>What we can help with</Eyebrow>
                <h2 className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-[-0.04em] sm:text-5xl lg:text-6xl">
                  Less running
                  <br />around. <span className="text-[var(--erander-text-subtle)]">More living.</span>
                </h2>
              </motion.div>
              <motion.p {...fadeUp} transition={{ duration: 0.45, delay: 0.08 }}
                className="max-w-md text-base leading-7 text-[var(--erander-text-muted)] lg:justify-self-end">
                Some things take minutes. Others take an entire afternoon.
                Find practical help for the errands that get in the way.
              </motion.p>
            </div>

            <div className="mt-16 border-t border-[var(--erander-border)]">
              {categories.map(({ icon: Icon, title, description }, i) => {
                const active = activeService === i;
                return (
                  <a key={title} href="/register"
                    onMouseEnter={() => setActiveService(i)}
                    onFocus={() => setActiveService(i)}
                    className="group grid grid-cols-[auto_1fr_auto] items-baseline gap-x-5 gap-y-2 border-b border-[var(--erander-border)] py-7 transition-colors sm:grid-cols-[64px_1fr_1.1fr_40px] sm:gap-x-8 sm:py-9">
                    <span className={`text-sm font-extrabold tabular-nums transition-colors ${
                      active ? "text-[var(--erander-success-dark)]" : "text-[var(--erander-text-subtle)]"
                    }`}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className={`flex items-center gap-3 text-2xl font-extrabold tracking-tight transition-all duration-300 sm:text-[2rem] ${
                      active ? "translate-x-2 text-[var(--erander-brand)]" : ""
                    }`}>
                      <Icon size={24} strokeWidth={1.8} aria-hidden="true"
                        className={`hidden shrink-0 transition-colors sm:block ${
                          active ? "text-[var(--erander-success-dark)]" : "text-[var(--erander-text-subtle)]"
                        }`} />
                      {title}
                    </span>
                    <span className={`col-span-2 col-start-2 max-w-md text-sm leading-6 transition-colors sm:col-span-1 sm:col-start-auto ${
                      active ? "text-[var(--erander-text)]" : "text-[var(--erander-text-muted)]"
                    }`}>
                      {description}
                    </span>
                    <ArrowUpRight size={22} aria-hidden="true"
                      className={`justify-self-end transition-all duration-300 ${
                        active
                          ? "-translate-y-1 translate-x-1 text-[var(--erander-success-dark)] opacity-100"
                          : "opacity-25"
                      }`} />
                  </a>
                );
              })}
            </div>
          </div>
        </section>

        {/* ============ HOW IT WORKS: dark, type and rules ============ */}
        <section id="how-it-works" className="scroll-mt-28 bg-[var(--erander-brand)] px-5 py-20 text-white sm:px-8 lg:px-12 lg:py-32">
          <div className="mx-auto max-w-[1280px]">
            <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
              <motion.div {...fadeUp} transition={{ duration: 0.45 }}>
                <Eyebrow light>A simpler process</Eyebrow>
                <h2 className="mt-6 max-w-2xl text-4xl font-extrabold leading-[1.05] tracking-[-0.04em] sm:text-5xl lg:text-6xl">
                  Four steps. One less
                  thing <span className="text-[var(--erander-action)]">to worry about.</span>
                </h2>
              </motion.div>
              <div className="flex items-center gap-6">
                <a href="/how-it-works" className="text-sm font-extrabold text-[var(--erander-action)] hover:underline">
                  Read the full guide
                </a>
                <ActionButton href="/register" variant="accent">Get started</ActionButton>
              </div>
            </div>

            <div className="mt-20 grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map(({ number, icon: Icon, title, description }, i) => (
                <motion.div key={number} {...fadeUp} transition={{ duration: 0.45, delay: i * 0.07 }}
                  className="border-t border-white/20 pt-7">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold tabular-nums text-[var(--erander-action)]">
                      {number}
                    </span>
                    <Icon size={20} strokeWidth={1.8} aria-hidden="true" className="text-white/50" />
                  </div>
                  <h3 className="mt-14 text-xl font-extrabold tracking-tight">{title}</h3>
                  <p className="mt-3 text-sm leading-6 text-white/60">{description}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ AUDIENCE: split screen, no toggle, no cards ============ */}
        <section id="earn" className="scroll-mt-28">
          <div className="grid lg:grid-cols-2">
            <div className="px-5 py-20 sm:px-8 lg:px-16 lg:py-32">
              <motion.div {...fadeUp} transition={{ duration: 0.45 }} className="mx-auto max-w-lg lg:ml-auto lg:mr-0">
                <Eyebrow>For customers</Eyebrow>
                <h2 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-[-0.04em] sm:text-5xl">
                  Your time is valuable.
                  <span className="block text-[var(--erander-text-subtle)]">Spend it well.</span>
                </h2>
                <p className="mt-5 text-base leading-7 text-[var(--erander-text-muted)]">
                  Get the help you need without having to do everything yourself.
                  Describe your task, compare offers, and choose the arrangement
                  that works for you.
                </p>
                <ul className="mt-10">
                  {["Describe tasks in your own words", "Compare offers before choosing", "Keep important details together"].map((item) => (
                    <li key={item} className="flex items-baseline gap-4 border-t border-[var(--erander-border)] py-4 text-[15px] font-bold last:border-b">
                      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 translate-y-[-2px] rounded-full bg-[var(--erander-action)]" />
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="mt-10">
                  <ActionButton href="/register">Post an errand</ActionButton>
                </div>
              </motion.div>
            </div>

            <div className="bg-[var(--erander-surface-muted)] px-5 py-20 sm:px-8 lg:px-16 lg:py-32">
              <motion.div {...fadeUp} transition={{ duration: 0.45, delay: 0.08 }} className="mx-auto max-w-lg lg:ml-0 lg:mr-auto">
                <Eyebrow>For Eranders</Eyebrow>
                <h2 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-[-0.04em] sm:text-5xl">
                  Put your time and
                  <span className="block text-[var(--erander-text-subtle)]">skills to work.</span>
                </h2>
                <p className="mt-5 text-base leading-7 text-[var(--erander-text-muted)]">
                  Find tasks that suit your availability, make offers that reflect
                  the work, and build a record of completed errands.
                </p>
                <ul className="mt-10">
                  {["Explore suitable requests", "Make offers with clear pricing", "Build a record of completed work"].map((item) => (
                    <li key={item} className="flex items-baseline gap-4 border-t border-[var(--erander-border)] py-4 text-[15px] font-bold last:border-b">
                      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 translate-y-[-2px] rounded-full bg-[var(--erander-action)]" />
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="mt-10">
                  <ActionButton href="/register" variant="accent">Become an Erander</ActionButton>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ============ TRUST: statement + ruled columns ============ */}
        <section id="trust" className="scroll-mt-28 px-5 py-20 sm:px-8 lg:px-12 lg:py-32">
          <div className="mx-auto max-w-[1280px]">
            <motion.div {...fadeUp} transition={{ duration: 0.45 }}>
              <Eyebrow>Built around clarity</Eyebrow>
              <h2 className="mt-8 max-w-4xl text-4xl font-extrabold leading-[1.12] tracking-[-0.035em] sm:text-5xl">
                Good work starts with clear expectations,{" "}
                <span className="text-[var(--erander-text-subtle)]">
                  so task details, communication and completion live in one
                  organised place.
                </span>
              </h2>
            </motion.div>

            <div className="mt-20 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
              {trustPillars.map(({ icon: Icon, title, description }, i) => (
                <motion.div key={title} {...fadeUp} transition={{ duration: 0.45, delay: i * 0.06 }}
                  className="border-t-2 border-[var(--erander-brand)] pt-6">
                  <Icon size={22} strokeWidth={1.8} aria-hidden="true" className="text-[var(--erander-success-dark)]" />
                  <h3 className="mt-5 text-base font-extrabold">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--erander-text-muted)]">{description}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ FAQ: plain ruled accordion ============ */}
        <section id="faqs" className="scroll-mt-28 px-5 py-20 sm:px-8 lg:px-12 lg:py-32">
          <div className="mx-auto grid max-w-[1280px] gap-12 lg:grid-cols-[0.7fr_1.3fr] lg:gap-24">
            <div className="lg:sticky lg:top-32 lg:self-start">
              <Eyebrow>FAQs</Eyebrow>
              <h2 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-[-0.04em] sm:text-5xl">
                Before you
                <br />get started.
              </h2>
              <a href="mailto:hello@erander.com"
                className="mt-8 inline-flex items-center gap-2 text-sm font-extrabold text-[var(--erander-success-dark)] hover:underline">
                Contact our team <ArrowRight size={15} aria-hidden="true" />
              </a>
            </div>

            <div className="border-t border-[var(--erander-border)]">
              {faqs.map((item, index) => {
                const isOpen = activeFaq === index;
                const panelId = `faq-panel-${index}`;
                return (
                  <div key={item.question} className="border-b border-[var(--erander-border)]">
                    <button type="button" onClick={() => setActiveFaq(isOpen ? -1 : index)}
                      aria-expanded={isOpen} aria-controls={panelId}
                      className="flex w-full items-baseline gap-5 py-6 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)]">
                      <span className={`text-sm font-extrabold tabular-nums ${isOpen ? "text-[var(--erander-success-dark)]" : "text-[var(--erander-text-subtle)]"}`}>
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className={`flex-1 text-lg font-extrabold tracking-tight transition-colors sm:text-xl ${
                        isOpen ? "text-[var(--erander-brand)]" : ""
                      }`}>
                        {item.question}
                      </span>
                      {isOpen
                        ? <Minus size={20} aria-hidden="true" className="shrink-0 translate-y-1 text-[var(--erander-success-dark)]" />
                        : <Plus size={20} aria-hidden="true" className="shrink-0 translate-y-1 text-[var(--erander-text-subtle)]" />}
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div id={panelId} role="region"
                          initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }}
                          className="overflow-hidden">
                          <p className="max-w-2xl pb-7 pl-10 text-[15px] leading-7 text-[var(--erander-text-muted)] sm:pl-12">
                            {item.answer}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ============ CTA: type only, full bleed ============ */}
        <section className="relative overflow-hidden bg-[var(--erander-brand)] px-5 py-24 text-white sm:px-8 lg:px-12 lg:py-36">
          <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-[var(--erander-action)]/20 blur-[110px]" />
          <EranderIcon aria-hidden="true" size={420} color="rgba(255,255,255,0.05)" dotColor="rgba(0,196,140,0.16)"
            className="pointer-events-none absolute -bottom-32 -right-16 hidden rotate-12 lg:block" />
          <div className="relative mx-auto max-w-[1280px]">
            <Eyebrow light>Make room for what matters</Eyebrow>
            <h2 className="mt-8 max-w-4xl text-5xl font-extrabold leading-[1.02] tracking-[-0.045em] sm:text-6xl lg:text-7xl">
              You have enough
              <br />on your plate.
              <span className="block text-[var(--erander-action)]">Let&apos;s get things done.</span>
            </h2>
            <div className="mt-12 flex flex-wrap items-center gap-6">
              <ActionButton href="/register" variant="accent">Join ERANDER</ActionButton>
              <a href="/login" className="text-sm font-extrabold text-white/70 transition-colors hover:text-white">
                Already have an account? Log in
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="px-5 pb-10 pt-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1280px]">
          <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
            <div>
              <Logo />
              <p className="mt-5 max-w-xs text-sm leading-6 text-[var(--erander-text-muted)]">
                A better way to handle everyday errands, connect with people,
                and make time for what matters.
              </p>
              <div className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[var(--erander-text-subtle)]">
                <Globe2 size={15} aria-hidden="true" className="text-[var(--erander-success-dark)]" />
                Built for everyday life
              </div>
            </div>
            {[
              { title: "Explore", links: [["How it works", "/how-it-works"], ["Services", "#services"], ["Become an Erander", "#earn"]] },
              { title: "Information", links: [["Frequently asked questions", "#faqs"], ["Safety & trust", "#trust"], ["Contact", "mailto:hello@erander.com"]] },
              { title: "Your account", links: [["Create an account", "/register"], ["Log in", "/login"]] },
            ].map((group) => (
              <div key={group.title}>
                <h3 className="text-xs font-extrabold uppercase tracking-[0.16em]">{group.title}</h3>
                <ul className="mt-5 space-y-3">
                  {group.links.map(([label, href]) => (
                    <li key={label}>
                      <a href={href} className="text-sm font-semibold text-[var(--erander-text-muted)] transition-colors hover:text-[var(--erander-success-dark)]">
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-16 flex flex-col gap-4 border-t border-[var(--erander-border)] pt-6 text-xs font-semibold text-[var(--erander-text-subtle)] sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} ERANDER. All rights reserved.</p>
            <div className="flex gap-6">
              <a href="/how-it-works" className="hover:text-[var(--erander-text)]">How it works</a>
              <a href="/privacy" className="hover:text-[var(--erander-text)]">Privacy</a>
              <a href="/terms" className="hover:text-[var(--erander-text)]">Terms</a>
            </div>
            <a href="#home" className="inline-flex items-center gap-1.5 font-extrabold text-[var(--erander-text)] hover:text-[var(--erander-success-dark)]">
              Back to top <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}