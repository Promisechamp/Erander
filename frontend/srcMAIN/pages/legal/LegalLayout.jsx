import { Fragment } from "react";
import { Link } from "react-router-dom";
import BackButton from "@/components/BackButton";
import { useForcedTheme } from "@/contexts/ThemeContext";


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
        className={`w-auto object-contain ${className || "h-5 sm:h-8"}`}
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


/**
 * Shared shell for the Terms and Privacy pages.
 * A document is { title, updated, intro, sections: [{ id, title, blocks }] }.
 * A block is a paragraph (string), { list: [...] } or { note: "..." }.
 */

export const LEGAL = {
  company: "ERANDER INC",
  address: "support@erander.com",
  supportEmail: "hello@erander.com",
  privacyEmail: "privacy@erander.com",
  updated: "18 December 2026",
};

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20CC88] focus-visible:ring-offset-2";

function Block({ block }) {
  if (typeof block === "string") {
    return <p className="mt-4 text-[15px] leading-7 text-slate-700">{block}</p>;
  }

  if (block.list) {
    return (
      <ul className="mt-4 space-y-2.5 pl-1 text-[15px] leading-7 text-slate-700">
        {block.list.map((item) => (
          <li key={item} className="flex gap-3">
            <span aria-hidden="true" className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-700" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    );
  }

  if (block.note) {
    return (
      <p className="mt-4 rounded-2xl border border-[#14213D]/10 bg-[#EEF2ED] p-4 text-sm leading-6 text-slate-700">
        {block.note}
      </p>
    );
  }

  return null;
}

export default function LegalLayout({ doc, other }) {
  // Public documents are designed in fixed light colours, like the landing page.
  useForcedTheme("light");

  return (
    <div className="min-h-screen bg-[#FAFAF7] font-sans text-[#14213D] antialiased">
      <header className="sticky top-0 z-40 border-b border-[#14213D]/10 bg-[#FAFAF7]/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1100px] items-center justify-between px-5 sm:px-8">
          <Link to="/" aria-label="ERANDER home" className={`rounded text-lg font-extrabold tracking-[0.08em] ${focusRing}`}>
            <Logo/>
          </Link>
          <BackButton />
        </div>
      </header>

      <main className="mx-auto max-w-[1100px] px-5 pb-24 pt-12 sm:px-8 sm:pt-16">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-800">Legal</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">{doc.title}</h1>
        <p className="mt-4 text-sm text-slate-500">Last updated {LEGAL.updated}</p>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">{doc.intro}</p>

        <div className="mt-12 grid gap-10 lg:grid-cols-[250px_1fr] lg:gap-16">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <details className="rounded-2xl border border-[#14213D]/10 bg-white p-4 lg:border-0 lg:bg-transparent lg:p-0" open>
              <summary className="cursor-pointer text-sm font-semibold lg:hidden">Contents</summary>
              <nav aria-label="Contents" className="mt-3 lg:mt-0">
                <p className="mb-3 hidden text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 lg:block">Contents</p>
                <ol className="space-y-1.5 text-sm">
                  {doc.sections.map((section, index) => (
                    <li key={section.id}>
                      <a href={`#${section.id}`} className={`block rounded py-1 text-slate-600 hover:text-[#14213D] ${focusRing}`}>
                        <span className="mr-2 tabular-nums text-slate-400">{index + 1}.</span>
                        {section.title}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            </details>
          </aside>

          <article className="min-w-0">
            {doc.sections.map((section, index) => (
              <section key={section.id} id={section.id} className="scroll-mt-24 border-t border-[#14213D]/10 py-9 first:border-t-0 first:pt-0">
                <h2 className="text-2xl font-semibold tracking-[-0.02em]">
                  <span className="mr-3 tabular-nums text-slate-400">{index + 1}.</span>
                  {section.title}
                </h2>
                {section.blocks.map((block, i) => (
                  <Fragment key={i}>
                    <Block block={block} />
                  </Fragment>
                ))}
              </section>
            ))}

            <p className="mt-6 border-t border-[#14213D]/10 pt-8 text-sm text-slate-600">
              See also our{" "}
              <Link to={other.to} className={`rounded font-semibold text-[#14213D] underline underline-offset-4 ${focusRing}`}>
                {other.label}
              </Link>
              .
            </p>
          </article>
        </div>
      </main>
    </div>
  );
}
