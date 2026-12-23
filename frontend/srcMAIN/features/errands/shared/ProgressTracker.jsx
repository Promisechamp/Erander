import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Check,
  AlertTriangle,
  XCircle,
  Clock3,
  Wallet,
  UserRound,
  ChevronDown,
  History,
} from "lucide-react";

import {
  format,
  formatDistanceToNow,
  isValid,
  parseISO,
} from "date-fns";

import StatusBadge from "./StatusBadge";

const MILESTONES = [
  {
    key: "created",
    label: "Errand created",
    short: "Created",
    description: "The customer created the errand.",
  },
  {
    key: "assigned",
    label: "Erander assigned",
    short: "Assigned",
    description: "An erander was selected for the errand.",
  },
  {
    key: "funded",
    label: "Errand funded",
    short: "Funded",
    description: "The customer successfully funded the errand.",
  },
  {
    key: "release_requested",
    label: "Execution funds requested",
    short: "Funds requested",
    description: "The erander requested release of the execution funds needed to carry out the errand.",
  },
  {
    key: "release_approved",
    label: "Release approved",
    short: "Approved",
    description: "The fund-release request was approved. The payment provider has not yet confirmed a transfer.",
  },
  {
    key: "release_processing",
    label: "Execution funds processing",
    short: "Processing",
    description: "The execution-fund transfer is being processed by the payment provider.",
  },
  {
    key: "funds_released",
    label: "Execution funds released",
    short: "Funds released",
    description: "The payment provider confirmed release of the execution funds to the erander.",
  },
  {
    key: "in_progress",
    label: "Errand in progress",
    short: "In progress",
    description: "The erander is carrying out the errand.",
  },
  {
    key: "completed",
    label: "Errand completed",
    short: "Completed",
    description: "The errand has been completed.",
  },
];

const RELEASE_STAGE = {
  pending: "release_requested",
  approved: "release_approved",
  processing: "release_processing",
  released: "funds_released",
};

/* -------------------------------------------------------------------------- */
/*                                   HELPERS                                  */
/* -------------------------------------------------------------------------- */

const getValue = (object, keys, fallback = null) => {
  if (!object || typeof object !== "object") {
    return fallback;
  }

  for (const key of keys) {
    const value = object[key];

    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }

  return fallback;
};

const hasValue = (value) =>
  value !== undefined && value !== null && value !== "";

const formatDateTime = (value) => {
  if (!value) return null;

  let date;

  if (value instanceof Date) {
    date = value;
  } else if (typeof value === "string") {
    date = parseISO(value);
  } else {
    date = new Date(value);
  }

  if (!isValid(date)) {
    return null;
  }

  return {
    relativeTime: formatDistanceToNow(date, {
      addSuffix: true,
    }),
    exactTime: format(date, "dd MMM yyyy, hh:mm a"),
  };
};

const getReleaseRequest = (fundRelease) => {
  if (!fundRelease || typeof fundRelease !== "object") {
    return null;
  }

  return fundRelease.request || fundRelease;
};

const getPersonName = (person) => {
  if (!person) return null;

  if (typeof person === "string" && !/^\d+$/.test(person)) {
    return person;
  }

  if (typeof person !== "object") {
    return null;
  }

  const displayName = getValue(
    person,
    ["display_name", "displayName", "full_name", "fullName", "name"],
    null
  );

  if (displayName) return displayName;

  const firstName = getValue(person, ["first_name", "firstName"], "");
  const otherNames = getValue(person, ["other_names", "otherNames"], "");
  const lastName = getValue(person, ["last_name", "lastName"], "");

  const combined = [firstName, otherNames, lastName]
    .filter(Boolean)
    .join(" ")
    .trim();

  return combined || null;
};

const getAssignedEranderName = (errand, suppliedName) => {
  if (suppliedName) {
    return suppliedName;
  }

  const assignedErander = getValue(
    errand,
    [
      "assigned_erander",
      "assignedErander",
      "erander",
      "errander",
      "assignee",
    ],
    null
  );

  const acceptedOffer = getValue(
    errand,
    ["accepted_offer", "acceptedOffer"],
    null
  );

  return (
    getPersonName(assignedErander) ||
    getPersonName(acceptedOffer?.erander) ||
    getPersonName(getValue(errand, ["offer"], null)?.erander) ||
    getValue(
      errand,
      [
        "assigned_erander_name",
        "assignedEranderName",
        "erander_display_name",
        "erander_name",
        "assignee_name",
      ],
      null
    )
  );
};

const getCustomerName = (errand) =>
  getPersonName(
    getValue(errand, ["customer", "requested_by_profile", "requester"], null)
  );

/**
 * Resolve a person's label from the current viewer's perspective:
 * - If the viewer IS that person, return "You".
 * - Otherwise return the stored display name, or a sensible fallback.
 */
const viewerAdjustedCustomer = (customerName, viewerRole) =>
  viewerRole === "customer" ? "You" : customerName || "The customer";

const viewerAdjustedErander = (assignedEranderName, viewerRole) =>
  viewerRole === "erander" ? "You" : assignedEranderName || "The erander";

const getReleaseStatus = (fundRelease) => {
  const releaseRequest = getReleaseRequest(fundRelease);

  return String(getValue(releaseRequest, ["status"], "")).toLowerCase();
};

const isErrandAssigned = (errand) => {
  const assignedEranderId = getValue(
    errand,
    ["assigned_erander_id", "assignedEranderId"],
    null
  );

  const acceptedOfferId = getValue(
    errand,
    ["accepted_offer_id", "acceptedOfferId"],
    null
  );

  const status = String(getValue(errand, ["status"], "")).toLowerCase();

  return (
    hasValue(assignedEranderId) ||
    hasValue(acceptedOfferId) ||
    [
      "offer_selected",
      "assigned",
      "awaiting_funding",
      "funded",
      "in_progress",
      "completed",
    ].includes(status)
  );
};

const isErrandFunded = (errand, payment) => {
  const errandStatus = String(getValue(errand, ["status"], "")).toLowerCase();

  const paymentStatus = String(
    getValue(payment, ["status", "paymentStatus", "fundingStatus"], "")
  ).toLowerCase();

  const amountFunded = Number(
    getValue(payment, ["amountFunded", "amount_funded"], 0)
  );

  return (
    ["funded", "in_progress", "completed"].includes(errandStatus) ||
    [
      "funded",
      "fully_funded",
      "successful",
      "confirmed",
      "succeeded",
    ].includes(paymentStatus) ||
    amountFunded > 0
  );
};

const indexOfKey = (key) => MILESTONES.findIndex((item) => item.key === key);

const getCompletedMilestoneIndex = (errand, payment, fundRelease) => {
  const errandStatus = String(getValue(errand, ["status"], "")).toLowerCase();

  const releaseStatus = getReleaseStatus(fundRelease);

  if (errandStatus === "completed") return indexOfKey("completed");

  if (errandStatus === "in_progress") return indexOfKey("in_progress");

  if (RELEASE_STAGE[releaseStatus]) {
    return indexOfKey(RELEASE_STAGE[releaseStatus]);
  }

  if (isErrandFunded(errand, payment)) return indexOfKey("funded");

  if (isErrandAssigned(errand)) return indexOfKey("assigned");

  return indexOfKey("created");
};

const getCurrentStage = (errand, payment, fundRelease) => {
  const errandStatus = String(getValue(errand, ["status"], "")).toLowerCase();

  if (errandStatus === "disputed") return "disputed";

  if (["cancelled", "canceled"].includes(errandStatus)) {
    return "cancelled";
  }

  if (errandStatus === "expired") return "expired";

  return (
    MILESTONES[getCompletedMilestoneIndex(errand, payment, fundRelease)]
      ?.key || "created"
  );
};

const getReleaseEventTimestamp = (fundRelease, eventTypes) => {
  const events = Array.isArray(fundRelease?.events) ? fundRelease.events : [];

  const matchingEvent = events.find((event) =>
    eventTypes.includes(
      String(getValue(event, ["type", "event", "action"], "")).toLowerCase()
    )
  );

  return getValue(
    matchingEvent,
    ["occurredAt", "occurred_at", "createdAt", "created_at"],
    null
  );
};

const getMilestoneTimestamp = (key, timestamps, errand, fundRelease) => {
  const explicitTimestamp = getValue(timestamps, [key], null);

  if (explicitTimestamp) {
    return explicitTimestamp;
  }

  const releaseRequest = getReleaseRequest(fundRelease);

  switch (key) {
    case "created":
      return getValue(errand, ["created_at", "createdAt"], null);

    case "assigned":
      return getValue(
        errand,
        ["agreement_accepted_at", "agreementAcceptedAt"],
        null
      );

    case "funded":
      return getValue(
        errand,
        ["agreement_locked_at", "agreementLockedAt"],
        null
      );

    case "release_requested":
      if (["rejected", "failed"].includes(getReleaseStatus(fundRelease))) {
        return null;
      }
      return (
        getValue(releaseRequest, ["requestedAt", "requested_at"], null) ||
        getReleaseEventTimestamp(fundRelease, ["fund_release_requested"])
      );

    case "release_approved":
      if (["rejected", "failed"].includes(getReleaseStatus(fundRelease))) {
        return null;
      }
      return (
        getValue(releaseRequest, ["reviewedAt", "reviewed_at"], null) ||
        getReleaseEventTimestamp(fundRelease, ["fund_release_approved"])
      );

    case "release_processing":
      if (["rejected", "failed"].includes(getReleaseStatus(fundRelease))) {
        return null;
      }
      return (
        getValue(
          releaseRequest,
          ["releaseInitiatedAt", "release_initiated_at"],
          null
        ) ||
        getReleaseEventTimestamp(fundRelease, [
          "fund_release_processing",
          "release_processing",
        ])
      );

    case "funds_released":
      if (getReleaseStatus(fundRelease) !== "released") return null;
      return (
        getValue(releaseRequest, ["releasedAt", "released_at"], null) ||
        getReleaseEventTimestamp(fundRelease, [
          "fund_release_released",
          "funds_released",
        ])
      );

    default:
      return null;
  }
};

const getMilestoneState = (index, completedIndex, currentStage) => {
  if (currentStage === "disputed") return "disputed";
  if (currentStage === "cancelled") return "cancelled";
  if (currentStage === "expired") return "expired";

  if (index < completedIndex) return "done";
  if (index === completedIndex) return "current";

  return "upcoming";
};

/**
 * Viewer-aware, human milestone copy.
 *
 * Rules:
 * - The viewer is shown as "You" when the milestone is about them.
 * - Otherwise the other party's name is used, with sensible fallbacks.
 */
const getMilestoneDescription = ({
  milestone,
  currentStage,
  assignedEranderName,
  customerName,
  viewerRole,
}) => {
  if (currentStage === "disputed") {
    return "This errand is currently under dispute review.";
  }

  if (currentStage === "cancelled") {
    return "This errand has been cancelled.";
  }

  if (currentStage === "expired") {
    return "This errand has expired.";
  }

  const customer = viewerAdjustedCustomer(customerName, viewerRole);
  const erander = viewerAdjustedErander(assignedEranderName, viewerRole);

  switch (milestone.key) {
    case "created":
      return `${customer} created this errand.`;

    case "assigned":
      if (viewerRole === "erander") {
        return "You have been selected for this errand.";
      }
      return assignedEranderName
        ? `${assignedEranderName} was assigned to this errand.`
        : "An erander was assigned to this errand.";

    case "funded":
      return viewerRole === "customer"
        ? "You funded the errand."
        : `${customer} funded the errand.`;

    case "release_requested":
      return viewerRole === "erander"
        ? "You requested release of the execution funds."
        : `${erander} requested release of the execution funds.`;

    case "release_approved":
      return viewerRole === "customer"
        ? "You approved the fund-release request."
        : `${customer} approved the fund-release request.`;

    case "release_processing":
      return "The execution-fund transfer is being processed by the payment provider.";

    case "funds_released":
      return viewerRole === "erander"
        ? "The execution funds were released to you."
        : `The execution funds were released to ${erander}.`;

    case "in_progress":
      return viewerRole === "erander"
        ? "You are carrying out this errand."
        : `${erander} is carrying out this errand.`;

    case "completed":
      return viewerRole === "erander"
        ? "You completed this errand."
        : `${erander} completed this errand.`;

    default:
      return milestone.description;
  }
};

/* -------------------------------------------------------------------------- */
/*                         PRESENTATION (tokens only)                         */
/* -------------------------------------------------------------------------- */

const EASE = [0.22, 1, 0.36, 1];

/* ------------------------------- Rail node -------------------------------- */

function RailNode({ state, reduce }) {
  const base = "relative z-10 grid h-8 w-8 place-items-center rounded-full";

  if (state === "done") {
    return (
      <motion.span
        initial={reduce ? false : { scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 380, damping: 22 }}
        className={`${base} bg-[var(--erander-brand)] text-[color:var(--erander-action)]`}
      >
        <Check size={15} strokeWidth={3} />
      </motion.span>
    );
  }

  if (state === "current") {
    return (
      <span className="relative z-10 grid h-8 w-8 place-items-center">
        {!reduce ? (
          <motion.span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-[var(--erander-action)]"
            animate={{ scale: [1, 1.9], opacity: [0.4, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
          />
        ) : null}
        <motion.span
          initial={reduce ? false : { scale: 0.5 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 380, damping: 20 }}
          className={`${base} bg-[var(--erander-action)] text-[color:var(--erander-brand)] ring-4 ring-[color:var(--erander-action-ring)]`}
        >
          <Check size={15} strokeWidth={3} />
        </motion.span>
      </span>
    );
  }

  if (state === "disputed") {
    return (
      <span className={`${base} bg-[var(--erander-danger-soft)] text-[color:var(--erander-danger-text)] ring-1 ring-[color:var(--erander-danger-border)]`}>
        <AlertTriangle size={15} />
      </span>
    );
  }

  if (state === "cancelled" || state === "expired" || state === "closed") {
    return (
      <span className={`${base} bg-[var(--erander-surface-muted)] text-[color:var(--erander-text-muted)] ring-1 ring-[color:var(--erander-border)]`}>
        <XCircle size={15} />
      </span>
    );
  }

  return (
    <span className={`${base} border-2 border-dashed border-[color:var(--erander-border-strong)] bg-surface-white`} />
  );
}

function Connector({ side, filled, delay, reduce }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute top-[15px] h-0.5 w-1/2 overflow-hidden bg-[var(--erander-border)] ${side === "left" ? "left-0" : "right-0"}`}
    >
      <motion.span
        className="block h-full w-full origin-left bg-[var(--erander-brand)]"
        initial={reduce ? false : { scaleX: 0 }}
        animate={{ scaleX: filled ? 1 : 0 }}
        transition={{ duration: 0.45, delay, ease: EASE }}
      />
    </span>
  );
}

function RailStep({ milestone, state, index, total, completedIndex, reduce }) {
  const ref = useRef(null);
  const leftFilled = index > 0 && index <= completedIndex && state !== "upcoming";
  const rightFilled = index < completedIndex && ["done", "current"].includes(state);
  const muted = state === "upcoming";

  // Keep the current step in view on narrow screens.
  useEffect(() => {
    if (state === "current") {
      ref.current?.scrollIntoView({ inline: "center", block: "nearest" });
    }
  }, [state]);

  return (
    <motion.li
      ref={ref}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.06, ease: EASE }}
      className="relative mt-3 flex min-w-[96px] flex-1 snap-start flex-col items-center px-1 text-center"
      aria-current={state === "current" ? "step" : undefined}
    >
      {index > 0 && <Connector side="left" filled={leftFilled} delay={index * 0.06} reduce={reduce} />}
      {index < total - 1 && <Connector side="right" filled={rightFilled} delay={index * 0.06 + 0.1} reduce={reduce} />}

      <RailNode state={state} reduce={reduce} />

      <span
        className={`mt-2.5 text-nowrap text-xs leading-4 ${
          state === "current"
            ? "font-extrabold text-[color:var(--erander-text)]"
            : muted
              ? "font-medium text-[color:var(--erander-text-subtle)]"
              : "font-semibold text-[color:var(--erander-text-muted)]"
        }`}
      >
        {milestone.short}
      </span>
    </motion.li>
  );
}

/* ----------------------------- Focus + status ----------------------------- */

function ExceptionalStatus({ status, viewerRole }) {
  const config = {
    disputed: {
      title: "Errand under review",
      description:
        viewerRole === "erander"
          ? "You are involved in a dispute on this errand. Progress is paused while the dispute is reviewed."
          : "Progress is paused while the dispute is reviewed. Updates will appear here as the review progresses.",
      box: "border-[color:var(--erander-danger)] bg-[var(--erander-danger-soft)]",
      title_: "text-[color:var(--erander-danger-text)]",
      text: "text-[color:var(--erander-danger-text)]/85",
      icon: AlertTriangle,
    },
    cancelled: {
      title: "Errand cancelled",
      description:
        viewerRole === "customer"
          ? "You cancelled this errand. Refer to the errand record for further details."
          : "This errand has been cancelled. Refer to the errand record for further details.",
      box: "border-[color:var(--erander-border-strong)] bg-[var(--erander-surface-muted)]",
      title_: "text-[color:var(--erander-text)]",
      text: "text-[color:var(--erander-text-muted)]",
      icon: XCircle,
    },
    expired: {
      title: "Errand expired",
      description: "This errand has expired and is no longer progressing.",
      box: "border-[color:var(--erander-warning)] bg-[var(--erander-warning-soft)]",
      title_: "text-[color:var(--erander-warning-text)]",
      text: "text-[color:var(--erander-warning-text)]/85",
      icon: AlertTriangle,
    },
  };

  const item = config[status];
  if (!item) return null;
  const Icon = item.icon;

  return (
    <div role="status" className={`mt-6 flex items-start gap-3 rounded-r-2xl border-l-4 p-4 ${item.box}`}>
      <Icon size={18} className={`mt-0.5 shrink-0 ${item.title_}`} aria-hidden="true" />
      <div className="min-w-0">
        <p className={`text-sm font-extrabold ${item.title_}`}>{item.title}</p>
        <p className={`mt-1 text-sm leading-6 ${item.text}`}>{item.description}</p>
      </div>
    </div>
  );
}

function FocusPanel({
  milestone,
  description,
  timestamp,
  assignedEranderName,
  showAssignedErander,
  viewerRole,
  fundCta,
}) {
  const formatted = formatDateTime(timestamp);

  return (
    <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-[color:var(--erander-border-soft)] bg-[var(--erander-surface)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="flex min-w-0 items-start gap-3.5">
        <span
          aria-hidden="true"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--erander-action-soft)] text-[color:var(--erander-brand)] ring-1 ring-inset ring-[color:var(--erander-action-ring)]"
        >
          <Check size={19} strokeWidth={2.75} />
        </span>

        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[color:var(--erander-text-subtle)]">
            Current stage
          </p>
          <p className="mt-0.5 text-lg font-extrabold tracking-tight text-[color:var(--erander-text)]">
            {milestone.label}
          </p>
          <p className="mt-1 max-w-xl text-sm leading-6 text-[color:var(--erander-text-muted)]">
            {description}
          </p>

          {formatted && (
            <p className="mt-2 inline-flex flex-wrap items-center gap-1.5 text-xs font-medium text-[color:var(--erander-text-muted)]">
              <Clock3 size={13} aria-hidden="true" />
              <span className="font-bold text-[color:var(--erander-text)]">{formatted.relativeTime}</span>
              <span>· {formatted.exactTime}</span>
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-stretch gap-3 sm:items-end">
        {showAssignedErander && viewerRole !== "erander" && assignedEranderName && (
          <span className="inline-flex items-center gap-2 self-start rounded-full bg-surface-white px-3 py-1.5 text-xs font-bold text-[color:var(--erander-text)] shadow-sm ring-1 ring-[color:var(--erander-border)] sm:self-auto">
            <UserRound size={14} aria-hidden="true" />
            {assignedEranderName}
          </span>
        )}

        {fundCta}
      </div>
    </div>
  );
}

/* --------------------------------- History -------------------------------- */

function HistoryList({ items, reduce }) {
  return (
    <ol className="relative mt-2 space-y-1 pl-7">
      <span
        aria-hidden="true"
        className="absolute bottom-3 left-[9px] top-3 w-px bg-[var(--erander-border)]"
      />

      {items.map(({ milestone, state, timestamp, description }, i) => {
        const formatted = formatDateTime(timestamp);
        const reached = state === "done" || state === "current";

        return (
          <motion.li
            key={milestone.key}
            initial={reduce ? false : { opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25, delay: i * 0.035, ease: EASE }}
            className="relative flex flex-wrap items-start justify-between gap-x-6 gap-y-1 py-2.5"
          >
            <span
              aria-hidden="true"
              className={`absolute -left-7 top-3.5 grid h-[19px] w-[19px] place-items-center rounded-full ring-4 ring-surface-white ${
                state === "current"
                  ? "bg-[var(--erander-action)] text-[color:var(--erander-brand)]"
                  : reached
                    ? "bg-[var(--erander-brand)] text-[color:var(--erander-action)]"
                    : "border-2 border-dashed border-[color:var(--erander-border-strong)] bg-surface-white"
              }`}
            >
              {reached ? <Check size={10} strokeWidth={3.5} /> : null}
            </span>

            <div className="min-w-0 flex-1">
              <p className={`text-sm font-bold ${reached ? "text-[color:var(--erander-text)]" : "text-[color:var(--erander-text-subtle)]"}`}>
                {milestone.label}
              </p>
              <p className={`mt-0.5 text-xs leading-5 ${reached ? "text-[color:var(--erander-text-muted)]" : "text-[color:var(--erander-text-subtle)]"}`}>
                {description}
              </p>
            </div>

            <p className="shrink-0 text-xs font-medium text-[color:var(--erander-text-muted)] sm:text-right">
              {formatted ? formatted.exactTime : reached ? "Date and time not available" : "Not reached yet"}
            </p>
          </motion.li>
        );
      })}
    </ol>
  );
}

/* -------------------------------------------------------------------------- */
/*                                MAIN EXPORT                                 */
/* -------------------------------------------------------------------------- */

export default function ProgressTracker({
  errand,
  payment,
  fundRelease,
  timestamps = {},
  assignedEranderName: suppliedEranderName,
  onFundNow,
  canFund = false,
  showAssignedErander = true,
  viewerRole = "customer",
  compact = false,
}) {
  const reduce = useReducedMotion();
  const [historyOpen, setHistoryOpen] = useState(false);

  const completedIndex = getCompletedMilestoneIndex(errand, payment, fundRelease);
  const currentStage = getCurrentStage(errand, payment, fundRelease);
  const assignedEranderName = getAssignedEranderName(errand, suppliedEranderName);
  const customerName = getCustomerName(errand);
  const exceptional = ["disputed", "cancelled", "expired", "closed"].includes(currentStage);

  const visibleMilestones = compact
    ? MILESTONES.filter((milestone) =>
        ["created", "assigned", "funded", "funds_released", "in_progress", "completed"].includes(milestone.key)
      )
    : MILESTONES;

  const rows = visibleMilestones.map((milestone) => {
    const index = indexOfKey(milestone.key);

    return {
      milestone,
      index,
      state: getMilestoneState(index, completedIndex, currentStage),
      timestamp: getMilestoneTimestamp(milestone.key, timestamps, errand, fundRelease),
      description: getMilestoneDescription({
        milestone,
        currentStage,
        assignedEranderName,
        customerName,
        viewerRole,
      }),
    };
  });

  const focusMilestone = MILESTONES[completedIndex] || MILESTONES[0];
  const focusRow =
    rows.find((row) => row.milestone.key === focusMilestone.key) || rows[rows.length - 1];

  const railCompleted =
    rows.findIndex((item) => item.state === "current") >= 0
      ? rows.findIndex((item) => item.state === "current")
      : exceptional
        ? rows.findIndex((item) => item.index === completedIndex)
        : completedIndex;

  const stepNumber = Math.max(0, railCompleted) + 1;
  const percent = Math.min(100, Math.round((stepNumber / rows.length) * 100));

  const fundCta =
    canFund && currentStage === "assigned" && onFundNow ? (
      <motion.button
        type="button"
        onClick={onFundNow}
        whileHover={reduce ? undefined : { y: -1 }}
        whileTap={reduce ? undefined : { scale: 0.97 }}
        className="btn-primary"
      >
        <Wallet size={16} aria-hidden="true" />
        Fund this errand
      </motion.button>
    ) : null;

  const stageKey = exceptional ? currentStage : focusRow.milestone.key;

  return (
    <motion.section
      aria-label="Errand progress"
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE }}
      className="erander-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="section-title">Errand progress</h3>
          <p className="section-subtitle tabular-nums">
            {exceptional ? "Progress paused" : `Step ${stepNumber} of ${rows.length}`}
          </p>
        </div>

        <StatusBadge status={getValue(errand, ["status"], "unknown")} />
      </div>

      {/* Overall progress */}
      <div
        className="mt-4 h-1.5 overflow-hidden rounded-full bg-[var(--erander-surface-muted)]"
        role="progressbar"
        aria-label="Errand progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={exceptional ? undefined : percent}
      >
        <motion.div
          className={`h-full rounded-full ${exceptional ? "bg-[var(--erander-border-strong)]" : "bg-[var(--erander-action)]"}`}
          initial={reduce ? false : { width: 0 }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.7, ease: EASE }}
        />
      </div>

      {/* Rail */}
      <div className="-mx-1 mt-4 overflow-x-auto pb-2">
        <ol className="flex min-w-max snap-x sm:min-w-0">
          {rows.map((row, position) => (
            <RailStep
              key={row.milestone.key}
              milestone={row.milestone}
              state={row.state}
              index={position}
              total={rows.length}
              completedIndex={railCompleted}
              reduce={reduce}
            />
          ))}
        </ol>
      </div>

      {/* Focus / exceptional status cross-fades when the stage changes */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={stageKey}
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.25, ease: EASE }}
        >
          {exceptional ? (
            <ExceptionalStatus status={currentStage} viewerRole={viewerRole} />
          ) : (
            <FocusPanel
              milestone={focusRow.milestone}
              description={focusRow.description}
              timestamp={focusRow.timestamp}
              assignedEranderName={assignedEranderName}
              showAssignedErander={showAssignedErander}
              viewerRole={viewerRole}
              fundCta={fundCta}
            />
          )}
        </motion.div>
      </AnimatePresence>

      {/* History */}
      <div className="mt-5 border-t border-[color:var(--erander-border-soft)] pt-4">
        <button
          type="button"
          onClick={() => setHistoryOpen((open) => !open)}
          aria-expanded={historyOpen}
          className="flex min-h-10 w-full items-center gap-2 rounded-lg text-sm font-bold text-[color:var(--erander-text-muted)] transition hover:text-[color:var(--erander-text)] focus-visible:outline-none"
        >
          <History size={16} aria-hidden="true" />
          {historyOpen ? "Hide full history" : "Show full history"}
          <motion.span
            aria-hidden="true"
            className="ml-auto"
            animate={{ rotate: historyOpen ? 180 : 0 }}
            transition={{ duration: 0.25, ease: EASE }}
          >
            <ChevronDown size={16} />
          </motion.span>
        </button>

        <AnimatePresence initial={false}>
          {historyOpen ? (
            <motion.div
              key="history"
              initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
              animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
              exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="overflow-hidden"
            >
              <HistoryList items={rows} reduce={reduce} />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}