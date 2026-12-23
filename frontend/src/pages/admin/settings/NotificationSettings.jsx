import { useCallback, useEffect, useState } from "react";
import { Bell, ChevronDown, Save, Trash2 } from "lucide-react";
import { apiRequest } from "@/services/api";
import Checkbox from "@/components/Checkbox";
import ConfirmDialog from "@/components/ConfirmDialog";

const EVENTS = {
  new_ticket: "New support ticket",
  ticket_followup: "Activity on a ticket I replied to",
  dispute: "Dispute opened or closed",
};

const ROLES = [
  "super_admin",
  "support_admin",
  "finance_admin",
  "trust_safety_admin",
  "verification_admin",
];

const BASE = "/admin/settings-extra";

export default function NotificationSettings() {
  const [data, setData] = useState(null);
  const [edits, setEdits] = useState({});
  const [removing, setRemoving] = useState(null);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const load = useCallback(() => {
    apiRequest(BASE)
      .then((r) => setData(r.data))
      .catch(() => setData(null));
  }, []);

  useEffect(load, [load]);

  async function send(path, method, body) {
    try {
      const result = await apiRequest(path, {
        method,
        body: body && JSON.stringify(body),
      });
      setIsError(false);
      setMessage(result.message || "Updated.");
      load();
    } catch (error) {
      setIsError(true);
      setMessage(error.message);
    }
  }

  function save(draft) {
    try {
      const parsed = JSON.parse(edits[draft.id] ?? JSON.stringify(draft.config));
      send(`${BASE}/drafts/${draft.id}`, "PATCH", {
        config: parsed,
        reason: draft.change_reason,
      });
    } catch {
      setIsError(true);
      setMessage("That is not valid JSON.");
    }
  }

  if (!data) return null; // Super admins only.

  return (
    <section className="space-y-5 rounded-2xl border border-line bg-surface-white p-5 text-content shadow-sm sm:p-6">
      <div className="flex items-center gap-2.5 border-b border-line pb-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-pale text-brand">
          <Bell size={17} aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-extrabold">Admin notifications</h2>
          <p className="text-xs text-content-muted">
            Choose which admin roles receive alerts for support and dispute events.
          </p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {Object.entries(EVENTS).map(([event, label]) => (
          <fieldset
            key={event}
            className="space-y-2.5 rounded-xl border border-line bg-surface-muted/40 p-3.5 text-sm"
          >
            <legend className="px-1 text-xs font-extrabold text-content">{label}</legend>
            <div className="space-y-2">
              {ROLES.map((role) => (
                <label
                  key={role}
                  className="flex cursor-pointer items-center gap-2 text-xs font-medium text-content"
                >
                  <Checkbox
                    checked={data.rules.some((r) => r.event === event && r.role_code === role)}
                    onChange={(e) =>
                      send(`${BASE}/rules`, "POST", {
                        event,
                        role,
                        enabled: e.target.checked,
                      })
                    }
                  />
                  <span className="capitalize">{role.replaceAll("_", " ")}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      <div className="space-y-3 border-t border-line pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold">Unactivated drafts</h3>
            <p className="text-xs text-content-muted">
              Create drafts in the configuration forms; edit or delete them here.
            </p>
          </div>
          <span className="rounded-full border border-line bg-surface-muted px-2.5 py-1 text-xs font-bold text-content-muted">
            {data.drafts.length}
          </span>
        </div>

        {data.drafts.length ? (
          <div className="space-y-2.5">
            {data.drafts.map((draft) => (
              <details
                key={draft.id}
                className="group rounded-xl border border-line bg-surface-muted/50"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-bold marker:content-none">
                  <span>
                    {draft.config_key}{" "}
                    <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-extrabold text-amber-900">
                      v{draft.version_number}
                    </span>
                  </span>
                  <ChevronDown
                    size={15}
                    className="text-content-muted transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <div className="space-y-3 border-t border-line p-4">
                  <textarea
                    rows={8}
                    aria-label="Draft JSON"
                    value={edits[draft.id] ?? JSON.stringify(draft.config, null, 2)}
                    onChange={(e) => setEdits({ ...edits, [draft.id]: e.target.value })}
                    className="w-full rounded-xl border border-line bg-surface-white p-3 font-mono text-xs text-content outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  />
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => save(draft)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-white px-3 py-1.5 text-xs font-bold text-content transition hover:bg-surface-muted"
                    >
                      <Save size={13} aria-hidden="true" />
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemoving(draft)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </div>
              </details>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-line p-4 text-center text-xs text-content-muted">
            No unactivated drafts.
          </p>
        )}
      </div>

      {message ? (
        <p
          role={isError ? "alert" : "status"}
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            isError
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {message}
        </p>
      ) : null}

      <ConfirmDialog
        open={!!removing}
        tone="danger"
        title="Delete draft?"
        confirmLabel="Delete"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          await send(`${BASE}/drafts/${removing.id}`, "DELETE");
          setRemoving(null);
        }}
      />
    </section>
  );
}
