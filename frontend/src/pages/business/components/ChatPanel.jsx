import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Images,
  ImagePlus,
  Maximize2,
  MessageCircle,
  Reply,
  Send,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, Skeleton } from "@/components/ui";
import { cn } from "@/components/ui/utils";

function dayLabel(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";

  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year:
      date.getFullYear() === today.getFullYear()
        ? undefined
        : "numeric",
  }).format(date);
}

function timeLabel(value) {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat(undefined, {
        hour: "numeric",
        minute: "2-digit",
      }).format(date);
}

export default function ChatPanel({
  title,
  subtitle,
  icon: Icon = MessageCircle,
  headerRight,
  meta,
  onBack,
  backLabel = "Back",
  onOpenMedia,
  onViewFull,
  onDismiss,
  overlay,
  messages = [],
  viewerId,
  loading = false,
  error = "",
  onRetry,
  onSend,
  sending = false,
  allowImages = true,
  maxImageBytes = 650 * 1024,
  placeholder = "Write a message…",
  footerNote,
  emptyTitle = "Start the conversation",
  emptyDescription = "Messages you send here appear for everyone in this thread.",
  className,
  heightClassName = "h-[620px] max-h-[78vh]",
}) {
  const [draft, setDraft] = useState("");
  const [image, setImage] = useState(null);
  const [replyTo, setReplyTo] = useState(null);

  const listRef = useRef(null);
  const fileRef = useRef(null);
  const previousCountRef = useRef(0);

  useEffect(() => {
    const node = listRef.current;

    if (!node) return;

    const wasNearBottom =
      node.scrollHeight - node.scrollTop - node.clientHeight < 160;

    const isFirstLoad = previousCountRef.current === 0;

    if (wasNearBottom || isFirstLoad) {
      node.scrollTo({
        top: node.scrollHeight,
        behavior: "smooth",
      });
    }

    previousCountRef.current = messages.length;
  }, [messages.length, loading]);

  const grouped = useMemo(() => {
    const groups = [];

    messages.forEach((message) => {
      const label = dayLabel(message.createdAt);
      const last = groups[groups.length - 1];

      if (last && last.label === label) {
        last.items.push(message);
      } else {
        groups.push({ label, items: [message] });
      }
    });

    return groups;
  }, [messages]);

  const canSend = !sending && Boolean(draft.trim() || image);

  async function submit(event) {
    event?.preventDefault();

    if (!canSend || !onSend) return;

    try {
      await onSend({
        body: draft.trim(),
        image,
        replyTo,
      });

      setDraft("");
      setImage(null);
      setReplyTo(null);

      if (fileRef.current) {
        fileRef.current.value = "";
      }
    } catch {
      // Keep the draft when sending fails.
    }
  }

  function chooseImage(event) {
    const file = event.target.files?.[0];

    if (file && file.size > maxImageBytes) {
      toast.error(
        `Images must be ${Math.round(maxImageBytes / 1024)} KB or smaller.`
      );
      event.target.value = "";
      return;
    }

    setImage(file || null);
  }

  return (
    <section
      className={cn(
        "relative grid min-h-0 w-full grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-surface-white",
        heightClassName,
        className
      )}
    >
      {/* Fixed chat header */}
      <header className="relative z-10 flex min-w-0 shrink-0 items-center justify-between gap-3 overflow-hidden border-b border-line-soft bg-surface-white px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label={backLabel}
              className="rounded-lg p-2 text-content-muted transition hover:bg-surface-muted hover:text-content lg:hidden"
            >
              <ArrowLeft size={17} />
            </button>
          ) : null}

          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-pale text-brand">
            <Icon size={18} aria-hidden="true" />
          </span>

          <div className="min-w-0">
            <h2 className="truncate text-sm font-extrabold text-content">
              {title}
            </h2>

            {subtitle ? (
              <p className="mt-0.5 truncate text-[11px] text-content-muted">
                {subtitle}
              </p>
            ) : null}

            {meta ? <div className="mt-1">{meta}</div> : null}
          </div>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {headerRight}

          {onOpenMedia ? (
            <button
              type="button"
              onClick={onOpenMedia}
              title="Media & links"
              aria-label="Media and links"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-content-muted transition hover:border-[var(--erander-action)] hover:bg-action-soft hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-action"
            >
              <Images size={16} aria-hidden="true" />
            </button>
          ) : null}

          {onViewFull ? (
            <button
              type="button"
              onClick={onViewFull}
              title="View full chat"
              aria-label="View full chat"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-content-muted transition hover:border-[var(--erander-action)] hover:bg-action-soft hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-action"
            >
              <Maximize2 size={15} aria-hidden="true" />
            </button>
          ) : null}

          {onDismiss ? (
            <button
              type="button"
              onClick={onDismiss}
              title="Close"
              aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-content-muted transition hover:bg-surface-muted hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-action"
            >
              <X size={16} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </header>

      {/* Only this area scrolls */}
      <div
        ref={listRef}
        className="min-h-0 min-w-0 overflow-x-hidden overflow-y-scroll px-4 py-5"
        style={{
          background: "var(--erander-off-white)",
          scrollbarGutter: "stable",
        }}
      >
        {loading ? (
          <div role="status" aria-live="polite" className="space-y-4">
            <span className="sr-only">Loading messages</span>
            <Skeleton className="h-14 w-2/3" />
            <Skeleton className="ml-auto h-14 w-1/2" />
            <Skeleton className="h-14 w-3/5" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="mx-auto max-w-sm rounded-2xl border border-danger-border bg-danger-soft p-4 text-center text-sm text-danger-text"
          >
            {error}

            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="mt-2 block w-full text-xs font-extrabold underline"
              >
                Try again
              </button>
            ) : null}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex min-h-full flex-col items-center justify-center py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-white text-content-muted shadow-sm">
              <MessageCircle size={22} />
            </span>

            <p className="mt-3 text-sm font-extrabold text-content">
              {emptyTitle}
            </p>

            <p className="mt-1 max-w-xs text-xs leading-5 text-content-muted">
              {emptyDescription}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {grouped.map((group, groupIndex) => (
              <div
                key={`${group.label}-${groupIndex}`}
                className="space-y-3"
              >
                <p className="sticky top-0 z-[1] mx-auto w-fit rounded-full bg-surface-white px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-content-subtle shadow-sm ring-1 ring-line">
                  {group.label}
                </p>

                {group.items.map((message) => {
                  const own =
                    viewerId && message.senderId === viewerId;

                  return (
                    <article
                      key={message.id}
                      className={cn(
                        "group flex gap-2.5",
                        own && "flex-row-reverse"
                      )}
                    >
                      {own ? null : (
                        <Avatar
                          name={message.senderName}
                          size="sm"
                          className="mt-5"
                        />
                      )}

                      <div
                        className={cn(
                          "flex min-w-0 max-w-[82%] flex-col",
                          own ? "items-end" : "items-start"
                        )}
                      >
                        <p className="mb-1 flex items-center gap-2 px-1 text-[11px]">
                          <span className="font-extrabold text-content">
                            {own ? "You" : message.senderName || "Member"}
                          </span>

                          <time
                            className="text-content-subtle"
                            dateTime={message.createdAt}
                          >
                            {timeLabel(message.createdAt)}
                          </time>
                        </p>

                        <div
                          className={cn(
                            "min-w-0 rounded-2xl px-3.5 py-2.5 text-sm leading-6 shadow-sm",
                            own
                              ? "rounded-tr-md bg-brand text-content-inverse"
                              : "rounded-tl-md border border-line bg-surface-white text-content"
                          )}
                        >
                          {message.replyBody ? (
                            <div
                              className={cn(
                                "mb-2 rounded-lg border-l-2 px-2.5 py-1.5 text-[11px] leading-4",
                                own
                                  ? "border-action bg-[var(--erander-inverse-10)] text-[var(--erander-inverse-70)]"
                                  : "border-action bg-surface-muted text-content-muted"
                              )}
                            >
                              <span className="font-extrabold">
                                {message.replySenderName || "a member"}
                              </span>

                              <p className="mt-0.5 line-clamp-2 whitespace-pre-wrap break-words">
                                {message.replyBody}
                              </p>
                            </div>
                          ) : null}

                          {message.body ? (
                            <p className="whitespace-pre-wrap break-words">
                              {message.body}
                            </p>
                          ) : null}

                          {message.attachment ? (
                            <div className={message.body ? "mt-2" : ""}>
                              {message.attachment}
                            </div>
                          ) : null}
                        </div>

                        {message.canReply ? (
                          <button
                            type="button"
                            onClick={() => setReplyTo(message)}
                            className="mt-1 inline-flex items-center gap-1 rounded-md px-1 text-[11px] font-bold text-content-subtle opacity-100 transition hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-action sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                          >
                            <Reply size={11} aria-hidden="true" />
                            Reply
                          </button>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Fixed composer */}
      {onSend ? (
        <form
          onSubmit={submit}
          className="relative z-10 min-w-0 shrink-0 border-t border-line-soft bg-surface-white p-3"
        >
          {replyTo ? (
            <div className="mb-2 flex items-center justify-between gap-3 rounded-xl bg-surface-muted px-3 py-2 text-xs text-content-muted">
              <span className="truncate">
                <b className="text-content">
                  Replying to {replyTo.senderName || "a member"}
                </b>
                {" · "}
                {replyTo.body || "Image"}
              </span>

              <button
                type="button"
                onClick={() => setReplyTo(null)}
                aria-label="Cancel reply"
              >
                <X size={14} />
              </button>
            </div>
          ) : null}

          {image ? (
            <div className="mb-2 flex items-center justify-between gap-3 rounded-xl bg-surface-muted px-3 py-2 text-xs text-content-muted">
              <span className="flex min-w-0 items-center gap-2 truncate">
                <ImagePlus size={14} className="shrink-0" />
                {image.name}
              </span>

              <button
                type="button"
                onClick={() => {
                  setImage(null);
                  if (fileRef.current) fileRef.current.value = "";
                }}
                aria-label="Remove image"
              >
                <X size={14} />
              </button>
            </div>
          ) : null}

          <div className="flex items-end gap-2">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  submit();
                }
              }}
              rows={1}
              maxLength={5000}
              placeholder={placeholder}
              aria-label="Message"
              className="max-h-32 min-h-10 min-w-0 flex-1 resize-none rounded-2xl border border-line bg-surface-white px-4 py-2.5 text-sm leading-5 text-content outline-none transition placeholder:text-content-subtle focus:border-brand focus:ring-2 focus:ring-brand-pale"
            />

            {allowImages ? (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={chooseImage}
                />

                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  title="Attach image"
                  aria-label="Attach image"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-content-muted transition hover:bg-surface-muted hover:text-content"
                >
                  <ImagePlus size={17} />
                </button>
              </>
            ) : null}

            <button
              type="submit"
              disabled={!canSend}
              title="Send message"
              aria-label="Send message"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-content-inverse transition hover:bg-brand-deep disabled:opacity-40"
            >
              <Send size={16} />
            </button>
          </div>

          {footerNote ? (
            <p className="mt-2 px-1 text-[8px] text-content-subtle">
              {footerNote} 
            </p>
          ) : null}
        </form>
      ) : (
        <div />
      )}

      {overlay}
    </section>
  );
}
