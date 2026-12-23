import { formatValue, humanize } from "@/components/data-table/recordsUtils";

const HIDDEN_FIELDS = ["avatar_url", "last_name", "other_names"];

/** Apply the modal's visibility and search rules without coupling them to JSX. */
export function getRecordDetailFields(row, columns, search = "") {
  if (!row) return [];
  const query = String(search).trim().toLowerCase();
  return (columns || [])
    .filter((field) => row[field] !== undefined && !HIDDEN_FIELDS.includes(field))
    .filter((field) => !query || humanize(field).toLowerCase().includes(query) || formatValue(field, row[field], row).toLowerCase().includes(query));
}
