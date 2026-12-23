/** Helpers shared by the errand form, the create page and the edit page. */

export const MAX_OFFERS = 100;

/** ISO date -> value for <input type="datetime-local">. */
export function toLocalInput(value) {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

/**
 * Sanitises a raw input value into a whole-number string between 1 and
 * MAX_OFFERS. `2.8` -> `2`, `150` -> `100`, empty input stays empty so the
 * field can be cleared.
 */
export function sanitizeMaxOffers(rawValue) {
  const integerPart = String(rawValue ?? "")
    .split(/[.,]/)[0]
    .replace(/\D/g, "");

  if (integerPart === "") return "";

  const parsed = parseInt(integerPart, 10);
  return String(Math.min(MAX_OFFERS, Math.max(1, parsed)));
}

export function getAddressDescription(address) {
  return [
    address?.home_address,
    address?.street,
    address?.landmark,
    address?.city,
    address?.state,
    address?.country,
  ]
    .filter(Boolean)
    .join(", ");
}

/** Turns a stored errand location into the shape the form shows. */
export function getCurrentDestination(record) {
  const snapshot = record?.location_snapshot || record?.location || null;

  if (!snapshot) return null;

  if (typeof snapshot === "string") {
    return { label: "Current destination", description: snapshot };
  }

  const description =
    getAddressDescription(snapshot) ||
    snapshot.address ||
    snapshot.formatted_address ||
    snapshot.full_address ||
    snapshot.description ||
    "";

  if (!description && !snapshot.label) return null;

  return {
    label: snapshot.label || "Current destination",
    description,
  };
}

/** Pulls the errand record out of the different API response shapes. */
export function unwrapErrand(result) {
  const data = result?.data;

  if (data?.errand) return data.errand;
  if (data?.erand) return data.erand;
  if (data?.request) return data.request;
  if (data && !Array.isArray(data) && data.id) return data;
  if (result?.errand) return result.errand;
  if (result?.erand) return result.erand;
  if (result?.id) return result;

  return null;
}

/** Errand record from the API -> `initialValues` for <ErrandForm mode="edit">. */
export function recordToInitialValues(record) {
  const existingItems = Array.isArray(record.items)
    ? record.items
    : Array.isArray(record.erand_items)
      ? record.erand_items
      : [];

  const existingStops = Array.isArray(record.stops)
    ? record.stops
    : Array.isArray(record.errand_stops)
      ? record.errand_stops
      : [];

  const text = (value) => (value === null || value === undefined ? "" : String(value));

  return {
    currency_code: record.currency_code || record.currencyCode || "",
    form: {
      title: record.title || "",
      description: record.description || "",
      category: record.category || "",
      estimated_total: text(record.estimated_total),
      customer_notes: record.customer_notes || "",
      scheduled_for: toLocalInput(record.scheduled_for),
      expires_at: toLocalInput(record.expires_at),
      max_erander_offers: sanitizeMaxOffers(record.max_erander_offers ?? 5),
      listed_publicly: record.listed_publicly !== false,
      category_details: record.category_details || {},
    },
    items: existingItems.map((item) => ({
      item_name: item.item_name || "",
      quantity: String(item.quantity ?? 1),
      estimated_unit_price: text(item.estimated_unit_price),
      description: item.description || "",
      customer_notes: item.customer_notes || "",
    })),
    stops: existingStops,
  };
}

export function formatStatus(status) {
  if (!status) return "Unknown";

  return String(status)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}
