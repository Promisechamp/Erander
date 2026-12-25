import { HelpGuide } from "@/components/OnboardingTour";
import PasswordForm from "@/pages/auth/PasswordForm";
import { useEffect, useMemo, useState } from "react";
import { Building2, ImagePlus, Save, X } from "lucide-react";
import { toast } from "sonner";
import { AccountPreferences } from "@/pages/settings/SettingsPage";
import BusinessPage, { PageHeader } from "./components/BusinessPage";
import LogoCropperModal, { ACCEPTED_LOGO_TYPES, MAX_LOGO_BYTES } from "./components/LogoCropperModal";
import useBusinessPermissions from "./components/useBusinessPermissions";
import { Btn, Field, Notice, SectionCard, SelectInput, TextArea, TextInput } from "@/components/ui";
import BusinessAddressManager from "./components/BusinessAddressManager";
import CurrencySelect, { DEFAULT_CURRENCY } from "@/components/CurrencySelect";
import { useBusinessAuth } from "@/contexts/BusinessAuthContext";
import { updateBusinessProfile, uploadBusinessLogo } from "@/services/business/businessWorkspaceApi";

const BUSINESS_TYPES = [
  ["sole_proprietorship", "Sole proprietorship"], ["partnership", "Partnership"], ["limited_liability", "Limited liability company"],
  ["public_limited", "Public limited company"], ["nonprofit", "Non-profit / NGO"], ["cooperative", "Cooperative"],
  ["government", "Government body"], ["other", "Other"],
];
const COMPANY_SIZES = ["1-10", "11-50", "51-200", "201-500", "500+"];
const FIELDS = ["name", "legal_name", "description", "email", "phone", "website", "business_type", "industry", "registration_number", "tax_id", "company_size", "year_established", "default_currency", "billing_email"];
const EMPTY = Object.fromEntries(FIELDS.map((f) => [f, f === "default_currency" ? DEFAULT_CURRENCY : ""]));
const fromBusiness = (b) => Object.fromEntries(FIELDS.map((f) => [f, b?.[f] == null ? (f === "default_currency" ? DEFAULT_CURRENCY : "") : String(b[f])]));

export default function BusinessSettingsPage() {
  const { business, refreshBusiness } = useBusinessAuth();
  const { can } = useBusinessPermissions();
  const canEdit = can("manage_business");
  const [form, setForm] = useState(EMPTY);
  const [logoFile, setLogoFile] = useState(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [cropSourceFile, setCropSourceFile] = useState(null);
  const [cropSourceUrl, setCropSourceUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [logoError, setLogoError] = useState("");
  const previewUrl = useMemo(() => (logoFile ? URL.createObjectURL(logoFile) : ""), [logoFile]);

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
  useEffect(() => () => { if (cropSourceUrl) URL.revokeObjectURL(cropSourceUrl); }, [cropSourceUrl]);
  useEffect(() => {
    setForm(fromBusiness(business));
    setLogoFile(null);
    setRemoveLogo(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [business]);

  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  function chooseLogo(event) {
    const file = event.target.files?.[0] || null;
    event.target.value = "";
    setLogoError("");
    if (!file) return;
    if (!ACCEPTED_LOGO_TYPES.includes(file.type)) { setLogoError("Choose a JPEG, PNG or WEBP image."); return; }
    if (file.size > MAX_LOGO_BYTES) { setLogoError("The original image must be 5 MB or smaller."); return; }
    if (cropSourceUrl) URL.revokeObjectURL(cropSourceUrl);
    setCropSourceFile(file);
    setCropSourceUrl(URL.createObjectURL(file));
  }
  function cancelCrop() { setCropSourceFile(null); setCropSourceUrl(""); }
  function applyCrop(cropped) {
    setLogoFile(cropped);
    setRemoveLogo(false);
    cancelCrop();
    toast.success("Logo crop prepared. Save the profile to upload it.");
  }

  async function submit(event) {
    event.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    try {
      if (logoFile) await uploadBusinessLogo(logoFile);
      await updateBusinessProfile({ ...form, year_established: form.year_established ? Number(form.year_established) : null, ...(removeLogo && !logoFile ? { logo_url: null } : {}) });
      await refreshBusiness();
      setLogoFile(null);
      setRemoveLogo(false);
      toast.success("Business profile updated.");
    } catch (error) { toast.error(error?.message || "We couldn't update the business profile."); }
    finally { setSaving(false); }
  }

  const currentLogo = previewUrl || (removeLogo ? "" : business?.logo_url) || "";
  const locked = !canEdit || saving;

  const initials = (form.name || business?.name || "B").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  const dirty = Boolean(logoFile) || removeLogo || FIELDS.some((f) => (form[f] ?? "") !== fromBusiness(business)[f]);

  return (
    <BusinessPage size="content">
      <PageHeader
        eyebrow="Business profile"
        title="Business identity & branding"
        description="How your business appears on errands, receipts and to eranders. It never replaces the personal identity of the member taking an action."
      />
      {!canEdit ? <Notice tone="warning">You can view this business profile, but only a member with business-profile permission can edit it.</Notice> : null}

      <form onSubmit={submit} className="space-y-5 pb-24">
        <section className="overflow-hidden rounded-3xl border border-line bg-surface-white shadow-sm">
          <div className="h-28 sm:h-32" style={{ background: "var(--erander-gradient-hero)" }} aria-hidden="true" />
          <div className="px-5 pb-5 sm:px-7">
            <div className="-mt-12 flex flex-wrap items-end gap-4 sm:-mt-14">
              <div className="group relative h-24 w-24 shrink-0 overflow-hidden rounded-3xl border-4 border-surface-white bg-surface-muted shadow-md sm:h-28 sm:w-28">
                {currentLogo
                  ? <img src={currentLogo} alt="Business logo" className="h-full w-full object-cover" />
                  : <span className="grid h-full w-full place-items-center text-2xl font-black text-content-muted">{initials || <Building2 size={30} aria-hidden="true" />}</span>}
                <label className={`absolute inset-0 flex cursor-pointer items-center justify-center bg-[color-mix(in_srgb,var(--erander-text,#000)_55%,transparent)] text-[var(--erander-inverse-70)] opacity-0 transition focus-within:opacity-100 group-hover:opacity-100 ${locked ? "pointer-events-none" : ""}`}>
                  <ImagePlus size={20} aria-hidden="true" /><span className="sr-only">Change logo</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={locked} onChange={chooseLogo} />
                </label>
              </div>
              <div className="min-w-0 flex-1 pb-1">
                <h2 className="truncate text-lg font-extrabold text-content sm:text-xl">{form.name || "Your business"}</h2>
                <p className="truncate text-xs text-content-muted">{[form.industry, form.business_type && BUSINESS_TYPES.find(([v]) => v === form.business_type)?.[1]].filter(Boolean).join(" · ") || "Add your industry and business type below"}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <label className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface-white px-3.5 py-2 text-xs font-bold text-content transition ${locked ? "pointer-events-none opacity-50" : "hover:bg-surface-muted"}`}>
                <ImagePlus size={14} aria-hidden="true" />{currentLogo ? "Change logo" : "Upload logo"}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={locked} onChange={chooseLogo} />
              </label>
              {logoFile ? <Btn size="sm" variant="ghost" icon={X} onClick={() => setLogoFile(null)} disabled={saving}>Discard new logo</Btn> : null}
              {!logoFile && business?.logo_url && !removeLogo ? <Btn size="sm" variant="dangerSoft" icon={X} onClick={() => setRemoveLogo(true)} disabled={locked}>Remove logo</Btn> : null}
              {removeLogo ? <Btn size="sm" variant="ghost" onClick={() => setRemoveLogo(false)} disabled={saving}>Undo removal</Btn> : null}
              <span className="text-[11px] text-content-subtle">JPEG, PNG or WEBP · max 5 MB · you'll crop it next</span>
            </div>
            {logoError ? <p role="alert" className="mt-2 text-xs font-semibold text-danger-text">{logoError}</p> : null}
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-2">
          <SectionCard title="About the business" description="Shown to eranders and on receipts.">
            <div className="grid gap-4">
              <Field label="Display name" required><TextInput name="name" value={form.name} onChange={change} required disabled={locked} /></Field>
              <Field label="Registered legal name"><TextInput name="legal_name" value={form.legal_name} onChange={change} disabled={locked} /></Field>
              <Field label="Description"><TextArea name="description" value={form.description} onChange={change} rows={4} disabled={locked} /></Field>
            </div>
          </SectionCard>

          <SectionCard title="Contact" description="Where eranders and our team can reach you.">
            <div className="grid gap-4">
              <Field label="Business email"><TextInput name="email" type="email" value={form.email} onChange={change} disabled={locked} /></Field>
              <Field label="Business phone"><TextInput name="phone" type="tel" value={form.phone} onChange={change} disabled={locked} /></Field>
              <Field label="Website (HTTPS)"><TextInput name="website" type="url" value={form.website} onChange={change} placeholder="https://example.com" disabled={locked} /></Field>
              <Field label="Billing email" hint="Receipts and funding notices go here."><TextInput name="billing_email" type="email" value={form.billing_email} onChange={change} disabled={locked} /></Field>
            </div>
          </SectionCard>
        </div>

        <SectionCard title="Company details" description="Registration and size information.">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Business type"><SelectInput name="business_type" value={form.business_type} onChange={change} disabled={locked}><option value="">Select type</option>{BUSINESS_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</SelectInput></Field>
            <Field label="Industry"><TextInput name="industry" value={form.industry} onChange={change} disabled={locked} placeholder="Retail, logistics…" maxLength={80} /></Field>
            <Field label="Company size"><SelectInput name="company_size" value={form.company_size} onChange={change} disabled={locked}><option value="">Select size</option>{COMPANY_SIZES.map((v) => <option key={v} value={v}>{v} employees</option>)}</SelectInput></Field>
            <Field label="Year established"><TextInput name="year_established" type="number" min="1800" max={new Date().getFullYear()} value={form.year_established} onChange={change} disabled={locked} /></Field>
            <Field label="Registration number (CAC / RC)"><TextInput name="registration_number" value={form.registration_number} onChange={change} disabled={locked} maxLength={60} /></Field>
            <Field label="Tax ID"><TextInput name="tax_id" value={form.tax_id} onChange={change} disabled={locked} maxLength={60} /></Field>
            <Field label="Default errand currency" hint="New errands start in this currency.">
              <CurrencySelect
                value={form.default_currency}
                onChange={(v) => setForm((current) => ({ ...current, default_currency: v }))}
                disabled={locked}
              />
            </Field>
          </div>
        </SectionCard>

        <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-white px-4 py-3 shadow-[var(--shadow-erander-pop)]">
          <p className="text-xs text-content-muted">{dirty ? "You have unsaved changes." : "All changes saved."}</p>
          <Btn type="submit" icon={Save} loading={saving} disabled={!canEdit || !dirty || Boolean(logoError) || Boolean(cropSourceUrl)}>{saving ? "Saving…" : "Save business profile"}</Btn>
        </div>
      </form>

      <BusinessAddressManager canEdit={canEdit} />

      <LogoCropperModal file={cropSourceFile} url={cropSourceUrl} onApply={applyCrop} onCancel={cancelCrop} />

      <div className="mt-6 space-y-5">
        <AccountPreferences />
      <PasswordForm title="Change password" endpoint="change-password" fields={["email", "currentPassword", "newPassword"]} submitLabel="Change password" />
      <HelpGuide audience="business" />
      </div>
    </BusinessPage>
  );
}