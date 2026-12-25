import { Fragment } from "react";
import { Link } from "react-router-dom";
import BackButton from "@/components/BackButton";
import { useForcedTheme } from "@/contexts/ThemeContext";
import { EranderLogoHorizontal } from "/public/icons/EranderIcon";

/* =========================================================
   LOGO
========================================================= */

function Logo({ light = false, className = "" }) {
  const brandFill = light ? "#FFFFFF" : "var(--erander-brand, #0B1215)";
  const actionFill = light ? "#20CC88" : "var(--erander-action, #10B981)";

  return (
    <a
      href="/"
      aria-label="ERANDER homepage"
      className="inline-flex shrink-0 items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 rounded-lg"
    >
      <EranderLogoHorizontal
        size={28}
        color={brandFill}
        dotColor={actionFill}
        title="ERANDER"
        className={`w-auto object-contain ${className || "h-5 sm:h-8"}`}
      />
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
          <Logo />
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