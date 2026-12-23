import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  ChevronDown,
  Code2,
  Italic,
  Indent,
  Link2,
  List,
  ListOrdered,
  Mail,
  Minus,
  Outdent,
  Paperclip,
  Quote,
  Redo2,
  Highlighter,
  Send,
  Strikethrough,
  Underline,
  Undo2,
  X,
} from "lucide-react";
import Modal from "@/components/Modal";
import { apiRequest } from "@/services/api";

const TEMPLATES = {
  "Start from scratch": ["", ""],
  "Account notice": [
    "About your ERANDER account",
    "<p>Hello,</p><p>We are writing to you regarding your ERANDER account.</p><p>If you have any questions, please reply to this email and our team will be happy to help.</p><p>Regards,<br><strong>ERANDER Support</strong></p>",
  ],
  "Verification reminder": [
    "Action required: Complete your account verification",
    "<p>Hello,</p><p>This is a friendly reminder to complete the verification steps on your ERANDER account.</p><p>Please sign in to your account and follow the verification prompts. If you have already completed this step, you can disregard this message.</p><p>Regards,<br><strong>ERANDER Support</strong></p>",
  ],
  "Support follow-up": [
    "Following up on your ERANDER support request",
    "<p>Hello,</p><p>We are following up on your recent interaction with ERANDER Support.</p><p>Please reply to this email if you need further assistance.</p><p>Regards,<br><strong>ERANDER Support</strong></p>",
  ],
};

const TEXT_STYLE_OPTIONS = [
  { value: "p", label: "Paragraph" },
  { value: "h2", label: "Heading" },
  { value: "h3", label: "Subheading" },
];

const FONT_FAMILY_OPTIONS = [
  { value: "Arial", label: "Arial" },
  { value: "Georgia", label: "Georgia" },
  { value: "Tahoma", label: "Tahoma" },
  { value: "Times New Roman", label: "Times New Roman" },
  { value: "Verdana", label: "Verdana" },
];

const FONT_SIZE_OPTIONS = [
  { value: "2", label: "Small" },
  { value: "3", label: "Normal" },
  { value: "4", label: "Large" },
  { value: "5", label: "XL" },
];

const TEMPLATE_OPTIONS = Object.keys(TEMPLATES).map((name) => ({ value: name, label: name }));

const FIELD = "w-full rounded-xl border border-line bg-surface-white px-3 py-2.5 text-sm text-content outline-none transition placeholder:text-content-subtle focus:border-brand focus:ring-2 focus:ring-brand/15";
const TOOL = "inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-lg border border-line bg-surface-white px-2 text-content-muted transition hover:border-brand/40 hover:bg-brand-pale hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-40";

const toBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve({ filename: file.name, content: String(reader.result).split(",")[1] });
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

function Select({
  value,
  onChange,
  options,
  ariaLabel,
  placeholder = "Select…",
  buttonClassName = "",
  menuClassName = "",
  preventFocusLoss = false,
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);
  const selected = options.find((opt) => opt.value === value);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  function openMenu(initialIndex) {
    const currentIdx = options.findIndex((opt) => opt.value === value);
    setActiveIndex(initialIndex ?? (currentIdx >= 0 ? currentIdx : 0));
    setOpen(true);
  }

  function handleKeyDown(event) {
    if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      openMenu(event.key === "ArrowUp" ? options.length - 1 : undefined);
      return;
    }
    if (!open) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % options.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + options.length) % options.length);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (activeIndex >= 0 && options[activeIndex]) {
        onChange(options[activeIndex].value);
        setOpen(false);
      }
    }
  }

  return (
    <div ref={containerRef} className="relative inline-block" onKeyDown={handleKeyDown}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onMouseDown={preventFocusLoss ? (event) => event.preventDefault() : undefined}
        onClick={() => (open ? setOpen(false) : openMenu())}
        className={`inline-flex items-center justify-between gap-2 rounded-lg border border-line bg-surface-white px-3 text-left text-content outline-none transition hover:border-brand/40 focus-visible:ring-2 focus-visible:ring-brand ${buttonClassName}`}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <ChevronDown size={13} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open ? (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute right-0 z-50 mt-1.5 max-h-60 min-w-full overflow-y-auto rounded-xl border border-line bg-surface-white p-1 shadow-lg ${menuClassName}`}
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            const isHighlighted = index === activeIndex;
            return (
              <li key={option.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onMouseDown={preventFocusLoss ? (event) => event.preventDefault() : undefined}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                    isSelected ? "bg-brand-pale font-bold text-brand" : "font-medium text-content"
                  } ${isHighlighted ? "bg-surface-muted" : ""}`}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected ? <Check size={13} className="shrink-0 text-brand" aria-hidden="true" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function ToolbarButton({ label, command, icon: Icon, value, onCommand }) {
  return (
    <button type="button" className={TOOL} title={label} aria-label={label} onMouseDown={(event) => event.preventDefault()} onClick={() => onCommand(command, value)}>
      <Icon size={15} aria-hidden="true" />
    </button>
  );
}

export default function ComposeEmail({ profileId, email: suppliedEmail }) {
  const [email, setEmail] = useState(suppliedEmail || "");
  const [open, setOpen] = useState(false);
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);
  const [fields, setFields] = useState({ subject: "", cc: "", bcc: "" });
  const [files, setFiles] = useState([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [template, setTemplate] = useState("Start from scratch");
  const [textStyle, setTextStyle] = useState("p");
  const [fontFamily, setFontFamily] = useState("Arial");
  const [fontSize, setFontSize] = useState("3");
  const body = useRef(null);
  const fileInput = useRef(null);
  const path = `/admin/actions/users/${profileId}/email`;

  useEffect(() => {
    if (suppliedEmail) {
      setEmail(suppliedEmail);
      return;
    }
    let active = true;
    apiRequest(path)
      .then((result) => { if (active) setEmail(result.data?.email || ""); })
      .catch(() => { if (active) setEmail(""); });
    return () => { active = false; };
  }, [path, suppliedEmail]);

  const runCommand = useCallback((command, value) => {
    body.current?.focus();
    if (command === "createLink") {
      const url = window.prompt("Enter the link URL");
      if (!url) return;
      const safeUrl = /^(https?:|mailto:)/i.test(url) ? url : `https://${url}`;
      document.execCommand(command, false, safeUrl);
      return;
    }
    document.execCommand(command, false, value ?? null);
  }, []);

  function applyTemplate(name) {
    setTemplate(name);
    const [subject, html] = TEMPLATES[name] || TEMPLATES["Start from scratch"];
    setFields((current) => ({ ...current, subject }));
    if (body.current) body.current.innerHTML = html;
  }

  function addFiles(event) {
    const incoming = Array.from(event.target.files || []);
    setFiles((current) => [...current, ...incoming].slice(0, 5));
    event.target.value = "";
  }

  async function send() {
    const message = body.current?.innerHTML || "";
    const plainText = body.current?.innerText?.trim() || "";
    if (!fields.subject.trim()) return setStatus("Add a subject before sending.");
    if (!plainText) return setStatus("Write a message before sending.");
    if (files.reduce((sum, file) => sum + file.size, 0) > 600_000) return setStatus("Attachments must total under 600 KB.");

    setBusy(true);
    setStatus("");
    try {
      const attachments = await Promise.all(files.map(toBase64));
      const result = await apiRequest(path, {
        method: "POST",
        body: JSON.stringify({ ...fields, html: message, attachments }),
      });
      setStatus(result.message || "Email sent successfully.");
    } catch (error) {
      setStatus(error.message || "The email could not be sent. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mt-3 rounded-xl border border-[var(--erander-border)] shadow-erander-pop bg-erander-surface p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-erander-brand text-erander-text">
              <Mail size={17} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-erander-text">Email address</p>
              <p className="break-all text-sm font-semibold text-erander-text">{email || "Loading email address…"}</p>
            </div>
          </div>
          <button type="button" disabled={!email} onClick={() => { setStatus(""); setOpen(true); }} className="inline-flex items-center gap-2 border border-inline rounded-xl bg-white px-3.5 py-2 text-xs font-extrabold text-slate-900 shadow-sm transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-50">
            <Mail size={14} aria-hidden="true" /> Compose email
          </button>
        </div>
      </div>

      <Modal isOpen={open} onClose={() => !busy && setOpen(false)} title="Compose email" subtitle="ERANDER ADMINISTRATION" description={`To: ${email || "No email address available"}`} size="xl" position="center" zIndex={90}>
        <div className="space-y-4 text-content">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-muted/60 p-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white"><Mail size={18} /></span>
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-content-muted">New message</p>
                <p className="truncate text-sm font-bold text-content">To: {email || "No email address available"}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-content-muted">
              <span>Template</span>
              <Select
                ariaLabel="Email template"
                value={template}
                options={TEMPLATE_OPTIONS}
                onChange={applyTemplate}
                buttonClassName="h-9 min-w-[175px] max-w-[210px] text-xs font-bold"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-bold text-content-muted" htmlFor="admin-email-to">Recipient</label>
              <div className="flex gap-3 text-xs font-bold text-brand">
                <button type="button" onClick={() => setShowCc((value) => !value)}> {showCc ? "Hide CC" : "CC"}</button>
                <button type="button" onClick={() => setShowBcc((value) => !value)}>{showBcc ? "Hide BCC" : "BCC"}</button>
              </div>
            </div>
            <div id="admin-email-to" className={`${FIELD} bg-surface-muted/50 font-semibold`}>{email || "No email address available"}</div>
            {showCc ? <input type="text" value={fields.cc} onChange={(event) => setFields((current) => ({ ...current, cc: event.target.value }))} placeholder="Cc: name@example.com" className={FIELD} /> : null}
            {showBcc ? <input type="text" value={fields.bcc} onChange={(event) => setFields((current) => ({ ...current, bcc: event.target.value }))} placeholder="Bcc: name@example.com" className={FIELD} /> : null}
            <input type="text" value={fields.subject} onChange={(event) => setFields((current) => ({ ...current, subject: event.target.value }))} placeholder="Subject" aria-label="Email subject" className={`${FIELD} text-base font-semibold`} />
          </div>

          <section className="overflow-hidden rounded-2xl border border-line bg-surface-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-muted/60 px-3 py-2">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-content-muted">Message formatting</p>
              <div className="flex flex-wrap gap-1.5">
                <ToolbarButton label="Undo" command="undo" icon={Undo2} onCommand={runCommand} />
                <ToolbarButton label="Redo" command="redo" icon={Redo2} onCommand={runCommand} />
                <span className="mx-1 hidden h-8 w-px bg-line sm:block" />
                <ToolbarButton label="Bold" command="bold" icon={Bold} onCommand={runCommand} />
                <ToolbarButton label="Italic" command="italic" icon={Italic} onCommand={runCommand} />
                <ToolbarButton label="Underline" command="underline" icon={Underline} onCommand={runCommand} />
                <ToolbarButton label="Strikethrough" command="strikeThrough" icon={Strikethrough} onCommand={runCommand} />
                <ToolbarButton label="Bulleted list" command="insertUnorderedList" icon={List} onCommand={runCommand} />
                <ToolbarButton label="Numbered list" command="insertOrderedList" icon={ListOrdered} onCommand={runCommand} />
                <ToolbarButton label="Quote" command="formatBlock" value="blockquote" icon={Quote} onCommand={runCommand} />
                <ToolbarButton label="Code block" command="formatBlock" value="pre" icon={Code2} onCommand={runCommand} />
                <ToolbarButton label="Align left" command="justifyLeft" icon={AlignLeft} onCommand={runCommand} />
                <ToolbarButton label="Align center" command="justifyCenter" icon={AlignCenter} onCommand={runCommand} />
                <ToolbarButton label="Align right" command="justifyRight" icon={AlignRight} onCommand={runCommand} />
                <ToolbarButton label="Insert link" command="createLink" icon={Link2} onCommand={runCommand} />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Select
                  ariaLabel="Text style"
                  value={textStyle}
                  options={TEXT_STYLE_OPTIONS}
                  preventFocusLoss
                  buttonClassName="h-9 text-xs font-semibold"
                  onChange={(value) => {
                    setTextStyle(value);
                    runCommand("formatBlock", value);
                  }}
                />
                <Select
                  ariaLabel="Font family"
                  value={fontFamily}
                  options={FONT_FAMILY_OPTIONS}
                  preventFocusLoss
                  buttonClassName="h-9 min-w-[112px] max-w-[136px] text-xs"
                  onChange={(value) => {
                    setFontFamily(value);
                    runCommand("fontName", value);
                  }}
                />
                <Select
                  ariaLabel="Font size"
                  value={fontSize}
                  options={FONT_SIZE_OPTIONS}
                  preventFocusLoss
                  buttonClassName="h-9 text-xs"
                  onChange={(value) => {
                    setFontSize(value);
                    runCommand("fontSize", value);
                  }}
                />
                <label className={`${TOOL} cursor-pointer`} title="Text color" aria-label="Text color"><span className="text-xs font-extrabold">A</span><input type="color" aria-label="Choose text color" defaultValue="#243247" className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0" onChange={(event) => runCommand("foreColor", event.target.value)} /></label>
                <label className={`${TOOL} cursor-pointer`} title="Highlight color" aria-label="Highlight color"><Highlighter size={14} /><input type="color" aria-label="Choose highlight color" defaultValue="#fff1a8" className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0" onChange={(event) => runCommand("hiliteColor", event.target.value)} /></label>
                <ToolbarButton label="Indent" command="indent" icon={Indent} onCommand={runCommand} />
                <ToolbarButton label="Outdent" command="outdent" icon={Outdent} onCommand={runCommand} />
                <ToolbarButton label="Horizontal divider" command="insertHorizontalRule" icon={Minus} onCommand={runCommand} />
                <button type="button" className={TOOL} title="Remove formatting" aria-label="Remove formatting" onMouseDown={(event) => event.preventDefault()} onClick={() => runCommand("removeFormat")}><X size={15} /></button>
              </div>
            </div>
            <div ref={body} contentEditable suppressContentEditableWarning role="textbox" aria-label="Email message" aria-multiline="true" data-placeholder="Write your message here…" className="min-h-[230px] max-h-[42vh] overflow-y-auto px-4 py-4 text-sm leading-7 text-content outline-none empty:before:pointer-events-none empty:before:text-content-subtle empty:before:content-[attr(data-placeholder)] [&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:border-brand [&_blockquote]:pl-4 [&_h2]:my-3 [&_h2]:text-xl [&_h2]:font-extrabold [&_h3]:my-2 [&_h3]:text-lg [&_h3]:font-bold [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-surface-muted [&_pre]:p-3 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6" />
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-line p-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs font-bold text-content"><Paperclip size={15} /> Attachments <span className="font-medium text-content-muted">({files.length}/5 · 600 KB total)</span></div>
              {files.length ? <ul className="mt-2 space-y-1">{files.map((file, index) => <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-2 text-xs text-content-muted"><span className="truncate">{file.name} · {(file.size / 1024).toFixed(1)} KB</span><button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="rounded p-1 hover:bg-surface-muted"><X size={13} /></button></li>)}</ul> : <p className="mt-1 text-[11px] text-content-subtle">Add documents or images to your message.</p>}
            </div>
            <input ref={fileInput} type="file" multiple className="sr-only" onChange={addFiles} />
            <button type="button" disabled={files.length >= 5} onClick={() => fileInput.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface-white px-3 py-2 text-xs font-bold text-content transition hover:bg-surface-muted disabled:opacity-40"><Paperclip size={14} /> Add files</button>
          </div>

          {status ? <p role="status" className={`rounded-xl px-3 py-2 text-xs font-semibold ${/success|sent/i.test(status) ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{status}</p> : null}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <p className="text-[11px] text-content-subtle">Please verify the recipient and message before sending.</p>
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => setOpen(false)} className="rounded-xl border border-line px-4 py-2.5 text-xs font-bold text-content-muted transition hover:bg-surface-muted disabled:opacity-40">Cancel</button>
              <button type="button" disabled={busy || !email} onClick={send} className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60">{busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Send size={14} />} {busy ? "Sending…" : "Send email"}</button>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
