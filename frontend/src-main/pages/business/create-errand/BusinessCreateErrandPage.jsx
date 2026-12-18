import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Bookmark, CalendarClock, Check, Copy, FileText, Repeat, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import BusinessPage from "@/pages/business/components/BusinessPage";
import { ConfirmDialog, PromptDialog } from "@/components/ConfirmDialog";
import { Btn, Field, Notice, TextInput } from "@/components/ui";
import Select from "@/components/Select";
import { DEFAULT_CURRENCY, normalizeCurrency } from "@/components/CurrencySelect";
import { formatDate, humanize } from "@/components/ui/utils";
import { useBusinessAuth } from "@/contexts/BusinessAuthContext";
import WorkspaceErrandForm from "@/features/errands/creation/components/WorkspaceErrandForm";
import { ERRAND_CATEGORIES } from "@/features/errands/creation/errandCategories";
import {
  createBusinessErrand,
  uploadBusinessErrandImage,
  listBusinessErrandTemplates,
  createBusinessErrandTemplate,
  createBusinessRecurringErrand,
  listBusinessRecurringErrands,
  deleteBusinessRecurringErrand,
  deleteBusinessErrandTemplate,
} from "@/services/business/businessErrandsApi";

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

function toTemplateInitialValues(payload) {
  return {
    currency_code: payload.currency_code,
    form: {
      title: payload.title || "",
      description: payload.description || "",
      category: payload.category || payload.form?.category || "business_support",
      estimated_total: payload.estimated_total == null ? "" : String(payload.estimated_total),
      customer_notes: payload.customer_notes || "",
      max_erander_offers: String(payload.max_erander_offers || 20),
      category_details: payload.category_details || {},
    },
    items: (payload.items || []).map((item) => ({
      ...item,
      quantity: String(item.quantity ?? "1"),
      estimated_unit_price: item.estimated_unit_price == null ? "" : String(item.estimated_unit_price),
    })),
    stops: payload.stops || [],
  };
}

const FREQUENCY_OPTIONS = [
  { value: "weekly", label: "Every week" },
  { value: "biweekly", label: "Every two weeks" },
  { value: "monthly", label: "Every month" },
  { value: "quarterly", label: "Every three months" },
];

// Local (not UTC) yyyy-mm-dd so the date picker's min never lags a day behind.
function todayLocalISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/* ------------------------------------------------------------------ */
/* Presentational pieces (tokens only — see index.css)                */
/* ------------------------------------------------------------------ */

function Panel({ icon: Icon, title, description, children, index = 0 }) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.08 + index * 0.07, ease: [0.22, 1, 0.36, 1] }}
      className="erander-card flex min-w-0 flex-col p-4 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--erander-action-soft)] text-[color:var(--erander-brand)] ring-1 ring-inset ring-[color:var(--erander-action-ring)]"
          aria-hidden="true"
        >
          <Icon size={18} strokeWidth={2.25} />
        </span>
        <div className="min-w-0">
          <h2 className="section-title leading-snug">{title}</h2>
          <p className="section-subtitle leading-relaxed">{description}</p>
        </div>
      </div>
      <div className="mt-5 flex-1">{children}</div>
    </motion.section>
  );
}

function Switch({ checked, onChange, label, hint }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`group flex min-h-[56px] w-full items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left transition active:scale-[0.99] ${
        checked
          ? "border-[color:var(--erander-action)] bg-[var(--erander-action-soft)]"
          : "border-[color:var(--erander-border)] bg-[var(--erander-surface-muted)] hover:border-[color:var(--erander-border-strong)] hover:bg-surface-white"
      }`}
    >
      <span className="min-w-0">
        <span className="block text-sm font-bold text-[color:var(--erander-text)]">{label}</span>
        {hint ? <span className="mt-0.5 block text-xs text-[color:var(--erander-text-muted)]">{hint}</span> : null}
      </span>
      <span
        aria-hidden="true"
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
          checked ? "bg-[var(--erander-action)]" : "bg-[var(--erander-border-strong)]"
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-surface-white shadow transition-transform ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </span>
    </button>
  );
}

function Pill({ children, tone = "brand" }) {
  const tones = {
    brand: "bg-[var(--erander-brand)] text-content-inverse",
    soft: "bg-[var(--erander-action-soft)] text-[color:var(--erander-brand)] ring-1 ring-inset ring-[color:var(--erander-action-ring)]",
    muted: "bg-[var(--erander-surface-muted)] text-[color:var(--erander-text-muted)] ring-1 ring-inset ring-[color:var(--erander-border)]",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-extrabold ${tones[tone]}`}>
      {children}
    </span>
  );
}

function SkeletonLine({ className = "" }) {
  return <div className={`animate-pulse rounded-full bg-[var(--erander-surface-muted)] ${className}`} />;
}

/** Smoothly animates height + opacity when `show` flips (respects reduced motion). */
function Reveal({ show, children, className = "" }) {
  const reduce = useReducedMotion();

  return (
    <AnimatePresence initial={false}>
      {show ? (
        <motion.div
          key="reveal"
          initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0, overflow: "hidden" }}
          animate={
            reduce
              ? { opacity: 1 }
              : { height: "auto", opacity: 1, transitionEnd: { overflow: "visible" } }
          }
          exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0, overflow: "hidden" }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className={`flow-root ${className}`}
        >
          {children}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/** Page hero — built only from index.css tokens (.page-hero uses --erander-brand). */
function Hero({ onBack, eyebrow, title, description }) {
  return (
    <header className="page-hero mb-4 sm:mb-6">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[var(--erander-action)] opacity-[0.12] blur-3xl"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-[var(--erander-action)] opacity-[0.14] blur-3xl"
      />

      <div className="relative">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--erander-inverse-10)] px-3.5 text-[13px] font-bold text-content-inverse transition hover:bg-[var(--erander-inverse-16)] active:scale-[0.98]"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to business errands
        </button>

        <p className="mt-6 inline-flex max-w-full items-center gap-2 truncate rounded-full bg-[var(--erander-action)] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[color:var(--erander-brand)]">
          {eyebrow}
        </p>

        <h1 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--erander-inverse-70)] sm:text-[15px]">{description}</p>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */

export default function BusinessCreateErrandPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const duplicateErrand = location.state?.duplicateErrand || null;
  const { business } = useBusinessAuth();
  const verified = business?.verification_status === "verified";
  const role = String(business?.membership_role || "").toLowerCase();
  const canCreate = verified && (["owner", "admin", "manager"].includes(role) || business?.permissions?.create_errands === true);
  const canManageTemplates = ["owner", "admin", "manager"].includes(role) || business?.permissions?.edit_errands === true || business?.permissions?.create_errands === true;

  const [templates, setTemplates] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [templateId, setTemplateId] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(duplicateErrand?.category || "business_support");

  // NEW: currency for the errand being created.
  const [currency, setCurrency] = useState(() =>
    normalizeCurrency(
      duplicateErrand?.currency_code || business?.default_currency,
      DEFAULT_CURRENCY
    )
  );

  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [repeatEnabled, setRepeatEnabled] = useState(false);
  const [frequency, setFrequency] = useState("weekly");
  const [nextRunAt, setNextRunAt] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [saveTemplatePrompt, setSaveTemplatePrompt] = useState(null);
  const [savingTemplate, setSavingTemplate] = useState(false);

  const selectedTemplate = useMemo(
    () => templates.find((item) => item.id === templateId) || schedules.find((item) => item.id === templateId),
    [templates, schedules, templateId]
  );
  const lastTemplateRef = useRef(null);
  if (selectedTemplate) lastTemplateRef.current = selectedTemplate;
  const tpl = selectedTemplate || lastTemplateRef.current;
  const startOptions = useMemo(() => [
    ...templates.map((t) => ({ value: t.id, label: t.name, description: "Saved template", icon: Bookmark })),
    ...schedules.map((s) => ({ value: s.id, label: s.name, description: `Recurring · ${humanize(s.frequency)}`, icon: Repeat })),
  ], [templates, schedules]);
  const selectedIsTemplate = !!selectedTemplate && templates.some((t) => t.id === selectedTemplate.id);

  // When a template/schedule is picked, adopt its currency.
  useEffect(() => {
    const tplCurrency = selectedTemplate?.payload?.currency_code;
    if (tplCurrency) setCurrency(normalizeCurrency(tplCurrency, DEFAULT_CURRENCY));
  }, [selectedTemplate]);

  useEffect(() => {
    const templateCategory = selectedTemplate?.payload?.category || selectedTemplate?.payload?.form?.category;
    if (templateCategory && ERRAND_CATEGORIES[templateCategory]) setSelectedCategory(templateCategory);
  }, [selectedTemplate]);

  const duplicateInitialValues = useMemo(() => duplicateErrand ? toTemplateInitialValues({
    title: duplicateErrand.title,
    category: duplicateErrand.category || "business_support",
    description: duplicateErrand.description,
    currency_code: duplicateErrand.currency_code,
    category_details: duplicateErrand.category_details || {},
    estimated_total: duplicateErrand.estimated_total,
    max_erander_offers: duplicateErrand.max_erander_offers,
    customer_notes: duplicateErrand.customer_notes,
    items: (duplicateErrand.items || []).map((item) => ({
      item_name: item.item_name, description: item.description, quantity: item.quantity,
      unit: item.unit, estimated_unit_price: item.estimated_unit_price,
      pricing_type: item.pricing_type, item_url: item.item_url, customer_notes: item.customer_notes,
    })),
  }) : null, [duplicateErrand]);

  useEffect(() => {
    let active = true;
    setLoadingTemplates(true);
    Promise.all([listBusinessErrandTemplates(), listBusinessRecurringErrands()]).then(([templateResponse, scheduleResponse]) => {
      if (active) {
        setTemplates(templateResponse?.data?.templates || []);
        setSchedules(scheduleResponse?.data?.schedules || []);
      }
    }).catch(() => {}).finally(() => { if (active) setLoadingTemplates(false); });
    return () => { active = false; };
  }, []);

  function finish({ response, errandId, failedImages }) {
    toast.success(response?.message || "Business Errand created successfully.");
    if (failedImages) toast.error(`${failedImages} business errand image${failedImages === 1 ? "" : "s"} could not be uploaded.`);
    navigate("/business/errands", { replace: true, state: { createdErrandId: errandId } });
  }

  async function handleSubmit(payload) {
    if (!canCreate) throw new Error("Your business account is not currently authorised to create errands.");
    const { mediaFiles = [], ...errandPayload } = payload;
    // Ensure the page-level currency wins even if the form didn't send one.
    const payloadWithCurrency = { ...errandPayload, currency_code: errandPayload.currency_code || currency };
    const response = await createBusinessErrand(payloadWithCurrency);
    const errand = response?.data?.errand;
    let failedImages = 0;
    if (errand?.id && mediaFiles.length) {
      for (const file of mediaFiles) {
        try { await uploadBusinessErrandImage(errand.id, file); } catch { failedImages += 1; }
      }
    }

    if (repeatEnabled) {
      if (!nextRunAt) {
        toast.error("The errand was created, but the recurring schedule was not saved because its first run date is missing.");
      } else {
        try {
          const scheduleResponse = await createBusinessRecurringErrand({
            name: `${payloadWithCurrency.title} — ${frequency}`,
            frequency,
            next_run_at: new Date(nextRunAt).toISOString(),
            payload: payloadWithCurrency,
          });
          setSchedules((rows) => [...rows, scheduleResponse?.data?.schedule].filter(Boolean));
          toast.success("Recurring schedule saved. Future runs will require your review and confirmation.");
        } catch (error) {
          toast.error(error?.message || "The errand was created, but its recurring schedule could not be saved.");
        }
      }
    }

    const done = { response, errandId: errand?.id, failedImages };
    if (canManageTemplates) setSaveTemplatePrompt({ payload: payloadWithCurrency, ...done });
    else finish(done);
  }

  async function submitTemplate(name) {
    const ctx = saveTemplatePrompt;
    if (!ctx) return;
    if (!name) { finish(ctx); return; }
    setSavingTemplate(true);
    try {
      await createBusinessErrandTemplate({ name, payload: ctx.payload });
      toast.success("Errand template saved.");
    } catch (error) { toast.error(error?.message || "The template could not be saved."); }
    finally { setSavingTemplate(false); setSaveTemplatePrompt(null); finish(ctx); }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    const { kind, row } = pendingDelete;
    setDeleting(true);
    try {
      if (kind === "template") {
        await deleteBusinessErrandTemplate(row.id);
        setTemplates((rows) => rows.filter((r) => r.id !== row.id));
        if (templateId === row.id) setTemplateId("");
        toast.success("Template deleted.");
      } else {
        await deleteBusinessRecurringErrand(row.id);
        setSchedules((rows) => rows.filter((r) => r.id !== row.id));
        if (templateId === row.id) setTemplateId("");
        toast.success("Recurring schedule deleted.");
      }
      setPendingDelete(null);
    } catch (error) { toast.error(error?.message || `Could not delete ${kind}.`); }
    finally { setDeleting(false); }
  }

  const backToErrands = () => navigate("/business/errands");

  const startMode = selectedTemplate
    ? { label: selectedIsTemplate ? "From template" : "From schedule", icon: Bookmark, tone: "soft" }
    : duplicateErrand
      ? { label: "Duplicate", icon: Copy, tone: "soft" }
      : { label: "Blank errand", icon: FileText, tone: "muted" };
  const StartIcon = startMode.icon;

  const selectedItemCount = tpl?.payload?.items?.length ?? 0;

  return (
    <BusinessPage size="content">
      <Hero
        onBack={backToErrands}
        eyebrow={business?.name || "Business workspace"}
        title={duplicateErrand ? "Duplicate business errand" : "Create a business errand"}
        description={duplicateErrand
          ? "The original request's reusable details and item list have been copied. Review them, choose a destination and update quantities before creating the new request."
          : "Create a new request, reuse a saved specification, or set a schedule for future errands."}
      />

      {!verified ? (
        <Notice tone="warning" title="Verification required">Your business must be verified before it can create business errands. Current status: <strong>{humanize(business?.verification_status || "pending")}</strong>.</Notice>
      ) : !canCreate ? (
        <Notice tone="warning" title="No permission">Your membership role ({humanize(business?.membership_role || "member")}) does not have permission to create business errands.</Notice>
      ) : (
        <div className="space-y-4 sm:space-y-6">
          <Panel
            icon={FileText}
            title="What kind of errand does your business need?"
            description="Choose the service category first. The form will adapt to the type of work while keeping the request under your business account."
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.values(ERRAND_CATEGORIES).map((category) => {
                const Icon = category.icon;
                const active = selectedCategory === category.value;
                const businessDescriptions = {
                  shopping: "Procurement, supplies and purchasing",
                  delivery: "Collect and deliver business items",
                  confidential: "Documents and confidential materials",
                  home_help: "Facilities and everyday operational tasks",
                  business_support: "Office errands and general business support",
                };
                return (
                  <button
                    key={category.value}
                    type="button"
                    onClick={() => setSelectedCategory(category.value)}
                    aria-pressed={active}
                    className={`flex min-h-[88px] items-center gap-3 rounded-2xl border p-4 text-left transition ${active ? "border-[var(--erander-action)] bg-[var(--erander-action-soft)] ring-2 ring-[var(--erander-action-ring)]" : "border-[var(--erander-border)] bg-surface-white hover:border-[var(--erander-border-strong)]"}`}
                  >
                    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${active ? "bg-[var(--erander-brand)] text-content-inverse" : "bg-[var(--erander-surface-muted)] text-[var(--erander-brand)]"}`}><Icon size={20}/></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-extrabold text-[var(--erander-text)]">{category.label}</span>
                      <span className="mt-1 block text-xs leading-5 text-[var(--erander-text-muted)]">{businessDescriptions[category.value] || category.description}</span>
                    </span>
                    {active ? <Check size={18} className="shrink-0 text-[var(--erander-success-dark)]"/> : null}
                  </button>
                );
              })}
            </div>
          </Panel>

          {/* ---------- Setup row: start point + recurrence + currency ---------- */}
          <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-2">
            <Panel
              icon={Bookmark}
              title="Start from a saved template"
              description="Reuses the item list and price estimates. You'll still review everything and pick a destination."
            >
              <Select
                label="Starting point"
                placeholder="Start with a blank errand"
                options={startOptions}
                value={templateId}
                onChange={(next) => setTemplateId(next || "")}
                loading={loadingTemplates}
                emptyMessage="No templates yet"
              />

              {loadingTemplates ? (
                <div className="mt-4 space-y-2" aria-live="polite" aria-label="Loading templates">
                  <SkeletonLine className="h-3 w-2/3" />
                  <SkeletonLine className="h-3 w-1/2" />
                </div>
              ) : !templates.length && !schedules.length ? (
                <p className="mt-4 rounded-xl border border-dashed border-[color:var(--erander-border-strong)] bg-[var(--erander-surface)] px-4 py-3 text-xs leading-relaxed text-[color:var(--erander-text-muted)]">
                  No templates yet. After you create an errand you'll be offered the chance to save it as one.
                </p>
              ) : null}

              <Reveal show={!!selectedTemplate}>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[color:var(--erander-action-ring)] bg-[var(--erander-action-soft)] px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-[color:var(--erander-brand)]">{tpl?.name}</p>
                    <p className="mt-0.5 text-xs text-[color:var(--erander-text-muted)]">
                      {selectedItemCount} item{selectedItemCount === 1 ? "" : "s"}
                      {tpl?.payload?.estimated_total != null ? ` · est. ${tpl?.payload.currency_code || ""} ${tpl?.payload.estimated_total}`.replace("  ", " ") : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Btn size="sm" variant="secondary" icon={X} onClick={() => setTemplateId("")}>Clear</Btn>
                    {selectedIsTemplate && canManageTemplates ? (
                      <Btn size="sm" variant="dangerSoft" icon={Trash2} onClick={() => setPendingDelete({ kind: "template", row: tpl })}>Delete</Btn>
                    ) : null}
                  </div>
                </div>
              </Reveal>
            </Panel>

            <div className="space-y-4 sm:space-y-6">
              <Panel
                icon={CalendarClock}
                index={1}
                title="Make it recurring"
                description="Saves the specification and a reminder date. It never publishes, funds or assigns future errands automatically."
              >
                <Switch
                  checked={repeatEnabled}
                  onChange={setRepeatEnabled}
                  label="Save as a recurring schedule"
                  hint="Future runs always wait for your review."
                />

                <Reveal show={repeatEnabled}>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <Select
                      label="Repeat frequency"
                      options={FREQUENCY_OPTIONS}
                      value={frequency}
                      onChange={(next) => setFrequency(next || "weekly")}
                      clearable={false}
                    />
                    <Field label="First future run date" required>
                      <TextInput type="date" value={nextRunAt} min={todayLocalISO()} onChange={(event) => setNextRunAt(event.target.value)} />
                    </Field>
                  </div>
                </Reveal>

                {schedules.length > 0 ? (
                  <div className="mt-5 border-t border-[color:var(--erander-border-soft)] pt-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[color:var(--erander-text-subtle)]">
                      Saved schedules · {schedules.length}
                    </p>
                    <ul className="mt-3 space-y-2">
                      {schedules.map((schedule) => (
                        <li
                          key={schedule.id}
                          className="flex items-center gap-3 rounded-xl border border-[color:var(--erander-border-soft)] bg-[var(--erander-surface-muted)] px-3 py-2.5"
                        >
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface-white text-[color:var(--erander-brand)] ring-1 ring-inset ring-[color:var(--erander-border)]" aria-hidden="true">
                            <Repeat size={15} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-bold text-[color:var(--erander-text)]">{schedule.name}</p>
                            <p className="truncate text-[11px] text-[color:var(--erander-text-muted)]">
                              {humanize(schedule.frequency)} · Next run {formatDate(schedule.next_run_at)}
                            </p>
                          </div>
                          <Btn size="xs" variant="dangerSoft" icon={Trash2} aria-label={`Delete ${schedule.name}`} onClick={() => setPendingDelete({ kind: "schedule", row: schedule })}>
                            <span className="hidden sm:inline">Delete</span>
                          </Btn>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </Panel>
            </div>
          </div>

          {/* ---------- Main form ---------- */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="erander-card overflow-hidden"
          >
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--erander-border-soft)] bg-[var(--erander-surface)] px-4 py-4 sm:px-7">
              <div className="min-w-0">
                <h2 className="section-title">Errand details</h2>
                <p className="section-subtitle">Describe what you need, list the items, then choose where it goes.</p>
              </div>
              <Pill tone={startMode.tone}>
                <StartIcon size={13} strokeWidth={2.5} />
                {startMode.label}
                {repeatEnabled ? <><span className="opacity-40">·</span><Check size={13} strokeWidth={3} />Repeats {frequency}</> : null}
              </Pill>
            </header>

            <div className="p-4 sm:p-7">
              <WorkspaceErrandForm
                key={`${selectedCategory}-${templateId || (duplicateErrand?.id ? `duplicate-${duplicateErrand.id}` : "blank")}`}
                mode="create"
                category={selectedCategory}
                initialValues={
                  selectedTemplate
                    ? toTemplateInitialValues({
                        ...selectedTemplate.payload,
                        currency_code: currency,
                        category: selectedTemplate.payload?.category || selectedTemplate.payload?.form?.category || selectedCategory,
                      })
                    : duplicateInitialValues
                      ? { ...duplicateInitialValues, currency_code: currency }
                      : { currency_code: currency, form: { category: selectedCategory, category_details: { business_name: business?.name || "" } }, items: [] }
                }
                onCurrencyChange={(code) => setCurrency(normalizeCurrency(code, DEFAULT_CURRENCY))}
                onSubmit={handleSubmit}
                onCancel={backToErrands}
                backLabel="Back to Business Errands"
              />
            </div>
          </motion.section>
        </div>
      )}

      <ConfirmDialog
        open={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        tone="danger"
        title={pendingDelete?.kind === "schedule" ? "Delete recurring schedule?" : "Delete template?"}
        description={pendingDelete ? `“${pendingDelete.row.name}” will be removed. This cannot be undone.` : ""}
        confirmLabel="Delete"
      />
      <PromptDialog
        open={!!saveTemplatePrompt}
        onClose={() => saveTemplatePrompt && finish(saveTemplatePrompt)}
        onSubmit={submitTemplate}
        loading={savingTemplate}
        title="Errand created — save as a template?"
        description="Reuse this specification for future errands. Choose Cancel to skip."
        label="Template name"
        defaultValue={saveTemplatePrompt?.payload?.title || "Business errand template"}
        confirmLabel="Save template"
        required
      />
    </BusinessPage>
  );
}