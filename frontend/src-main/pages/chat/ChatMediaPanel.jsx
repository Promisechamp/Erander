import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Copy, ExternalLink, Images, Link2, Loader2, RefreshCw, Search, X } from "lucide-react";
import { toast } from "sonner";
import { useLocation } from "react-router-dom";

import ImageLightbox from "./ImageLightbox";
import PrivateChatImage from "./PrivateChatImage";
import {
  buildLinkItems, buildMediaItems, cn, fetchAllChatMessages,
  formatShortDate, groupByMonth,
} from "./chatUtils";
import "./chat.css";

const TABS = [
  { id: "media", label: "Media" },
  { id: "links", label: "Links" },
];

/**
 * In-chat "Media & links" view. Slides over the thread (inside the same
 * page or modal) — no navigation, the conversation state stays intact.
 */
export default function ChatMediaPanel({
  open, chatId, chat, userId, onClose,
  // Optional overrides so other conversation sources (e.g. the business team
  // discussion) can reuse this exact panel:
  fetchMessages,   // async ({ onProgress }) => Message[]  (defaults to the errand chat loader)
  urlFor,          // (attachmentId) => url                 (defaults to the errand chat attachment URL)
  subtitle,        // header subtitle override
  inline = false,  // true when the panel sits in a card/modal that already has its own close button
}) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("media");
  const [query, setQuery] = useState("");
  const [lightboxId, setLightboxId] = useState(null);

  const { pathname } = useLocation();
  const isPageMode = inline || (pathname?.includes("/chat/") || pathname?.includes("/messages/"));

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setProgress(0);
    try {
      if (typeof fetchMessages === "function") {
        setMessages(await fetchMessages({ onProgress: setProgress }));
      } else {
        const result = await fetchAllChatMessages(chatId, { onProgress: setProgress });
        setMessages(result.messages);
      }
    } catch (loadError) {
      setError(loadError?.message || "Unable to load shared media.");
    } finally {
      setLoading(false);
    }
  }, [chatId, fetchMessages]);

  // Fetch the full history each time the panel opens (fresh, includes older pages).
  useEffect(() => {
    if (!open) return undefined;
    setTab("media");
    setQuery("");
    load();
    return undefined;
  }, [open, load]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape" && lightboxId === null) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, lightboxId, onClose]);

  const otherName = chat?.other_display_name;
  const allMedia = useMemo(
    () => buildMediaItems(messages, { userId, otherName, urlFor }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [messages, userId, otherName, urlFor]
  );
  const allLinks = useMemo(() => buildLinkItems(messages, { userId, otherName }), [messages, userId, otherName]);

  const needle = query.trim().toLowerCase();
  const media = useMemo(
    () => (needle ? allMedia.filter((i) => `${i.filename} ${i.senderName}`.toLowerCase().includes(needle)) : allMedia),
    [allMedia, needle]
  );
  const links = useMemo(
    () => (needle ? allLinks.filter((i) => `${i.display} ${i.domain} ${i.senderName}`.toLowerCase().includes(needle)) : allLinks),
    [allLinks, needle]
  );
  const mediaGroups = useMemo(() => groupByMonth(media), [media]);
  const linkGroups = useMemo(() => groupByMonth(links), [links]);
  const counts = { media: allMedia.length, links: allLinks.length };
  const lightboxIndex = lightboxId ? media.findIndex((i) => i.id === lightboxId) : -1;

  const copyLink = async (href) => {
    try {
      await navigator.clipboard.writeText(href);
      toast.success("Link copied.");
    } catch {
      toast.error("Unable to copy this link.");
    }
  };

  const activeEmpty = tab === "media" ? allMedia.length === 0 : allLinks.length === 0;
  const noResults = !activeEmpty && (tab === "media" ? media.length : links.length) === 0;

  return (
    <>
      <AnimatePresence>
        {open ? (
          <motion.div
            key="media-panel"
            className="absolute inset-0 z-30 flex min-h-0 flex-col bg-surface-white"
            role="dialog"
            aria-label="Media and links"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Header */}
            <header className="chat-header flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back to conversation"
                  className={cn(
                    "rounded-lg bg-surface chat-icon-btn",
                    !isPageMode && "fixed z-[9999] top-11 right-20"
                  )}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                </button>
                <div className="min-w-0">
                  <p className="chat-text truncate text-sm font-extrabold">Media &amp; links</p>
                  <p className="chat-text-muted truncate text-xs">{subtitle ?? `${otherName} · ${chat?.errand_title}`}</p>
                </div>
              </div>
            </header>

            {/* Toolbar */}
            <div className="shrink-0 space-y-3 px-4 pb-3 pt-4 sm:px-5" style={{ borderBottom: "1px solid var(--erander-border-soft)" }}>
              <div className="flex gap-2" role="tablist" aria-label="Shared items">
                {TABS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === item.id}
                    onClick={() => setTab(item.id)}
                    className={cn("filter-pill", tab === item.id ? "filter-pill-active" : "filter-pill-inactive")}
                  >
                    {item.label} <span className="opacity-70">· {counts[item.id]}</span>
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search size={16} className="chat-text-subtle absolute left-4 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={tab === "media" ? "Search by sender or file name" : "Search links or senders"}
                  aria-label="Search shared items"
                  className="input-pill"
                />
                {query ? (
                  <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="chat-text-subtle absolute right-4 top-1/2 -translate-y-1/2">
                    <X size={15} aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>

            {/* Content */}
            <div className="chat-canvas min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-5">
              {error ? (
                <div className="chat-error flex flex-col items-center gap-3 p-8 text-center" role="alert">
                  <p className="text-sm font-extrabold">We couldn't load shared media</p>
                  <p className="max-w-sm text-sm leading-6">{error}</p>
                  <button type="button" onClick={load} className="btn-secondary">
                    <RefreshCw size={15} aria-hidden="true" /> Try again
                  </button>
                </div>
              ) : loading ? (
                <div role="status" className="space-y-4">
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" aria-hidden="true">
                    {Array.from({ length: 12 }).map((_, i) => (
                      <div key={i} className="chat-skeleton aspect-square animate-pulse rounded-[var(--radius-block)]" />
                    ))}
                  </div>
                  <p className="chat-text-muted flex items-center justify-center gap-2 text-xs font-semibold">
                    <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                    Loading history{progress ? ` · ${progress} messages` : "…"}
                  </p>
                </div>
              ) : activeEmpty ? (
                <div className="px-6 py-14 text-center">
                  <span className="chat-icon-tile mx-auto h-14 w-14 rounded-2xl">
                    {tab === "media" ? <Images size={24} aria-hidden="true" /> : <Link2 size={24} aria-hidden="true" />}
                  </span>
                  <h3 className="section-title mt-4">{tab === "media" ? "No photos yet" : "No links yet"}</h3>
                  <p className="chat-text-muted mx-auto mt-1 max-w-xs text-sm leading-6">
                    {tab === "media" ? "Photos sent in this conversation will appear here." : "Links shared in this conversation will appear here."}
                  </p>
                </div>
              ) : noResults ? (
                <div className="px-6 py-14 text-center">
                  <h3 className="section-title">No matches</h3>
                  <p className="chat-text-muted mt-1 text-sm">Try a different search.</p>
                </div>
              ) : tab === "media" ? (
                <div className="space-y-6">
                  {mediaGroups.map((group) => (
                    <div key={group.key}>
                      <p className="chat-month-label mb-3">{group.label}</p>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {group.items.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setLightboxId(item.id)}
                            className="chat-media-tile"
                            aria-label={`Open image from ${item.senderName}, ${formatShortDate(item.createdAt)}`}
                          >
                            <PrivateChatImage src={item.src} alt={item.alt} className="h-full w-full object-cover" />
                            <span className="chat-media-overlay">
                              <span className="block truncate text-xs font-bold">{item.senderName}</span>
                              <span className="block text-[10px] opacity-80">{formatShortDate(item.createdAt)}</span>
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-6">
                  {linkGroups.map((group) => (
                    <div key={group.key}>
                      <p className="chat-month-label mb-3">{group.label}</p>
                      <div className="space-y-3">
                        {group.items.map((item) => (
                          <article key={item.id} className="erander-card flex items-center gap-3 p-3.5">
                            <span className="chat-icon-tile h-10 w-10 shrink-0 rounded-2xl">
                              <Link2 size={17} aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <a href={item.href} target="_blank" rel="noreferrer noopener" className="chat-link-title block truncate text-sm font-extrabold">
                                {item.domain}
                              </a>
                              <p className="chat-text-muted mt-0.5 truncate text-xs">{item.display}</p>
                              <p className="chat-text-subtle mt-1 text-[11px] font-semibold">
                                {item.senderName} · {formatShortDate(item.createdAt)}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button type="button" onClick={() => copyLink(item.href)} className="chat-icon-btn" aria-label="Copy link" title="Copy link">
                                <Copy size={14} aria-hidden="true" />
                              </button>
                              <a href={item.href} target="_blank" rel="noreferrer noopener" className="chat-icon-btn" aria-label="Open link" title="Open link">
                                <ExternalLink size={14} aria-hidden="true" />
                              </a>
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <ImageLightbox
        items={media}
        index={open && lightboxIndex >= 0 ? lightboxIndex : null}
        onClose={() => setLightboxId(null)}
        onIndexChange={(next) => setLightboxId(media[next]?.id ?? null)}
      />
    </>
  );
}