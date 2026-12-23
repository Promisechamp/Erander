import { createBusinessDirectEranderAssignment } from "@/services/business/businessErrandsApi";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ProfileLink from "@/components/ProfileLink";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle, ArrowLeft, Ban, Check, ImagePlus, Images, Loader2,
  Maximize2, MessageCircle, MoreHorizontal, RefreshCw, Reply, RotateCcw,
  Send, ShieldAlert, X, ClipboardList, UserCheck,
} from "lucide-react";
import { toast } from "sonner";

import CreateSupportTicket from "@/pages/support/CreateSupportTicket";
import Modal from "@/components/Modal";
import ChatMediaPanel from "./ChatMediaPanel";
import ImageLightbox from "./ImageLightbox";
import LinkifiedText from "./LinkifiedText";
import PrivateChatImage from "./PrivateChatImage";
import { useWorkspace } from "@/workspaces/WorkspaceContext";
import { createDirectEranderAssignment } from "@/services/offers/offersApi";
import { useNavigate } from "react-router-dom";
import {
  acceptChatDisclosure,
  closeChat,
  getChatDetails,
  reopenChat,
  sendChatMessage,
} from "@/services/chat/chatApi";
import {
  attachmentUrl, buildMediaItems, cn, formatDay, formatTime,
} from "./chatUtils";
import "./chat.css";

const EASE = [0.22, 1, 0.36, 1];

/* -------------------------------------------------------------------------- */
/*                                   HELPERS                                  */
/* -------------------------------------------------------------------------- */

function groupByDay(messages) {
  const groups = [];
  for (const message of messages) {
    const day = new Date(message.created_at).toDateString();
    const last = groups[groups.length - 1];
    if (!last || last.day !== day) groups.push({ day, label: formatDay(message.created_at), messages: [message] });
    else last.messages.push(message);
  }
  return groups;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("We couldn't read that image."));
    reader.readAsDataURL(file);
  });
}

/* -------------------------------------------------------------------------- */
/*                              SKELETON PIECES                               */
/* -------------------------------------------------------------------------- */

function SkeletonBlock({ className = "", rounded = "rounded-lg", style }) {
  const reduce = useReducedMotion();
  return (
    <div className={cn("chat-skeleton relative overflow-hidden", rounded, className)} style={style} aria-hidden="true">
      {!reduce && (
        <motion.div
          className="absolute inset-0"
          style={{ background: "linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--erander-text-inverse) 75%, transparent) 50%, transparent 100%)" }}
          initial={{ x: "-100%" }}
          animate={{ x: "100%" }}
          transition={{ duration: 1.7, repeat: Infinity, ease: "easeInOut" }}
        />
      )}
    </div>
  );
}

function ChatSkeleton({ className }) {
  return (
    <div className={cn("flex min-h-0 flex-col", className)} role="status" aria-label="Loading conversation">
      <span className="sr-only">Loading conversation…</span>

      <div className="chat-header flex shrink-0 items-center justify-between gap-3 px-3 py-3 sm:px-5" aria-hidden="true">
        <div className="flex min-w-0 items-center gap-3">
          <SkeletonBlock className="h-10 w-10 shrink-0" rounded="rounded-full" />
          <div className="min-w-0 space-y-1.5">
            <SkeletonBlock className="h-4 w-32" />
            <SkeletonBlock className="h-3 w-44" />
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <SkeletonBlock className="h-9 w-9" rounded="rounded-full" />
          <SkeletonBlock className="h-9 w-9" rounded="rounded-full" />
        </div>
      </div>

      <div className="chat-canvas min-h-0 flex-1 space-y-4 px-3 py-5 sm:px-6" aria-hidden="true">
        <div className="flex justify-center"><SkeletonBlock className="h-5 w-28" rounded="rounded-full" /></div>
        <div className="flex justify-start">
          <div className="w-[62%] space-y-2 rounded-[1.25rem] border bg-surface-white p-4" style={{ borderColor: "var(--erander-border)" }}>
            <SkeletonBlock className="h-3 w-3/4" />
            <SkeletonBlock className="h-3 w-1/2" />
          </div>
        </div>
        <div className="flex justify-end">
          <div className="chat-skeleton-bubble-mine w-[52%] space-y-2 rounded-[1.25rem] p-4">
            <SkeletonBlock className="h-3 w-2/3" style={{ background: "color-mix(in srgb, var(--erander-text-inverse) 25%, transparent)" }} />
            <SkeletonBlock className="h-3 w-1/3" style={{ background: "color-mix(in srgb, var(--erander-text-inverse) 25%, transparent)" }} />
          </div>
        </div>
        <div className="flex justify-start">
          <div className="w-[58%] space-y-2 rounded-[1.25rem] border bg-surface-white p-4" style={{ borderColor: "var(--erander-border)" }}>
            <SkeletonBlock className="h-3 w-4/5" />
            <SkeletonBlock className="h-3 w-2/5" />
          </div>
        </div>
      </div>

      <div className="chat-composer shrink-0 p-3 sm:p-4" aria-hidden="true">
        <div className="flex items-end gap-2">
          <SkeletonBlock className="h-11 w-11 shrink-0" rounded="rounded-full" />
          <SkeletonBlock className="h-11 flex-1" rounded="rounded-full" />
          <SkeletonBlock className="h-11 w-11 shrink-0" rounded="rounded-full" />
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  COMPONENT                                 */
/* -------------------------------------------------------------------------- */

export default function ChatThread({ chatId, mode = "page", onClose, onViewFull, onChanged }) {
  const ws = useWorkspace();
  const businessMode = ws.isBusiness;
  const activeUser = ws.useAccountUser();
  const navigate = useNavigate();
  const [assigningFromChat, setAssigningFromChat] = useState(false);
  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [hasEarlier, setHasEarlier] = useState(false);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [draft, setDraft] = useState("");
  const [image, setImage] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportMessageId, setReportMessageId] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [lightboxId, setLightboxId] = useState(null);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);
  const bottomRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const shouldAutoScrollRef = useRef(true);
  const suppressAutoScrollRef = useRef(false);
  const fileRef = useRef(null);
  const textareaRef = useRef(null);
  const initialLoadRef = useRef(true);

  const heightClass = mode === "modal" ? "h-[min(78dvh,720px)]" : "h-[min(100vh,700px)]";

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!chatId) return;
    if (!silent) setLoading(true);
    try {
      const result = await getChatDetails(chatId, { limit: 100, business: businessMode });
      const nextChat = result?.data?.chat;
      const nextMessages = result?.data?.messages || [];
      if (!nextChat) throw new Error("This conversation could not be loaded.");
      setChat(nextChat);
      setMessages((current) => {
        if (!silent || current.length === 0) return nextMessages;
        const merged = new Map(current.map((message) => [message.id, message]));
        nextMessages.forEach((message) => merged.set(message.id, message));
        return [...merged.values()].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      });
      if (!silent) setHasEarlier(nextMessages.length === 100);
      else if (nextMessages.length === 100) setHasEarlier(true);
      setError("");
      if (initialLoadRef.current) {
        initialLoadRef.current = false;
        requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: "auto" }));
      }
    } catch (loadError) {
      if (!silent) setError(loadError?.message || "Unable to load this conversation.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [chatId, businessMode]);

  useEffect(() => {
    initialLoadRef.current = true;
    setChat(null);
    setMessages([]);
    setHasEarlier(false);
    setLoadingEarlier(false);
    setDraft("");
    setImage(null);
    setReplyTo(null);
    setReportOpen(false);
    setReportMessageId(null);
    setLightboxId(null);
    setMediaOpen(false);
    setMenuOpen(false);
    setConfirmCloseOpen(false);
    shouldAutoScrollRef.current = true;
    suppressAutoScrollRef.current = false;
    load();
    const timer = window.setInterval(() => load({ silent: true }), 5000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!messages.length) return;
    if (suppressAutoScrollRef.current) {
      suppressAutoScrollRef.current = false;
      return;
    }
    if (shouldAutoScrollRef.current) bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  useEffect(() => {
    if (!image) {
      setImagePreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(image);
    setImagePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  // Grow the composer with its content (up to 8rem), shrink back after sending.
  useEffect(() => {
    const node = textareaRef.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${Math.min(node.scrollHeight, 128)}px`;
  }, [draft]);

  // Close the "more" menu on Escape.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (event) => { if (event.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const canSend = Boolean(chat?.disclosure_accepted_at) && chat?.status === "open";
  // Business members act as the errand requester, so the customer side of a
  // business conversation is "mine" for every member, not only the creator.
  const viewerId = businessMode ? chat?.customer_id : activeUser?.id;
  const isCustomerInChat = businessMode
    ? Boolean(chat?.customer_id)
    : Boolean(chat?.customer_id && activeUser?.id && String(chat.customer_id) === String(activeUser.id));
  const isEranderInChat = !businessMode && !isCustomerInChat;
  const eranderHasReplied = messages.some((m) => String(m.sender_id) === String(chat?.other_profile_id));
  const goToErrand = () => navigate(isEranderInChat && !chat.assigned_erander_id
    ? `/dashboard/available-errands/${chat.erand_id}/offer`
    : ws.routes.errand(chat.erand_id));
  const assignFromChat = async () => {
    if (!isCustomerInChat || !chat?.erand_id || !chat?.other_profile_id || assigningFromChat) return;
    setAssigningFromChat(true);
    try {
      await (businessMode ? createBusinessDirectEranderAssignment : createDirectEranderAssignment)(chat.erand_id, { erander_id: chat.other_profile_id, message: "Assignment request sent from our errand chat." });
      toast.success("Assignment request sent. The erander will review it before the errand is assigned.");
      await load({ silent: true });
    } catch (error) {
      toast.error(error?.message || "Unable to send the assignment request.");
    } finally {
      setAssigningFromChat(false);
    }
  };
  const groupedMessages = useMemo(() => groupByDay(messages), [messages]);
  const mediaItems = useMemo(
    () => buildMediaItems(messages, { userId: viewerId, otherName: chat?.other_display_name, business: businessMode }),
    [messages, viewerId, chat?.other_display_name, businessMode]
  );
  const lightboxIndex = lightboxId ? mediaItems.findIndex((item) => item.id === lightboxId) : -1;

  const openMedia = () => {
    setMenuOpen(false);
    setMediaOpen(true);
  };

  const loadEarlierMessages = async () => {
    if (loadingEarlier || !messages.length || !hasEarlier) return;
    setLoadingEarlier(true);
    try {
      const result = await getChatDetails(chatId, { before: messages[0].created_at, limit: 100, business: businessMode });
      const older = result?.data?.messages || [];
      const scrollNode = messagesContainerRef.current;
      const previousScrollHeight = scrollNode?.scrollHeight ?? null;
      const previousScrollTop = scrollNode?.scrollTop ?? 0;
      if (older.length) suppressAutoScrollRef.current = true;
      setMessages((current) => {
        const merged = new Map(current.map((message) => [message.id, message]));
        older.forEach((message) => merged.set(message.id, message));
        return [...merged.values()].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      });
      setHasEarlier(older.length === 100);
      if (older.length) requestAnimationFrame(() => {
        const node = messagesContainerRef.current;
        if (node && previousScrollHeight !== null) node.scrollTop = previousScrollTop + (node.scrollHeight - previousScrollHeight);
      });
    } catch (loadError) {
      toast.error(loadError?.message || "Unable to load earlier messages.");
    } finally {
      setLoadingEarlier(false);
    }
  };

  const handleAccept = async () => {
    setAccepting(true);
    try {
      await acceptChatDisclosure(chatId, { business: businessMode });
      await load({ silent: true });
    } catch (acceptError) {
      toast.error(acceptError?.message || "Unable to accept the notice.");
    } finally {
      setAccepting(false);
    }
  };

  const handleSend = async (event) => {
    event?.preventDefault();
    if (sending || !canSend || (!draft.trim() && !image)) return;
    setSending(true);
    shouldAutoScrollRef.current = true;
    try {
      const payload = {
        body: draft.trim(),
        replyToMessageId: replyTo?.message_type === "text" ? replyTo.id : null,
        image: image ? { filename: image.name, dataUrl: await readFileAsDataUrl(image) } : null,
      };
      const result = await sendChatMessage(chatId, payload, { business: businessMode });
      const sent = result?.data?.message;
      if (sent) {
        setMessages((current) => [...current, {
          ...sent,
          sender_name: activeUser?.user_metadata?.first_name || activeUser?.email || "You",
          attachment_id: null,
          attachment: sent.attachment,
        }]);
      }
      setDraft("");
      setImage(null);
      setReplyTo(null);
      if (fileRef.current) fileRef.current.value = "";
      await load({ silent: true });
      onChanged?.();
    } catch (sendError) {
      toast.error(sendError?.message || "Your message could not be sent.");
    } finally {
      setSending(false);
    }
  };

  const chooseImage = (file) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
      toast.error("Choose a JPEG, PNG, WEBP, or GIF image.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error("Images must be 8 MB or smaller.");
      return;
    }
    setImage(file);
  };

  // Open confirm modal instead of window.confirm
  const requestClose = () => {
    setMenuOpen(false);
    setConfirmCloseOpen(true);
  };

  const handleClose = async () => {
    setClosing(true);
    try {
      await closeChat(chatId, { business: businessMode });
      await load({ silent: true });
      toast.success("Conversation closed.");
      onChanged?.();
      setConfirmCloseOpen(false);
    } catch (closeError) {
      toast.error(closeError?.message || "Unable to close this conversation.");
    } finally {
      setClosing(false);
    }
  };

  const handleReopen = async () => {
    setMenuOpen(false);
    setReopening(true);
    try {
      await reopenChat(chatId, { business: businessMode });
      await load({ silent: true });
      toast.success("Conversation reopened.");
      onChanged?.();
    } catch (reopenError) {
      toast.error(reopenError?.message || "Unable to reopen this conversation.");
    } finally {
      setReopening(false);
    }
  };

  const closeReport = () => {
    setReportOpen(false);
    setReportMessageId(null);
  };

  const handleReportCreated = () => {
    closeReport();
    onChanged?.();
  };

  /* ---------------------------------------------------------------------- */
  /*                                  LOADING                               */
  /* ---------------------------------------------------------------------- */

  if (loading && !chat) {
    return <ChatSkeleton className={heightClass} />;
  }

  /* ---------------------------------------------------------------------- */
  /*                                   ERROR                                */
  /* ---------------------------------------------------------------------- */

  if (error && !chat) {
    return (
      <div className={cn("chat-error flex flex-col overflow-hidden !rounded-none", heightClass)} role="alert">
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: "var(--erander-danger-border)" }}>
            <AlertTriangle size={20} aria-hidden="true" />
          </span>
          <p className="text-sm font-extrabold">We couldn't load this conversation</p>
          <p className="max-w-sm text-sm leading-6">{error}</p>
          <button type="button" onClick={() => load()} className="btn-secondary mt-2">
            <RefreshCw size={15} aria-hidden="true" /> Try again
          </button>
        </div>
      </div>
    );
  }

  if (!chat) return null;

  /* ---------------------------------------------------------------------- */
  /*                                  RENDER                                */
  /* ---------------------------------------------------------------------- */

  return (
    <div className={cn("relative flex min-h-0 flex-col overflow-hidden bg-surface-white", heightClass)}>
      {/* Header */} 
      <header className="chat-header flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          {mode === "page" && onClose ? (
            <button type="button" onClick={onClose} aria-label="Back" className="chat-icon-btn lg:hidden">
              <ArrowLeft size={16} aria-hidden="true" />
            </button>
          ) : null}

          <div className="chat-avatar chat-avatar-brand h-10 w-10 text-sm">
            {chat.avatar_url ? (
              <img src={chat.avatar_url} alt="" className="h-full w-full object-cover" />
            ) : (
              (chat.other_display_name || "U").slice(0, 1).toUpperCase()
            )}
          </div>

          <div className="min-w-0">
            <p className="chat-text truncate text-sm font-extrabold"><ProfileLink profileId={chat.other_profile_id}>{chat.other_display_name}</ProfileLink></p>
            <p className="chat-text-muted truncate text-xs">
              {chat.errand_title} · {chat.reference_code}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className={cn("chat-chip hidden sm:inline-flex", chat.status === "open" ? "chat-chip--open" : "chat-chip--closed")}>
            {chat.status === "open" ? "Open" : "Closed"}
          </span>

          {mode === "modal" && onViewFull ? (
            <button type="button" onClick={onViewFull} title="View full chat" aria-label="View full chat" className="chat-icon-btn">
              <Maximize2 size={15} aria-hidden="true" />
            </button>
          ) : null}

          <button type="button" onClick={openMedia} title="Media & links" aria-label="Media and links" className="chat-icon-btn">
            <Images size={16} aria-hidden="true" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="More options"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="chat-icon-btn"
            >
              <MoreHorizontal size={17} aria-hidden="true" />
            </button>

            {menuOpen ? <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} aria-hidden="true" /> : null}

            <AnimatePresence>
              {menuOpen ? (
                <motion.div
                  key="chat-menu"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.14, ease: EASE }}
                  className="chat-menu absolute right-0 top-11 z-20 w-56"
                  role="menu"
                >
                  <button type="button" role="menuitem" onClick={openMedia} className="chat-menu-item">
                    <Images size={14} aria-hidden="true" /> Media &amp; links
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setMenuOpen(false); setReportMessageId(null); setReportOpen(true); }}
                    className="chat-menu-item chat-menu-item--danger"
                  >
                    <ShieldAlert size={14} aria-hidden="true" /> Report conversation
                  </button>
                  {chat.status === "open" ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={requestClose}
                      disabled={closing}
                      className="chat-menu-item chat-menu-item--danger"
                    >
                      {closing ? <Loader2 size={14} className="animate-spin" /> : <Ban size={14} />}
                      Close conversation
                    </button>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleReopen}
                      disabled={reopening}
                      className="chat-menu-item chat-menu-item--success"
                    >
                      {reopening ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />}
                      Reopen conversation
                    </button>
                  )}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--erander-border-soft)] bg-[var(--erander-surface-muted)] px-4 py-2.5 text-xs">
        <span className="min-w-0 truncate text-[var(--erander-text-muted)]">This conversation is linked to <strong className="text-[var(--erander-text)]">{chat.errand_title}</strong> · {chat.reference_code} · {chat.assigned_erander_id ? "Erander assigned" : "Not assigned yet"}</span>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" onClick={goToErrand} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 font-bold text-[var(--erander-action)] hover:bg-surface-white"><ClipboardList size={13}/> {isEranderInChat && !chat.assigned_erander_id ? "View errand & offer" : "View errand"}</button>
          {isCustomerInChat && !chat.assigned_erander_id && eranderHasReplied ? <button type="button" disabled={assigningFromChat} onClick={assignFromChat} className="inline-flex items-center gap-1 rounded-full bg-[var(--erander-action)] px-2.5 py-1.5 font-bold text-content-inverse disabled:opacity-50"><UserCheck size={13}/>{assigningFromChat ? "Sending…" : "Assign erander"}</button> : null}
        </div>
      </div>

      {!chat.disclosure_accepted_at ? (
        <div className="chat-canvas flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
          <span className="chat-icon-tile h-14 w-14 rounded-2xl">
            <ShieldAlert size={24} aria-hidden="true" />
          </span>
          <h3 className="chat-heading mt-4 text-lg">Before you start chatting</h3>
          <p className="chat-text-muted mt-2 max-w-md text-sm leading-6">
            This chat is not end-to-end encrypted. Messages are retained by ERANDER and may
            be reviewed by authorized administrators. Messages cannot be edited or deleted.
          </p>
          <button type="button" disabled={accepting} onClick={handleAccept} className="btn-primary mt-5">
            {accepting ? (
              <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Accepting…</>
            ) : (
              <><Check size={16} aria-hidden="true" /> I understand and agree</>
            )}
          </button>
        </div>
      ) : (
        <>
          <div
            ref={messagesContainerRef}
            onScroll={(event) => {
              const node = event.currentTarget;
              shouldAutoScrollRef.current = node.scrollHeight - node.scrollTop - node.clientHeight < 140;
            }}
            className="chat-canvas min-h-0 flex-1 overflow-y-auto px-3 py-5 sm:px-6"
          >
            {hasEarlier ? (
              <div className="mb-4 flex justify-center">
                <button
                  type="button"
                  onClick={loadEarlierMessages}
                  disabled={loadingEarlier}
                  className="btn-secondary !px-4 !py-2 !text-xs"
                >
                  {loadingEarlier ? (
                    <><Loader2 size={12} className="animate-spin" aria-hidden="true" /> Loading earlier messages…</>
                  ) : (
                    "Load earlier messages"
                  )}
                </button>
              </div>
            ) : null}

            {groupedMessages.length === 0 ? (
              <div className="flex h-full min-h-40 flex-col items-center justify-center text-center">
                <span className="chat-icon-tile h-12 w-12 rounded-2xl">
                  <MessageCircle size={20} aria-hidden="true" />
                </span>
                <p className="chat-text mt-3 text-sm font-extrabold">Start the conversation</p>
                <p className="chat-text-muted mt-1 text-xs">Keep all errand-related communication here.</p>
              </div>
            ) : null}

            {groupedMessages.map((group) => (
              <section key={group.day} className="mb-5 last:mb-0">
                <div className="mb-3 flex justify-center">
                  <span className="chat-day">{group.label}</span>
                </div>

                {group.messages.map((message, i, list) => {
                  const mine = Boolean(viewerId) && String(message.sender_id) === String(viewerId);
                  const prev = list[i - 1];
                  const next = list[i + 1];
                  const startsRun = !prev || prev.sender_id !== message.sender_id;
                  const endsRun = !next || next.sender_id !== message.sender_id;
                  const isText = message.message_type === "text";

                  return (
                    <div
                      key={message.id}
                      className={cn(
                        "chat-msg flex w-full items-end gap-2",
                        mine ? "flex-row-reverse" : "flex-row",
                        startsRun && i !== 0 ? "mt-3" : "mt-1",
                        i === 0 && "mt-0"
                      )}
                    >
                      <article
                        data-tail={endsRun}
                        className={cn(
                          "chat-bubble max-w-[86%] sm:max-w-[72%]",
                          mine ? "chat-bubble--mine" : "chat-bubble--theirs"
                        )}
                      >
                        {message.reply_body ? (
                          <div className="chat-quote">
                            <span className="mb-0.5 block font-extrabold">
                              Replying to {message.reply_sender_name || "a message"}
                            </span>
                            <p className="line-clamp-2 whitespace-pre-wrap">{message.reply_body}</p>
                          </div>
                        ) : null}

                        {message.attachment_id ? (
                          <button
                            type="button"
                            onClick={() => setLightboxId(message.id)}
                            className={cn("chat-image-btn", message.body ? "mb-2" : "")}
                            aria-label="View image"
                          >
                            <PrivateChatImage
                              src={attachmentUrl(message.attachment_id, businessMode)}
                              alt={message.original_filename || "Chat attachment"}
                              className="max-h-64 max-w-full object-contain"
                            />
                          </button>
                        ) : null}

                        {message.body ? (
                          <p className="whitespace-pre-wrap break-words">
                            <LinkifiedText text={message.body} />
                          </p>
                        ) : null}

                        <div className="chat-meta mt-1 flex items-center justify-end gap-1.5">
                          <span>{formatTime(message.created_at)}</span>
                          {mine ? <Check size={12} aria-hidden="true" /> : null}
                        </div>
                      </article>

                      {isText ? (
                        <div className="chat-msg-actions">
                          <button
                            type="button"
                            onClick={() => { setReplyTo(message); textareaRef.current?.focus(); }}
                            className="chat-msg-action"
                            title="Reply"
                            aria-label="Reply to message"
                          >
                            <Reply size={13} aria-hidden="true" />
                          </button>
                          {!mine ? (
                            <button
                              type="button"
                              onClick={() => { setReportMessageId(message.id); setReportOpen(true); }}
                              className="chat-msg-action chat-msg-action--danger"
                              title="Report message"
                              aria-label="Report message"
                            >
                              <ShieldAlert size={13} aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </section>
            ))}
            <div ref={bottomRef} />
          </div>

          {chat.status === "closed" ? (
            <div className="chat-composer shrink-0 p-4 text-center">
              <p className="chat-text text-sm font-extrabold">This conversation is closed.</p>
              <p className="chat-text-muted mt-1 text-xs">Either party can reopen it to continue.</p>
              <button type="button" onClick={handleReopen} disabled={reopening} className="btn-primary mt-3">
                {reopening ? (
                  <><Loader2 size={14} className="animate-spin" aria-hidden="true" /> Reopening…</>
                ) : (
                  <><RotateCcw size={14} aria-hidden="true" /> Reopen conversation</>
                )}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSend} className="chat-composer shrink-0 p-3 sm:p-4">
              {replyTo ? (
                <div className="chat-banner mb-2 flex items-start justify-between gap-3 px-3 py-2">
                  <div className="min-w-0">
                    <p className="chat-text-success text-[10px] font-extrabold uppercase tracking-wider">Replying to text</p>
                    <p className="chat-text-muted mt-0.5 line-clamp-2 whitespace-pre-wrap text-xs">{replyTo.body}</p>
                  </div>
                  <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply" className="chat-row-action !p-1">
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              ) : null}

              {image ? (
                <div className="chat-attachment mb-2 flex items-center justify-between gap-3 px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <img src={imagePreviewUrl} alt="Image preview" className="h-10 w-10 rounded-lg object-cover" />
                    <span className="chat-text-muted min-w-0 truncate text-xs font-bold">Image: {image.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setImage(null); if (fileRef.current) fileRef.current.value = ""; }}
                    aria-label="Remove image"
                    className="chat-row-action !p-1"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              ) : null}

              <div className="flex items-end gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(event) => chooseImage(event.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  title="Attach image"
                  aria-label="Attach image"
                  className="chat-icon-btn chat-icon-btn--lg"
                >
                  <ImagePlus size={17} aria-hidden="true" />
                </button>

                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Write a message…"
                  aria-label="Message"
                  maxLength={5000}
                  className="chat-textarea max-h-32 min-h-11 flex-1"
                />

                <button
                  type="submit"
                  disabled={sending || (!draft.trim() && !image)}
                  aria-label="Send message"
                  className="btn-green !h-11 !w-11 shrink-0 !p-0"
                >
                  {sending ? (
                    <Loader2 size={17} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Send size={17} aria-hidden="true" />
                  )}
                </button>
              </div>
            </form>
          )}
        </>
      )}

      <ChatMediaPanel
        open={mediaOpen}
        chatId={chatId}
        chat={chat}
        userId={viewerId}
        onClose={() => setMediaOpen(false)}
      />

      <ImageLightbox
        items={mediaItems}
        index={lightboxIndex >= 0 ? lightboxIndex : null}
        onClose={() => setLightboxId(null)}
        onIndexChange={(next) => setLightboxId(mediaItems[next]?.id ?? null)}
      />

      {/* Chat report — dispatched through CreateSupportTicket */}
      <CreateSupportTicket
        open={reportOpen}
        onClose={closeReport}
        onCreated={handleReportCreated}
        chatReport={{
          chatId: chat.id,
          messageId: reportMessageId,
          otherDisplayName: chat.other_display_name,
          errand: {
            id: chat.erand_id || null,
            title: chat.errand_title,
            reference_code: chat.reference_code,
          },
        }}
      />

      <ConfirmDialog
        open={confirmCloseOpen}
        onClose={() => setConfirmCloseOpen(false)}
        onConfirm={handleClose}
        loading={closing}
        tone="danger"
        icon={Ban}
        title="Close this conversation?"
        confirmLabel="Close conversation"
        cancelLabel="Keep open"
      >
        {chat
          ? `You're about to close your conversation with ${chat.other_display_name || "this person"} about "${chat.errand_title}". Neither of you will be able to send messages until either party reopens it. You can reopen it at any time.`
          : ""}
      </ConfirmDialog>
    </div>
  );
}