import { useState } from "react";
import { useForcedTheme } from "@/contexts/ThemeContext";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  Check,
  CheckCircle2,
  CircleHelp,
  ClipboardList,
  Clock3,
  Globe2,
  Handshake,
  MapPin,
  Menu,
  MessageCircle,
  Minus,
  Package,
  PackageCheck,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Truck,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";

/* =========================================================
   LOGO (Preserved SVG Paths)
========================================================= */

const LOGO_LETTERS_PATH =
  "M 1179,131 L1166,131 L1165,132 L1161,132 L1155,134 L1148,138 L1142,145 L1140,144 L1140,134 L1107,134 L1107,248 L1140,248 L1140,187 L1141,186 L1141,182 L1144,176 L1152,168 L1167,163 L1179,163 Z M 1018,133 L1006,138 L997,144 L987,155 L980,168 L978,174 L978,178 L977,179 L977,184 L976,185 L976,197 L977,198 L977,204 L978,205 L979,212 L981,215 L982,219 L990,231 L1000,240 L1013,247 L1023,249 L1024,250 L1030,250 L1031,251 L1050,250 L1051,249 L1061,247 L1077,238 L1084,231 L1089,224 L1093,214 L1061,210 L1060,212 L1051,220 L1049,220 L1046,222 L1042,222 L1041,223 L1034,223 L1033,222 L1029,222 L1023,220 L1017,216 L1011,209 L1009,202 L1010,201 L1096,201 L1096,181 L1095,180 L1095,176 L1093,172 L1093,169 L1087,157 L1080,148 L1073,142 L1063,136 L1061,136 L1055,133 L1047,132 L1046,131 L1027,131 L1026,132 Z M 1009,177 L1013,169 L1018,164 L1025,160 L1031,159 L1032,158 L1041,158 L1054,163 L1060,169 L1063,175 L1063,178 L1062,179 L1010,179 Z M 818,140 L814,137 L802,132 L798,132 L797,131 L779,131 L765,136 L755,144 L754,143 L754,134 L721,134 L721,248 L754,248 L754,181 L757,172 L765,164 L772,161 L783,161 L789,163 L795,168 L798,173 L800,179 L800,248 L832,248 L833,247 L833,173 L832,172 L832,164 L831,163 L830,157 L826,149 Z M 593,151 L586,162 L586,164 L584,167 L581,176 L581,180 L580,181 L580,200 L581,201 L581,205 L582,206 L583,213 L586,218 L587,222 L593,231 L601,239 L614,247 L620,249 L623,249 L624,250 L630,250 L631,251 L640,251 L641,250 L646,250 L647,249 L653,248 L661,244 L665,241 L669,236 L671,237 L671,248 L703,248 L703,237 L704,236 L703,235 L703,212 L704,211 L704,203 L703,202 L703,134 L671,134 L671,144 L669,145 L665,140 L655,134 L649,132 L645,132 L644,131 L627,131 L626,132 L619,133 L606,139 Z M 638,160 L650,161 L660,166 L668,175 L671,183 L671,188 L672,189 L671,198 L669,204 L665,210 L655,218 L649,220 L643,220 L642,221 L632,219 L623,214 L616,206 L613,199 L613,193 L612,192 L613,183 L615,177 L619,171 L627,164 Z M 579,131 L567,131 L566,132 L562,132 L556,134 L549,138 L543,144 L541,143 L541,134 L508,134 L508,248 L540,248 L541,247 L541,185 L544,177 L547,173 L554,167 L562,164 L579,163 Z M 410,136 L399,143 L389,153 L386,157 L378,175 L377,188 L376,189 L377,203 L378,204 L379,211 L384,222 L388,228 L399,239 L411,246 L420,249 L431,250 L432,251 L442,251 L443,250 L450,250 L451,249 L459,248 L470,243 L476,239 L487,228 L494,214 L462,210 L456,217 L449,221 L442,222 L441,223 L434,223 L433,222 L426,221 L419,217 L413,211 L410,206 L409,202 L410,201 L493,201 L494,200 L497,200 L497,185 L496,184 L496,178 L494,174 L493,168 L488,158 L483,151 L476,144 L469,139 L455,133 L447,132 L446,131 L427,131 L426,132 L422,132 Z M 410,175 L415,167 L421,162 L428,159 L441,158 L453,162 L461,170 L464,178 L463,179 L411,179 L410,178 Z M 965,92 L933,92 L933,107 L932,108 L932,112 L933,113 L933,138 L931,143 L925,138 L912,132 L908,132 L907,131 L890,131 L872,137 L860,146 L852,156 L847,166 L844,175 L844,180 L843,181 L843,202 L844,203 L844,207 L847,216 L855,230 L865,240 L877,247 L883,249 L886,249 L887,250 L902,251 L903,250 L909,250 L918,247 L925,243 L931,237 L933,238 L933,248 L965,248 Z M 896,161 L907,160 L908,161 L915,162 L921,165 L928,172 L933,182 L934,194 L933,195 L932,202 L929,208 L921,216 L912,220 L906,220 L903,221 L902,220 L897,220 L888,216 L879,207 L875,198 L875,184 L879,174 L885,167 Z";

const LOGO_MARK_PATH =
  "M 306,89 L299,84 L283,76 L271,72 L268,72 L267,71 L263,71 L257,69 L251,69 L250,68 L239,68 L238,67 L213,68 L212,69 L205,69 L204,70 L199,70 L198,71 L194,71 L193,72 L186,73 L182,75 L179,75 L170,78 L160,83 L158,83 L139,93 L124,103 L113,112 L97,128 L89,138 L81,150 L72,169 L69,178 L69,181 L68,182 L67,193 L66,194 L66,210 L67,211 L67,218 L68,219 L68,222 L69,223 L69,226 L71,232 L72,232 L73,227 L81,213 L100,193 L120,180 L135,173 L142,171 L145,163 L153,151 L166,138 L174,132 L189,124 L204,119 L208,119 L209,118 L218,118 L219,117 L232,118 L233,119 L241,120 L252,125 L258,129 L263,134 L265,138 L258,142 L256,142 L251,145 L249,145 L236,151 L220,156 L217,158 L201,163 L198,165 L187,168 L184,170 L171,174 L168,176 L156,180 L151,183 L149,183 L144,186 L142,186 L123,196 L110,205 L104,210 L95,220 L91,226 L86,238 L86,251 L87,252 L87,255 L95,269 L106,280 L110,282 L116,287 L127,293 L129,293 L139,298 L148,301 L155,302 L156,303 L160,303 L166,305 L172,305 L173,306 L182,306 L183,307 L209,307 L210,306 L218,306 L219,305 L225,305 L226,304 L235,303 L236,302 L247,300 L259,296 L262,294 L267,293 L284,285 L286,283 L298,277 L318,262 L334,246 L343,234 L352,218 L283,218 L275,230 L266,239 L255,247 L238,255 L235,255 L230,257 L226,257 L225,258 L217,258 L216,259 L196,257 L180,251 L168,243 L161,236 L154,225 L155,222 L165,217 L170,216 L173,214 L178,213 L189,208 L204,203 L207,203 L249,189 L252,187 L266,183 L269,181 L284,176 L289,173 L295,171 L309,162 L319,152 L325,142 L326,136 L327,135 L327,121 L326,120 L325,113 L321,105 Z M 254,31 L231,31 L230,32 L219,32 L218,33 L210,33 L209,34 L204,34 L203,35 L198,35 L197,36 L188,37 L187,38 L172,41 L165,44 L162,44 L147,49 L144,51 L139,52 L129,57 L127,57 L99,71 L75,86 L56,101 L30,128 L17,147 L7,168 L4,177 L3,184 L2,185 L2,190 L1,191 L1,198 L0,199 L0,215 L1,216 L1,222 L2,223 L2,227 L3,228 L5,238 L15,259 L30,278 L42,289 L64,304 L84,314 L86,314 L94,318 L109,323 L112,323 L120,326 L139,329 L140,330 L146,330 L147,331 L185,333 L186,332 L200,332 L201,331 L208,331 L209,330 L215,330 L216,329 L225,328 L226,327 L237,325 L241,323 L244,323 L247,321 L258,318 L285,305 L302,294 L312,286 L302,293 L280,304 L278,304 L275,306 L270,307 L267,309 L255,313 L252,313 L240,317 L236,317 L235,318 L231,318 L225,320 L219,320 L218,321 L209,321 L208,322 L173,322 L172,321 L165,321 L164,320 L153,319 L152,318 L137,315 L125,311 L122,309 L120,309 L97,297 L78,283 L65,270 L52,252 L46,240 L41,225 L41,221 L39,215 L39,207 L38,206 L38,193 L39,192 L40,177 L41,176 L42,169 L46,157 L55,138 L59,133 L64,124 L72,114 L95,91 L112,78 L126,69 L155,54 L157,54 L172,47 L190,41 L197,40 L201,38 L214,36 L215,35 L219,35 L220,34 L232,33 L233,32 L241,32 L242,31 Z";

const LOGO_DOT_PATH =
  "M 306,0 L296,4 L285,14 L280,25 L279,39 L284,52 L287,56 L295,63 L307,68 L320,68 L331,64 L342,54 L348,42 L348,26 L346,20 L342,13 L332,4 L322,0 Z";

function Logo({ light = false, mark = false, className = "" }) {
  const brandFill = light ? "#FFFFFF" : "var(--erander-brand, #0B1215)";
  const actionFill = light ? "#20CC88" : "var(--erander-action, #10B981)";

  return (
    <a
      href="#home"
      aria-label="ERANDER homepage"
      className="inline-flex shrink-0 items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 rounded-lg"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={mark ? "0 0 353 334" : "0 0 1180 334"}
        className={`w-auto object-contain ${className || "h-7 sm:h-8"}`}
        role="img"
        aria-label="ERANDER"
      >
        <title>ERANDER</title>
        {!mark && (
          <path d={LOGO_LETTERS_PATH} fill={brandFill} fillRule="evenodd" />
        )}
        <path d={LOGO_MARK_PATH} fill={brandFill} fillRule="evenodd" />
        <path d={LOGO_DOT_PATH} fill={actionFill} fillRule="evenodd" />
      </svg>
    </a>
  );
}

/* =========================================================
   CONTENT DATA
========================================================= */

const navigation = [
  { label: "Services", href: "#services" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Earn with us", href: "#earn" },
  { label: "Trust", href: "#trust" },
  { label: "FAQs", href: "#faqs" },
];

const categories = [
  {
    number: "01",
    icon: Truck,
    title: "Pickup & delivery",
    description:
      "From parcels and purchases to documents and everyday essentials moved across town.",
    featured: true,
    accent: "bg-[#0B1215] text-white",
    iconBg: "bg-emerald-500/20 text-emerald-400",
    muted: "text-white/65",
  },
  {
    number: "02",
    icon: Banknote,
    title: "Shopping assistance",
    description:
      "Need something sourced or purchased? Let someone handle the queue and the details.",
    featured: true,
    accent: "bg-emerald-50 text-[#0B1215] border border-emerald-200/80",
    iconBg: "bg-emerald-600 text-white",
    muted: "text-slate-600",
  },
  {
    number: "03",
    icon: Clock3,
    title: "Everyday errands",
    description:
      "Delegate the little tasks that keep taking time out of your day.",
    featured: false,
  },
  {
    number: "04",
    icon: PackageCheck,
    title: "Returns & drop-offs",
    description:
      "Get packages returned and important items delivered where they belong.",
    featured: false,
  },
  {
    number: "05",
    icon: MapPin,
    title: "Local assistance",
    description:
      "Find practical help from people who know your neighbourhood.",
    featured: false,
  },
  {
    number: "06",
    icon: Sparkles,
    title: "Something different",
    description:
      "Describe what you need. Find someone whose time and skills fit.",
    featured: false,
  },
];

const steps = [
  {
    number: "01",
    icon: ClipboardList,
    title: "Describe the task",
    description:
      "Tell us what needs doing, where it needs to happen, and when you need it done.",
  },
  {
    number: "02",
    icon: Users,
    title: "Compare your options",
    description:
      "Review offers from Eranders and choose the person who fits your needs.",
  },
  {
    number: "03",
    icon: Handshake,
    title: "Agree on the details",
    description:
      "Confirm the price, timing, and expectations before work begins.",
  },
  {
    number: "04",
    icon: CheckCircle2,
    title: "Consider it done",
    description:
      "Follow progress, confirm completion, and get on with your day.",
  },
];

const trustPillars = [
  {
    icon: ShieldCheck,
    title: "Clarity upfront",
    description:
      "Make the scope, timing, and agreed price clear before work starts.",
  },
  {
    icon: MessageCircle,
    title: "Connected communication",
    description:
      "Keep important messages and task updates connected to the errand.",
  },
  {
    icon: BadgeCheck,
    title: "Accountability",
    description:
      "Keep a record of what was agreed and how the task progresses.",
  },
  {
    icon: CircleHelp,
    title: "Room to resolve issues",
    description:
      "Establish clear ways to raise concerns when things don't go to plan.",
  },
];

const faqs = [
  {
    question: "What exactly is ERANDER?",
    answer:
      "ERANDER is an errands marketplace that connects people who need tasks completed with people willing to do them. Customers describe their needs, Eranders can submit offers, and both parties agree on the details before work begins.",
  },
  {
    question: "How much does it cost to use ERANDER?",
    answer:
      "The cost of an errand depends on the task and the agreement between the customer and the Erander. Applicable platform fees and payment terms should be clearly disclosed before a transaction is confirmed.",
  },
  {
    question: "How does ERANDER handle payments?",
    answer:
      "The platform is designed around clear agreements and accountable transactions. Specific payment-provider integrations, fund-handling arrangements, fees, and dispute procedures must be confirmed in the live product before they are advertised as available.",
  },
  {
    question: "Can I become an Erander?",
    answer:
      "Yes. The marketplace is designed to let people offer their time and skills, find suitable errands, submit offers, and earn by completing agreed tasks. Any onboarding and verification requirements will be communicated during registration.",
  },
  {
    question: "Where will ERANDER be available?",
    answer:
      "ERANDER is being developed with Nigeria as an initial market, with an architecture intended to support additional countries, languages, and currencies as the platform expands.",
  },
];

/* =========================================================
   UI PRIMITIVES
========================================================= */

function ActionButton({
  children,
  href = "/register",
  variant = "primary",
  className = "",
}) {
  const styles = {
    primary:
      "bg-[#0B1215] text-white hover:bg-emerald-600 focus-visible:ring-emerald-500",
    accent:
      "bg-[#20CC88] text-[#0B1215] hover:bg-[#35D07F] focus-visible:ring-emerald-400",
    outline:
      "border border-slate-300 bg-transparent text-[#0B1215] hover:border-[#0B1215] hover:bg-slate-100 focus-visible:ring-slate-400",
    light:
      "bg-white text-[#0B1215] hover:bg-emerald-50 focus-visible:ring-white",
  };

  return (
    <a
      href={href}
      className={`group inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl px-6 py-3 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${styles[variant]} ${className}`}
    >
      {children}
      <ArrowUpRight
        size={16}
        className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
      />
    </a>
  );
}

function SectionTag({ children, light = false }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] ${
        light
          ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
          : "border-slate-200 bg-white text-slate-600"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          light ? "bg-emerald-400" : "bg-emerald-600"
        }`}
      />
      {children}
    </span>
  );
}

/* =========================================================
   INTERACTIVE HERO PREVIEW
========================================================= */

function InteractiveHeroPreview() {
  const [tab, setTab] = useState("post");

  return (
    <div className="relative mx-auto w-full max-w-[520px]">
      {/* Soft ambient glow */}
      <div className="pointer-events-none absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-emerald-200/40 via-transparent to-slate-200/50 blur-2xl" />

      <div className="relative overflow-hidden rounded-[1.75rem] border border-slate-200/90 bg-white shadow-[0_24px_70px_-20px_rgba(11,18,21,0.14)]">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </div>

          <div
            role="tablist"
            aria-label="Marketplace preview mode"
            className="flex rounded-lg bg-slate-200/70 p-0.5 text-[11px] font-semibold"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "post"}
              onClick={() => setTab("post")}
              className={`rounded-md px-3 py-1 transition-all ${
                tab === "post"
                  ? "bg-white text-[#0B1215] shadow-sm"
                  : "text-slate-600 hover:text-[#0B1215]"
              }`}
            >
              Task view
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "flow"}
              onClick={() => setTab("flow")}
              className={`rounded-md px-3 py-1 transition-all ${
                tab === "flow"
                  ? "bg-white text-[#0B1215] shadow-sm"
                  : "text-slate-600 hover:text-[#0B1215]"
              }`}
            >
              Process
            </button>
          </div>
        </div>

        {/* Dynamic body */}
        <div className="p-6 sm:p-7">
          <AnimatePresence mode="wait">
            {tab === "post" ? (
              <motion.div
                key="post"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-[#FAF9F6] px-4 py-3 text-sm text-slate-500">
                  <Search size={16} className="shrink-0 text-emerald-600" />
                  <span className="truncate">
                    What do you need help with today?
                  </span>
                </div>

                <div className="mt-6 flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    Example errand
                  </p>
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Illustration
                  </span>
                </div>

                <div className="mt-3 rounded-2xl border border-slate-200 bg-[#FAF9F6] p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0B1215] text-emerald-400">
                        <Package size={20} />
                      </div>
                      <div>
                        <h3 className="text-base font-semibold text-[#0B1215]">
                          Pick up &amp; deliver a parcel
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Local delivery · Agreed upfront
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-200/80 pt-4 text-xs">
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <MapPin size={15} className="shrink-0 text-emerald-600" />
                      <span>Pickup &amp; destination shared on selection</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <ShieldCheck
                        size={15}
                        className="shrink-0 text-emerald-600"
                      />
                      <span>Scope, timing &amp; price confirmed first</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <MessageCircle
                        size={15}
                        className="shrink-0 text-emerald-600"
                      />
                      <span>Updates kept together in one thread</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between rounded-xl bg-[#0B1215] px-5 py-4 text-white">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-400">
                      Next step
                    </p>
                    <p className="mt-0.5 text-sm font-semibold">
                      Review offers from Eranders
                    </p>
                  </div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500 text-[#0B1215]">
                    <ArrowRight size={17} />
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="flow"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-3"
              >
                {steps.map((s) => {
                  const Icon = s.icon;
                  return (
                    <div
                      key={s.number}
                      className="flex items-start gap-4 rounded-xl border border-slate-200/80 bg-[#FAF9F6] p-4"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-700 shadow-sm ring-1 ring-slate-200/80">
                        <Icon size={17} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-semibold text-[#0B1215]">
                            {s.title}
                          </p>
                          <span className="text-[11px] font-bold text-slate-400">
                            {s.number}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {s.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer strip */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-6 py-3 text-[11px] font-medium text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-emerald-600" />
            Built around clear agreements
          </span>
          <span className="font-bold tracking-wider text-slate-400">
            ERANDER
          </span>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   LANDING PAGE
========================================================= */

export default function LandingPage() {
  useForcedTheme("light");
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeFaq, setActiveFaq] = useState(0);
  const [audience, setAudience] = useState("customers");

  return (
    <div className="min-h-screen overflow-x-clip bg-[#FAF9F6] font-sans text-[#0B1215] selection:bg-emerald-200 selection:text-[#0B1215]">
      {/* =====================================================
          FLOATING HEADER
      ===================================================== */}
      <header className="sticky top-0 z-50 px-4 pt-3 sm:px-6 lg:px-10">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between rounded-2xl border border-slate-200/80 bg-white/85 px-4 shadow-[0_8px_30px_-12px_rgba(11,18,21,0.08)] backdrop-blur-xl sm:px-6">
          <Logo />

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 lg:flex"
          >
            {navigation.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className="text-[13px] font-medium text-slate-600 transition-colors hover:text-[#0B1215]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-4 lg:flex">
            <a
              href="/login"
              className="px-2 py-2 text-sm font-semibold text-[#0B1215] transition-colors hover:text-emerald-700"
            >
              Log in
            </a>
            <ActionButton href="/register" className="!min-h-[42px] !px-5 !py-2">
              Get started
            </ActionButton>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={
              menuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-[#0B1215] transition-colors hover:bg-slate-50 lg:hidden"
          >
            {menuOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>

        <AnimatePresence>
          {menuOpen && (
            <motion.nav
              id="mobile-nav"
              aria-label="Mobile navigation"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="mx-auto mt-2 max-w-[1360px] overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xl lg:hidden"
            >
              <div className="flex flex-col">
                {navigation.map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="rounded-lg px-3 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-[#0B1215]"
                  >
                    {item.label}
                  </a>
                ))}
                <div className="mt-4 flex gap-3 border-t border-slate-100 pt-4">
                  <a
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-[46px] flex-1 items-center justify-center rounded-xl border border-slate-200 text-sm font-semibold text-[#0B1215]"
                  >
                    Log in
                  </a>
                  <ActionButton href="/register" className="flex-1">
                    Get started
                  </ActionButton>
                </div>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main>
        {/* ===================================================
            HERO
        =================================================== */}
        <section
          id="home"
          className="relative px-5 pb-16 pt-12 sm:px-8 sm:pt-16 lg:px-12 lg:pb-24 lg:pt-20"
        >
          <div className="mx-auto grid max-w-[1360px] items-center gap-14 lg:grid-cols-[1.08fr_0.92fr] lg:gap-16">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="max-w-2xl"
            >
              <SectionTag>Make time for what matters</SectionTag>

              <h1 className="mt-7 text-[2.95rem] font-semibold leading-[1.02] tracking-[-0.055em] text-[#0B1215] sm:text-6xl lg:text-[4.65rem]">
                Your day.
                <br />
                Your priorities.
                <br />
                <span className="text-emerald-600">Our next move.</span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
                Life doesn&apos;t slow down. From local deliveries to everyday
                tasks, ERANDER connects you with people who can help you get
                things done.
              </p>

              <div
                id="get-started"
                className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center"
              >
                <ActionButton href="/register" variant="primary">
                  Post an errand
                </ActionButton>
                <a
                  href="#how-it-works"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-[#0B1215] transition-colors hover:border-[#0B1215]"
                >
                  Discover how it works
                  <ArrowRight size={15} />
                </a>
              </div>

              <div className="mt-10 grid grid-cols-3 gap-4 border-t border-slate-200/90 pt-7">
                {[
                  { icon: ShieldCheck, label: "Clear agreements" },
                  { icon: MessageCircle, label: "Connected updates" },
                  { icon: Handshake, label: "Better coordination" },
                ].map(({ icon: Icon, label }) => (
                  <div key={label} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                      <Icon size={16} />
                    </span>
                    <span className="text-xs font-semibold text-[#0B1215] sm:text-[13px]">
                      {label}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.1 }}
            >
              <InteractiveHeroPreview />
            </motion.div>
          </div>

          {/* Value strip */}
          <div className="mx-auto mt-16 max-w-[1360px] rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8">
            <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
              {[
                ["01", "Save your time", "Focus on what matters."],
                ["02", "Find practical help", "For everyday needs."],
                ["03", "Agree with clarity", "Know the plan upfront."],
                ["04", "Create opportunity", "Put your skills to work."],
              ].map(([num, title, desc]) => (
                <div key={num} className="flex items-start gap-3">
                  <span className="mt-0.5 text-xs font-bold text-emerald-600">
                    {num}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#0B1215]">
                      {title}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ===================================================
            SERVICES (BENTO GRID)
        =================================================== */}
        <section
          id="services"
          className="scroll-mt-24 px-5 py-20 sm:px-8 lg:px-12 lg:py-28"
        >
          <div className="mx-auto max-w-[1360px]">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-2xl">
                <SectionTag>What we can help with</SectionTag>
                <h2 className="mt-5 text-3xl font-semibold leading-[1.1] tracking-[-0.045em] sm:text-4xl lg:text-5xl">
                  Less running around.
                  <br />
                  More living.
                </h2>
                <p className="mt-4 max-w-xl text-base leading-7 text-slate-600">
                  Some things take minutes. Others take an entire afternoon.
                  Find practical help for the errands that get in the way.
                </p>
              </div>
              <a
                href="/register"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B1215] transition-colors hover:text-emerald-700"
              >
                Find your next step
                <ArrowRight size={16} />
              </a>
            </div>

            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {categories.map((category, index) => {
                const Icon = category.icon;
                const isFeatured = category.featured;

                return (
                  <motion.a
                    key={category.number}
                    href="/register"
                    initial={{ opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.35, delay: index * 0.04 }}
                    className={`group flex flex-col justify-between rounded-2xl p-7 transition-all duration-200 hover:-translate-y-0.5 ${
                      isFeatured
                        ? `${category.accent} sm:col-span-2 lg:min-h-[260px]`
                        : "border border-slate-200/90 bg-white text-[#0B1215] hover:border-slate-300 hover:shadow-sm lg:min-h-[220px]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                          isFeatured
                            ? category.iconBg
                            : "bg-slate-100 text-emerald-700 group-hover:bg-[#0B1215] group-hover:text-emerald-400"
                        }`}
                      >
                        <Icon size={20} strokeWidth={1.75} />
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          isFeatured && category.number === "01"
                            ? "text-white/40"
                            : "text-slate-400"
                        }`}
                      >
                        {category.number}
                      </span>
                    </div>

                    <div className="mt-8">
                      <div className="flex items-end justify-between gap-4">
                        <h3 className="text-xl font-semibold tracking-tight">
                          {category.title}
                        </h3>
                        <ArrowUpRight
                          size={18}
                          className="shrink-0 opacity-60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100"
                        />
                      </div>
                      <p
                        className={`mt-2.5 max-w-md text-sm leading-6 ${
                          isFeatured ? category.muted : "text-slate-600"
                        }`}
                      >
                        {category.description}
                      </p>
                    </div>
                  </motion.a>
                );
              })}
            </div>
          </div>
        </section>

        {/* ===================================================
            HOW IT WORKS (STICKY SPLIT)
        =================================================== */}
        <section
          id="how-it-works"
          className="scroll-mt-24 bg-[#0B1215] px-5 py-20 text-white sm:px-8 lg:px-12 lg:py-28"
        >
          <div className="mx-auto grid max-w-[1360px] gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <SectionTag light>A simpler process</SectionTag>
              <h2 className="mt-5 text-3xl font-semibold leading-[1.1] tracking-[-0.045em] sm:text-4xl lg:text-5xl">
                Four steps.
                <br />
                One less thing
                <br />
                <span className="text-emerald-400">to worry about.</span>
              </h2>
              <p className="mt-5 max-w-md text-base leading-7 text-white/65">
                A straightforward process designed to help customers and
                Eranders understand what&apos;s expected at every stage.
              </p>
              <div className="mt-8">
                <ActionButton href="/register" variant="accent">
                  Get started
                </ActionButton>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {steps.map((step, index) => {
                const Icon = step.icon;
                return (
                  <motion.div
                    key={step.number}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.4, delay: index * 0.06 }}
                    className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.04] p-7 backdrop-blur-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                        <Icon size={20} strokeWidth={1.75} />
                      </span>
                      <span className="text-2xl font-semibold tracking-tight text-white/25">
                        {step.number}
                      </span>
                    </div>
                    <div className="mt-10">
                      <h3 className="text-lg font-semibold text-white">
                        {step.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-6 text-white/60">
                        {step.description}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ===================================================
            AUDIENCE SWITCHER (CUSTOMERS / ERANDERS)
        =================================================== */}
        <section
          id="earn"
          className="scroll-mt-24 px-5 py-20 sm:px-8 lg:px-12 lg:py-28"
        >
          <div className="mx-auto max-w-[1360px]">
            <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <SectionTag>One marketplace, two opportunities</SectionTag>
                <h2 className="mt-5 text-3xl font-semibold leading-[1.1] tracking-[-0.045em] sm:text-4xl lg:text-5xl">
                  Help when you need it.
                  <br />
                  Opportunity when you give it.
                </h2>
              </div>

              <div
                role="tablist"
                aria-label="Choose your role"
                className="inline-flex rounded-xl border border-slate-200 bg-white p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={audience === "customers"}
                  onClick={() => setAudience("customers")}
                  className={`rounded-lg px-5 py-2.5 text-sm font-semibold transition-all ${
                    audience === "customers"
                      ? "bg-[#0B1215] text-white"
                      : "text-slate-600 hover:text-[#0B1215]"
                  }`}
                >
                  For customers
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={audience === "eranders"}
                  onClick={() => setAudience("eranders")}
                  className={`rounded-lg px-5 py-2.5 text-sm font-semibold transition-all ${
                    audience === "eranders"
                      ? "bg-[#0B1215] text-white"
                      : "text-slate-600 hover:text-[#0B1215]"
                  }`}
                >
                  For Eranders
                </button>
              </div>
            </div>

            <div className="mt-10 overflow-hidden rounded-3xl border border-slate-200/90 bg-white">
              <AnimatePresence mode="wait">
                {audience === "customers" ? (
                  <motion.div
                    key="customers"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.22 }}
                    className="grid gap-10 p-8 sm:p-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:p-16"
                  >
                    <div>
                      <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                        <Zap size={22} />
                      </span>
                      <h3 className="mt-6 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
                        Your time is valuable. Spend it well.
                      </h3>
                      <p className="mt-4 max-w-lg text-base leading-7 text-slate-600">
                        Get the help you need without having to do everything
                        yourself. Describe your task, compare offers, and choose
                        the arrangement that works for you.
                      </p>
                      <div className="mt-8">
                        <ActionButton href="/register">
                          Post an errand
                        </ActionButton>
                      </div>
                    </div>

                    <div className="space-y-4 rounded-2xl bg-[#FAF9F6] p-6 sm:p-8">
                      {[
                        "Describe tasks in your own words",
                        "Compare offers before choosing",
                        "Keep important details together",
                      ].map((item) => (
                        <div
                          key={item}
                          className="flex items-center gap-3.5 rounded-xl border border-slate-200/80 bg-white p-4 text-sm font-medium text-[#0B1215]"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                            <Check size={14} strokeWidth={2.5} />
                          </span>
                          {item}
                        </div>
                      ))}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="eranders"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.22 }}
                    className="grid gap-10 bg-[#0B1215] p-8 text-white sm:p-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:p-16"
                  >
                    <div>
                      <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400">
                        <Wallet size={22} />
                      </span>
                      <h3 className="mt-6 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
                        Put your time and skills to work.
                      </h3>
                      <p className="mt-4 max-w-lg text-base leading-7 text-white/65">
                        Find tasks that suit your availability, make offers that
                        reflect the work, and build a record of completed
                        errands.
                      </p>
                      <div className="mt-8">
                        <ActionButton href="/register" variant="accent">
                          Become an Erander
                        </ActionButton>
                      </div>
                    </div>

                    <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.04] p-6 sm:p-8">
                      {[
                        "Explore suitable requests",
                        "Make offers with clear pricing",
                        "Build a record of completed work",
                      ].map((item) => (
                        <div
                          key={item}
                          className="flex items-center gap-3.5 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm font-medium text-white"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                            <Check size={14} strokeWidth={2.5} />
                          </span>
                          {item}
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </section>

        {/* ===================================================
            TRUST
        =================================================== */}
        <section
          id="trust"
          className="scroll-mt-24 border-y border-slate-200/80 bg-white px-5 py-20 sm:px-8 lg:px-12 lg:py-28"
        >
          <div className="mx-auto max-w-[1360px]">
            <div className="max-w-2xl">
              <SectionTag>Built around clarity</SectionTag>
              <h2 className="mt-5 text-3xl font-semibold leading-[1.1] tracking-[-0.045em] sm:text-4xl lg:text-5xl">
                Good work starts with clear expectations.
              </h2>
              <p className="mt-4 text-base leading-7 text-slate-600">
                ERANDER is being designed to bring task details, communication,
                and completion steps into a more organised experience.
              </p>
            </div>

            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {trustPillars.map(({ icon: Icon, title, description }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-slate-200/90 bg-[#FAF9F6] p-7"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm ring-1 ring-slate-200/80">
                    <Icon size={20} strokeWidth={1.75} />
                  </span>
                  <h3 className="mt-6 text-base font-semibold text-[#0B1215]">
                    {title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-6 text-slate-600">
                    {description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ===================================================
            FAQ
        =================================================== */}
        <section
          id="faqs"
          className="scroll-mt-24 px-5 py-20 sm:px-8 lg:px-12 lg:py-28"
        >
          <div className="mx-auto grid max-w-[1360px] gap-12 lg:grid-cols-[0.75fr_1.25fr] lg:gap-20">
            <div>
              <SectionTag>FAQs</SectionTag>
              <h2 className="mt-5 text-3xl font-semibold leading-[1.1] tracking-[-0.045em] sm:text-4xl">
                Before you get started.
              </h2>
              <p className="mt-4 text-base leading-7 text-slate-600">
                A few useful details about the marketplace, how it works, and
                the opportunities it offers.
              </p>
              <a
                href="mailto:hello@erander.com"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:underline"
              >
                Contact our team
                <ArrowRight size={15} />
              </a>
            </div>

            <div className="space-y-3">
              {faqs.map((item, index) => {
                const isOpen = activeFaq === index;
                const panelId = `faq-panel-${index}`;

                return (
                  <div
                    key={item.question}
                    className={`overflow-hidden rounded-2xl border transition-colors ${
                      isOpen
                        ? "border-slate-300 bg-white shadow-sm"
                        : "border-slate-200/90 bg-white/70 hover:border-slate-300"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveFaq(isOpen ? -1 : index)}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500"
                    >
                      <span className="text-base font-semibold text-[#0B1215]">
                        {item.question}
                      </span>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[#0B1215]">
                        {isOpen ? <Minus size={16} /> : <Plus size={16} />}
                      </span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          id={panelId}
                          role="region"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden"
                        >
                          <p className="px-6 pb-6 text-sm leading-7 text-slate-600 sm:text-[15px]">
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

        {/* ===================================================
            FINAL CTA
        =================================================== */}
        <section className="px-5 pb-20 sm:px-8 lg:px-12 lg:pb-24">
          <div className="relative mx-auto max-w-[1360px] overflow-hidden rounded-[2rem] bg-[#0B1215] px-7 py-14 text-white sm:px-14 sm:py-20">
            <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-emerald-500/20 blur-[90px]" />

            <div className="relative flex flex-col justify-between gap-10 lg:flex-row lg:items-end">
              <div className="max-w-2xl">
                <SectionTag light>Make room for what matters</SectionTag>
                <h2 className="mt-6 text-3xl font-semibold leading-[1.08] tracking-[-0.045em] sm:text-4xl lg:text-5xl">
                  You have enough on your plate.
                  <span className="block text-emerald-400">
                    Let&apos;s get things done.
                  </span>
                </h2>
                <p className="mt-5 max-w-lg text-base leading-7 text-white/65">
                  Find the help you need or put your skills to work. Start with
                  one errand and see what&apos;s possible.
                </p>
              </div>

              <div className="flex flex-col items-start gap-4 lg:items-end">
                <ActionButton href="/register" variant="accent">
                  Join ERANDER
                </ActionButton>
                <a
                  href="/login"
                  className="text-sm font-medium text-white/70 transition-colors hover:text-white"
                >
                  Already have an account? Log in
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* =====================================================
          FOOTER
      ===================================================== */}
      <footer className="border-t border-slate-200 bg-white px-5 pb-10 pt-14 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1360px]">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
            <div>
              <Logo />
              <p className="mt-5 max-w-xs text-sm leading-6 text-slate-600">
                A better way to handle everyday errands, connect with people,
                and make time for what matters.
              </p>
              <div className="mt-5 inline-flex items-center gap-2 text-xs font-medium text-slate-500">
                <Globe2 size={15} className="text-emerald-600" />
                Built for everyday life
              </div>
            </div>

            {[
              {
                title: "Explore",
                links: [
                  ["How it works", "#how-it-works"],
                  ["Services", "#services"],
                  ["Become an Erander", "#earn"],
                ],
              },
              {
                title: "Information",
                links: [
                  ["Frequently asked questions", "#faqs"],
                  ["Safety & trust", "#trust"],
                  ["Contact", "mailto:hello@erander.com"],
                ],
              },
              {
                title: "Your account",
                links: [
                  ["Create an account", "/register"],
                  ["Log in", "/login"],
                ],
              },
            ].map((group) => (
              <div key={group.title}>
                <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B1215]">
                  {group.title}
                </h3>
                <ul className="mt-4 space-y-3">
                  {group.links.map(([label, href]) => (
                    <li key={label}>
                      <a
                        href={href}
                        className="text-sm text-slate-600 transition-colors hover:text-emerald-700"
                      >
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-12 flex flex-col gap-4 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} ERANDER. All rights reserved.</p>
            <div className="flex gap-6">
              <a href="/privacy" className="hover:text-[#0B1215]">
                Privacy
              </a>
              <a href="/terms" className="hover:text-[#0B1215]">
                Terms
              </a>
            </div>
            <a
              href="#home"
              className="inline-flex items-center gap-1.5 font-semibold text-[#0B1215] hover:text-emerald-700"
            >
              Back to top
              <ArrowUpRight size={14} />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
