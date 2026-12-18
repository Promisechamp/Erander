import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Download, X } from "lucide-react";
import { toast } from "sonner";

import PrivateChatImage from "./PrivateChatImage";
import { downloadAttachment, formatShortDate, formatTime } from "./chatUtils";
import "./chat.css";

/**
 * Full-screen viewer for private chat images.
 * items: [{ id, src, alt, filename, createdAt, senderName }]
 */
export default function ImageLightbox({ items, index, onClose, onIndexChange }) {
  const open = index !== null && index >= 0 && index < items.length;
  const item = open ? items[index] : null;
  const hasPrev = open && index > 0;
  const hasNext = open && index < items.length - 1;

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft" && hasPrev) onIndexChange(index - 1);
      if (event.key === "ArrowRight" && hasNext) onIndexChange(index + 1);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, index, hasPrev, hasNext, onClose, onIndexChange]);

  const handleDownload = async () => {
    try {
      await downloadAttachment(item.src, item.filename);
    } catch {
      toast.error("Unable to download this image.");
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && item ? (
        <motion.div
          key="lightbox"
          className="chat-lightbox fixed inset-0 z-[200] flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="Image viewer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6" onClick={(event) => event.stopPropagation()}>
            <div className="min-w-0 text-content-inverse">
              <p className="truncate text-sm font-extrabold">{item.senderName}</p>
              <p className="chat-lightbox-meta truncate text-xs">
                {formatShortDate(item.createdAt)} · {formatTime(item.createdAt)}
                {items.length > 1 ? ` · ${index + 1} of ${items.length}` : ""}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button type="button" onClick={handleDownload} className="chat-lightbox-btn" aria-label="Download image" title="Download">
                <Download size={18} aria-hidden="true" />
              </button>
              <button type="button" onClick={onClose} className="chat-lightbox-btn" aria-label="Close viewer" title="Close">
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-6 sm:px-16">
            {hasPrev ? (
              <button
                type="button"
                onClick={(event) => { event.stopPropagation(); onIndexChange(index - 1); }}
                className="chat-lightbox-btn absolute left-3 top-1/2 -translate-y-1/2 sm:left-5"
                aria-label="Previous image"
              >
                <ChevronLeft size={20} aria-hidden="true" />
              </button>
            ) : null}

            <motion.div
              key={item.id}
              className="flex max-h-full max-w-full items-center justify-center"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.18 }}
              onClick={(event) => event.stopPropagation()}
            >
              <PrivateChatImage
                src={item.src}
                alt={item.alt}
                tone="dark"
                lazy={false}
                className="max-h-[78vh] max-w-full rounded-2xl object-contain"
              />
            </motion.div>

            {hasNext ? (
              <button
                type="button"
                onClick={(event) => { event.stopPropagation(); onIndexChange(index + 1); }}
                className="chat-lightbox-btn absolute right-3 top-1/2 -translate-y-1/2 sm:right-5"
                aria-label="Next image"
              >
                <ChevronRight size={20} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
