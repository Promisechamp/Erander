import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

import Modal from "@/components/Modal";
import CustomerErrandForm from "./CustomerErrandForm";
import { CUSTOMER_CATEGORIES } from "../errandCategories";

const cardClass = [
  "group flex min-h-[88px] w-full items-center gap-4 rounded-2xl border border-line",
  "bg-surface-white p-4 text-left transition hover:border-brand-navy hover:bg-brand-pale/40",
  "hover:shadow-erander-card focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy",
].join(" ");

/**
 * Step 1: pick a customer errand type.
 * Step 2: fill in the shared errand form for that type.
 *
 * Business errands are created from the business portal, so they are not
 * offered here.
 */
export default function CreateErrandModal({
  isOpen = true,
  onClose,
  onSubmit,
  submitting = false,
}) {
  const [selectedCategory, setSelectedCategory] = useState(null);

  function returnToSelection() {
    if (submitting) return;
    setSelectedCategory(null);
  }

  function closeModal() {
    if (submitting) return;
    if (selectedCategory) {
      returnToSelection();
      return;
    }
    onClose?.();
  }

  const SelectedIcon = selectedCategory?.icon;

  return (
    <>
      <Modal
        isOpen={isOpen && !selectedCategory}
        onClose={closeModal}
        title="What would you like to get done?"
        icon={ArrowRight}
        size="sm"
        position="center"
        sizeStorageKey="user.createErrandType"
      >
        <section aria-label="Choose an errand type" className="grid gap-3">
          {CUSTOMER_CATEGORIES.map((category) => {
            const Icon = category.icon;

            return (
              <button
                key={category.value}
                type="button"
                className={cardClass}
                onClick={() => setSelectedCategory(category)}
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
        isOpen={isOpen && Boolean(selectedCategory)}
        onClose={closeModal}
        dismissible={!submitting}
        loading={submitting}
        title={selectedCategory?.label || "Create errand"}
        subtitle="Errand details"
        icon={SelectedIcon}
        size="sm"
        position="center"
        resizable={false}
        showHandle={false}
        sizeStorageKey="user.createErrandForm"
        bodyClassName="!p-3 sm:!p-5 lg:!p-7"
      >
        {selectedCategory ? (
          <div>
            <button
              type="button"
              onClick={returnToSelection}
              disabled={submitting}
              className="mb-4 inline-flex min-h-10 items-center gap-2 rounded-full bg-surface-muted px-3 py-2 text-sm font-bold text-content-muted transition hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy disabled:opacity-50"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Choose a different errand type
            </button>

            <CustomerErrandForm
              key={selectedCategory.value}
              category={selectedCategory.value}
              mode="create"
              initialValues={{ form: {}, items: [] }}
              onSubmit={onSubmit}
              onCancel={returnToSelection}
              backLabel="Choose a different errand type"
            />
          </div>
        ) : null}
      </Modal>
    </>
  );
}
