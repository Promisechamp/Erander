import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Home,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";

import Modal from "@/components/Modal";
import ShoppingErrandForm from "./ShoppingErrandForm";
import PickupDeliveryErrandForm from "./PickupDeliveryErrandForm";
import DocumentDeliveryErrandForm from "./DocumentDeliveryErrandForm";
import HomeTaskErrandForm from "./HomeTaskErrandForm";

const CREATION_CATEGORIES = [
  {
    value: "shopping",
    label: "Shopping and Groceries",
    description: "Buy groceries, household supplies, personal items and other products.",
  },
  {
    value: "delivery",
    label: "Item Pickup and Delivery",
    description: "Arrange collection and delivery of packages, purchases and personal belongings.",
  },
  {
    value: "confidential",
    label: "Document and Confidential Pickup and Delivery",
    description: "Collect and deliver documents, confidential files and sensitive materials.",
  },
  {
    value: "home_help",
    label: "Home and Everyday Tasks",
    description: "Get help with practical home-related and everyday personal tasks.",
  },
];

const CATEGORY_ICONS = {
  shopping: ShoppingBag,
  delivery: Truck,
  confidential: ShieldCheck,
  home_help: Home,
};

const FORM_COMPONENTS = {
  shopping: ShoppingErrandForm,
  delivery: PickupDeliveryErrandForm,
  confidential: DocumentDeliveryErrandForm,
  home_help: HomeTaskErrandForm,
};

const cardClass = [
  "group flex min-h-[88px] w-full items-center gap-4 rounded-2xl border border-line",
  "bg-surface-white p-4 text-left transition hover:border-brand-navy hover:bg-brand-pale/40",
  "hover:shadow-erander-card focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy",
].join(" ");

/**
 * First step: select an individual-customer errand type.
 * Business Errands are created separately from the business portal.
 * Second step: mount that type's dedicated form component.
 */
export default function CreateErrandModal({
  isOpen = true,
  onClose,
  onSubmit,
  submitting = false,
}) {
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [step, setStep] = useState("selection");
  const [mediaFiles, setMediaFiles] = useState([]);
  const [stops, setStops] = useState([]);

  const FormComponent = useMemo(
    () => (selectedCategory ? FORM_COMPONENTS[selectedCategory.value] : null),
    [selectedCategory]
  );

  function selectCategory(category) {
    setSelectedCategory(category);
    setStep("form");
  }

  function returnToSelection() {
    if (submitting) return;
    setStep("selection");
    setSelectedCategory(null);
    setMediaFiles([]);
    setStops([]);
  }

  function updateStop(index, field, value) {
    setStops((current) => current.map((stop, stopIndex) =>
      stopIndex === index ? { ...stop, [field]: value } : stop
    ));
  }

  async function submitWithExpansion(payload) {
    return onSubmit({ ...payload, stops, mediaFiles });
  }

  function selectImages(event) {
    const selected = Array.from(event.target.files || []);
    const allowed = selected.filter((file) =>
      ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type) && file.size <= 8 * 1024 * 1024
    );
    if (allowed.length !== selected.length) {
      window.alert("Choose JPEG, PNG, WEBP or GIF images, each no larger than 8 MB.");
    }
    setMediaFiles((current) => [...current, ...allowed].slice(0, 5));
    event.target.value = "";
  }

  function closeModal() {
    if (submitting) return;
    if (step === "form") {
      returnToSelection();
      return;
    }
    onClose?.();
  }

  return (
    <>
      <Modal
        isOpen={isOpen && step === "selection"}
        onClose={closeModal}
        title="What would you like to get done?"
       // subtitle="Choose an errand type"
        //description="Select the type of errand you need help with. We’ll open a form designed for that type."
        icon={ArrowRight}
        size="sm"
        position="center"
       // resizable={false}
        sizeStorageKey="user.createErrandType"
      >
        <section
          aria-label="Choose an errand type"
          className="grid gap-3"
        >
          {CREATION_CATEGORIES.map((category) => {
            const Icon = CATEGORY_ICONS[category.value] || category.icon;

            return (
              <button
                key={category.value}
                type="button"
                className={cardClass}
                onClick={() => selectCategory(category)}
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-pale text-brand-navy transition group-hover:bg-brand-green">
                  <Icon size={22} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-extrabold text-content">
                    {category.label}
                  </span>
                  <span className="mt-0.5 block text-sm leading-5 text-content-muted">
                    {category.description}
                  </span>
                </span>
                <ArrowRight
                  size={18}
                  className="shrink-0 text-content-subtle transition group-hover:translate-x-0.5 group-hover:text-brand-navy"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </section>
      </Modal>

      <Modal
        isOpen={isOpen && step === "form" && Boolean(FormComponent)}
        onClose={closeModal}
        dismissible={!submitting}
        loading={submitting}
        title={selectedCategory?.label || "Create errand"}
        subtitle="Errand details"
        //description={selectedCategory?.description || "Provide the information for your errand."}
        icon={selectedCategory ? CATEGORY_ICONS[selectedCategory.value] : undefined}
        size="sm"
        position="center"
        resizable={false}
        showHandle={false}
        sizeStorageKey="user.createErrandForm"
        bodyClassName="!p-3 sm:!p-5 lg:!p-7"
      >
        {FormComponent ? (
          <div>
            <button
              type="button"
              onClick={returnToSelection}
              disabled={submitting}
              className="mb-4 inline-flex min-h-10 items-center gap-2 bg-surface-muted rounded-full px-3 py-2 text-sm font-bold text-content-muted transition hover:bg-surface-muted hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy disabled:opacity-50"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Choose a different errand type
            </button>
            <div className="mb-5 space-y-5 rounded-2xl border border-line bg-surface-muted/40 p-4">
              <section>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-content">Errand locations (optional)</h3>
                    <p className="mt-1 text-xs leading-5 text-content-muted">Add multiple pickup, drop-off or service locations. Each stop keeps its own contact and directions.</p>
                  </div>
                  <button type="button" disabled={stops.length >= 20 || submitting} onClick={() => setStops((current) => [...current, { stop_type: "pickup", location_name: "", address_line_1: "", address_line_2: "", landmark: "", city: "", region: "", country_code: "NG", contact_name: "", contact_phone: "", instructions: "" }])} className="shrink-0 rounded-full bg-brand-pale px-3 py-2 text-xs font-extrabold text-brand-navy disabled:opacity-50">Add stop</button>
                </div>
                {stops.map((stop, index) => (
                  <div key={index} className="mt-3 rounded-xl border border-line bg-surface-white p-3">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-content">Location {index + 1}</span>
                      <button type="button" disabled={submitting} onClick={() => setStops((current) => current.filter((_, i) => i !== index))} className="text-xs font-bold text-rose-600">Remove</button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <select value={stop.stop_type} onChange={(event) => updateStop(index, "stop_type", event.target.value)} className="rounded-xl border border-line bg-white px-3 py-2 text-sm">
                        <option value="pickup">Pickup</option><option value="dropoff">Drop-off</option><option value="intermediate">Service / other stop</option>
                      </select>
                      <input value={stop.location_name} onChange={(event) => updateStop(index, "location_name", event.target.value)} placeholder="Location name (e.g. Supplier)" className="rounded-xl border border-line px-3 py-2 text-sm" />
                      <input value={stop.address_line_1} onChange={(event) => updateStop(index, "address_line_1", event.target.value)} placeholder="Full street / building address" className="rounded-xl border border-line px-3 py-2 text-sm sm:col-span-2" />
                      <input value={stop.address_line_2} onChange={(event) => updateStop(index, "address_line_2", event.target.value)} placeholder="Area / neighbourhood (optional)" className="rounded-xl border border-line px-3 py-2 text-sm" />
                      <input value={stop.landmark} onChange={(event) => updateStop(index, "landmark", event.target.value)} placeholder="Landmark / directions (optional)" className="rounded-xl border border-line px-3 py-2 text-sm" />
                      <input value={stop.city} onChange={(event) => updateStop(index, "city", event.target.value)} placeholder="City / town" className="rounded-xl border border-line px-3 py-2 text-sm" />
                      <input value={stop.region} onChange={(event) => updateStop(index, "region", event.target.value)} placeholder="State / region" className="rounded-xl border border-line px-3 py-2 text-sm" />
                      <input value={stop.postal_code || ""} onChange={(event) => updateStop(index, "postal_code", event.target.value)} placeholder="Postal code (optional)" className="rounded-xl border border-line px-3 py-2 text-sm" />
                      <input value={stop.country_code} onChange={(event) => updateStop(index, "country_code", event.target.value.toUpperCase().slice(0, 2))} placeholder="Country code (NG)" className="rounded-xl border border-line px-3 py-2 text-sm" />
                      <input value={stop.contact_name} onChange={(event) => updateStop(index, "contact_name", event.target.value)} placeholder="Contact name (optional)" className="rounded-xl border border-line px-3 py-2 text-sm" />
                      <input value={stop.contact_phone} onChange={(event) => updateStop(index, "contact_phone", event.target.value)} placeholder="Contact phone (optional)" className="rounded-xl border border-line px-3 py-2 text-sm" />
                      <input value={stop.latitude || ""} onChange={(event) => updateStop(index, "latitude", event.target.value)} placeholder="Map latitude (optional)" inputMode="decimal" className="rounded-xl border border-line px-3 py-2 text-sm" />
                      <input value={stop.longitude || ""} onChange={(event) => updateStop(index, "longitude", event.target.value)} placeholder="Map longitude (optional)" inputMode="decimal" className="rounded-xl border border-line px-3 py-2 text-sm" />
                      <textarea value={stop.instructions} onChange={(event) => updateStop(index, "instructions", event.target.value)} placeholder="Instructions for this stop (optional)" rows={2} className="rounded-xl border border-line px-3 py-2 text-sm sm:col-span-2" />
                    </div>
                  </div>
                ))}
              </section>
              <section>
                <h3 className="text-sm font-extrabold text-content">Reference images (optional)</h3>
                <p className="mt-1 text-xs leading-5 text-content-muted">Add up to five images to help eranders understand the items, location or task. Do not upload confidential documents or sensitive personal information.</p>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple disabled={submitting || mediaFiles.length >= 5} onChange={selectImages} className="mt-3 block w-full text-xs text-content-muted file:mr-3 file:rounded-full file:border-0 file:bg-brand-pale file:px-4 file:py-2 file:text-xs file:font-extrabold file:text-brand-navy" />
                {mediaFiles.length > 0 ? <ul className="mt-2 space-y-1">{mediaFiles.map((file, index) => <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-2 text-xs text-content"><span className="truncate">{file.name}</span><button type="button" onClick={() => setMediaFiles((current) => current.filter((_, i) => i !== index))} className="font-bold text-rose-600">Remove</button></li>)}</ul> : null}
              </section>
            </div>
            <FormComponent
              mode="create"
              initialValues={{ form: { category: selectedCategory.value }, items: [] }}
              onSubmit={submitWithExpansion}
              onCancel={returnToSelection}
              backLabel="Choose a different errand type"
            />
          </div>
        ) : null}
      </Modal>
    </>
  );
}
