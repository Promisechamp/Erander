import { ALL_PRIORITY, PRIORITY_GROUPS } from "@/components/priorityTypes";
import Checkbox from "@/components/Checkbox";
import { HelpGuide } from "@/components/OnboardingTour";
import PasswordForm from "@/components/PasswordForm";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Bell, Mail, Wallet } from "lucide-react";

import WorkspacePage from "@/components/ui/WorkspacePage";
import { SectionCard } from "@/components/ui";
import ToggleSwitch from "@/components/ToggleSwitch";
import ThemeSettings from "@/components/ThemeSettings";
import { getMyPreferences, updateMyPreferences } from "@/services/profiles/profilesApi";

const DEFAULTS = { notify_in_app: true, notify_email: true, hide_wallet_balance: false };

/**
 * Account settings, shared by personal and business workspaces.
 * Notification choices are per person: emails and in-app alerts are only
 * created for the channels a person has switched on.
 */
/** Notification and privacy sections, reused inside the business settings page. */
export function AccountPreferences() {
  const [prefs, setPrefs] = useState(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await getMyPreferences();
      const saved = response?.data?.preferences || {};
      setPrefs({ ...DEFAULTS, ...saved });
      setLoadError("");
    } catch (error) {
      setLoadError(error?.message || "Unable to load your settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function change(key, value) {
    const previous = prefs[key];
    setPrefs((current) => ({ ...current, [key]: value }));
    setSavingKey(key);
    try {
      const response = await updateMyPreferences({ [key]: value });
      setPrefs((current) => ({ ...current, ...(response?.data?.preferences || {}) }));
      toast.success("Settings saved.");
    } catch (error) {
      setPrefs((current) => ({ ...current, [key]: previous }));
      toast.error(error?.message || "Unable to save this setting.");
    } finally {
      setSavingKey("");
    }
  }

  return (
    <>
      {loadError ? (
        <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {loadError}
        </p>
      ) : null}

      <SectionCard
        icon={Bell}
        title="Notifications"
        description="You only receive what you switch on. Urgent actions also show as a banner on your dashboard."
        bodyClassName="space-y-5 p-5"
      >
        <ToggleSwitch
          label="In-app notifications"
          description="Show updates in your activity centre and the bell, such as new offers, counter proposals and approvals."
          checked={prefs.notify_in_app !== false}
          disabled={loading}
          loading={savingKey === "notify_in_app"}
          onChange={(next) => change("notify_in_app", next)}
        />
        <div className="border-t border-line" />
        <ToggleSwitch
          label="Email notifications"
          description="Send the same updates to the email address on your account."
          checked={prefs.notify_email !== false}
          disabled={loading}
          loading={savingKey === "notify_email"}
          onChange={(next) => change("notify_email", next)}
        />
          <fieldset className="space-y-2 text-sm">
            <legend className="font-bold">Priority alerts (banner and email)</legend>
            {PRIORITY_GROUPS.map(([label, types]) => {
              const selected = prefs.priority_types || ALL_PRIORITY;
              return (
                <label key={label} className="flex items-center gap-2">
                  <Checkbox
                    checked={types.every((type) => selected.includes(type))}
                    disabled={savingKey === "priority_types"}
                    onChange={(event) => change("priority_types", event.target.checked ? [...new Set([...selected, ...types])] : selected.filter((type) => !types.includes(type)))}
                  />
                  {label}
                </label>
              );
            })}
          </fieldset>
        <p className="flex items-start gap-2 rounded-xl bg-surface-muted p-3 text-xs leading-5 text-content-muted">
          <Mail size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          If you switch both off you'll miss time-sensitive updates such as counter proposals and funding approvals.
        </p>
      </SectionCard>

      <SectionCard icon={Wallet} title="Privacy" bodyClassName="p-5">
        <ToggleSwitch
          label="Hide wallet balance"
          description="Mask your balance on the wallet page until you choose to reveal it."
          checked={Boolean(prefs.hide_wallet_balance)}
          disabled={loading}
          loading={savingKey === "hide_wallet_balance"}
          onChange={(next) => change("hide_wallet_balance", next)}
        />
      </SectionCard>
    </>
  );
}

export default function SettingsPage() {
  return (
    <WorkspacePage size="narrow" title="Settings" className="space-y-6">
      <header className="relative overflow-hidden rounded-3xl border border-line bg-surface-white p-6 shadow-sm sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-action/10 blur-3xl" />
        <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-action">Your experience</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight text-content sm:text-4xl">Settings</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-content-muted">Personalise how ERANDER looks, how you receive updates and what stays private.</p>
      </header>
      <ThemeSettings />
      <AccountPreferences />
      <PasswordForm title="Change password" endpoint="change-password" fields={["email", "currentPassword", "newPassword"]} submitLabel="Change password" />
      <HelpGuide audience="personal" />
    </WorkspacePage>
  );
}
