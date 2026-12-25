import {
  counterLesson, errandTypes, exampleBlocks, flow, h, lesson, list, note, p, rateBlocks,
  safetyLesson, statusLesson, steps, table,
} from "./shared";

export default [
  lesson("getting-started", "Get started as a customer", "Create your account and find your way around.", () => [
    steps(
      ["Register", "Create an account with your name, email and password."],
      ["Complete your profile", "In My profile, choose the customer role (you can also be an erander with the same account) and save your addresses."],
      ["Know the menu", "My errands lists what you posted. Messages holds your chats. My wallet, Activity centre, Settings and Support are under Account."],
    ),
    flow("Post", "Get offers", "Agree a price", "Assign", "Fund", "Work is done", "Confirm"),
  ], ["One account can be both a customer and an erander.", "You cannot send an offer on your own errand."]),

  lesson("errand-types", "Types of errand", "Pick the type that matches your task; the form changes to suit it.", () => [
    errandTypes,
    note("Only shopping errands use an itemised shopping list. Eranders price each item on it."),
  ]),

  lesson("create-an-errand", "Create an errand", "Fill in each part so eranders can price it accurately.", () => [
    steps(
      ["Choose Place an errand", "Then select the errand type."],
      ["Choose the currency", "NGN, USD, GBP or EUR. Card and bank payment currently works in NGN only, so choose NGN unless support has told you otherwise."],
      ["Describe the task", "A clear title (3 to 120 characters), a full description and the type-specific details."],
      ["Add the address", "Use a saved address or enter a new one. Add pickup and drop-off stops with a contact for each where needed."],
      ["Shopping list", "For shopping, add each item, its quantity, your expected unit price and any notes."],
      ["Budget", "Give your estimated budget. With a shopping list, the items cannot exceed it."],
      ["Timing", "Set a preferred date and time and, if you want, when the request expires."],
      ["Offers", "Decide whether to list it publicly and how many offers you will accept (1 to 100)."],
      ["Review and submit", "Check the summary, add reference images if they help, and submit."],
    ),
    h("Editing later"),
    p("You can edit an errand until you accept an offer. You can also Duplicate an errand to post a similar one, Close request to stop new offers, or Remove errand before an agreement exists."),
  ], ["A clear description gets better prices.", "Editing is locked once an offer is accepted or the errand is funded."]),

  lesson("find-an-erander", "Get an erander", "Let eranders come to you, or invite one directly.", () => [
    table(["Way", "How it works"], [
      ["Public listing", "Eranders find your errand and send offers until your limit is reached."],
      ["Direct assignment", "Pick an erander from available eranders or your favourites and send a request."],
      ["Private", "Turn off public listing and use invitations only."],
    ]),
    h("After you send a direct request"),
    list(
      "The erander can accept your item prices, re-propose different ones, or decline.",
      "Accepting does not finalise anything: they add their fees and you accept the latest proposal.",
      "A request expires if it is not answered in time. You can withdraw it, which also stops that erander bidding on this errand.",
    ),
    note("If an erander has already sent you an offer, accept the offer instead of sending a direct request."),
  ]),

  lesson("review-offers", "Review and compare offers", "Understand the offers list and choose well.", () => [
    steps(
      ["Open View offers", "Each offer shows the total, item prices, service fee, delivery fee, other fees, message and photos."],
      ["Search and sort", "Sort by price, fees, closeness to your estimate or newest. Switch between Cards and Table."],
      ["Compare", "Tick two or more offers and choose Compare to see them side by side."],
      ["Check the erander", "Open their profile to see ratings and reviews, or Chat to ask a question."],
      ["Decide", "Accept the offer, or use Modify terms to send a counter-proposal."],
    ),
    note("Once you accept an offer, the other pending offers are closed."),
  ]),

  counterLesson("customer"),

  lesson("fund-the-errand", "Assign and fund", "Lock the agreement and pay safely.", () => [
    steps(
      ["Assign", "Accepting an offer (or assigning an erander who accepted your counter) locks the agreement. The errand shows Awaiting funding."],
      ["Fund errand", "Pay the agreed total through ERANDER. You are redirected to Paystack and returned when the payment is done."],
      ["Check the status", "The errand shows Funded once the payment is confirmed."],
    ),
    note("Never pay the erander directly.", "warning"),
  ]),

  lesson("before-work-starts", "What happens before work starts", "Why a funded errand may not start immediately.", (rules) => [
    flow("You fund", "Erander secures deposit", "Erander requests funds", "Admin approves", "Work starts"),
    steps(
      ["Security deposit", `The erander secures ${rules.deposit} of the agreed total. It protects the errand and is not a charge to you.`],
      ["Errand funds", "The erander asks for the item and delivery money. An ERANDER admin reviews it, and it is released in full."],
      ["Start", "The erander starts the errand and you are notified."],
    ),
  ]),

  lesson("follow-the-work", "Follow the work", "Stay informed while the errand is being done.", () => [
    list(
      "Watch the progress tracker on the errand page.",
      "Use chat for updates, photos and questions.",
      "For shopping, the erander can record what was actually bought, with actual prices, notes and receipts.",
      "Notifications and the Activity centre show every change.",
    ),
  ]),

  lesson("confirm-completion", "Confirm completion and review", "Check the work before you sign it off.", () => [
    steps(
      ["The erander submits", "The errand changes to Awaiting review."],
      ["Check everything", "Inspect the items or result, and review any recorded purchases and receipts. Every recorded purchase must be approved before completion."],
      ["Confirm completion", "Only confirm when you are satisfied. If not, report an issue first."],
      ["Leave a review", "Rate the erander from 1 to 5 stars with optional feedback."],
    ),
  ], ["Confirming completion means you accept the work."]),

  lesson("fees-and-payments", "Fees and payments", "What you pay, and where it goes.", (rules) => [
    p("You pay the agreed total: item costs, service fee, delivery fee and other fees. Platform commission is taken from the erander's pay; it is not added on top of your total."),
    ...rateBlocks(rules),
    ...exampleBlocks(rules),
    note("For a refund, overpayment or payment problem, open a support ticket with your errand reference."),
  ]),

  statusLesson,
  safetyLesson,
];
