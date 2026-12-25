import {
  counterLesson, errandTypes, exampleBlocks, flow, h, lesson, list, note, p, rateBlocks,
  safetyLesson, statusLesson, steps, table,
} from "./shared";

export default [
  lesson("getting-started", "Set up your business", "Register and get verified before posting.", () => [
    steps(
      ["Register", "Create a business account from the business sign-up page."],
      ["Complete your details", "Add your business information, logo and addresses in Settings."],
      ["Get verified", "Your business must be verified before it can create Business Errands."],
    ),
    flow("Register", "Verify", "Add team", "Set rules", "Post errands", "Fund", "Report"),
  ]),

  lesson("team-and-permissions", "Your team and permissions", "Decide who can post, approve and spend.", () => [
    p("Open Staff to invite people by email and choose their role."),
    table(["Role", "Typical use"], [
      ["Owner", "Full control of the business account"],
      ["Admin", "Day-to-day management, with standard management permissions by default"],
      ["Manager", "Runs errands; extra permissions are granted explicitly where needed"],
      ["Member", "Only what you grant, such as creating or funding errands"],
    ]),
    note("A permission you switch off for someone is always denied, whatever their role."),
  ]),

  lesson("budgets-and-approvals", "Budgets, limits and approvals", "Keep spending under control.", () => [
    list(
      "Budgets: set them under Budgets.",
      "Spending limits: per errand, daily, weekly or monthly for a member.",
      "Approval policy: require approval for every errand or only above an amount, and name the approvers.",
      "Procurement thresholds: flag large or changed item purchases for an approver.",
    ),
    p("Approval is checked before funding. A request waiting for approval cannot be paid for until an approver reviews it under Approvals."),
  ]),

  lesson("errand-types", "Types of errand", "Choose the right form for the work.", () => [errandTypes]),

  lesson("create-an-errand", "Create a business errand", "Post work on behalf of your business.", () => [
    steps(
      ["Open Errands, then New", "Choose the category first; the form adapts."],
      ["Choose the currency", "NGN, USD, GBP or EUR. Paystack checkout works in NGN only; other currencies need a business wallet balance, and erander deposits and payouts have their own currency limits, so NGN is the safest choice."],
      ["Describe the work", "Title, description, business contact and any procurement instructions."],
      ["Addresses and items", "Use a business address or add one, and list items for shopping."],
      ["Budget, timing and offers", "Set them and choose whether it is listed publicly."],
      ["Submit", "The errand opens for offers."],
    ),
    h("Save time"),
    list(
      "Save a template for errands you repeat, or duplicate an earlier errand.",
      "Keep a list of recurring schedules (weekly, every two weeks, monthly or quarterly) for planned work.",
    ),
  ]),

  lesson("find-and-choose", "Find eranders and choose offers", "Invite favourites or compare public offers.", () => [
    list(
      "Public listing: eranders send offers up to your limit.",
      "Direct assignment: invite an available or favourite erander.",
      "View offers: search, sort, compare side by side, read profiles and chat.",
      "Accept an offer to assign the erander, or send a counter-proposal.",
    ),
  ]),

  counterLesson("business"),

  lesson("funding", "Fund the errand", "Pay from the business wallet or Paystack.", () => [
    steps(
      ["Get approval if needed", "Request it from the errand; an approver decides."],
      ["Choose how to pay", "Business wallet (enough available balance in the errand currency) or Paystack (NGN)."],
      ["Confirm", "The errand shows Funded once confirmed."],
    ),
    p("To top up the business wallet, open Wallet and add funds. Wallet top-ups through Paystack are NGN only."),
    note("Funding needs the fund errands permission and must be within your spending limits."),
  ]),

  lesson("track-and-approve", "Track work and approve purchases", "Check what was bought before signing off.", (rules) => [
    p(`Before starting, the erander secures ${rules.deposit} of the agreed total and requests the errand funds, which an admin approves.`),
    steps(
      ["Follow progress", "Use the errand page and Messages. Your team can also discuss the errand internally."],
      ["Review purchases", "An owner, admin, manager or permitted member approves or disputes each recorded item, with a reason for a dispute."],
      ["Confirm completion", "All recorded purchases must be approved first."],
      ["Review the erander", "Leave a rating after completion."],
    ),
  ]),

  lesson("fees-and-reports", "Fees, records and reports", "What you pay and how to account for it.", (rules) => [
    p("Your business funds the agreed total. Platform commission comes out of the erander's pay, not on top of your total."),
    ...rateBlocks(rules),
    ...exampleBlocks(rules),
    h("Records"),
    list("Wallet shows payments and transactions.", "Reports shows spending and procurement activity.", "Activity and notifications record changes."),
  ]),

  statusLesson,
  safetyLesson,
];
