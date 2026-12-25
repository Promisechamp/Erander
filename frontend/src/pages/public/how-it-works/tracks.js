import customer from "./customer";
import business from "./business";
import erander from "./erander";

export const TRACKS = {
  customer: { label: "As a customer", blurb: "Get an errand done, from posting it to confirming the work.", lessons: customer },
  business: { label: "As a business", blurb: "Run errands for your company with a team, budgets and approvals.", lessons: business },
  erander: { label: "As an erander", blurb: "Find work, price it, deliver it and get paid.", lessons: erander },
};
