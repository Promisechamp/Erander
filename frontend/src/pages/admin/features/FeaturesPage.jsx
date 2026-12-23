import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import { apiRequest } from "@/services/api";

const FIELD =
  "w-full rounded-xl border border-line bg-surface-white px-3.5 py-2.5 text-sm text-content outline-none transition placeholder:text-content-subtle focus:border-brand focus:ring-2 focus:ring-brand/15";

export default function FeaturesPage() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ title: "", howTo: "" });
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [removingBusy, setRemovingBusy] = useState(false);

  const load = useCallback(() => {
    apiRequest("/admin/features")
      .then((r) => {
        setItems(r.data || []);
      })
      .catch((e) => {
        setIsError(true);
        setMessage(e.message);
      });
  }, []);

  useEffect(load, [load]);

  async function change(path, options) {
    try {
      const result = await apiRequest(path, options);
      setIsError(false);
      setMessage(result.message || "Saved.");
      load();
      return true;
    } catch (error) {
      setIsError(true);
      setMessage(error.message);
      return false;
    }
  }

  async function add(event) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const ok = await change("/admin/features", {
        method: "POST",
        body: JSON.stringify({
          title: form.title.trim(),
          howTo: form.howTo.trim(),
        }),
      });
      if (ok) setForm({ title: "", howTo: "" });
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmRemove() {
    if (!removing) return;
    setRemovingBusy(true);
    try {
      await change(`/admin/features/${removing.id}`, { method: "DELETE" });
      setRemoving(null);
    } finally {
      setRemovingBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-0 text-content sm:p-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-content-muted">
            Administration
          </p>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
            Website features
          </h1>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-white px-3 py-1.5 text-xs font-bold text-content-muted">
          <Layers size={13} aria-hidden="true" />
          {items.length} {items.length === 1 ? "feature" : "features"}
        </span>
      </header>

      {message ? (
        <div
          role={isError ? "alert" : "status"}
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
            isError
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 size={16} className="shrink-0" aria-hidden="true" />
            {message}
          </span>
          <button
            type="button"
            onClick={() => setMessage("")}
            aria-label="Dismiss notice"
            className="rounded-lg p-1 hover:bg-black/5"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <form
        onSubmit={add}
        className="space-y-4 rounded-2xl border border-line bg-surface-white p-5 shadow-sm"
      >
        <div className="flex items-center gap-2.5 border-b border-line pb-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-pale text-brand">
            <Sparkles size={15} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-extrabold">Add a feature guide</h2>
            <p className="text-xs text-content-muted">
              Document a capability and short usage steps for users.
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="feature-title"
            className="text-xs font-bold text-content-muted"
          >
            Feature name
          </label>
          <input
            id="feature-title"
            required
            placeholder="e.g. Instant booking alerts"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className={`${FIELD} font-semibold`}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="feature-howto"
            className="text-xs font-bold text-content-muted"
          >
            How to use it
          </label>
          <textarea
            id="feature-howto"
            required
            rows={3}
            placeholder="Write step-by-step instructions…"
            value={form.howTo}
            onChange={(e) => setForm({ ...form, howTo: e.target.value })}
            className={FIELD}
          />
        </div>

        <div className="flex justify-end border-t border-line pt-4">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-800 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-teal-900 disabled:opacity-60"
          >
            {submitting ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            ) : (
              <Plus size={15} aria-hidden="true" />
            )}
            {submitting ? "Adding…" : "Add feature"}
          </button>
        </div>
      </form>

      <section className="space-y-3">
        <h2 className="text-sm font-extrabold uppercase tracking-wide text-content-muted">
          Published guides ({items.length})
        </h2>

        {items.length ? (
          <div className="space-y-2.5">
            {items.map((item) => (
              <details
                key={item.id}
                className="group rounded-2xl border border-line bg-surface-white shadow-sm transition open:border-brand/30"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 text-sm font-extrabold text-content marker:content-none">
                  <span className="min-w-0 truncate">{item.title}</span>
                  <ChevronDown
                    size={16}
                    className="shrink-0 text-content-muted transition-transform duration-200 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <div className="space-y-3 border-t border-line px-4 py-3.5">
                  <p className="whitespace-pre-wrap text-sm leading-6 text-content-muted">
                    {item.how_to}
                  </p>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setRemoving(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                </div>
              </details>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-line bg-surface-white/60 p-8 text-center">
            <Layers
              size={22}
              className="mx-auto mb-2 text-content-subtle"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-content-muted">
              No feature guides published yet.
            </p>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={!!removing}
        tone="danger"
        title="Remove feature?"
        description={removing?.title}
        confirmLabel="Remove"
        loading={removingBusy}
        onClose={() => !removingBusy && setRemoving(null)}
        onConfirm={confirmRemove}
      />
    </div>
  );
}
