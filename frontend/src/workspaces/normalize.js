/** Both account types return errand lists in slightly different envelopes. */
export function normalizeErrandList(response) {
  const candidates = [
    response?.data?.errands,
    response?.data?.erands,
    response?.data?.data?.errands,
    response?.data,
    response?.errands,
    response?.erands,
  ];
  const rows = candidates.find(Array.isArray) || [];
  return rows.map((row) => ({ ...row, id: row.id ?? row.erand_id ?? row.errand_id }));
}
