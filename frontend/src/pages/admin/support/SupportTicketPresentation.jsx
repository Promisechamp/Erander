import { MessageCircle } from "lucide-react";

import {
  Avatar,
  CopyButton,
  TruncatedText,
} from "@/components/data-table/RecordsUi";
import {
  formatDate,
  getCategoryLabel,
  getPriorityLabel,
  getStatusLabel,
  getUserName,
} from "./adminSupportUtils";

const STATUS_TONE = {
	open: "bg-amber-50 text-amber-800 ring-amber-200",
	in_progress: "bg-sky-50 text-sky-800 ring-sky-200",
	awaiting_user: "bg-violet-50 text-violet-800 ring-violet-200",
	resolved: "bg-emerald-50 text-emerald-800 ring-emerald-200",
	closed: "bg-surface-muted text-content-muted ring-line",
};

const PRIORITY_TONE = {
	low: "bg-surface-muted text-content-muted",
	normal: "bg-sky-50 text-sky-800",
	high: "bg-amber-50 text-amber-800",
	urgent: "bg-rose-50 text-rose-800",
};

/* -------------------------------------------------------------------------- */
/*                                  BADGES                                    */
/* -------------------------------------------------------------------------- */

function Badge({ children, className = "" }) {
	return (
		<span
			className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${className}`}
		>
			{children}
		</span>
	);
}

function StatusBadge({ status }) {
	return (
		<Badge className={STATUS_TONE[status] || STATUS_TONE.closed}>
			{getStatusLabel(status)}
		</Badge>
	);
}

function PriorityBadge({ priority }) {
	return (
		<span
			className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ${
				PRIORITY_TONE[priority] || PRIORITY_TONE.normal
			}`}
		>
			{getPriorityLabel(priority)} priority
		</span>
	);
}

function getCustomer(ticket) {
  return ticket?.user ?? ticket?.profile ?? ticket?.customer ?? null;
}

function TicketCell({
	ticket,
	column,
	onExpand,
	onOpenCustomer,
}) {
	const customer = getCustomer(ticket);
	const customerName = getUserName(customer);

	if (column === "ticket") {
		return (
			<div className="max-w-[200px]">
				<div className="flex items-center gap-1">
					<span className="text-[11px] font-extrabold tracking-wide text-brand">
						{ticket.ticket_number || "Support ticket"}
					</span>

					<CopyButton
						value={ticket.ticket_number || ticket.id}
						label="Ticket reference copied"
					/>
				</div>

				<div className="mt-1 flex max-w-full items-center gap-1">
					<TruncatedText
						text={ticket.subject || "Untitled ticket"}
						title="Ticket subject"
						limit={38}
						className="text-sm font-bold text-content"
						onExpand={onExpand}
					/>
				</div>
			</div>
		);
	}

	if (column === "customer") {
		return (
			<div className="flex min-w-[190px] items-center gap-2.5">
				<Avatar profile={customer} size="md" />

				<div className="min-w-0">
					<button
						type="button"
						onClick={(event) => {
							event.stopPropagation();
							onOpenCustomer(
								customer,
								customer?.id ?? ticket.user_id,
							);
						}}
						title="Open customer profile"
						className="block max-w-[190px] truncate text-left text-xs font-bold text-content underline decoration-dotted decoration-line-strong underline-offset-4 hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
					>
						{customerName}
					</button>

					<div className="mt-0.5 flex max-w-[200px] items-center gap-1">
						<TruncatedText
							text={
								customer?.email ||
								"Customer email unavailable"
							}
							title="Customer contact"
							limit={30}
							className="text-[11px] text-content-subtle"
							onExpand={onExpand}
						/>

						<CopyButton
							value={customer?.email}
							label="Customer email copied"
						/>
					</div>
				</div>
			</div>
		);
	}

	if (column === "category") {
		return (
			<span className="text-xs font-semibold text-content">
				{getCategoryLabel(ticket.category)}
			</span>
		);
	}

	if (column === "ticket_type") {
		return (
			<span className="text-xs text-content-muted">
				{ticket.ticket_type === "issue"
					? "Errand issue"
					: "General support"}
			</span>
		);
	}

	if (column === "status") {
		return <StatusBadge status={ticket.status} />;
	}

	if (column === "priority") {
		return <PriorityBadge priority={ticket.priority} />;
	}

	if (column === "updated_at" || column === "created_at") {
		const value =
			column === "updated_at"
				? ticket.updated_at ?? ticket.created_at
				: ticket.created_at;

		return (
			<span className="whitespace-nowrap text-xs font-semibold text-content-muted">
				{formatDate(value, true)}
			</span>
		);
	}

	if (column === "errand_id") {
		const value = ticket.errand_id ?? ticket.related_erand_id;

		return (
			<span className="inline-flex max-w-[100px] items-center gap-1">
				<TruncatedText
					text={value || "No id provided"}
					title="Related errand ID"
					limit={18}
					mono
					onExpand={onExpand}
				/>

				<CopyButton value={value} label="Errand ID copied" />
			</span>
		);
	}

	if (column === "id") {
		return (
			<span className="inline-flex max-w-[100px] items-center gap-1">
				<TruncatedText
					text={ticket.id || "—"}
					title="Ticket ID"
					limit={10}
					mono
					onExpand={onExpand}
				/>

				<CopyButton value={ticket.id} label="Ticket ID copied" />
			</span>
		);
	}

	return <span className="text-xs text-content-muted">—</span>;
}

/* -------------------------------------------------------------------------- */
/*                                  EMPTY STATE                               */
/* -------------------------------------------------------------------------- */

function EmptyState({ onClear, hasFilters }) {
	return (
		<div className="flex flex-col items-center justify-center px-6 py-16 text-center">
			<span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-muted text-content-subtle">
				<MessageCircle size={24} />
			</span>

			<h3 className="mt-4 text-base font-extrabold text-brand">
				No support tickets found
			</h3>

			<p className="mt-1 max-w-sm text-sm leading-6 text-content-muted">
				{hasFilters
					? "Try adjusting your search or filters."
					: "New customer support requests will appear here."}
			</p>

			{hasFilters ? (
				<button
					type="button"
					onClick={onClear}
					className="mt-4 text-xs font-bold text-success underline underline-offset-4"
				>
					Clear filters
				</button>
			) : null}
		</div>
	);
}


export { TicketCell, EmptyState, StatusBadge, PriorityBadge };
