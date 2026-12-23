const count = (list) => (Array.isArray(list) ? list.length : 0);

/** Derive the read-only sections and actions shown by the errand details modal. */
export function buildErrandDetailsView(errand) {
  const offers = (Array.isArray(errand?.offers) ? [...errand.offers] : [])
    .map((offer) => ({
      offer,
      accepted:
        offer.id === errand?.accepted_offer_id ||
        String(offer.status).toLowerCase() === "accepted",
    }))
    .sort((a, b) => Number(b.accepted) - Number(a.accepted));

  const money = count(errand?.payments) + count(errand?.settlements) + count(errand?.ledger_journals);
  const deposits =
    count(errand?.security_deposit_reservations) +
    count(errand?.security_deposit_claims) +
    count(errand?.security_deposit_transactions);
  const history = count(errand?.versions);

  const tabs = [
    { value: "overview", label: "Overview" },
    { value: "items", label: "Items", count: count(errand?.items) },
    { value: "offers", label: "Offers", count: offers.length },
    ...(money ? [{ value: "money", label: "Payments", count: money }] : []),
    ...(deposits ? [{ value: "deposits", label: "Deposits", count: deposits }] : []),
    ...(history ? [{ value: "history", label: "History", count: history }] : []),
  ];

  return {
    offers,
    money,
    deposits,
    history,
    tabs,
    canToggle: Boolean(
      errand && ["draft", "open"].includes(errand.status) && !errand.agreement_locked_at
    ),
    description: errand?.description || "",
  };
}

