import {
  counterLesson, errandTypes, exampleBlocks, expensesBlocks, flow, h, lesson, list, note, p,
  rateBlocks, safetyLesson, statusLesson, steps, table,
} from "./shared";

export default [
  lesson("getting-started", "Become an erander", "Set up your account so customers can find and trust you.", () => [
    steps(
      ["Register", "Create your account."],
      ["Choose the erander role", "In My profile, select erander (you can keep the customer role too) and complete the verification asked of you."],
      ["Set up discovery", "Add the areas you serve, the errand types you do and your availability."],
      ["Add a bank account", "In My wallet, add and verify a Naira bank account and make it the default. Errand funds cannot be released without it."],
    ),
    flow("Find work", "Send offer", "Agree", "Get assigned", "Secure deposit", "Do the errand", "Get paid"),
  ], ["A complete profile wins more work.", "Add your bank account early."]),

  lesson("errand-types", "Types of errand you can take", "Know what each type asks of you.", () => [errandTypes]),

  lesson("find-errands", "Search for errands", "Use search, filters and sorting to find work that suits you.", () => [
    steps(
      ["Open Available errands", "It lists open public errands other people posted."],
      ["Search", "By title, description or reference code."],
      ["Filter and sort", "Filter by type. Sort by recently posted, oldest, highest or lowest budget, or scheduled soonest."],
      ["Read carefully", "Check the address, items, budget, schedule and instructions before pricing."],
    ),
    note("An errand leaves the list when it is closed, expired, assigned, made private or has reached its offer limit. Act early on the ones you want."),
  ]),

  lesson("send-an-offer", "Apply: send an offer", "Price the errand so the customer can say yes.", (rules) => [
    steps(
      ["Price the items", "Enter a unit price for every item, or the errand cost when there is no list."],
      ["Add your fees", "Service fee, delivery or transport, and other fees."],
      ["Explain", "Write a short message and attach photos if useful."],
      ["Check the total and submit", "The customer is notified."],
    ),
    p(`Your service fee and other fees are your pay, less commission (currently ${rules.commission} standard). Item and delivery money is released to you to do the errand.`),
  ], ["One offer per errand.", "Quote all your costs; the agreed total is what gets funded."]),

  lesson("manage-offers", "Manage your offers", "Follow every offer to its outcome.", () => [
    p("My offers lists everything you have sent. Open one to see the errand, your terms, the chat and the negotiation history."),
    table(["Offer status", "Meaning"], [
      ["Pending", "Waiting. You can edit or withdraw it."],
      ["Accepted", "You were chosen."],
      ["Rejected", "The customer declined it."],
      ["Superseded", "Another offer was chosen."],
      ["Withdrawn", "You took it back."],
      ["Expired", "Its time ran out."],
    ]),
  ]),

  counterLesson("erander"),

  lesson("direct-assignments", "Direct assignment requests", "Answer a customer who picked you.", () => [
    table(["Choice", "What happens"], [
      ["Accept prices", "You agree to the customer's item prices, then add your service, delivery and other fees."],
      ["Re-propose", "You send your own item prices and fees."],
      ["Decline", "The request ends and the customer can choose someone else."],
    ]),
    note("Accepting a request does not assign the errand. The customer must accept your latest proposal. Requests expire if you do not answer in time.", "warning"),
  ]),

  lesson("security-deposit", "The security deposit", "Secure the errand after you are assigned and it is funded.", (rules) => [
    p(`You secure ${rules.deposit} of the agreed total. ${rules.depositIsNotFee ? "It is not a fee: it is held as security for the errand." : "It is held as security for the errand."}`),
    steps(
      ["Open the errand", "After the customer funds it, choose to fund your security deposit."],
      ["Choose how to pay", "NGN: your wallet, Paystack, or part of each. USD: wallet only. Other currencies are not supported yet."],
      ["Confirm", "The deposit shows as secured."],
    ),
    h("Getting it back"),
    p("After the errand, the deposit is released back to you following review. It can be held or claimed against while a problem is being investigated."),
  ], ["No secured deposit, no errand funds and no start."]),

  lesson("do-the-errand", "Request funds and do the errand", "From funded to finished.", (rules) => [
    steps(
      ["Request execution funds", `Ask for release of the item and delivery money. ${rules.partialRelease ? "" : "It is released in full, not in parts."}`],
      ["Wait for approval", "An ERANDER admin reviews it and sends the money to your default bank account."],
      ["Start errand", "Available once the release is confirmed and your deposit is secured."],
      ["Record purchases", "For each item, enter the actual quantity, price, supplier and receipt. Explain any difference from your offer."],
      ["Keep the customer updated", "Use chat."],
      ["Submit completion", "When everything is done, submit for the customer to check."],
    ),
    note("Do not start or spend your own money before the errand is funded.", "warning"),
  ]),

  lesson("earnings-and-withdrawals", "Fees, earnings and withdrawals", "What you keep and how to cash out.", (rules) => [
    ...rateBlocks(rules),
    ...exampleBlocks(rules),
    ...expensesBlocks(rules),
    h("From pending to your bank"),
    steps(
      ["Pending", "Your earnings are recorded as pending once the execution funds are released."],
      ["Available", "They become available after the errand is completed, unless held for a dispute or review."],
      ["Withdraw", "Request a withdrawal to a verified bank account. You can cancel it while it is still pending."],
      ["Approval and transfer", "The finance team approves and sends it."],
    ),
  ]),

  statusLesson,
  safetyLesson,
];
