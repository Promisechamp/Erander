import { useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  MessageCircle,
  ReceiptText,
} from "lucide-react";

const CATEGORY_GUIDANCE = {
  shopping: {
    title: "Shopping updates and coordination",

    erander: {
      description:
        "Keep the customer updated throughout the shopping process. Share product availability, photos of suitable alternatives and any price differences before making purchasing decisions.",
      items: [
        "Share photos and details of available alternatives when requested items are unavailable.",
        "Explain price differences and obtain the customer's approval before making substitutions or purchases outside the agreed terms.",
        "Share purchase receipts and relevant photos of purchased items in the chat.",
      ],
    },

    customer: {
      description:
        "Use the chat to communicate your shopping preferences, review available alternatives and respond to updates from the erander.",
      items: [
        "Share product reference images, links or alternative suggestions to help the erander identify what you want.",
        "Review alternative products and confirm whether the erander should proceed with a proposed substitution.",
        "Communicate changes to your preferences or requirements as soon as possible.",
      ],
    },
  },

  delivery: {
    title: "Pickup and delivery coordination",

    erander: {
      description:
        "Keep the customer informed about collection, transit and delivery. Communicate any delays or issues that may affect the agreed delivery.",
      items: [
        "Confirm when the item has been collected and provide relevant progress updates.",
        "Notify the customer about delays, access difficulties or delivery complications.",
        "Confirm successful handover and share appropriate delivery confirmation.",
      ],
    },

    customer: {
      description:
        "Help the erander complete the delivery by providing accurate collection and delivery information and staying available for important updates.",
      items: [
        "Provide accurate pickup details, delivery addresses and recipient information.",
        "Respond to questions or requests for clarification during the delivery.",
        "Confirm receipt of the item or communicate any issue with the handover.",
      ],
    },
  },

  confidential: {
    title: "Confidential document coordination",

    erander: {
      description:
        "Use the chat to coordinate the authorised collection and delivery of confidential documents while protecting their contents and the privacy of everyone involved.",
      items: [
        "Confirm collection and handover arrangements with the customer.",
        "Keep the customer informed about progress and any issues affecting the authorised delivery.",
        "Do not photograph or upload confidential document contents, identity details or sensitive pages as proof.",
      ],
      sensitive: true,
    },

    customer: {
      description:
        "Provide the necessary collection and recipient instructions. Use the chat to coordinate the handover and address any issues without exposing confidential document contents.",
      items: [
        "Provide accurate collection instructions and identify the authorised recipient.",
        "Communicate any special handling or handover requirements before the errand begins.",
        "Confirm successful receipt or report any handover issue through the chat.",
      ],
    },
  },

  pickup: {
    title: "Pickup and handover coordination",

    erander: {
      description:
        "Keep the customer informed about collection and handover. Report any problems encountered and confirm when the item reaches its intended recipient.",
      items: [
        "Confirm when the item has been collected.",
        "Provide updates if collection or handover is delayed or unsuccessful.",
        "Confirm the handover and share appropriate photos when permitted.",
      ],
    },

    customer: {
      description:
        "Help coordinate the collection by providing accurate instructions and communicating any changes to the pickup or handover arrangements.",
      items: [
        "Provide accurate pickup details and any necessary collection instructions.",
        "Share relevant reference images or information that will help identify the item.",
        "Confirm successful handover or report any issue with the collection or delivery.",
      ],
    },
  },

  home_help: {
    title: "Home task coordination",

    erander: {
      description:
        "Keep the customer informed about task progress, materials and any issues that may affect the agreed work.",
      items: [
        "Provide progress updates and explain any difficulties encountered.",
        "Request approval before changing the agreed task, using additional materials or incurring extra costs.",
        "Share appropriate progress or completion photos when agreed with the customer.",
      ],
    },

    customer: {
      description:
        "Communicate your expectations, provide relevant instructions and respond to requests for clarification or approval as the work progresses.",
      items: [
        "Share reference images or additional instructions that clarify the expected result.",
        "Discuss proposed changes to the task or additional costs before approving them.",
        "Communicate any concerns or changes to your requirements promptly.",
      ],
    },
  },

  personal_assistance: {
    title: "Personal assistance coordination",

    erander: {
      description:
        "Keep the customer informed about the progress of the requested task and communicate any decisions or issues that require their input.",
      items: [
        "Provide updates as important stages of the task are completed.",
        "Ask for clarification or approval before acting on instructions outside the agreed scope.",
        "Share relevant receipts, confirmations or other appropriate task updates.",
      ],
    },

    customer: {
      description:
        "Provide the information and direction needed to complete the task. Stay available to clarify instructions and respond to important updates.",
      items: [
        "Share relevant references, preferences and additional instructions.",
        "Respond to questions and approve any proposed changes to the agreed task.",
        "Communicate new information or changes that may affect how the task should be completed.",
      ],
    },
  },

  business_support: {
    title: "Business errand coordination",

    erander: {
      description:
        "Keep the authorised business contact informed about progress, purchases, approvals and any issues affecting the agreed business errand.",
      items: [
        "Provide updates and request approval before making unapproved purchases or changing the agreed scope.",
        "Share relevant receipts, purchase details and appropriate progress evidence.",
        "Avoid disclosing unrelated confidential business information.",
      ],
    },

    customer: {
      description:
        "Provide clear business instructions and ensure the erander has the necessary information and approvals to complete the errand.",
      items: [
        "Share relevant references, specifications and authorised instructions.",
        "Review purchase options or proposed changes and provide approval where required.",
        "Communicate changes to business requirements and any additional instructions through the chat.",
      ],
    },
  },

  other: {
    title: "Errand progress and coordination",

    erander: {
      description:
        "Keep the customer informed about progress, important decisions and any issues that could affect the agreed errand.",
      items: [
        "Provide updates at important stages of the errand.",
        "Ask for clarification or approval before making changes to the agreed scope.",
        "Share relevant receipts, photos or handover confirmation when appropriate.",
      ],
    },

    customer: {
      description:
        "Provide the information and direction needed to complete the errand. Use the chat to clarify instructions and communicate any changes.",
      items: [
        "Share relevant reference images, links or additional instructions.",
        "Respond to questions and review proposed changes before the erander proceeds.",
        "Communicate new requirements or concerns as soon as possible.",
      ],
    },
  },
};

export default function ErrandChatExecutionGuide({
  errand,
  role = "customer",
  onOpenChat,
}) {
  const [openingChat, setOpeningChat] = useState(false);

  if (!errand || typeof onOpenChat !== "function") return null;

  const category = String(errand.category || "other").toLowerCase();
  const guidance =
    CATEGORY_GUIDANCE[category] || CATEGORY_GUIDANCE.other;

  const isErander = role === "erander";
  const roleGuidance = isErander
    ? guidance.erander
    : guidance.customer;

  const handleOpenChat = async () => {
    if (openingChat) return;

    try {
      setOpeningChat(true);
      await onOpenChat();
    } finally {
      setOpeningChat(false);
    }
  };

  return (
    <section className="rounded-2xl border border-line bg-surface-white p-5 shadow-erander-card sm:p-6">
      {/* HEADER */}
      <div>
        <div className="flex items-center gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-pale text-brand-green">
            <MessageCircle size={21} aria-hidden="true" />
          </div>

          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-content-subtle">
              Execution and completion
            </p>

            <h2 className="mt-1 text-base font-extrabold text-content">
              {guidance.title}
            </h2>
          </div>
        </div>

        <p className="mt-3 text-sm leading-6 text-content-muted">
          {roleGuidance.description}
        </p>
      </div>

      {/* ROLE-SPECIFIC INSTRUCTIONS */}
      <ul className="mt-5 space-y-3">
        {roleGuidance.items.map((item, index) => {
          const Icon =
            roleGuidance.sensitive && index === 2
              ? AlertTriangle
              : category === "shopping" &&
                  isErander &&
                  index === 2
                ? ReceiptText
                : CheckCircle2;

          const iconClass =
            roleGuidance.sensitive && index === 2
              ? "text-amber-600"
              : "text-brand-green";

          return (
            <li
              key={item}
              className="flex items-start gap-2.5 text-sm leading-6 text-content"
            >
              <Icon
                size={17}
                className={`mt-1 shrink-0 ${iconClass}`}
                aria-hidden="true"
              />

              <span>{item}</span>
            </li>
          );
        })}
      </ul>

      {/* CHAT INFORMATION AND ACTION */}
      <div className="mt-5 flex flex-col gap-4 rounded-xl bg-surface-muted p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 text-xs leading-5 text-content-muted">
          <Camera
            size={17}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />

          <p>
            {isErander
              ? "Share relevant progress updates, receipts and appropriate images with the customer through this errand chat."
              : "Share instructions, references, approvals and feedback with the erander through this errand chat."}
            {" "}There is no separate evidence-upload area.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenChat}
          disabled={openingChat}
          aria-busy={openingChat}
          className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-green px-5 py-2.5 text-sm font-bold text-brand shadow-sm transition hover:brightness-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
        >
          {openingChat ? (
            <>
              <Loader2
                size={16}
                className="animate-spin"
                aria-hidden="true"
              />
              Opening chat…
            </>
          ) : (
            <>
              <MessageCircle size={16} aria-hidden="true" />
              Open errand chat
            </>
          )}
        </button>
      </div>
    </section>
  );
}