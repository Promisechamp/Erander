import LegalLayout, { LEGAL } from "./LegalLayout";

const doc = {
  title: "Terms of Service",
  intro:
    "These terms govern your use of ERANDER, a marketplace that connects people who need errands done with people who are willing to do them. Please read them before creating an account.",
  sections: [
    {
      id: "about",
      title: "About ERANDER and these terms",
      blocks: [
        `ERANDER is operated by ${LEGAL.company} ("ERANDER", "we", "us"), of ${LEGAL.address}. By creating an account or using our website, apps or services (the "Platform"), you agree to these terms and to our Privacy Policy. If you do not agree, do not use the Platform.`,
        "If you use ERANDER on behalf of a business, you agree to these terms for that business and confirm that you are authorised to do so.",
      ],
    },
    {
      id: "eligibility",
      title: "Eligibility and your account",
      blocks: [
        {
          list: [
            "You must be at least 18 and able to enter a binding contract in your country.",
            "Information you give us, including your name, contact details, address and payout details, must be accurate and kept up to date.",
            "You are responsible for your password and for activity on your account. Tell us promptly if you think someone else has accessed it.",
            "You may hold the roles of customer, Erander, or both. Some features, such as sending offers, may require extra steps, including verification.",
            "Do not create accounts for someone else, share your account, or open a new account to avoid a restriction or suspension.",
          ],
        },
      ],
    },
    {
      id: "how-it-works",
      title: "How the marketplace works",
      blocks: [
        "ERANDER provides the technology that lets customers post errands, lets Eranders send offers, and lets both sides communicate, agree terms and complete payment. We are not a party to the agreement between a customer and an Erander, and we do not perform errands ourselves.",
        "Eranders are independent. They are not our employees, agents or partners, and they decide whether to send offers, what to charge and how to carry out an errand within the terms agreed. We do not guarantee that any errand will receive an offer, be completed, or be completed to your satisfaction.",
      ],
    },
    {
      id: "errands-offers",
      title: "Posting errands and making offers",
      blocks: [
        {
          list: [
            "Customers must describe an errand accurately, including locations, timing, size or weight of items, and anything unusual or fragile.",
            "Eranders respond with offers and may propose counter terms. An offer you accept, together with the errand details at that point, forms the agreement between you and the other user.",
            "Changes to an errand after offers are received may require offers to be updated or re-accepted. The version of the errand that was accepted is the one that applies.",
            "Customers and Eranders must honour agreed terms. If you cannot, cancel through the Platform as early as possible and tell the other person.",
          ],
        },
      ],
    },
    {
      id: "conduct",
      title: "Prohibited errands and conduct",
      blocks: [
        "You must not post, accept or carry out an errand that is unlawful or that involves:",
        {
          list: [
            "illegal goods or services, controlled drugs, weapons, explosives or stolen property;",
            "hazardous, regulated or restricted items that you are not licensed to handle or transport;",
            "anything that puts a person or animal at risk, or that harasses, threatens or deceives someone;",
            "moving money, cash or valuables for third parties in a way that could facilitate fraud or money laundering.",
          ],
        },
        "You also must not:",
        {
          list: [
            "arrange or take payment for an errand outside the Platform to avoid fees or protections, or ask others to do so;",
            "post fake, misleading or paid-for reviews, or manipulate ratings;",
            "scrape, copy, reverse engineer or interfere with the Platform, or use it to send spam;",
            "share another person's private information without permission;",
            "use the Platform in breach of any law, or to infringe someone else's rights.",
          ],
        },
        "We may remove content, cancel errands, restrict features or suspend accounts that we reasonably believe break these rules.",
      ],
    },
    {
      id: "payments",
      title: "Payments, wallet and fees",
      blocks: [
        "Payments are processed by our payment partner, currently Paystack, and other providers we may add. We do not store full card details. Your use of a payment provider is also subject to its own terms.",
        {
          list: [
            "Prices are shown in the currency of the errand. Supported currencies may change over time.",
            "Your ERANDER wallet shows balances that you have funded or earned on the Platform. It is a record of amounts held on the Platform for use on ERANDER. It is not a bank account, does not earn interest, and is not a deposit protected by a deposit insurance scheme.",
            "When you fund an errand, the funds are held on the Platform and released to the Erander according to the completion and release process shown in the app. Releases may require confirmation from the customer or review by us.",
            "Platform fees, payment-processing charges and any other costs applicable to an errand are shown before you confirm. By confirming, you accept them.",
            "Eranders can request a withdrawal of available earnings to a bank account in their name. We may require verification, may apply minimum amounts or processing times, and may delay or refuse a withdrawal where we suspect fraud or are required to by law.",
            "You are responsible for any taxes that apply to what you earn or spend through the Platform.",
          ],
        },
      ],
    },
    {
      id: "refunds",
      title: "Cancellations, refunds and disputes",
      blocks: [
        "If an errand is cancelled or not completed, any funded amount that has not been released is returned to the payer according to the cancellation and refund rules shown in the app at that time. Refunds go back to your ERANDER wallet or to the original payment method, depending on the case.",
        "If you pay more than the amount due, the difference is handled as an overpayment and refunded or credited after review.",
        "If something goes wrong, first raise it with the other person in the errand chat. If you cannot resolve it, open a support ticket from the errand. We may review messages, evidence and payment records, and may decide to release, hold or refund funds. Our decision is made in good faith on the information available and does not affect rights you have under the law.",
      ],
    },
    {
      id: "deposits",
      title: "Security deposits",
      blocks: [
        "We may require an Erander to maintain a security deposit before accepting certain errands, such as high-value ones. The deposit, or part of it, may be reserved while an errand is in progress.",
        "If an errand causes a loss that is the Erander's responsibility, for example lost or damaged items, a claim may be made against the deposit after review. The Erander can respond to a claim. Amounts not needed to settle a claim are released as described in the app.",
      ],
    },
    {
      id: "business",
      title: "Business accounts",
      blocks: [
        "A business account lets an organisation invite members, set budgets and spending limits, and require approvals for errands. The business is responsible for its members' use of the account, for the accuracy of its information, and for payments made under its budgets.",
        "Business administrators can see activity, errands and spending within the business workspace. Members should expect that what they do in that workspace is visible to the business.",
      ],
    },
    {
      id: "content",
      title: "Messages, content and reviews",
      blocks: [
        "You keep ownership of what you post, including errand descriptions, photos, messages and reviews. You give ERANDER a worldwide, non-exclusive licence to host, display and use that content to run, secure and improve the Platform and to enforce these terms.",
        "Reviews must reflect your genuine experience. Messages in errand chats may be reviewed by us when a report is made, a dispute is opened, or where needed for safety or legal reasons. You can report a message or conversation from within the chat.",
      ],
    },
    {
      id: "safety",
      title: "Verification, safety and your responsibility",
      blocks: [
        "We may ask users to verify their identity, contact details, payout details or business information. Verification helps build trust but is not a guarantee about a person's conduct, ability or intentions.",
        {
          list: [
            "Use your own judgement. Meet in safe places, do not share more personal information than the errand needs, and report anything that worries you.",
            "Customers are responsible for the legality and safety of the items and tasks they ask for. Eranders are responsible for how they carry out an errand and for complying with the law while doing so.",
            "ERANDER does not insure items or people. Ask the other person about any insurance you need before agreeing to an errand involving valuable or fragile goods.",
          ],
        },
        "In an emergency, contact local emergency services first.",
      ],
    },
    {
      id: "ip",
      title: "Our intellectual property",
      blocks: [
        "The Platform, including its software, design, logos and text, belongs to us or our licensors. We give you a limited, revocable, non-transferable right to use it in line with these terms. You may not copy or exploit it beyond that.",
      ],
    },
    {
      id: "third-party",
      title: "Third-party services",
      blocks: [
        "The Platform relies on third parties such as payment providers, email and hosting services, and maps or location tools. We are not responsible for their services, and they may have their own terms.",
      ],
    },
    {
      id: "suspension",
      title: "Suspension and ending your account",
      blocks: [
        "You can stop using ERANDER and ask us to close your account at any time, once any open errands, payments and claims are settled.",
        "We may restrict, suspend or close an account, or remove access to features, if you break these terms, create risk for others, fail verification, or if we are required to by law. Where reasonable, we will explain why. Closing an account does not cancel amounts already owed, and some records must be kept as described in our Privacy Policy.",
      ],
    },
    {
      id: "disclaimers",
      title: "Disclaimers",
      blocks: [
        "The Platform is provided on an \"as is\" and \"as available\" basis. To the extent permitted by law, we do not promise that it will be uninterrupted or error free, that errands will be completed, or that any user is reliable or suitable for your needs.",
      ],
    },
    {
      id: "liability",
      title: "Limits on our liability",
      blocks: [
        "Nothing in these terms excludes or limits liability that cannot be excluded or limited by law, including liability for death or personal injury caused by our negligence, or for fraud.",
        "Subject to that, and to the extent permitted by law, we are not liable for loss arising from an agreement between users, for acts or omissions of customers or Eranders, or for indirect or consequential losses such as lost profits. Our total liability to you for claims connected with the Platform is limited to the greater of the fees you paid to us in the 12 months before the claim and [amount to be confirmed].",
      ],
    },
    {
      id: "indemnity",
      title: "Your responsibility to us",
      blocks: [
        "You agree to compensate us for losses, claims and costs that result from your breach of these terms, your misuse of the Platform, or content you post that infringes someone else's rights, except to the extent we caused them.",
      ],
    },
    {
      id: "changes",
      title: "Changes to the Platform and these terms",
      blocks: [
        "We may change the Platform and these terms, for example to add features, reflect legal requirements or change fees. For material changes we will notify you in the app or by email before they take effect. If you keep using ERANDER after the effective date, you accept the updated terms. If you do not agree, you can close your account.",
      ],
    },
    {
      id: "law",
      title: "Governing law and disputes",
      blocks: [
        "These terms are governed by the laws of [Federal Republic of Nigeria]. Courts in [Lagos State] have jurisdiction over disputes, unless mandatory consumer law in your country gives you the right to bring a claim elsewhere.",
        "Before starting formal proceedings, please contact us so that we can try to resolve the issue informally.",
      ],
    },
    {
      id: "contact",
      title: "Contact us",
      blocks: [
        `Questions about these terms: ${LEGAL.supportEmail}. Postal address: ${LEGAL.company}, ${LEGAL.address}.`,
      ],
    },
  ],
};

export default function Terms() {
  return <LegalLayout doc={doc} other={{ to: "/privacy", label: "Privacy Policy" }} />;
}
