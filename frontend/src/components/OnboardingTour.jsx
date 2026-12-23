import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Compass,
  MapPin,
  Play,
  Search,
  X,
} from "lucide-react";
import Modal from "@/components/Modal";
import { GUIDES, audienceFor } from "@/components/guideContent";

const key = (audience) => `erander_tour_seen_${audience}`;
const wasSeen = (audience) => { try { return localStorage.getItem(key(audience)) === "1"; } catch { return false; } };

function Tour({ audience }) {
  const steps = GUIDES[audience].filter((item) => item.tour);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(() => !wasSeen(audience));
  const step = steps[index];

  function close() {
    setOpen(false);
    try { localStorage.setItem(key(audience), "1"); } catch { /* storage unavailable */ }
  }

  return (
    <Modal isOpen={open} onClose={close} title={step.title} subtitle={`Step ${index + 1} of ${steps.length}`} size="md">
      <div className="space-y-4 text-sm text-content">
        <p>{step.text}</p>
        <p className="text-content-muted"><strong>Where:</strong> {step.where}</p>
        <div className="flex justify-between gap-3">
          <button type="button" onClick={index ? () => setIndex(index - 1) : close} className="font-bold underline">{index ? "Back" : "Skip tour"}</button>
          <button type="button" onClick={index < steps.length - 1 ? () => setIndex(index + 1) : close} className="rounded-xl bg-teal-800 px-5 py-2.5 font-extrabold text-white">{index < steps.length - 1 ? "Next" : "Finish"}</button>
        </div>
      </div>
    </Modal>
  );
}

/** Shows once per audience, the first time someone reaches their dashboard. */
export default function OnboardingTour() {
  const { pathname } = useLocation();
  const audience = audienceFor(pathname);
  return audience ? <Tour key={audience} audience={audience} /> : null;
}

/** Searchable reference for the settings pages, with a tour replay. */


export function HelpGuide({ audience }) {
  const [query, setQuery] = useState("");
  const [replay, setReplay] = useState(0);
  const guides = GUIDES[audience] || [];
  const normalizedQuery = query.trim().toLowerCase();

  const matches = guides.filter((item) =>
    `${item.title} ${item.text} ${item.where || ""}`
      .toLowerCase()
      .includes(normalizedQuery)
  );

  function restart() {
    try {
      localStorage.removeItem(key(audience));
    } catch {
      /* storage unavailable */
    }
    setReplay((n) => n + 1);
  }

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-surface-white p-5 text-content shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-pale text-brand">
            <BookOpen size={17} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-extrabold">Guide and tour</h2>
            <p className="text-xs text-content-muted">
              Searchable walkthroughs and quick navigation.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={restart}
          className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface-white px-3.5 py-2 text-xs font-extrabold text-content transition hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <Play size={13} aria-hidden="true" />
          Replay tour
        </button>
      </div>

      <div className="relative">
        <Search
          size={16}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-content-subtle"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search the guide"
          placeholder="How do I…?"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-xl border border-line bg-surface-white py-2.5 pl-10 pr-9 text-sm text-content outline-none transition placeholder:text-content-subtle focus:border-brand focus:ring-2 focus:ring-brand/15"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-content-subtle transition hover:bg-surface-muted hover:text-content"
          >
            <X size={14} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {matches.length ? (
        <div className="space-y-2.5">
          {matches.map((item) => (
            <details
              key={item.title}
              className="group rounded-xl border border-line bg-surface-muted/40 transition open:border-brand/30 open:bg-surface-white"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-bold text-content marker:content-none">
                <span className="min-w-0 truncate">{item.title}</span>
                <ChevronDown
                  size={15}
                  className="shrink-0 text-content-muted transition-transform duration-200 group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="space-y-3 border-t border-line px-4 py-3.5 text-sm">
                <p className="leading-6 text-content-muted">{item.text}</p>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {item.where ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-content-subtle">
                      <MapPin size={13} aria-hidden="true" />
                      {item.where}
                    </span>
                  ) : (
                    <span />
                  )}
                  <Link
                    to={item.to}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-pale px-3 py-1.5 text-xs font-extrabold text-brand transition hover:brightness-95"
                  >
                    Take me there
                    <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </details>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-line bg-surface-muted/40 p-7 text-center">
          <Compass
            size={20}
            className="mx-auto mb-2 text-content-subtle"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-content-muted">
            No match. Try another word.
          </p>
        </div>
      )}

      {replay ? <Tour key={replay} audience={audience} /> : null}
    </section>
  );
}
