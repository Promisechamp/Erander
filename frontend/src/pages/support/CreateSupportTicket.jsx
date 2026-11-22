import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Briefcase,
  CheckCircle2,
  CreditCard,
  FileText,
  Flag,
  Inbox,
  LifeBuoy,
  Loader2,
  MessageSquare,
  Package,
  Shield,
  ShieldCheck,
  User,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";

import DashboardLayout from "@/components/layout/DashboardLayout";
import Modal from "@/components/Modal";
import Select from "@/components/Select";
import { createSupportTicket } from "@/services/support/supportApi";

/* -------------------------------------------------------------------------- */
/*                                  CONSTANTS                                 */
/* -------------------------------------------------------------------------- */

const EASE = [0.22, 1, 0.36, 1];

const CATEGORIES = [
  { value: "account", label: "Account", description: "Login, email, or profile issues", icon: User },
  { value: "verification", label: "Verification", description: "ID or account verification", icon: ShieldCheck },
  { value: "payment", label: "Payment", description: "Funding or payment problems", icon: CreditCard },
  { value: "wallet", label: "Wallet", description: "Balance or transaction issues", icon: Wallet },
  { value: "withdrawal", label: "Withdrawal", description: "Withdrawal problems", icon: Banknote },
  { value: "errand", label: "Errand", description: "Errand-specific problems", icon: FileText },
  { value: "erander", label: "Erander", description: "Issues with an erander", icon: Briefcase },
  { value: "customer", label: "Customer", description: "Issues with a customer", icon: Users },
  { value: "missing_item", label: "Missing item", description: "An item was not delivered", icon: Inbox },
  { value: "damaged_item", label: "Damaged item", description: "An item arrived damaged", icon: Package },
  { value: "technical", label: "Technical issue", description: "App or site bugs", icon: Wrench },
  { value: "safety", label: "Safety", description: "Safety or security concern", icon: Shield },
  { value: "fraud", label: "Fraud or suspicious activity", description: "Suspected fraud", icon: AlertTriangle },
  { value: "chat", label: "Chat or message", description: "Report a conversation or message", icon: MessageSquare },
  { value: "other", label: "Other", description: "Something else", icon: LifeBuoy },
];

const PRIORITIES = [
  { value: "low", label: "Low", description: "Non-urgent, can wait" },
  { value: "normal", label: "Normal", description: "Standard response time" },
  { value: "high", label: "High", description: "Needs attention soon" },
  { value: "urgent", label: "Urgent", description: "Requires immediate action" },
];

const CHAT_REPORT_REASONS = [
  { value: "fraud_scam", label: "Fraud or scam attempt", category: "fraud", priority: "high" },
  { value: "off_platform_contact", label: "Attempt to move payment or communication off-platform", category: "chat" },
  { value: "harassment", label: "Harassment or unwanted contact", category: "safety", priority: "high" },
  { value: "abuse", label: "Abusive or threatening language", category: "safety", priority: "high" },
  { value: "unsafe_request", label: "Unsafe or prohibited request", category: "safety", priority: "high" },
  { value: "spam", label: "Spam or repeated unwanted messages", category: "chat" },
  { value: "other", label: "Something else", category: "chat" },
];

const PRIORITY_DOT = {
  low: "bg-[var(--erander-text-subtle)]",
  normal: "bg-[var(--erander-success)]",
  high: "bg-[var(--erander-warning)]",
  urgent: "bg-[var(--erander-danger)]",
};

const sectionReveal = (i = 0) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.42, delay: 0.035 + i * 0.045, ease: EASE },
});

const cn = (...classes) => classes.filter(Boolean).join(" ");

const LABEL = "mb-2 flex items-center gap-1.5 text-sm font-extrabold text-[var(--erander-text)]";

const FORM_ID = "create-support-ticket-form";

/* -------------------------------------------------------------------------- */
/*                                   HELPERS                                  */
/* -------------------------------------------------------------------------- */

function getTicketFromResponse(response) {
  return response?.ticket || response?.data?.ticket || response?.data || response;
}

function getApiErrorMessage(error) {
  return (
    error?.response?.data?.message ||
    error?.data?.message ||
    error?.message ||
    "We couldn't submit your support request. Please try again."
  );
}

function getErrandId(errand) {
  return errand?.id || errand?.erand_id || errand?.errand_id || null;
}

function getErrandTitle(errand) {
  return errand?.title || errand?.errand_title || errand?.name || "Errand details unavailable";
}

function getReference(errand) {
  return errand?.reference_code || errand?.reference || getErrandId(errand) || "";
}

function getTransactionDescription(reportingAbout) {
  if (!reportingAbout) return "";
  return reportingAbout.description || [
    "WALLET TRANSACTION REPORT",
    "",
    `Transaction type: ${reportingAbout.title || "Transaction"}`,
    `Amount: ${reportingAbout.amount || "Not available"}`,
    `Status: ${reportingAbout.status || "Not available"}`,
    `Reference: ${reportingAbout.reference || "Not available"}`,
    `Transaction ID: ${reportingAbout.transactionId || "Not available"}`,
    `Date: ${reportingAbout.date || "Not available"}`,
    reportingAbout.withdrawalRequestId ? `Withdrawal request ID: ${reportingAbout.withdrawalRequestId}` : "",
    reportingAbout.bankName ? `Destination bank: ${reportingAbout.bankName}` : "",
    reportingAbout.accountLast4 ? `Destination account ending: ${reportingAbout.accountLast4}` : "",
    reportingAbout.reason ? `Recorded reason: ${reportingAbout.reason}` : "",
  ].filter(Boolean).join("\n");
}

function getChatReason(reasonCode) {
  return (
    CHAT_REPORT_REASONS.find((reason) => reason.value === reasonCode) ||
    CHAT_REPORT_REASONS[CHAT_REPORT_REASONS.length - 1]
  );
}

function getChatSubject(chatReport) {
  if (!chatReport) return "";
  const target = chatReport.otherDisplayName || "conversation";
  return `Chat report: ${target}`;
}

/* -------------------------------------------------------------------------- */
/*                              SHARED SUB-UI                                 */
/* -------------------------------------------------------------------------- */

function FieldLabel({ htmlFor, children, required }) {
  return (
    <label htmlFor={htmlFor} className={LABEL}>
      <span>{children}</span>
      {required ? <span className="text-[var(--erander-danger)]" aria-hidden="true">*</span> : null}
    </label>
  );
}

function FieldError({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs font-semibold text-[var(--erander-danger-text)]">
      <AlertCircle size={13} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function RequestTypeTile({ active, onClick, icon: Icon, title, description }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "group flex items-start gap-3 rounded-2xl border p-4 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)]",
        active
          ? "border-[var(--erander-brand)] bg-[var(--erander-action-soft)] ring-2 ring-[var(--erander-action-ring)]"
          : "border-[var(--erander-border)] bg-white hover:border-[var(--erander-border-strong)] hover:bg-[var(--erander-surface-muted)]/40"
      )}
    >
      <span
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition",
          active
            ? "bg-[var(--erander-brand)] text-[var(--erander-signal)]"
            : "bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)] group-hover:text-[var(--erander-text)]"
        )}
      >
        <Icon size={18} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="text-sm font-extrabold text-[var(--erander-text)]">{title}</span>
          {active ? (
            <CheckCircle2 size={16} className="shrink-0 text-[var(--erander-brand)]" aria-hidden="true" />
          ) : null}
        </span>
        <span className="mt-1 block text-xs leading-5 text-[var(--erander-text-muted)]">
          {description}
        </span>
      </span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*                            REPORTING CONTEXT                               */
/* -------------------------------------------------------------------------- */

function ReportingAboutCard({ reportingAbout, errand, chatReport }) {
  /* ── Wallet transaction ─────────────────────────────────── */
  if (reportingAbout) {
    return (
      <div className="overflow-hidden rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-action-soft)]/60">
        <div className="flex items-start gap-3.5 p-4 sm:p-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--erander-brand)] text-[var(--erander-signal)] shadow-sm">
            <Wallet size={20} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[var(--erander-text-muted)]">
              Reporting about
            </p>
            <h3 className="mt-1 text-sm font-extrabold text-[var(--erander-text)]">
              Wallet transaction
            </h3>
            <p className="mt-0.5 break-words text-sm leading-5 text-[var(--erander-text-muted)]">
              {reportingAbout.title || "Transaction"}
            </p>
          </div>
          {reportingAbout.amount ? (
            <p className="shrink-0 text-base font-extrabold tabular-nums text-[var(--erander-text)]">
              {reportingAbout.amount}
            </p>
          ) : null}
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[var(--erander-border)] bg-white/70 p-4 sm:p-5">
          {[
            ["Status", reportingAbout.status],
            ["Reference", reportingAbout.reference],
            ["Transaction ID", reportingAbout.transactionId],
            ["Date", reportingAbout.date],
            ["Withdrawal request", reportingAbout.withdrawalRequestId],
            ["Bank", reportingAbout.bankName],
          ]
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-[10px] font-bold uppercase tracking-wide text-[var(--erander-text-muted)]">
                  {label}
                </dt>
                <dd className="mt-1 break-all text-xs font-bold text-[var(--erander-text)]">
                  {value}
                </dd>
              </div>
            ))}
        </dl>
        <p className="border-t border-[var(--erander-border)] bg-white/50 px-4 py-3 text-[11px] leading-5 text-[var(--erander-text-muted)] sm:px-5">
          These transaction details will be included with your request so the support team can investigate the correct record.
        </p>
      </div>
    );
  }

  /* ── Chat conversation ──────────────────────────────────── */
  if (chatReport) {
    const reason = getChatReason(chatReport.reasonCode);
    const chatIdShort = chatReport.chatId ? `${String(chatReport.chatId).slice(0, 8)}…` : null;
    const messageMeta = chatReport.messageId ? "Specific message reported" : "Whole conversation";

    return (
      <div className="overflow-hidden rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-action-soft)]/60">
        <div className="flex items-start gap-3.5 p-4 sm:p-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--erander-brand)] text-[var(--erander-signal)] shadow-sm">
            <MessageSquare size={20} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[var(--erander-text-muted)]">
              Reporting about
            </p>
            <h3 className="mt-1 text-sm font-extrabold text-[var(--erander-text)]">
              Chat conversation
            </h3>
            <p className="mt-0.5 break-words text-sm leading-5 text-[var(--erander-text-muted)]">
              with {chatReport.otherDisplayName || "another party"}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[var(--erander-border)] bg-white/70 p-4 sm:p-5">
          {chatReport.errand?.title ? (
            <div className="col-span-2 min-w-0">
              <dt className="text-[10px] font-bold uppercase tracking-wide text-[var(--erander-text-muted)]">
                Errand
              </dt>
              <dd className="mt-1 break-words text-xs font-bold text-[var(--erander-text)]">
                {chatReport.errand.title}
              </dd>
            </div>
          ) : null}
          {[
            ["Errand reference", chatReport.errand?.reference_code],
            ["Chat", chatIdShort],
            ["Scope", messageMeta],
            ["Reason", reason?.label],
          ]
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-[10px] font-bold uppercase tracking-wide text-[var(--erander-text-muted)]">
                  {label}
                </dt>
                <dd className="mt-1 break-all text-xs font-bold text-[var(--erander-text)]">
                  {value}
                </dd>
              </div>
            ))}
        </dl>

        <p className="border-t border-[var(--erander-border)] bg-white/50 px-4 py-3 text-[11px] leading-5 text-[var(--erander-text-muted)] sm:px-5">
          This conversation is retained by ERANDER and may be reviewed by our trust &amp; safety team.
        </p>
      </div>
    );
  }

  /* ── Errand ─────────────────────────────────────────────── */
  if (!errand) return null;

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-action-soft)]/60">
      <div className="flex items-start gap-3.5 p-4 sm:p-5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--erander-brand)] text-[var(--erander-signal)] shadow-sm">
          <FileText size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[var(--erander-text-muted)]">
            Reporting about
          </p>
          <h3 className="mt-1 break-words text-sm font-extrabold text-[var(--erander-text)]">
            {getErrandTitle(errand)}
          </h3>
          <p className="mt-0.5 break-all text-xs font-medium text-[var(--erander-text-muted)]">
            Reference: {getReference(errand) || "Not available"}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-[var(--erander-border)] bg-white/70 px-4 py-3 sm:px-5">
        <span className="text-xs font-semibold text-[var(--erander-text-muted)]">
          Errand status
        </span>
        <span className="rounded-full bg-[var(--erander-action-soft)] px-3 py-1 text-[11px] font-extrabold capitalize text-[var(--erander-success-dark)]">
          {String(errand.status || "Not available").replaceAll("_", " ")}
        </span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              PAGE HEADER                                   */
/* -------------------------------------------------------------------------- */

function PageHeader({ icon: Icon, title, description, onBack }) {
  return (
    <div className="mb-7">
      <button
        type="button"
        onClick={onBack}
        className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-[var(--erander-text-muted)] transition hover:text-[var(--erander-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] focus-visible:ring-offset-2"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Back
      </button>
      <div className="flex items-start gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--erander-brand)] text-[var(--erander-signal)] shadow-[var(--shadow-erander-card)]">
          <Icon size={24} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--erander-brand)] sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1 max-w-xl text-sm leading-6 text-[var(--erander-text-muted)]">
            {description}
          </p>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    PAGE                                    */
/* -------------------------------------------------------------------------- */

export default function CreateSupportTicket({
  open,
  onClose,
  onCreated,
  errandId,
  errand,
  reportingAbout,
  chatReport,
}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const isControlledModal = typeof open === "boolean";
  const queryErrandId = searchParams.get("errandId");

  const isChatReport = Boolean(chatReport);
  const isWalletReport = Boolean(reportingAbout);

  const initialErrand = useMemo(() => {
    if (reportingAbout) return null;
    if (chatReport) return null;
    if (errand) return errand;
    const id = errandId || queryErrandId;
    if (!id) return null;
    return { id, reference_code: id, title: "Errand details unavailable", status: null };
  }, [reportingAbout, chatReport, errand, errandId, queryErrandId]);

  const isErrandReport = Boolean(initialErrand) && !isWalletReport && !isChatReport;
  const linkedErrandId = isErrandReport ? getErrandId(initialErrand) : null;

  /* ------------------------------ Form state ------------------------------ */

  const defaultChatReason = getChatReason(chatReport?.reasonCode);

  const [ticketType, setTicketType] = useState(
    isErrandReport || isChatReport ? "issue" : "support"
  );
  const [category, setCategory] = useState(
    isWalletReport
      ? reportingAbout.category || "wallet"
      : isErrandReport
        ? "errand"
        : isChatReport
          ? defaultChatReason.category
          : "other"
  );
  const [priority, setPriority] = useState(
    isChatReport ? defaultChatReason.priority || "normal" : "normal"
  );
  const [subject, setSubject] = useState(
    isWalletReport
      ? reportingAbout.subject || "Wallet transaction: Transaction"
      : isErrandReport
        ? `Issue with ${getErrandTitle(initialErrand)}`
        : isChatReport
          ? getChatSubject(chatReport)
          : ""
  );
  const [description, setDescription] = useState(
    isWalletReport ? getTransactionDescription(reportingAbout) : ""
  );
  const [chatReasonCode, setChatReasonCode] = useState(
    chatReport?.reasonCode || "other"
  );
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isWalletReport) {
      setTicketType("support");
      setCategory(reportingAbout.category || "wallet");
      setSubject(reportingAbout.subject || "Wallet transaction: Transaction");
      setDescription(getTransactionDescription(reportingAbout));
    }
  }, [isWalletReport, reportingAbout]);

  useEffect(() => {
    if (!isChatReport) return;
    const reason = getChatReason(chatReasonCode);
    if (reason?.category) setCategory(reason.category);
    if (reason?.priority) setPriority(reason.priority);
  }, [isChatReport, chatReasonCode]);

  const availableCategories = useMemo(() => {
    if (isWalletReport) {
      return CATEGORIES.filter((item) =>
        ["wallet", "payment", "withdrawal", "other"].includes(item.value)
      );
    }
    if (isChatReport) {
      return CATEGORIES.filter((item) =>
        ["chat", "safety", "fraud", "other"].includes(item.value)
      );
    }
    return CATEGORIES;
  }, [isWalletReport, isChatReport]);

  /* ------------------------------- Metadata ------------------------------- */

  const pageIcon = isWalletReport
    ? Wallet
    : isErrandReport
      ? Flag
      : isChatReport
        ? MessageSquare
        : LifeBuoy;

  const pageTitle = isWalletReport
    ? "Report a wallet transaction"
    : isErrandReport
      ? "Report an errand issue"
      : isChatReport
        ? "Report a chat or message"
        : "Contact support";

  const pageDescription = isWalletReport
    ? "Tell us what went wrong with this wallet transaction."
    : isErrandReport
      ? "Describe the problem with this errand so our team can investigate."
      : isChatReport
        ? "Tell us what happened in this conversation so our team can review it."
        : "Send a message to the ERANDER support team.";

  const pageSubtitle = isWalletReport
    ? "Wallet transaction"
    : isErrandReport
      ? `Errand ${getReference(initialErrand) || ""}`.trim()
      : isChatReport
        ? "Chat report"
        : "Support";

  /* ------------------------------ Validation ------------------------------ */

  const validate = () => {
    const nextErrors = {};
    if (!subject.trim()) {
      nextErrors.subject = "Enter a subject for your request.";
    } else if (subject.trim().length < 4) {
      nextErrors.subject = "The subject must be at least 4 characters.";
    }
    if (!description.trim()) {
      nextErrors.description = isChatReport
        ? "Tell us what happened in the conversation."
        : "Describe the issue you need help with.";
    } else if (description.trim().length < 10) {
      nextErrors.description = "Please provide a little more detail (at least 10 characters).";
    }
    if (ticketType === "issue" && !linkedErrandId && !isChatReport && !isWalletReport) {
      nextErrors.errand = "An errand must be linked to report an errand issue.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  /* -------------------------------- Submit -------------------------------- */

  const handleSubmit = async (event) => {
    event?.preventDefault();
    if (submitting || !validate()) return;
    setSubmitting(true);
    try {
      const payload = {
        ticket_type: isWalletReport ? "support" : isChatReport ? "issue" : ticketType,
        category,
        priority,
        subject: subject.trim(),
        description: description.trim(),
      };
      if (!isWalletReport && !isChatReport && ticketType === "issue" && linkedErrandId) {
        payload.errand_id = linkedErrandId;
      }
      if (isChatReport) {
        payload.chat_id = chatReport.chatId;
        if (chatReport.messageId) payload.message_id = chatReport.messageId;
        if (chatReasonCode) payload.reason_code = chatReasonCode;
        if (chatReport.errand?.id) payload.errand_id = chatReport.errand.id;
      }
      const response = await createSupportTicket(payload);
      const ticket = getTicketFromResponse(response);
      toast.success(
        isChatReport
          ? "Your report has been sent to ERANDER for review."
          : "Your support request has been submitted."
      );
      onCreated?.(ticket);
      if (!isControlledModal) {
        const ticketId = ticket?.id || ticket?.ticket?.id || ticket?.ticket_id;
        if (ticketId) navigate(`/dashboard/support/${ticketId}`);
        else navigate("/dashboard/support");
      } else {
        onClose?.();
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  /* -------------------------------- Footer -------------------------------- */

  const footer = (
    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
      <button
        type="button"
        onClick={isControlledModal ? onClose : () => navigate(-1)}
        disabled={submitting}
        className="btn-secondary w-full sm:w-auto"
      >
        Cancel
      </button>
      <button
        type="submit"
        form={FORM_ID}
        disabled={submitting}
        className={cn(
          "w-full sm:w-auto",
          isChatReport ? "btn-primary" : "btn-green"
        )}
      >
        {submitting ? (
          <>
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            Submitting…
          </>
        ) : isChatReport ? (
          <>
            <AlertTriangle size={16} aria-hidden="true" />
            Submit report
          </>
        ) : (
          <>
            <MessageSquare size={16} aria-hidden="true" />
            Submit request
          </>
        )}
      </button>
    </div>
  );

  /* -------------------------------- Fields -------------------------------- */

  const fields = (
    <div className="space-y-5">
      <ReportingAboutCard
        reportingAbout={reportingAbout}
        errand={initialErrand}
        chatReport={chatReport}
      />

      {!isWalletReport && !isErrandReport && !isChatReport ? (
        <div>
          <p className="mb-2 text-sm font-extrabold text-[var(--erander-text)]">Request type</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <RequestTypeTile
              active={ticketType === "support"}
              onClick={() => setTicketType("support")}
              icon={MessageSquare}
              title="General support"
              description="Ask a question or request assistance."
            />
            <RequestTypeTile
              active={ticketType === "issue"}
              onClick={() => setTicketType("issue")}
              icon={Flag}
              title="Report an issue"
              description="Report a problem with an errand."
            />
          </div>
        </div>
      ) : null}

      {isChatReport ? (
        <div>
          <p className={LABEL}>Reason for report</p>
          <Select
            options={CHAT_REPORT_REASONS}
            value={chatReasonCode}
            onChange={(value) => setChatReasonCode(value)}
            placeholder="Choose a reason"
            searchable={false}
            showIcon={false}
            labelKey="label"
            valueKey="value"
          />
          <p className="mt-2 text-xs leading-5 text-[var(--erander-text-muted)]">
            Pick the option that best matches what happened. Every report is reviewed by our team.
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <p className={LABEL}>Category</p>
          <Select
            options={availableCategories}
            value={category}
            onChange={(value) => setCategory(value)}
            placeholder="Choose a category"
            searchPlaceholder="Search categories"
            searchable
            labelKey="label"
            valueKey="value"
            descriptionKey="description"
            showIcon
          />
        </div>
        <div>
          <p className={LABEL}>Priority</p>
          <Select
            options={PRIORITIES}
            value={priority}
            onChange={(value) => setPriority(value)}
            placeholder="Choose priority"
            searchable={false}
            showIcon={false}
            renderValue={(option) =>
              option ? (
                <span className="inline-flex items-center gap-2">
                  <span className={cn("h-2 w-2 rounded-full", PRIORITY_DOT[option.value])} aria-hidden="true" />
                  <span>{option.label}</span>
                </span>
              ) : null
            }
            renderOption={({ option }) => (
              <div className="flex items-start gap-3">
                <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", PRIORITY_DOT[option.value])} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold text-[var(--erander-text)]">{option.label}</p>
                  <p className="mt-0.5 text-xs leading-5 text-[var(--erander-text-muted)]">{option.description}</p>
                </div>
              </div>
            )}
          />
          <p className="mt-2 text-xs leading-5 text-[var(--erander-text-muted)]">
            Use urgent only for safety concerns or suspected fraud.
          </p>
        </div>
      </div>

      <div>
        <FieldLabel htmlFor="support-subject" required>Subject</FieldLabel>
        <input
          id="support-subject"
          type="text"
          value={subject}
          onChange={(event) => {
            setSubject(event.target.value);
            setErrors((previous) => ({ ...previous, subject: "" }));
          }}
          maxLength={160}
          placeholder="Briefly describe what you need help with"
          className="input-pill !h-12 !px-4 !rounded-2xl"
          aria-invalid={Boolean(errors.subject)}
        />
        <FieldError>{errors.subject}</FieldError>
      </div>

      <div>
        <FieldLabel htmlFor="support-description" required>
          {isChatReport ? "What happened?" : "Description"}
        </FieldLabel>
        <textarea
          id="support-description"
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
            setErrors((previous) => ({ ...previous, description: "" }));
          }}
          rows={isWalletReport ? 9 : 7}
          maxLength={10000}
          placeholder={
            isChatReport
              ? "Describe what was said or done that made you report this conversation…"
              : "Explain what happened and what you need help with…"
          }
          className="w-full rounded-2xl border border-[var(--erander-border)] bg-white px-4 py-3 text-sm leading-6 text-[var(--erander-text)] outline-none transition placeholder:text-[var(--erander-text-subtle)] focus:border-[var(--erander-action)] focus:shadow-[var(--ring-action)] min-h-[160px] resize-y"
          aria-invalid={Boolean(errors.description)}
        />
        <FieldError>{errors.description}</FieldError>
        <p className="mt-1.5 text-right text-xs tabular-nums text-[var(--erander-text-subtle)]">
          {description.length.toLocaleString()}/10,000
        </p>
      </div>

      {errors.errand ? (
        <div className="flex items-start gap-2 rounded-2xl border border-[var(--erander-danger-border)] bg-[var(--erander-danger-soft)] p-3 text-sm text-[var(--erander-danger-text)]">
          <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{errors.errand}</span>
        </div>
      ) : null}

      {isWalletReport ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-action-soft)]/60 p-3.5 text-xs leading-5 text-[var(--erander-text-muted)]">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[var(--erander-success-dark)]" aria-hidden="true" />
          <span>
            Transaction details are included above. Add your explanation after the transaction info so the support team understands exactly what happened.
          </span>
        </div>
      ) : null}

      {isChatReport ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--erander-border)] bg-[var(--erander-action-soft)]/60 p-3.5 text-xs leading-5 text-[var(--erander-text-muted)]">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[var(--erander-success-dark)]" aria-hidden="true" />
          <span>
            Submitting this report will not close the conversation. Our trust &amp; safety team will review it and may contact you for more details.
          </span>
        </div>
      ) : null}
    </div>
  );

  /* -------------------------------- Modal -------------------------------- */

  if (isControlledModal) {
    return (
      <Modal
        isOpen={open}
        onClose={onClose}
        icon={pageIcon}
        tone={isChatReport ? "danger" : "success"}
        title={pageTitle}
        subtitle={pageSubtitle}
        description={pageDescription}
        size="lg"
        position="center"
        dismissible={!submitting}
        loading={submitting}
        footer={footer}
      >
        <form id={FORM_ID} onSubmit={handleSubmit} className="pb-1">
          {fields}
        </form>
      </Modal>
    );
  }

  /* ------------------------------ Standalone ------------------------------ */

  return (
    <DashboardLayout>
      <main className="erander-container space-y-5 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
        <motion.header
          {...sectionReveal(0)}
          className="page-hero relative isolate border border-white/10 shadow-[var(--shadow-erander-card)]"
        >
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full border border-white/[0.08]" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-4 -top-12 h-52 w-52 rounded-full border border-white/[0.08]" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-1/4 h-64 w-64 rounded-full bg-[var(--erander-signal)]/[0.06] blur-3xl" />

          <div className="relative">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="mb-4 inline-flex items-center gap-2 text-sm font-bold text-white/70 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-signal)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--erander-brand)]"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Back
            </button>

            <div className="flex items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-[var(--erander-signal)] shadow-sm">
                {(() => {
                  const Icon = pageIcon;
                  return <Icon size={24} aria-hidden="true" />;
                })()}
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/65">
                  ERANDER support
                </p>
                <h1 className="mt-1 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
                  {pageTitle}
                </h1>
                <p className="mt-2 max-w-xl text-sm leading-6 text-white/70 sm:text-[15px]">
                  {pageDescription}
                </p>
              </div>
            </div>
          </div>
        </motion.header>

        <motion.section
          {...sectionReveal(1)}
          className="erander-card overflow-hidden"
        >
          <form id={FORM_ID} onSubmit={handleSubmit}>
            <div className="p-5 sm:p-8">{fields}</div>
            <div className="border-t border-[var(--erander-border-soft)] bg-[var(--erander-surface)] px-5 py-4 sm:px-8">
              {footer}
            </div>
          </form>
        </motion.section>
      </main>
    </DashboardLayout>
  );
}