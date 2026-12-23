import { useMemo, useState } from "react";
import { CheckCircle2, CircleAlert, FileImage, Loader2, ReceiptText, Upload } from "lucide-react";
import { toast } from "sonner";
import Select from "@/components/Select";
import {
  submitItemPurchase,
  reviewItemPurchase,
  uploadErrandEvidence,
} from "@/services/errands/errandsApi";

const PANEL = "rounded-2xl border border-line bg-surface-white p-5 shadow-erander-card sm:p-6";
const FIELD = "min-h-10 w-full rounded-xl border border-line bg-surface-white px-3 py-2 text-sm text-content outline-none focus:border-brand-green";
const BUTTON = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-brand-green px-4 py-2 text-sm font-bold text-brand transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50";
const SECONDARY = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-line px-4 py-2 text-sm font-bold text-content transition hover:bg-surface-muted disabled:opacity-50";

function money(value, currency) {
  if (value === null || value === undefined || value === "") return "—";
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value));
  } catch {
    return `${currency} ${Number(value).toLocaleString()}`;
  }
}

function statusLabel(status) {
  return ({ not_started: "Not submitted", submitted: "Awaiting review", approved: "Approved", disputed: "Disputed" })[status] || "Not submitted";
}

export default function ProcurementExecutionPanel({ errand, role, currency = "NGN", onUpdated }) {
  const items = useMemo(() => Array.isArray(errand?.items) ? errand.items : [], [errand?.items]);
  const [values, setValues] = useState({});
  const [busyId, setBusyId] = useState("");
  const [evidencePurpose, setEvidencePurpose] = useState({});
  const [disputeReasons, setDisputeReasons] = useState({});
  const status = String(errand?.status || "").toLowerCase();
  const isErander = role === "erander";
  const procurementStarted = items.some((item) => item.procurement_status && item.procurement_status !== "not_started");

  if (!items.length) return null;
  if (isErander && !["in_progress", "completion_submitted"].includes(status)) return null;
  if (!isErander && status !== "completion_submitted" && !procurementStarted) return null;

  const acceptedItems = errand?.accepted_offer?.items || errand?.acceptedOffer?.items || [];
  const acceptedById = new Map(acceptedItems.map((item) => [item.erand_item_id, item]));

  const valueFor = (item, field) => values[item.id]?.[field] ?? item[field] ?? "";
  const setValue = (itemId, field, value) => setValues((current) => ({
    ...current,
    [itemId]: { ...(current[itemId] || {}), [field]: value },
  }));

  const savePurchase = async (item) => {
    if (busyId) return;
    const actualQuantity = valueFor(item, "actual_quantity");
    const actualPrice = valueFor(item, "actual_unit_price");
    if (actualQuantity === "" || actualPrice === "") {
      toast.error("Enter the actual quantity purchased and actual unit price.");
      return;
    }
    setBusyId(item.id);
    try {
      await submitItemPurchase(errand.id, item.id, {
        actual_quantity: actualQuantity,
        actual_unit_price: actualPrice,
        actual_purchase_notes: valueFor(item, "actual_purchase_notes"),
        supplier_name: valueFor(item, "supplier_name"),
      });
      toast.success("Purchase details submitted for review.");
      await onUpdated?.();
    } catch (error) {
      toast.error(error?.message || "Unable to submit purchase details.");
    } finally {
      setBusyId("");
    }
  };

  const uploadEvidence = async (item, file) => {
    if (!file || busyId) return;
    const purpose = evidencePurpose[item.id] || "receipt";
    setBusyId(item.id);
    try {
      await uploadErrandEvidence(errand.id, file, { purpose, itemId: item.id });
      toast.success("Evidence uploaded securely.");
      await onUpdated?.();
    } catch (error) {
      toast.error(error?.message || "Unable to upload evidence.");
    } finally {
      setBusyId("");
    }
  };

  const reviewItem = async (item, decision) => {
    if (busyId) return;
    const reason = String(disputeReasons[item.id] || "").trim();
    if (decision === "disputed" && !reason) {
      toast.error("Explain what needs to be corrected before disputing this item.");
      return;
    }
    setBusyId(item.id);
    try {
      await reviewItemPurchase(errand.id, item.id, { decision, dispute_reason: reason });
      toast.success(decision === "approved" ? "Item approved." : "Item disputed. The erander can revise it.");
      await onUpdated?.();
    } catch (error) {
      toast.error(error?.message || "Unable to review this item.");
    } finally {
      setBusyId("");
    }
  };

  return (
    <section className={PANEL} aria-live="polite">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-pale text-success-dark"><ReceiptText size={19} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-extrabold text-content">Procurement and item fulfilment</h2>
          <p className="mt-1 text-sm leading-6 text-content-muted">
            {isErander
              ? "Record what was actually purchased for each agreed item. The original requested quantities and accepted prices remain unchanged. Attach receipts or quantity evidence to the relevant item."
              : "Compare the agreed item details with the actual purchase, inspect supporting evidence, then approve or dispute each item. Completion cannot be confirmed while submitted procurement items remain unapproved."}
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {items.map((item) => {
          const accepted = acceptedById.get(item.id);
          const agreedQuantity = accepted?.proposed_quantity ?? item.quantity;
          const agreedPrice = accepted?.proposed_unit_price ?? item.estimated_unit_price;
          const actualTotal = item.actual_quantity != null && item.actual_unit_price != null
            ? Number(item.actual_quantity) * Number(item.actual_unit_price) : null;
          const agreedTotal = agreedQuantity != null && agreedPrice != null
            ? Number(agreedQuantity) * Number(agreedPrice) : null;
          const delta = actualTotal != null && agreedTotal != null ? actualTotal - agreedTotal : null;
          const itemBusy = busyId === item.id;
          const itemStatus = item.procurement_status || "not_started";
          const evidence = (Array.isArray(errand?.media) ? errand.media : []).filter((media) => media.erand_item_id === item.id);
          const canEdit = isErander && itemStatus !== "approved" && ["in_progress", "completion_submitted"].includes(status);
          const canReview = !isErander && status === "completion_submitted" && itemStatus === "submitted";

          return (
            <article key={item.id} className="rounded-2xl border border-line bg-[color-mix(in_srgb,var(--erander-surface-muted)_40%,transparent)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-bold text-content">{item.item_name}</h3>
                  <p className="mt-1 text-xs text-content-muted">Agreed: {agreedQuantity} {item.unit} at {money(agreedPrice, currency)}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${itemStatus === "approved" ? "bg-emerald-100 text-emerald-800" : itemStatus === "disputed" ? "bg-rose-100 text-rose-800" : itemStatus === "submitted" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"}`}>
                  {statusLabel(itemStatus)}
                </span>
              </div>

              {itemStatus !== "not_started" || item.actual_quantity != null ? (
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div><p className="text-[11px] text-content-muted">Actual quantity</p><p className="mt-1 text-sm font-bold text-content">{item.actual_quantity ?? "—"} {item.unit}</p></div>
                  <div><p className="text-[11px] text-content-muted">Actual unit price</p><p className="mt-1 text-sm font-bold text-content">{money(item.actual_unit_price, currency)}</p></div>
                  <div><p className="text-[11px] text-content-muted">Actual line total</p><p className="mt-1 text-sm font-bold text-content">{money(actualTotal, currency)}</p></div>
                  <div><p className="text-[11px] text-content-muted">Variance vs agreed</p><p className={`mt-1 text-sm font-bold ${delta > 0 ? "text-rose-700" : delta < 0 ? "text-emerald-700" : "text-content"}`}>{delta == null ? "—" : `${delta > 0 ? "+" : ""}${money(delta, currency)}`}</p></div>
                </div>
              ) : null}

              {item.supplier_name_snapshot ? <p className="mt-2 text-xs text-content-muted">Supplier: <b className="text-content">{item.supplier_name_snapshot}</b></p> : null}
              {item.actual_purchase_notes ? <p className="mt-3 rounded-xl bg-surface-white p-3 text-sm text-content-muted">{item.actual_purchase_notes}</p> : null}
              {item.procurement_dispute_reason ? <p className="mt-3 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-800"><CircleAlert size={16} className="mt-0.5 shrink-0" />{item.procurement_dispute_reason}</p> : null}
              {evidence.length ? (
                <div className="mt-3 flex flex-wrap gap-3">
                  {evidence.map((media) => (
                    <a key={media.id} href={media.url} target="_blank" rel="noreferrer" className="group block w-24 overflow-hidden rounded-xl border border-line bg-surface-white">
                      <img src={media.url} alt={media.attachment_purpose?.replaceAll("_", " ") || "Purchase evidence"} className="h-20 w-full object-cover" />
                      <span className="block truncate px-2 py-1 text-[10px] font-semibold text-content-muted">{(media.attachment_purpose || "general").replaceAll("_", " ")}</span>
                    </a>
                  ))}
                </div>
              ) : null}

              {isErander && canEdit ? (
                <div className="mt-4 space-y-3 border-t border-line pt-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-xs font-semibold text-content-muted">Actual quantity purchased
                      <input className={`${FIELD} mt-1`} type="number" min="0" step="0.001" value={valueFor(item, "actual_quantity")} onChange={(event) => setValue(item.id, "actual_quantity", event.target.value)} placeholder="e.g. 45" />
                    </label>
                    <label className="block text-xs font-semibold text-content-muted">Actual unit price ({currency})
                      <input className={`${FIELD} mt-1`} type="number" min="0" step="0.01" value={valueFor(item, "actual_unit_price")} onChange={(event) => setValue(item.id, "actual_unit_price", event.target.value)} placeholder="e.g. 10500" />
                    </label>
                  </div>
                  <label className="block text-xs font-semibold text-content-muted">Supplier / shop name (optional)
                    <input className={`${FIELD} mt-1`} maxLength={180} value={valueFor(item, "supplier_name")} onChange={(event) => setValue(item.id, "supplier_name", event.target.value)} placeholder="e.g. ABC Building Materials" />
                  </label>
                  <label className="block text-xs font-semibold text-content-muted">Purchase notes (optional)
                    <textarea className={`${FIELD} mt-1`} rows={2} maxLength={2000} value={valueFor(item, "actual_purchase_notes")} onChange={(event) => setValue(item.id, "actual_purchase_notes", event.target.value)} placeholder="Explain substitutions, price differences or partial fulfilment." />
                  </label>
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="min-w-0 flex-1 text-xs font-semibold text-content-muted">Evidence type
                      <div className="mt-1">
                        <Select
                          value={evidencePurpose[item.id] || "receipt"}
                          clearable={false}
                          searchable={false}
                          options={[
                            { value: "receipt", label: "Purchase receipt" },
                            { value: "quantity_proof", label: "Quantity proof" },
                            { value: "weight_proof", label: "Weight proof" },
                            { value: "purchase_evidence", label: "Other purchase evidence" },
                          ]}
                          onChange={(next) => setEvidencePurpose((current) => ({ ...current, [item.id]: next }))}
                        />
                      </div>
                    </div>
                    <label className={`${SECONDARY} cursor-pointer`}><Upload size={15} /> Upload photo
                      <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(event) => { const file = event.target.files?.[0]; if (file) uploadEvidence(item, file); event.target.value = ""; }} />
                    </label>
                    <button type="button" className={BUTTON} disabled={Boolean(busyId)} onClick={() => savePurchase(item)}>
                      {itemBusy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} Submit purchase
                    </button>
                  </div>
                </div>
              ) : null}

              {!isErander && canReview ? (
                <div className="mt-4 space-y-3 border-t border-line pt-4">
                  <label className="block text-xs font-semibold text-content-muted">Dispute reason (required only when disputing)
                    <textarea className={`${FIELD} mt-1`} rows={2} maxLength={2000} value={disputeReasons[item.id] || ""} onChange={(event) => setDisputeReasons((current) => ({ ...current, [item.id]: event.target.value }))} placeholder="Describe the quantity, price or evidence issue." />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={BUTTON} disabled={Boolean(busyId)} onClick={() => reviewItem(item, "approved")}>{itemBusy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} Approve item</button>
                    <button type="button" className={SECONDARY} disabled={Boolean(busyId)} onClick={() => reviewItem(item, "disputed")}>Dispute item</button>
                  </div>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
      <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-content-muted"><FileImage size={15} className="mt-0.5 shrink-0" />Evidence is stored against the errand and item. Existing agreement quantities and accepted prices are not changed by procurement updates.</p>
    </section>
  );
}
