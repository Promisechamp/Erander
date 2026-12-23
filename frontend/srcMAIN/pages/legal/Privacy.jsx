import LegalLayout, { LEGAL } from "./LegalLayout";

const doc = {
  title: "Privacy Policy",
  intro:
    "This policy explains what personal information ERANDER collects, why we use it, who we share it with, and the choices and rights you have.",
  sections: [
    {
      id: "who",
      title: "Who we are",
      blocks: [
        `${LEGAL.company} ("ERANDER", "we", "us") of ${LEGAL.address} is the controller of the personal information described here. You can reach us about privacy at ${LEGAL.privacyEmail}.`,
      ],
    },
    {
      id: "collect",
      title: "Information we collect",
      blocks: [
        "Information you give us:",
        {
          list: [
            "Account and profile details: name, email address, phone number, password, profile photo, country and the roles you use.",
            "Errand details: descriptions, items, pickup and drop-off addresses, timing, budgets, photos or other attachments.",
            "Erander details: service areas, categories, availability and information you add to your discovery profile.",
            "Business details: business name, registration and contact information, members, budgets, limits and approvals.",
            "Messages and content: chat messages and attachments, reviews, support tickets and anything else you send us.",
            "Payout details: the bank account details you add to receive withdrawals.",
            "Verification information we ask for to confirm identity or business details.",
          ],
        },
        "Information created by using ERANDER:",
        {
          list: [
            "Transaction records: wallet balances and movements, errand payments, refunds, settlements, fund releases, withdrawals and security-deposit activity.",
            "Activity records: offers and counter-offers, errand status changes, notifications, response and reliability history, and reports made about chats or users.",
            "Technical information: device and browser type, IP address, log data and security events, collected when you use the Platform.",
          ],
        },
        "Information from others: payment providers confirming the outcome of a payment, other users who mention you in a review, chat or report, and your business where you are added as a member.",
        {
          note: "We do not ask you for card numbers on ERANDER. Card payments are entered on our payment partner's secure page.",
        },
      ],
    },
    {
      id: "use",
      title: "How we use your information and why",
      blocks: [
        {
          list: [
            "To provide the service (contract): create and run your account, match errands with offers, enable chat, take and release payments, handle refunds and withdrawals, and provide support.",
            "To keep the Platform safe and fair (legitimate interests, legal obligations): verify users, prevent fraud and abuse, review reports and disputes, enforce our terms, and keep audit records.",
            "To meet legal and regulatory duties: financial record-keeping, tax, anti-money-laundering checks, and responding to lawful requests.",
            "To communicate with you (contract, legitimate interests, consent where required): service messages, security alerts, and notifications you have chosen to receive.",
            "To improve ERANDER (legitimate interests): understand how features are used, measure performance and plan improvements, generally using aggregated or de-identified data.",
          ],
        },
        "We do not sell your personal information, and we do not use it to show third-party advertising.",
      ],
    },
    {
      id: "visible",
      title: "What other users can see",
      blocks: [
        {
          list: [
            "Your public profile can show your name or business name, photo, country, ratings and reviews, and, for Eranders, service areas and completed-errand information.",
            "Customers see an Erander's offer and profile. Eranders see the errand details needed to make an offer.",
            "Exact addresses, contact details and instructions are shared with the Erander you select, as needed to complete the errand.",
            "Within a business workspace, administrators and approvers can see members' errands, activity and spending.",
          ],
        },
      ],
    },
    {
      id: "share",
      title: "Who we share information with",
      blocks: [
        {
          list: [
            "Payment providers, currently Paystack, to process payments, refunds and withdrawals and to prevent fraud.",
            "Service providers that host our systems, handle authentication and data storage, send email, and provide support tooling. They act on our instructions.",
            "Other users, as described above, and your business if you use a business account.",
            "Professional advisers, auditors and insurers where reasonably needed.",
            "Authorities, courts and regulators where we are required to by law or where needed to protect people, our users or our rights.",
            "A buyer or successor, if ERANDER is involved in a merger, acquisition or sale of assets. We will tell you if your information becomes subject to a different policy.",
          ],
        },
      ],
    },
    {
      id: "cookies",
      title: "Cookies and similar technologies",
      blocks: [
        "We use only what is needed to run the Platform:",
        {
          list: [
            "Session cookies that keep you signed in and protect your account, including for personal, business and admin sessions, plus a \"remember me\" cookie if you choose it.",
            "Security tokens that help protect against cross-site request forgery.",
            "Local storage on your device for settings such as your theme and sidebar layout.",
          ],
        },
        "These are essential for the service to work securely or remember your choices. We do not use advertising cookies. If we add analytics tools later, we will update this policy and ask for consent where the law requires it.",
      ],
    },
    {
      id: "transfers",
      title: "International transfers",
      blocks: [
        "ERANDER operates across borders and our providers may process information in countries other than yours. Where we transfer personal information abroad, we use safeguards required by applicable law, such as contractual protections, so that it receives a comparable level of protection.",
      ],
    },
    {
      id: "retention",
      title: "How long we keep information",
      blocks: [
        "We keep personal information only as long as needed for the purposes above.",
        {
          list: [
            "Account and profile information is kept while your account is open and for a short period after it closes.",
            "Financial, ledger and payment records are kept for the period required by tax, accounting and anti-money-laundering rules.",
            "Messages, reports, support tickets and audit records related to a dispute, claim or safety concern are kept as long as needed to resolve it and protect against future claims.",
            "Security and log data is kept for a limited period unless needed to investigate an incident.",
          ],
        },
        "When we no longer need information, we delete or anonymise it.",
      ],
    },
    {
      id: "security",
      title: "Security",
      blocks: [
        "We use technical and organisational measures to protect your information, including encrypted connections, restricted staff access based on role, session protection and audit logs of sensitive actions. No system is completely secure, so please use a strong, unique password and tell us if you suspect unauthorised access.",
      ],
    },
    {
      id: "rights",
      title: "Your choices and rights",
      blocks: [
        "Depending on where you live, including under the Nigeria Data Protection Act 2023 and, where it applies, the GDPR and UK GDPR, you may have the right to:",
        {
          list: [
            "access the personal information we hold about you and receive a copy;",
            "correct information that is inaccurate or incomplete;",
            "ask us to delete your information, subject to records we must keep;",
            "object to or ask us to restrict certain processing;",
            "receive your information in a portable format;",
            "withdraw consent where we rely on it, without affecting earlier processing;",
            "not be subject to decisions based solely on automated processing that significantly affect you.",
          ],
        },
        `To use these rights, email ${LEGAL.privacyEmail}. We may need to verify your identity first. You can also change your profile details and notification choices in Settings. If you are unhappy with our response, you can complain to the data protection regulator in your country, such as the Nigeria Data Protection Commission.`,
      ],
    },
    {
      id: "notifications",
      title: "Notifications and emails",
      blocks: [
        "We send service emails and in-app notifications about your errands, offers, payments, security and account. You can switch in-app and email notifications on or off in Settings. Some essential messages, such as security notices and legal updates, may still be sent.",
      ],
    },
    {
      id: "children",
      title: "Children",
      blocks: [
        "ERANDER is for people aged 18 and over. We do not knowingly collect personal information from children. If you believe a child has given us information, contact us and we will delete it.",
      ],
    },
    {
      id: "links",
      title: "Links to other sites",
      blocks: [
        "The Platform may link to websites or services run by others, including our payment partner. We are not responsible for their privacy practices, so please read their policies.",
      ],
    },
    {
      id: "changes",
      title: "Changes to this policy",
      blocks: [
        "We may update this policy as our service or the law changes. We will post the new version here with a new date and, for significant changes, notify you in the app or by email.",
      ],
    },
    {
      id: "contact",
      title: "Contact us",
      blocks: [
        `Privacy questions or requests: ${LEGAL.privacyEmail}. General support: ${LEGAL.supportEmail}. Postal address: ${LEGAL.company}, ${LEGAL.address}.`,
      ],
    },
  ],
};

export default function Privacy() {
  return <LegalLayout doc={doc} other={{ to: "/terms", label: "Terms of Service" }} />;
}
