import { Avatar, CopyButton, StatusPill, TruncatedText } from "./RecordsUi";
import { currencyValue, formatValue, humanize, shortId } from "./recordsUtils";

/* ---------------------------------- Columns --------------------------------- */

// Every column is a plain key so the zip's toolbar (Columns picker, Sort list,
// card fields) and RecordsTable header work unchanged. Labels come from humanize().
export const ERRAND_COLUMNS = [
  "reference_code",
  "title",
  "status",
  "category",
  "items",
  "location",
  "estimated_total",
  "offers",
  "assigned_erander",
  "requirements",
  "scheduled_for",
  "expires_at",
  "created_by",
  "description",
  "customer_notes",
  "category_details",
  "agreement",
  "erander_chat",
  "created_at",
  "updated_at",
];

export const DEFAULT_CARD_FIELDS = ["items", "location", "estimated_total", "offers", "scheduled_for"];

/* ---------------------------------- Helpers --------------------------------- */

export const idOf = (row) => row?.id || row?.erand_id || "";
export const titleOf = (row) => row?.title || "Untitled business errand";
export const statusOf = (row) =>
  String(row?.status || "draft").toLowerCase() === "canceled" ? "cancelled" : String(row?.status || "draft").toLowerCase();

export function currentItems(row) {
  return (Array.isArray(row?.items) ? row.items : []).filter((item) => item && item.is_current !== false && !item.retired_at);
}

export function personName(profile) {
  if (!profile) return "";
  const name = [profile.first_name, profile.last_name].filter(Boolean).join(" ").trim();
  return name || profile.display_name || profile.email || "";
}

const isTbc = (value) => /to be confirmed|add the exact/i.test(String(value || ""));

export function locationText(row) {
  const snap = row?.location_snapshot;
  if (!snap) return "";
  return snap.label || [snap.street, snap.city, snap.state].filter((part) => part && !isTbc(part)).join(", ");
}

function addressLine(row) {
  const snap = row?.location_snapshot;
  if (!snap) return "";
  return [snap.street, snap.city, snap.state, snap.country].filter((part) => part && !isTbc(part)).join(", ");
}

function addressUnconfirmed(row) {
  const snap = row?.location_snapshot;
  if (!snap) return true;
  return [snap.street, snap.city, snap.state, snap.country, snap.home_address].some(isTbc);
}

// estimated_total when the errand has one, otherwise the sum of any priced items.
export function budgetValue(row) {
  if (row?.estimated_total !== null && row?.estimated_total !== undefined && row?.estimated_total !== "") {
    const value = Number(row.estimated_total);
    return Number.isFinite(value) ? value : null;
  }
  const priced = currentItems(row).filter((item) => item.estimated_unit_price !== null && item.estimated_unit_price !== undefined);
  if (!priced.length) return null;
  return priced.reduce((sum, item) => sum + Number(item.estimated_unit_price) * Number(item.quantity || 1), 0);
}

export function requirementList(row) {
  return Object.entries(row?.category_details || {})
    .filter(([, value]) => value === true)
    .map(([key]) => humanize(key.replace(/_required$/, "")));
}

function formatDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

function itemsText(list) {
  return list
    .map((item, index) =>
      [
        `${index + 1}. ${item.item_name} × ${item.quantity}${item.unit ? ` ${item.unit}` : ""}`,
        item.description && `   ${item.description}`,
        item.estimated_unit_price != null && `   Estimated unit price: ${item.estimated_unit_price}`,
        item.pricing_type && `   Pricing: ${humanize(item.pricing_type)}`,
        item.item_url && `   Link: ${item.item_url}`,
        item.customer_notes && `   Notes: ${item.customer_notes}`,
      ]
        .filter(Boolean)
        .join("\n")
    )
    .join("\n\n");
}

function detailsText(details) {
  return Object.entries(details || {})
    .map(([key, value]) => `${humanize(key)}: ${typeof value === "boolean" ? (value ? "Yes" : "No") : typeof value === "object" ? JSON.stringify(value) : String(value)}`)
    .join("\n");
}

const MUTED = "text-xs text-content-subtle";
const PILL = "inline-flex whitespace-nowrap rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-bold text-content-muted ring-1 ring-inset ring-line";

/* ----------------------------------- Cells ---------------------------------- */

export function ErrandCell({ row, column, expandText }) {
  const dash = <span className={MUTED}>—</span>;

  switch (column) {
    case "reference_code": {
      const reference = row.reference_code;
      if (!reference) return dash;
      return (
        <span className="inline-flex items-center gap-1">
          <span className="font-mono text-[11px] font-bold text-success-dark">{reference}</span>
          <CopyButton value={reference} label="Errand reference copied" />
        </span>
      );
    }

    case "title":
      return <span title={titleOf(row)} className="block max-w-[260px] truncate text-xs font-extrabold text-content">{titleOf(row)}</span>;

    case "status": {
      const status = statusOf(row);
      return <StatusPill value={status === "open" && row.offers_enabled === false ? "closed_to_offers" : status} />;
    }

    case "category": {
      const details = row.category_details || {};
      const sub = [details.request_type, details.product_category].filter(Boolean).map(humanize).join(" · ");
      return (
        <div className="max-w-[220px]">
          <p className="truncate text-xs font-bold text-content">{humanize(row.category || "other")}</p>
          {sub ? <p className="truncate text-[11px] text-content-subtle">{sub}</p> : null}
        </div>
      );
    }

    case "items": {
      const list = currentItems(row);
      if (!list.length) return <span className={MUTED}>No items</span>;
      const units = list.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
      return (
        <button
          type="button"
          title="View all items"
          onClick={(event) => {
            event.stopPropagation();
            expandText?.({ title: `Items for ${row.reference_code || titleOf(row)}`, text: itemsText(list) });
          }}
          className="block max-w-[240px] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <span className="block text-xs font-bold text-content underline decoration-line-strong decoration-dotted underline-offset-4">
            {list.length} item{list.length === 1 ? "" : "s"}
            {units !== list.length ? ` · ${units} units` : ""}
          </span>
          <span className="block truncate text-[11px] text-content-subtle">
            {list[0].item_name}
            {list.length > 1 ? ` +${list.length - 1} more` : ""}
          </span>
        </button>
      );
    }

    case "location": {
      const label = locationText(row);
      const line = addressLine(row);
      if (!label && !line) return <span className="text-xs font-semibold text-amber-700">Address to be confirmed</span>;
      return (
        <div className="max-w-[260px]">
          <p title={label} className="truncate text-xs font-bold text-content">{label || line}</p>
          {addressUnconfirmed(row) ? (
            <p className="text-[11px] font-semibold text-amber-700">Address to be confirmed</p>
          ) : line && line !== label ? (
            <p title={line} className="truncate text-[11px] text-content-subtle">{line}</p>
          ) : null}
        </div>
      );
    }

    case "estimated_total": {
      const value = budgetValue(row);
      if (value === null) {
        const flexible = currentItems(row).some((item) => item.pricing_type === "flexible");
        return (
          <div className="text-right">
            <p className="text-xs font-semibold text-content-muted">Not priced yet</p>
            {flexible ? <p className="text-[11px] font-normal text-content-subtle">Flexible pricing</p> : null}
          </div>
        );
      }
      return (
        <div className="text-right">
          <p>{currencyValue(value, row.currency_code, false)}</p>
          {row.estimated_total == null ? <p className="text-[11px] font-normal text-content-subtle">From item prices</p> : null}
        </div>
      );
    }

    case "offers": {
      const count = Number(row.offers_count || 0);
      const pending = Number(row.pending_offers_count || 0);
      return (
        <span className="inline-flex items-center gap-2">
          <span className="text-xs font-bold tabular-nums text-content">
            {count}
            {row.max_erander_offers ? <span className="font-medium text-content-subtle"> / {row.max_erander_offers}</span> : null}
          </span>
          {pending > 0 ? (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-inset ring-amber-100">{pending} pending</span>
          ) : null}
          {row.offers_enabled === false ? <span className={MUTED}>Closed</span> : null}
        </span>
      );
    }

    case "assigned_erander":
      return row.assigned_erander_id ? (
        <span className="inline-flex items-center gap-1">
          <span className="font-mono text-[11px] text-content-muted">{shortId(row.assigned_erander_id)}</span>
          <CopyButton value={row.assigned_erander_id} label="Erander ID copied" />
        </span>
      ) : (
        <span className={MUTED}>Not assigned</span>
      );

    case "requirements": {
      const list = requirementList(row);
      if (!list.length) return dash;
      return (
        <span className="inline-flex items-center gap-1">
          {list.slice(0, 3).map((name) => <span key={name} className={PILL}>{name}</span>)}
          {list.length > 3 ? <span className={MUTED}>+{list.length - 3}</span> : null}
        </span>
      );
    }

    case "scheduled_for":
      return row.scheduled_for ? <span className="text-xs text-content-muted">{formatDateTime(row.scheduled_for)}</span> : <span className={MUTED}>Not scheduled</span>;

    case "expires_at":
      return row.expires_at ? <span className="text-xs text-content-muted">{formatDateTime(row.expires_at)}</span> : <span className={MUTED}>No expiry</span>;

    case "created_by": {
      const user = row.created_by_user;
      return (
        <span className="inline-flex min-w-0 items-center gap-2">
          <Avatar profile={user} size="sm" />
          <span className="block max-w-[160px] truncate text-xs font-bold text-content">{personName(user) || "Team member"}</span>
        </span>
      );
    }

    case "description":
    case "customer_notes":
      return row[column] ? <TruncatedText text={row[column]} title={humanize(column)} limit={42} onExpand={expandText} /> : dash;

    case "category_details": {
      const details = row.category_details;
      const count = details ? Object.keys(details).length : 0;
      if (!count) return dash;
      return (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            expandText?.({ title: `${humanize(row.category || "Category")} details`, text: detailsText(details) });
          }}
          className="text-xs font-bold text-success-dark hover:underline"
        >
          View {count} detail{count === 1 ? "" : "s"}
        </button>
      );
    }

    case "agreement":
      if (row.agreement_locked_at) return <span className="text-xs font-semibold text-content">Locked</span>;
      if (row.agreement_accepted_at) return <span className="text-xs text-content-muted">Accepted {new Date(row.agreement_accepted_at).toLocaleDateString()}</span>;
      return <span className={MUTED}>Not accepted yet</span>;

    case "erander_chat":
      return <span className="text-xs text-content-muted">{row.allow_erander_initiated_chat ? "Allowed" : "Not allowed"}</span>;

    case "created_at":
    case "updated_at":
      return <span className="text-xs text-content-muted">{formatValue(column, row[column], row)}</span>;

    default:
      return <span className="text-xs text-content-muted">{row[column] ?? "—"}</span>;
  }
}

/* --------------------------- Sorting, search, export -------------------------- */

const SORT_GET = {
  category: (r) => r.category || "",
  items: (r) => currentItems(r).length,
  location: (r) => locationText(r),
  estimated_total: (r) => budgetValue(r),
  offers: (r) => Number(r.offers_count || 0),
  assigned_erander: (r) => r.assigned_erander_id || "",
  requirements: (r) => requirementList(r).length,
  created_by: (r) => personName(r.created_by_user),
  category_details: (r) => Object.keys(r.category_details || {}).length,
  agreement: (r) => r.agreement_locked_at || r.agreement_accepted_at || "",
  erander_chat: (r) => Boolean(r.allow_erander_initiated_chat),
};

export const sortValue = (row, column) => (SORT_GET[column] ? SORT_GET[column](row) : row[column]);

export function searchText(row) {
  return [
    row.reference_code,
    row.title,
    row.description,
    row.customer_notes,
    row.category,
    row.status,
    ...Object.values(row.category_details || {}).filter((v) => typeof v === "string"),
    locationText(row),
    addressLine(row),
    ...currentItems(row).map((item) => item.item_name),
    personName(row.created_by_user),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

// Plain values for CSV, JSON and TSV export. Keys match ERRAND_COLUMNS.
export function toExportRow(row) {
  const list = currentItems(row);
  const budget = budgetValue(row);
  return {
    reference_code: row.reference_code ?? "",
    title: row.title ?? "",
    status: statusOf(row),
    category: humanize(row.category || ""),
    items: list.map((item) => `${item.item_name} × ${item.quantity}${item.unit ? ` ${item.unit}` : ""}`).join("; "),
    location: [locationText(row), addressLine(row)].filter(Boolean).join(" | "),
    estimated_total: budget === null ? "" : budget,
    offers: `${Number(row.offers_count || 0)}${row.max_erander_offers ? `/${row.max_erander_offers}` : ""} (${Number(row.pending_offers_count || 0)} pending)`,
    assigned_erander: row.assigned_erander_id ?? "",
    requirements: requirementList(row).join(", "),
    scheduled_for: row.scheduled_for ?? "",
    expires_at: row.expires_at ?? "",
    created_by: personName(row.created_by_user),
    description: row.description ?? "",
    customer_notes: row.customer_notes ?? "",
    category_details: detailsText(row.category_details).replaceAll("\n", "; "),
    agreement: row.agreement_locked_at ? "Locked" : row.agreement_accepted_at ? `Accepted ${row.agreement_accepted_at}` : "Not accepted yet",
    erander_chat: row.allow_erander_initiated_chat ? "Allowed" : "Not allowed",
    created_at: row.created_at ?? "",
    updated_at: row.updated_at ?? "",
  };
}
