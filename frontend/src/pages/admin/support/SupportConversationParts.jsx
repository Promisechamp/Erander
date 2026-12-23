import { LockKeyhole, MessageCircle, ShieldCheck, UserRound } from "lucide-react";
import { formatDate } from "./adminSupportUtils";

/** A single support conversation entry. Internal notes are visually distinct. */
export function SupportMessageCard({ message }) {
  const isInternal = Boolean(message.is_internal);
  const isAdmin = message.sender_type === "admin";
  const senderLabel = isInternal
    ? "Internal note"
    : isAdmin
      ? "ERANDER Support"
      : message.sender_name || "Customer";

  return (
    <div className="flex items-start gap-3">
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${isInternal ? "bg-amber-100 text-amber-800" : isAdmin ? "bg-brand text-white" : "bg-brand-pale text-success-dark"}`}>
        {isInternal ? <LockKeyhole size={17} /> : isAdmin ? <ShieldCheck size={18} /> : <UserRound size={17} />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-extrabold text-brand">{senderLabel}</span>
          {isInternal ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-amber-800">Private</span> : null}
          <span className="text-[11px] text-content-subtle">{formatDate(message.created_at, true)}</span>
        </div>
        <div className={`rounded-2xl border px-4 py-3.5 ${isInternal ? "border-amber-200 bg-amber-50" : isAdmin ? "border-line bg-brand-pale/70" : "border-line bg-surface-white"}`}>
          <p className="whitespace-pre-wrap break-words text-sm leading-7 text-content">{message.message}</p>
        </div>
      </div>
    </div>
  );
}

export function SupportConversationEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-muted text-content-subtle"><MessageCircle size={24} /></div>
      <h3 className="mt-4 font-bold text-brand">No messages yet</h3>
      <p className="mt-1 text-sm text-content-muted">The conversation will appear here when a message is sent.</p>
    </div>
  );
}
