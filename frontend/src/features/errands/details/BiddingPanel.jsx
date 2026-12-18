import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Gavel, Loader2, UserCheck, Users } from "lucide-react";

import { useWorkspace } from "@/workspaces/WorkspaceContext";
import ProfileLink from "@/components/ProfileLink";
import ToggleSwitch from "@/components/ToggleSwitch";
import { ConfirmDialog } from "@/components/ConfirmDialog";

const STATUS = {
  pending: { label: "Invited", tone: "bg-amber-50 text-amber-700" },
  accepted: { label: "Preparing proposal", tone: "bg-sky-50 text-sky-700" },
  declined: { label: "Declined", tone: "bg-slate-100 text-slate-600" },
  cancelled: { label: "Withdrawn", tone: "bg-slate-100 text-slate-600" },
  expired: { label: "Expired", tone: "bg-slate-100 text-slate-600" },
  superseded: { label: "Not selected", tone: "bg-slate-100 text-slate-600" },
};

const money = (value, currency) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currency || "NGN" }).format(amount);
  } catch {
    return `${currency || ""} ${amount.toFixed(2)}`;
  }
};

/**
 * Customer view of direct assignment: who has been invited, how many eranders
 * are bidding, and whether the errand is still listed for the public.
 * Shown only while no erander has been selected.
 */
export default function BiddingPanel({ errand, refreshKey = 0, onChanged, onViewOffers, onInvite }) {
  const ws = useWorkspace();
  const errandId = errand?.id;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingKey, setSavingKey] = useState("");
  const [withdrawTarget, setWithdrawTarget] = useState(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const load = useCallback(async () => {
    if (!errandId) return;
    try {
      const response = await ws.api.listInvitations(errandId);
      setData(response?.data || response);
      setError("");
    } catch (err) {
      setError(err?.message || "Unable to load bidding details.");
    } finally {
      setLoading(false);
    }
  }, [ws, errandId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load, refreshKey]);

  async function saveSetting(key, value) {
    setSavingKey(key);
    try {
      const response = await ws.api.updateBiddingSettings(errandId, { [key]: value });
      toast.success(response?.message || "Settings saved.");
      setData((current) => ({
        ...current,
        settings: { ...current?.settings, [key]: value },
      }));
      onChanged?.();
    } catch (err) {
      toast.error(err?.message || "Unable to save this setting.");
    } finally {
      setSavingKey("");
    }
  }

  async function withdraw() {
    if (!withdrawTarget) return;
    setWithdrawing(true);
    try {
      const response = await ws.api.cancelInvitation(errandId, withdrawTarget.id);
      toast.success(response?.message || "Invitation withdrawn.");
      setWithdrawTarget(null);
      await load();
      onChanged?.();
    } catch (err) {
      toast.error(err?.message || "Unable to withdraw this invitation.");
    } finally {
      setWithdrawing(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-line p-5 text-sm text-content-muted">
        <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Loading bidding details…
      </div>
    );
  }

  if (error) {
    return <p className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</p>;
  }

  const assignments = data?.assignments || [];
  const settings = data?.settings || { listed_publicly: true, offers_enabled: true };
  const biddersCount = data?.bidders_count ?? 0;

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-line bg-surface-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Gavel size={18} className="text-brand-navy" aria-hidden="true" />
            <h3 className="text-sm font-extrabold text-content">Bidding</h3>
          </div>
          <p className="rounded-full bg-brand-pale px-3 py-1 text-xs font-bold text-brand-navy">
            {biddersCount} erander{biddersCount === 1 ? "" : "s"} bidding
          </p>
        </div>
        <p className="mt-2 text-xs leading-5 text-content-muted">
          Invite trusted eranders and, if you like, keep the errand public too. Everyone submits a proposal, and you can
          edit this errand until you select one.
        </p>

        <div className="mt-4 space-y-4 border-t border-line pt-4">
          <ToggleSwitch
            label="List in Available Errands"
            description="Turn this off to stop public offers. Eranders you invited can still bid."
            checked={settings.listed_publicly !== false}
            loading={savingKey === "listed_publicly"}
            onChange={(next) => saveSetting("listed_publicly", next)}
          />
          <ToggleSwitch
            label="Accept new proposals"
            description="Turn this off to stop all further bidding, including from invited eranders."
            checked={settings.offers_enabled !== false}
            loading={savingKey === "offers_enabled"}
            onChange={(next) => saveSetting("offers_enabled", next)}
          />
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-brand-navy" aria-hidden="true" />
            <h3 className="text-sm font-extrabold text-content">Invited eranders</h3>
          </div>
          <div className="flex gap-2">
            {onInvite ? (
              <button type="button" onClick={onInvite} className="inline-flex items-center gap-1.5 rounded-full bg-brand-pale px-3.5 py-2 text-xs font-extrabold text-brand-navy">
                <UserCheck size={14} aria-hidden="true" /> Invite another
              </button>
            ) : null}
            {onViewOffers ? (
              <button type="button" onClick={onViewOffers} className="rounded-full border border-line px-3.5 py-2 text-xs font-extrabold text-content">
                View proposals
              </button>
            ) : null}
          </div>
        </div>

        {assignments.length === 0 ? (
          <p className="mt-4 text-sm text-content-muted">
            You haven't invited anyone yet. Choose a favourite erander to ask for a proposal.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {assignments.map((item) => {
              const status = STATUS[item.status] || STATUS.pending;
              const total = item.proposed_total != null ? money(item.proposed_total, errand?.currency_code) : null;
              const canWithdraw = ["pending", "accepted"].includes(item.status);
              return (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-content">
                      <ProfileLink profileId={item.erander_id}>{item.erander_name}</ProfileLink>
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-content-muted">
                      <span className={`rounded-full px-2 py-0.5 font-bold ${status.tone}`}>{status.label}</span>
                      {item.bidding_blocked ? <span>Bidding closed</span> : null}
                      {total ? <span>Proposal {total}</span> : null}
                      {item.offer_status && item.offer_status !== "pending" ? <span>Offer {item.offer_status}</span> : null}
                    </div>
                  </div>
                  {canWithdraw ? (
                    <button
                      type="button"
                      onClick={() => setWithdrawTarget(item)}
                      className="rounded-full border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
                    >
                      Stop bidding
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(withdrawTarget)}
        onClose={() => setWithdrawTarget(null)}
        onConfirm={withdraw}
        loading={withdrawing}
        tone="danger"
        title="Stop this erander from bidding?"
        confirmLabel="Stop bidding"
      >
        {withdrawTarget?.erander_name || "This erander"} will be told you closed bidding for them. Any proposal they
        sent is rejected, and they can't submit another one for this errand.
      </ConfirmDialog>
    </div>
  );
}
