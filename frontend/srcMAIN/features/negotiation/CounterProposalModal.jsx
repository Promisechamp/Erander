import { useEffect, useMemo, useState } from "react";

import Modal from "@/components/Modal";
import { Btn, Field, TextArea, TextInput } from "@/components/ui";

const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

function formatMoney(value, currency) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currency || "NGN" }).format(value);
  } catch {
    return `${currency || ""} ${Number(value).toFixed(2)}`;
  }
}

/**
 * Counter proposal / edit-last-proposal form, shown in a modal for both
 * eranders and customers.
 *
 * `items`: [{ erand_item_id, item_name, proposed_quantity, proposed_unit_price, notes }]
 *   (leave empty for errands without an item list; then `itemsTotal` is edited)
 * `fees`:  { service, delivery, other, message }
 * `onSubmit(terms)` receives the exact payload the negotiation API expects.
 */
export default function CounterProposalModal({
  open,
  onClose,
  onSubmit,
  saving = false,
  currency,
  items = [],
  itemsTotal = "0",
  fees,
  title = "Revise proposal",
  description = "Adjust the prices and fees, then send your proposal back.",
  submitLabel = "Send revised proposal",
  recipientLabel = "the other party",
}) {
  const [rows, setRows] = useState([]);
  const [lumpSum, setLumpSum] = useState("0");
  const [service, setService] = useState("0");
  const [delivery, setDelivery] = useState("0");
  const [other, setOther] = useState("0");
  const [message, setMessage] = useState("");

  // Re-seed the form every time the modal opens.
  useEffect(() => {
    if (!open) return;
    setRows(items.map((item) => ({ ...item, proposed_unit_price: String(item.proposed_unit_price ?? 0) })));
    setLumpSum(String(itemsTotal ?? 0));
    setService(String(fees?.service ?? 0));
    setDelivery(String(fees?.delivery ?? 0));
    setOther(String(fees?.other ?? 0));
    setMessage(fees?.message ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const hasItems = rows.length > 0;

  const total = useMemo(() => {
    const itemTotal = hasItems
      ? rows.reduce((sum, row) => sum + toNumber(row.proposed_unit_price) * toNumber(row.proposed_quantity), 0)
      : toNumber(lumpSum);
    return itemTotal + toNumber(service) + toNumber(delivery) + toNumber(other);
  }, [rows, hasItems, lumpSum, service, delivery, other]);

  function submit(event) {
    event?.preventDefault?.();
    if (saving) return;
    onSubmit({
      items: rows.map(({ item_name, ...item }) => item),
      ...(hasItems ? {} : { proposed_items_total: lumpSum }),
      proposed_service_fee: service,
      proposed_delivery_fee: delivery,
      proposed_other_fees: other,
      message,
    });
  }

  return (
    <Modal
      isOpen={open}
      onClose={() => !saving && onClose?.()}
      dismissible={!saving}
      loading={saving}
      title={title}
      description={description}
      size="lg"
      position="center"
    >
      <form onSubmit={submit} className="space-y-4">
        {hasItems ? (
          <div className="space-y-2">
            {rows.map((row, index) => (
              <div
                key={row.erand_item_id}
                className="grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-[1fr_160px]"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-content">{row.item_name || `Item ${index + 1}`}</p>
                  <p className="mt-0.5 text-xs text-content-muted">Quantity {row.proposed_quantity}</p>
                </div>
                <Field label="Unit price">
                  <TextInput
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={row.proposed_unit_price}
                    onChange={(event) =>
                      setRows((current) =>
                        current.map((item) =>
                          item.erand_item_id === row.erand_item_id
                            ? { ...item, proposed_unit_price: event.target.value }
                            : item,
                        ),
                      )
                    }
                  />
                </Field>
              </div>
            ))}
          </div>
        ) : (
          <Field label="Errand cost" hint="This errand has no item list, so propose one amount for the errand itself.">
            <TextInput type="number" min="0" step="0.01" required value={lumpSum} onChange={(event) => setLumpSum(event.target.value)} />
          </Field>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Service fee">
            <TextInput type="number" min="0" step="0.01" value={service} onChange={(event) => setService(event.target.value)} />
          </Field>
          <Field label="Delivery fee">
            <TextInput type="number" min="0" step="0.01" value={delivery} onChange={(event) => setDelivery(event.target.value)} />
          </Field>
          <Field label="Other fees">
            <TextInput type="number" min="0" step="0.01" value={other} onChange={(event) => setOther(event.target.value)} />
          </Field>
        </div>

        <Field label={`Message to ${recipientLabel}`} hint="Optional. Explain what changed.">
          <TextArea rows={3} maxLength={2000} value={message} onChange={(event) => setMessage(event.target.value)} />
        </Field>

        <div className="flex items-center justify-between rounded-xl bg-surface-muted px-4 py-3">
          <span className="text-xs font-bold text-content-muted">Proposed total</span>
          <strong className="text-base font-extrabold text-content">{formatMoney(total, currency)}</strong>
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Btn variant="secondary" disabled={saving} onClick={onClose}>
            Cancel
          </Btn>
          <Btn type="submit" loading={saving}>
            {submitLabel}
          </Btn>
        </div>
      </form>
    </Modal>
  );
}
