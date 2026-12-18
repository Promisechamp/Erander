import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import WorkspaceErrandForm from "./WorkspaceErrandForm";
import { CUSTOMER_CATEGORIES } from "../errandCategories";

const cardClass = "group flex min-h-[104px] w-full items-center gap-4 rounded-2xl border border-line bg-surface-white p-4 text-left transition hover:border-brand-navy hover:bg-[color-mix(in_srgb,var(--erander-action-soft)_40%,transparent)] hover:shadow-erander-card focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy";

/** Full-page category selection followed by the selected errand form. */
export default function CreateErrandModal({ isOpen = true, onClose, onSubmit, submitting = false }) {
  const [selectedCategory, setSelectedCategory] = useState(null);
  if (!isOpen) return null;
  const SelectedIcon = selectedCategory?.icon;

  return (
    <main className="mx-auto w-full max-w-5xl px-0 pb-6 sm:px-5 sm:pb-10">
      {selectedCategory ? (
        <section className="rounded-3xl border border-line bg-surface-white p-4 shadow-erander-card sm:p-7">
          <button type="button" onClick={() => setSelectedCategory(null)} disabled={submitting} className="mb-5 inline-flex min-h-10 items-center gap-2 rounded-full bg-surface-muted px-4 py-2 text-sm font-bold text-content-muted hover:text-content disabled:opacity-50">
            <ArrowLeft size={16}/> Choose a different errand type
          </button>
          <div className="mb-5 flex items-center gap-3">
            {SelectedIcon ? <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-pale text-brand-navy"><SelectedIcon size={21}/></span> : null}
            <div><h1 className="text-2xl font-extrabold text-brand-navy">{selectedCategory.label}</h1><p className="text-sm text-content-muted">Tell us what you need done.</p></div>
          </div>
          <WorkspaceErrandForm key={selectedCategory.value} category={selectedCategory.value} mode="create" initialValues={{ form: {}, items: [] }} onSubmit={onSubmit} onCancel={() => setSelectedCategory(null)} backLabel="Choose a different errand type" />
        </section>
      ) : (
        <section>
          <div className="mb-7 max-w-2xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-brand-green">Create an errand · Step 1 of 2</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-brand-navy sm:text-4xl">What would you like to get done?</h1>
            <p className="mt-3 text-sm leading-6 text-content-muted">Choose the type of help you need. We’ll open a form designed for that errand.</p>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {CUSTOMER_CATEGORIES.map((category) => {
              const Icon = category.icon;
              return <button key={category.value} type="button" className={cardClass} onClick={() => setSelectedCategory(category)}>
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-pale text-brand-navy transition group-hover:bg-brand-green"><Icon size={22}/></span>
                <span className="min-w-0 flex-1"><span className="block text-base font-extrabold text-content">{category.label}</span><span className="mt-1 block text-sm leading-5 text-content-muted">{category.description}</span></span>
                <ArrowRight size={18} className="shrink-0 text-content-subtle transition group-hover:translate-x-0.5 group-hover:text-brand-navy"/>
              </button>;
            })}
          </div>
          {onClose ? <button type="button" onClick={onClose} className="bg-surface-muted border mt-7 rounded-full px-4 py-2 text-sm font-bold text-warning-text hover:bg-surface-muted">Cancel</button> : null}
        </section>
      )}
    </main>
  );
}
