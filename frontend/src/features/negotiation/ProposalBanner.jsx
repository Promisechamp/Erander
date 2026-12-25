import { CheckCircle2, Clock3, Reply } from "lucide-react";
import { formatMoney } from "@/features/errands/shared/ErrandTools";
import { getProposalContext } from "./proposalContext";

const times = (n) => `${n} counter-proposal${n === 1 ? "" : "s"}`;

/**
 * Says plainly whose numbers are on screen. Renders nothing for an offer that
 * was never countered.
 */
export default function ProposalBanner({ offer, name, currency, className = "" }) {
  const context = getProposalContext(offer);
  if (context.kind === "original") return null;

  const money = (value) => formatMoney(value, currency);
  const earlier = context.earlierCounters
    ? ` ${times(context.earlierCounters)} came before it.`
    : "";

  let Icon = Reply;
  let tone = "border-[var(--erander-warning-border)] bg-[var(--erander-warning-soft)] text-[var(--erander-warning-text)]";
  let title = `This is a counter-offer from ${name}, not their original offer`;
  let body = `They replied to your price of ${money(context.previousTotal)} with ${money(context.total)}.`;

  if (context.kind === "your_counter_waiting") {
    Icon = Clock3;
    tone = "border-[var(--erander-info-border)] bg-[var(--erander-info-soft)] text-[var(--erander-info-text)]";
    title = `These are your prices, waiting for ${name} to reply`;
    body = `You countered ${money(context.previousTotal)} with ${money(context.total)}.`;
  } else if (context.kind === "your_counter_accepted") {
    Icon = CheckCircle2;
    tone = "border-[var(--erander-action)] bg-[var(--erander-success-soft)] text-[var(--erander-success-dark)]";
    title = `${name} accepted your counter-proposal`;
    body =
      context.status === "accepted"
        ? `The agreed total of ${money(context.total)} is the price you proposed.`
        : `${money(context.total)} is the price you proposed. The errand is not assigned until you assign it.`;
  } else if (context.kind === "your_counter_closed") {
    Icon = Clock3;
    tone = "border-line bg-surface-muted text-content-muted";
    title = "The last proposal here was yours";
    body = `You proposed ${money(context.total)}. This offer has since ended.`;
  }

  return (
    <div role="note" className={`flex items-start gap-3 rounded-xl border p-3 ${tone} ${className}`}>
      <Icon size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-extrabold leading-5">{title}</p>
        <p className="mt-1 text-xs leading-5">
          {body}
          {earlier}
          {context.firstTotal !== context.previousTotal
            ? ` Their first offer was ${money(context.firstTotal)}.`
            : ""}
        </p>
      </div>
    </div>
  );
}
