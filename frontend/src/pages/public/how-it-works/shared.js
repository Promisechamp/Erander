/**
 * Lessons and blocks used by more than one track.
 *
 * Block types: p, h, steps, list, table, note, flow.
 */
import { words } from "./rules";

export const p = (text) => ({ type: "p", text });
export const h = (text) => ({ type: "h", text });
export const steps = (...items) => ({ type: "steps", items });
export const list = (...items) => ({ type: "list", items });
export const table = (head, rows) => ({ type: "table", head, rows });
export const note = (text, tone = "info") => ({ type: "note", text, tone });
export const flow = (...items) => ({ type: "flow", items });

export const lesson = (slug, title, summary, blocks, remember = []) => ({ slug, title, summary, blocks, remember });

export const errandTypes = table(
  ["Type", "Use it for", "Details you can give"],
  [
    ["Shopping and Groceries", "Buying groceries, household supplies and other products", "Itemised shopping list, preferred store, substitutions, who receives it"],
    ["Item Pickup and Delivery", "Collecting and delivering parcels, purchases and belongings", "Item type, number of packages, pickup and recipient contacts"],
    ["Document and Confidential Pickup and Delivery", "Documents, confidential files and sensitive materials", "Confidentiality instructions, authorised recipient, signature on delivery"],
    ["Home and Everyday Tasks", "Practical home and personal tasks", "Task category, materials and who provides them, duration, access instructions"],
    ["Business Errands (business accounts only)", "Office errands, procurement and other business tasks", "Business contact, whether approval is needed, spending instructions"],
  ],
);

export const statusLesson = lesson(
  "errand-statuses",
  "What each errand status means",
  "Read any errand at a glance and know whose turn it is.",
  () => [
    flow("Open", "Awaiting funding", "Funded", "In progress", "Awaiting review", "Completed"),
    table(["Status", "What it means", "Who acts next"], [
      ["Open", "Accepting offers or invitations", "Eranders send offers; the customer reviews"],
      ["Awaiting funding", "An erander is assigned and the price is agreed", "The customer funds the errand"],
      ["Funded", "Payment is confirmed", "The erander secures the deposit and asks for the errand funds"],
      ["In progress", "The erander has started", "The erander does the work"],
      ["Awaiting review", "The erander says the work is done", "The customer checks and confirms"],
      ["Completed", "The customer confirmed", "Both can leave a review"],
      ["Closed", "No longer taking offers", "Nobody, unless an offer is already being worked on"],
      ["Cancelled or Expired", "The errand ended without being done", "Post again, or duplicate it"],
      ["Disputed", "Under review by the ERANDER team", "Reply on your support ticket"],
    ]),
  ],
);

export const safetyLesson = lesson(
  "safety-and-support",
  "Staying safe and getting help",
  "Protect your money and information, and know where to take a problem.",
  () => [
    list(
      "Keep payment on ERANDER. Money paid outside the platform is not protected by it.",
      "Keep conversations in ERANDER chat so there is a record if something goes wrong. Sharing contact details to move off the platform may be flagged.",
      "Chats are not end-to-end encrypted. Admins may review them.",
      "Do not upload highly sensitive documents or share passwords or card PINs.",
    ),
    h("When something goes wrong"),
    steps(
      ["Talk first", "Use the errand chat to explain the problem and agree a fix."],
      ["Report it", "Use Report an issue on the errand, or open a ticket in Support. Choose the errand so the team can see it."],
      ["Attach evidence", "Add photos, receipts or screenshots. Each attachment can be up to 10MB."],
      ["Follow the ticket", "Reply there. You will be notified of updates."],
    ),
    note("Raise the problem before the errand is confirmed complete. Confirming tells ERANDER the work was accepted.", "warning"),
  ],
);

/** Offer negotiation, written for the side reading it. */
export function counterLesson(side) {
  const customer = side !== "erander";
  return lesson(
    "counter-proposals",
    "Counter-proposals: agreeing a price",
    "Change the terms, see whose numbers you are looking at, and close the deal.",
    () => [
      p("A counter-proposal is a new version of an offer with different item prices, fees or message. Only the side that did NOT send the latest proposal can accept it or counter it."),
      flow(...(customer ? ["Erander offers", "You counter", "Erander accepts or counters", "You assign"] : ["You offer", "Customer counters", "You accept or counter", "Customer assigns"])),
      h("How to read an offer"),
      table(["What you see", "What it means"], customer ? [
        ["Proposed total", "The erander's original offer. You have not countered it."],
        ["Their counter-offer", "The erander replied to your price with a new one. This is not the original offer."],
        ["Your counter, waiting", "The numbers shown are the ones YOU proposed. Wait for the erander. You can edit your counter until they reply."],
        ["Your counter, accepted", "The erander agreed to your numbers. Nothing is assigned until you assign them."],
      ] : [
        ["Customer counter", "The customer proposed new numbers. Accept them or send your own."],
        ["Your latest proposal", "Waiting for the customer to reply."],
        ["You accepted their counter", "You agreed. The customer still chooses whom to assign, and may have other eranders who also agreed."],
      ]),
      ...(customer ? [
        h("When eranders accept your counter"),
        steps(
          ["Open the accepted counters", "Your errand shows a button such as “2 accepted counters: choose an erander”."],
          ["Compare them", "Each card shows the price you proposed, that erander's first offer, how many counters came before and the full history."],
          ["Assign one", "Choose Assign. Other pending offers are closed."],
        ),
      ] : [
        note("Accepting a customer's counter confirms your price. It does not assign the errand to you."),
      ]),
      note("Every offer keeps its history, so you can always see each proposal, who sent it and when."),
    ],
    customer
      ? ["Accepting the erander's latest proposal assigns them.", "Your own counter must be accepted by the erander before you can assign."]
      : ["You can only counter after the customer has replied.", "Only the customer assigns the errand."],
  );
}

export function expensesBlocks(rules) {
  if (!rules.expenses.length) return [];
  return [
    h("Reimbursable expenses"),
    p("The current platform policy recognises these expense types. They need evidence and the customer's approval:"),
    list(...rules.expenses.map(words)),
    p("To claim one, open a support ticket before doing the errand so the team can confirm how it applies."),
  ];
}

export function rateBlocks(rules) {
  const blocks = [
    table(["Charge", "Current value", "Who it affects"], [
      ["Platform commission (standard)", rules.commission, "Erander, on service fee and other fees"],
      ["Erander security deposit", `${rules.deposit} of the agreed total`, "Erander; held as security, not a fee"],
    ]),
  ];
  if (rules.categoryRates.length) {
    blocks.push(h("Commission by errand type"), table(["Errand type", "Rate"], rules.categoryRates.map(([k, v]) => [words(k), `${v}%`])));
  }
  if (rules.countryRates.length) {
    blocks.push(h("Commission by errand country"), table(["Country", "Rate"], rules.countryRates.map(([k, v]) => [k, `${v}%`])),
      p("An errand-type rate applies first, then a country rate, then the standard rate."));
  }
  const limits = rules.limits
    .map(([key, limit]) => [
      words(key),
      limit?.max_amount_minor != null ? (Number(limit.max_amount_minor) / 100).toLocaleString() : "Reviewed case by case",
      limit?.max_percent_of_item_budget != null ? `${limit.max_percent_of_item_budget}%` : "Reviewed case by case",
    ]);
  if (limits.length) {
    blocks.push(h("Published pay limits"), table(["Errand type", "Maximum amount", "Maximum share of item budget"], limits));
  }
  return blocks;
}

/** A worked example using today's rates. The errand amounts are illustrative. */
export function exampleBlocks(rules) {
  const item = 10000, delivery = 2000, service = 3000;
  const total = item + delivery + service;
  const money = (n) => `₦${n.toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
  const commission = rules.commissionRate == null ? null : Math.round(service * rules.commissionRate) / 100;
  const deposit = rules.depositPercent == null ? null : Math.round(total * rules.depositPercent) / 100;
  return [
    h("Worked example"),
    p(`An errand with ${money(item)} of items, ${money(delivery)} delivery and ${money(service)} service fee, using the standard rate:`),
    table(["Amount", "Value"], [
      ["Customer funds", money(total)],
      ["Erander's security deposit", deposit == null ? rules.deposit : money(deposit)],
      ["Released to the erander to do the errand (items + delivery)", money(item + delivery)],
      ["Platform commission (on the service fee)", commission == null ? rules.commission : money(commission)],
      ["Erander's earnings (service fee less commission)", commission == null ? "Depends on the commission rate" : money(service - commission)],
    ]),
  ];
}
