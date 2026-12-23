
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  ChevronDown,
  List,
  ListOrdered,
  MoreHorizontal,
  Code,
  Minus,
  Link2,
  Unlink,
  CalendarClock,
  Clock,
  Mail,
  Phone,
  Check,
  X,
} from "lucide-react";

import { RICH_STYLES, sanitize } from "./RichText";

const TOOL =
  "inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-lg border border-transparent px-2 text-xs font-semibold transition-colors hover:bg-[var(--erander-surface-muted)]";

const ACTIVE =
  "bg-[var(--erander-brand)]/10 text-[var(--erander-brand)] border-[var(--erander-brand)]/30";

const MENU =
  "absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-[var(--erander-border)] bg-[var(--erander-surface)] p-2 shadow-xl";

const blockOptions = [
  ["Heading", "h2"],
  ["Subheading", "h3"],
  ["Paragraph", "p"],
  ["Small", "h6"],
];

function escapeHTML(value = "") {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getLocalDateTime() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60000;

  return new Date(date.getTime() - offset)
    .toISOString()
    .slice(0, 16);
}

function MenuButton({ icon: Icon, label, onClick, active = false }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition-colors hover:bg-[var(--erander-surface-muted)] ${
        active ? `${ACTIVE} font-bold` : ""
      }`}
    >
      <Icon
        size={15}
        className="shrink-0 text-[var(--erander-text-muted)]"
      />
      <span className="flex-1">{label}</span>
      {active && <Check size={14} />}
    </button>
  );
}

export default function RichTextEditor({
  value = "",
  onChange,
  className = "",
}) {
  const ref = useRef(null);
  const rootRef = useRef(null);
  const savedRange = useRef(null);

  const [blockOpen, setBlockOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);

  const [block, setBlock] = useState("p");
  const [active, setActive] = useState({});

  const [linkType, setLinkType] = useState("url");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkText, setLinkText] = useState("");

  const [dateTimeValue, setDateTimeValue] = useState(
    getLocalDateTime
  );

  // Synchronize external values without unnecessarily
  // replacing the editor contents or moving the cursor.
  useEffect(() => {
    if (!ref.current) return;

    const safeValue = value ? sanitize(value) : "";

    if (ref.current.innerHTML !== safeValue) {
      ref.current.innerHTML = safeValue;
    }
  }, [value]);

  // Preserve the editor selection when interacting with toolbar controls.
  const saveSelection = useCallback(() => {
    const selection = window.getSelection();

    if (
      selection?.rangeCount &&
      ref.current?.contains(selection.anchorNode)
    ) {
      savedRange.current = selection.getRangeAt(0).cloneRange();
    }
  }, []);

  const restoreSelection = useCallback(() => {
    const selection = window.getSelection();

    ref.current?.focus();

    if (!selection || !savedRange.current) return;

    try {
      if (
        !ref.current.contains(savedRange.current.commonAncestorContainer)
      ) {
        return;
      }

      selection.removeAllRanges();
      selection.addRange(savedRange.current);
    } catch {
      savedRange.current = null;
    }
  }, []);

  // Detect active formatting and current paragraph style.
  const updateActive = useCallback(() => {
    if (!ref.current) return;

    const selection = window.getSelection();

    if (
      selection?.anchorNode &&
      !ref.current.contains(selection.anchorNode)
    ) {
      return;
    }

    const getState = (command) => {
      try {
        return document.queryCommandState(command);
      } catch {
        return false;
      }
    };

    const node = selection?.anchorNode;

    const parent =
      node?.nodeType === 1
        ? node
        : node?.parentElement;

    const code = parent?.closest?.("code");
    const heading = parent?.closest?.("h2,h3,h6,p");

    setActive({
      bold: getState("bold"),
      italic: getState("italic"),
      underline: getState("underline"),
      strike: getState("strikeThrough"),
      code: !!code,
      unorderedList: getState("insertUnorderedList"),
      orderedList: getState("insertOrderedList"),
    });

    setBlock(heading?.tagName?.toLowerCase() || "p");
  }, []);

  useEffect(() => {
    document.addEventListener("selectionchange", updateActive);

    return () => {
      document.removeEventListener("selectionchange", updateActive);
    };
  }, [updateActive]);

  // Close popovers when clicking outside the editor.
  useEffect(() => {
    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        setBlockOpen(false);
        setMoreOpen(false);
        setLinkOpen(false);
        setDateOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setBlockOpen(false);
        setMoreOpen(false);
        setLinkOpen(false);
        setDateOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const emit = () => {
    if (!ref.current) return;

    onChange?.(sanitize(ref.current.innerHTML));
    updateActive();
  };

  const run = (command, argument = null) => {
    restoreSelection();

    document.execCommand(command, false, argument);

    saveSelection();
    emit();
  };

  const formatBlock = (tag) => {
    restoreSelection();

    document.execCommand("formatBlock", false, tag);

    saveSelection();
    emit();
    setBlockOpen(false);
  };

  const insertHTML = (html) => {
    restoreSelection();

    document.execCommand("insertHTML", false, html);

    saveSelection();
    emit();
  };

  // Inline code.
  const insertCode = () => {
    restoreSelection();

    const selected = window.getSelection()?.toString() || "";

    insertHTML(
      `<code>${selected ? escapeHTML(selected) : "code"}</code>`
    );

    setMoreOpen(false);
  };

  // Link insertion and editing.
  const openLink = (type = "url") => {
    saveSelection();

    const selection = window.getSelection();
    const selected = selection?.toString() || "";

    const parent =
      selection?.anchorNode?.nodeType === 1
        ? selection.anchorNode
        : selection?.anchorNode?.parentElement;

    const existingLink = parent?.closest?.("a");

    setLinkType(type);
    setLinkText(existingLink?.textContent || selected);
    setLinkUrl(existingLink?.getAttribute("href") || "");

    setMoreOpen(false);
    setBlockOpen(false);
    setDateOpen(false);
    setLinkOpen(true);
  };

  const applyLink = () => {
    let href = linkUrl.trim();

    if (!href) return;

    if (linkType === "email") {
      href = `mailto:${href.replace(/^mailto:/i, "")}`;
    } else if (linkType === "phone") {
      href = `tel:${href.replace(/^tel:/i, "")}`;
    } else if (!/^(https?:\/\/)/i.test(href)) {
      href = `https://${href}`;
    }

    if (!/^(https?:\/\/|mailto:|tel:)/i.test(href)) return;

    restoreSelection();

    const selection = window.getSelection();

    if (selection?.isCollapsed) {
      const text = linkText.trim() || href;

      insertHTML(
        `<a href="${escapeHTML(href)}">${escapeHTML(text)}</a>`
      );
    } else {
      document.execCommand("createLink", false, href);

      saveSelection();
      emit();
    }

    setLinkOpen(false);
    setLinkUrl("");
    setLinkText("");
  };

  // Remove hyperlink.
  const removeLink = () => {
    run("unlink");
    setMoreOpen(false);
  };

  // Insert a static date and time.
  const insertDateTime = (automatic = false) => {
    const date = automatic
      ? new Date()
      : new Date(dateTimeValue);

    if (Number.isNaN(date.getTime())) return;

    const formatted = date.toLocaleString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

    insertHTML(escapeHTML(formatted));

    setDateOpen(false);
    setMoreOpen(false);
  };

  const activeButton = (name) =>
    `${TOOL} ${active[name] ? ACTIVE : ""}`;

  return (
    <div ref={rootRef} className="space-y-2">

      {/* Main toolbar */}
      <div
        role="toolbar"
        aria-label="Text formatting"
        className="relative flex flex-wrap items-center gap-1"
      >

        {/* Custom paragraph-style dropdown */}
        <div className="relative">

          <button
            type="button"
            aria-label="Paragraph style"
            aria-expanded={blockOpen}
            onMouseDown={(e) => {
              e.preventDefault();
              saveSelection();
            }}
            onClick={() => {
              setBlockOpen((v) => !v);
              setMoreOpen(false);
            }}
            className={`${TOOL} min-w-28 justify-between border border-[var(--erander-border)]`}
          >
            <span>
              {blockOptions.find(
                ([, tag]) => tag === block
              )?.[0] || "Paragraph"}
            </span>

            <ChevronDown size={13} />
          </button>

          {blockOpen && (
            <div className={`${MENU} left-0 right-auto`}>

              {blockOptions.map(([label, tag]) => (
                <button
                  key={tag}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => formatBlock(tag)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-[var(--erander-surface-muted)] ${
                    block === tag
                      ? `${ACTIVE} font-bold`
                      : ""
                  }`}
                >
                  <span>{label}</span>

                  {block === tag && <Check size={14} />}
                </button>
              ))}

            </div>
          )}
        </div>

        <div className="mx-1 h-5 w-px bg-[var(--erander-border)]" />

        {/* Bold */}
        <button
          type="button"
          title="Bold"
          aria-label="Bold"
          aria-pressed={!!active.bold}
          className={activeButton("bold")}
          onMouseDown={(e) => {
            e.preventDefault();
            saveSelection();
          }}
          onClick={() => run("bold")}
        >
          <Bold size={15} />
        </button>

        {/* Italic */}
        <button
          type="button"
          title="Italic"
          aria-label="Italic"
          aria-pressed={!!active.italic}
          className={activeButton("italic")}
          onMouseDown={(e) => {
            e.preventDefault();
            saveSelection();
          }}
          onClick={() => run("italic")}
        >
          <Italic size={15} />
        </button>

        {/* Underline */}
        <button
          type="button"
          title="Underline"
          aria-label="Underline"
          aria-pressed={!!active.underline}
          className={activeButton("underline")}
          onMouseDown={(e) => {
            e.preventDefault();
            saveSelection();
          }}
          onClick={() => run("underline")}
        >
          <Underline size={15} />
        </button>

        {/* Strikethrough */}
        <button
          type="button"
          title="Strikethrough"
          aria-label="Strikethrough"
          aria-pressed={!!active.strike}
          className={activeButton("strike")}
          onMouseDown={(e) => {
            e.preventDefault();
            saveSelection();
          }}
          onClick={() => run("strikeThrough")}
        >
          <Strikethrough size={15} />
        </button>

        <div className="mx-1 h-5 w-px bg-[var(--erander-border)]" />

        {/* Bullet list */}
        <button
          type="button"
          title="Bullet list"
          aria-label="Bullet list"
          aria-pressed={!!active.unorderedList}
          className={activeButton("unorderedList")}
          onMouseDown={(e) => {
            e.preventDefault();
            saveSelection();
          }}
          onClick={() => run("insertUnorderedList")}
        >
          <List size={16} />
        </button>

        {/* Numbered list */}
        <button
          type="button"
          title="Numbered list"
          aria-label="Numbered list"
          aria-pressed={!!active.orderedList}
          className={activeButton("orderedList")}
          onMouseDown={(e) => {
            e.preventDefault();
            saveSelection();
          }}
          onClick={() => run("insertOrderedList")}
        >
          <ListOrdered size={16} />
        </button>

        {/* More menu */}
        <div className="relative ml-auto">

          <button
            type="button"
            aria-label="More formatting tools"
            aria-expanded={moreOpen}
            className={`${TOOL} ${moreOpen ? ACTIVE : ""}`}
            onMouseDown={(e) => {
              e.preventDefault();
              saveSelection();
            }}
            onClick={() => {
              setMoreOpen((v) => !v);
              setBlockOpen(false);
            }}
          >
            <MoreHorizontal size={18} />
            <span>More</span>
          </button>

          {moreOpen && (
            <div className={MENU}>

              <p className="px-2 pb-1 pt-1 text-[10px] font-bold uppercase tracking-wider text-[var(--erander-text-muted)]">
                Formatting
              </p>

              <MenuButton
                icon={Code}
                label="Inline code"
                active={active.code}
                onClick={insertCode}
              />

              <MenuButton
                icon={Minus}
                label="Horizontal divider"
                onClick={() => {
                  insertHTML("<hr>");
                  setMoreOpen(false);
                }}
              />

              <div className="my-2 border-t border-[var(--erander-border)]" />

              <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--erander-text-muted)]">
                Links
              </p>

              <MenuButton
                icon={Link2}
                label="Insert / edit link"
                onClick={() => openLink("url")}
              />

              <MenuButton
                icon={Mail}
                label="Email link"
                onClick={() => openLink("email")}
              />

              <MenuButton
                icon={Phone}
                label="Phone link"
                onClick={() => openLink("phone")}
              />

              <MenuButton
                icon={Unlink}
                label="Remove link"
                onClick={removeLink}
              />

              <div className="my-2 border-t border-[var(--erander-border)]" />

              <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--erander-text-muted)]">
                Date & time
              </p>

              <MenuButton
                icon={CalendarClock}
                label="Choose date & time"
                onClick={() => {
                  setMoreOpen(false);
                  setDateOpen(true);
                }}
              />

              <MenuButton
                icon={Clock}
                label="Automatic timestamp"
                onClick={() => insertDateTime(true)}
              />

            </div>
          )}
        </div>
      </div>

      {/* Link popover */}
      {linkOpen && (
        <div className="space-y-3 rounded-xl border border-[var(--erander-border)] bg-[var(--erander-surface)] p-3 shadow-sm">

          <div className="flex items-center justify-between">
            <p className="text-sm font-bold">Insert link</p>

            <button
              type="button"
              aria-label="Close link editor"
              className={TOOL}
              onClick={() => setLinkOpen(false)}
            >
              <X size={15} />
            </button>
          </div>

          {/* Link type */}
          <div className="flex flex-wrap gap-1">

            {[
              ["url", "Website"],
              ["email", "Email"],
              ["phone", "Phone"],
            ].map(([type, label]) => (
              <button
                key={type}
                type="button"
                onClick={() => setLinkType(type)}
                className={`${TOOL} ${
                  linkType === type ? ACTIVE : ""
                }`}
              >
                {label}
              </button>
            ))}

          </div>

          <input
            value={linkText}
            onChange={(e) => setLinkText(e.target.value)}
            placeholder="Display text"
            className="w-full rounded-lg border border-[var(--erander-border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-[var(--erander-brand)]"
          />

          <input
            autoFocus
            type={linkType === "email" ? "email" : "text"}
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder={
              linkType === "email"
                ? "Email address"
                : linkType === "phone"
                  ? "Phone number"
                  : "https://example.com"
            }
            className="w-full rounded-lg border border-[var(--erander-border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-[var(--erander-brand)]"
          />

          <div className="flex justify-end gap-2">

            <button
              type="button"
              className={TOOL}
              onClick={() => setLinkOpen(false)}
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={!linkUrl.trim()}
              onClick={applyLink}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--erander-brand)] px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
            >
              <Check size={14} />
              Apply link
            </button>

          </div>
        </div>
      )}

      {/* Date and time picker */}
      {dateOpen && (
        <div className="space-y-3 rounded-xl border border-[var(--erander-border)] bg-[var(--erander-surface)] p-3 shadow-sm">

          <div className="flex items-center justify-between">
            <p className="text-sm font-bold">Insert date & time</p>

            <button
              type="button"
              aria-label="Close date picker"
              className={TOOL}
              onClick={() => setDateOpen(false)}
            >
              <X size={15} />
            </button>
          </div>

          <input
            type="datetime-local"
            value={dateTimeValue}
            onChange={(e) => setDateTimeValue(e.target.value)}
            className="w-full rounded-lg border border-[var(--erander-border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-[var(--erander-brand)]"
          />

          <div className="flex justify-end gap-2">

            <button
              type="button"
              className={TOOL}
              onClick={() => setDateOpen(false)}
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={!dateTimeValue}
              onClick={() => insertDateTime(false)}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--erander-brand)] px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
            >
              <CalendarClock size={14} />
              Insert
            </button>

          </div>
        </div>
      )}

      {/* Editable content */}
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Message"
        onFocus={() => {
          document.execCommand(
            "defaultParagraphSeparator",
            false,
            "p"
          );
        }}
        onInput={() => {
          saveSelection();
          emit();
        }}
        onKeyUp={() => {
          saveSelection();
          updateActive();
        }}
        onMouseUp={() => {
          saveSelection();
          updateActive();
        }}
        onPaste={(e) => {
          e.preventDefault();

          const text = e.clipboardData.getData("text/plain");

          document.execCommand("insertText", false, text);

          saveSelection();
          emit();
        }}
        className={`min-h-32 outline-none ${RICH_STYLES} ${className}`}
      />

    </div>
  );
}
