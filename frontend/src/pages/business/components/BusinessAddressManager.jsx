import { useCallback, useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge, Btn, CheckRow, EmptyState, Field, Notice, SectionCard, SelectInput, Skeleton, TextInput } from "@/components/ui";
import { createMyAddress, deleteMyAddress, getMyAddresses, setMyDefaultAddress, updateMyAddress } from "@/services/profiles/profilesApi";

const EMPTY = { label: "Head office", location_type: "business", country: "Nigeria", state: "", city: "", street: "", home_address: "", landmark: "", make_default: false };
const LOCATION_TYPES = [["business", "Business premises"], ["public", "Public place"], ["residential", "Residential"], ["other", "Other"]];

const lines = (a) => [a.home_address, a.street, a.city, a.state, a.country].filter(Boolean).join(", ");

/**
 * Business addresses. Reuses the shared address API: the active workspace
 * decides whether this reads the profile's addresses or the business's.
 */
export default function BusinessAddressManager({ canEdit }) {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null); // null = closed
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);

  const load = useCallback(async () => {
    try {
      const result = await getMyAddresses();
      setAddresses(result?.data?.addresses || []);
    } catch (error) {
      toast.error(error?.message || "We couldn't load the business addresses.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const change = (event) => setForm((c) => ({ ...c, [event.target.name]: event.target.value }));
  const openNew = () => { setEditingId(null); setForm({ ...EMPTY, make_default: addresses.length === 0 }); };
  const openEdit = (a) => {
    setEditingId(a.id);
    setForm({ label: a.label || "", location_type: a.location_type || "business", country: a.country || "", state: a.state || "", city: a.city || "", street: a.street || "", home_address: a.home_address || "", landmark: a.landmark || "", make_default: Boolean(a.default) });
  };

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await updateMyAddress(editingId, form);
        if (form.make_default) await setMyDefaultAddress(editingId);
      } else {
        await createMyAddress(form);
      }
      toast.success(editingId ? "Address updated." : "Address added.");
      setForm(null);
      await load();
    } catch (error) {
      toast.error(error?.message || "We couldn't save this address.");
    } finally { setSaving(false); }
  }

  async function run(id, action, message) {
    setBusyId(id);
    try { await action(); toast.success(message); await load(); }
    catch (error) { toast.error(error?.message || "That didn't work. Try again."); }
    finally { setBusyId(null); }
  }

  return (
    <SectionCard
      title="Business addresses"
      description="Add every location the business operates from. The default address pre-fills new business errands."
      actions={canEdit && !form ? <Btn size="sm" icon={Plus} onClick={openNew}>Add address</Btn> : null}
    >
      {loading ? <Skeleton className="h-20" /> : null}
      {!loading && !addresses.length && !form ? (
        <EmptyState compact icon={MapPin} title="No business address yet" description="Add one so new errands can start from your business location." />
      ) : null}

      <ul className="space-y-3">
        {addresses.map((a) => (
          <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-line bg-surface-white p-4">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-content">
                {a.label || "Address"}
                {a.default ? <Badge tone="success" icon={Star}>Default</Badge> : null}
              </p>
              <p className="mt-1 text-xs leading-5 text-content-muted">{lines(a)}</p>
              {a.landmark ? <p className="text-[11px] text-content-subtle">Landmark: {a.landmark}</p> : null}
            </div>
            {canEdit ? (
              <div className="flex flex-wrap gap-2">
                {!a.default ? <Btn size="sm" variant="ghost" loading={busyId === a.id} onClick={() => run(a.id, () => setMyDefaultAddress(a.id), "Default address updated.")}>Make default</Btn> : null}
                <Btn size="sm" variant="secondary" icon={Pencil} onClick={() => openEdit(a)} disabled={busyId === a.id}>Edit</Btn>
                <Btn size="sm" variant="dangerSoft" icon={Trash2} onClick={() => setRemoveTarget(a)} disabled={busyId === a.id}>Remove</Btn>
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      {form ? (
        <form onSubmit={save} className="mt-4 space-y-4 rounded-2xl border border-line bg-surface-muted p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Label" required><TextInput name="label" value={form.label} onChange={change} maxLength={60} required placeholder="Head office, Warehouse…" /></Field>
            <Field label="Location type">
              <SelectInput name="location_type" value={form.location_type} onChange={change}>
                {LOCATION_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </SelectInput>
            </Field>
            <Field label="Country" required><TextInput name="country" value={form.country} onChange={change} required maxLength={200} /></Field>
            <Field label="State / region" required><TextInput name="state" value={form.state} onChange={change} required maxLength={200} /></Field>
            <Field label="City / town" required><TextInput name="city" value={form.city} onChange={change} required maxLength={200} /></Field>
            <Field label="Street / road" required><TextInput name="street" value={form.street} onChange={change} required maxLength={200} /></Field>
            <Field label="Building number and full address" required className="sm:col-span-2"><TextInput name="home_address" value={form.home_address} onChange={change} required maxLength={300} /></Field>
            <Field label="Landmark (optional)" className="sm:col-span-2"><TextInput name="landmark" value={form.landmark} onChange={change} maxLength={200} /></Field>
          </div>
          <CheckRow checked={form.make_default} onChange={(v) => setForm((c) => ({ ...c, make_default: typeof v === "boolean" ? v : Boolean(v?.target?.checked) }))}>Use as the default business address</CheckRow>
          <div className="flex flex-wrap justify-end gap-2">
            <Btn variant="ghost" onClick={() => setForm(null)} disabled={saving}>Cancel</Btn>
            <Btn type="submit" loading={saving}>{editingId ? "Save address" : "Add address"}</Btn>
          </div>
        </form>
      ) : null}
      {!canEdit ? <Notice tone="warning" className="mt-4">Only members with business-profile permission can change addresses.</Notice> : null}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={async () => {
          const target = removeTarget;
          setRemoveTarget(null);
          if (target) await run(target.id, () => deleteMyAddress(target.id), "Address removed.");
        }}
        tone="danger"
        title="Remove this business address?"
        confirmLabel="Remove address"
      >
        {removeTarget?.label ? <strong>{removeTarget.label}</strong> : "This address"} will be removed from your business address book. Existing errands keep their saved location.
      </ConfirmDialog>
    </SectionCard>
  );
}
