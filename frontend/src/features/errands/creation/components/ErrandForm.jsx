import Checkbox from "@/components/Checkbox";
import { Field } from "@/components/ui";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CalendarClock,
  Check,
  ChevronDown,
  ClipboardList,
  Clock3,
  Image as ImageIcon,
  ImagePlus,
  Info,
  LoaderCircle,
  MapPin,
  Minus,
  Plus,
  Save,
  ShoppingBag,
  Trash2,
  UploadCloud,
  Wallet,
  X,
  FileText,
} from "lucide-react";

import Modal from "@/components/Modal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Country } from "country-state-city";
import Select from "@/components/Select";
import { getMyAddresses } from "@/services/profiles/profilesApi";
import CurrencySelect, { isSupportedCurrency, normalizeCurrency } from "@/components/CurrencySelect";
import { getCategoryConfig } from "../errandCategories";
import { useWorkspace } from "@/workspaces/WorkspaceContext";
import {
  MAX_OFFERS,
  getAddressDescription,
  sanitizeMaxOffers,
} from "../errandFormUtils";

/* -------------------------------------------------------------------------- */
/*                                  CONSTANTS                                 */
/* -------------------------------------------------------------------------- */

const MAX_STOPS = 20;
const MAX_IMAGES = 5;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

const LOCATION_TYPE_OPTIONS = [
  { value: "residential", label: "Home / Residential" },
  { value: "business", label: "Business / Office" },
  { value: "public", label: "Public location" },
  { value: "other", label: "Other" },
];

const EMPTY_FORM = {
  title: "",
  description: "",
  estimated_total: "",
  customer_notes: "",
  scheduled_for: "",
  expires_at: "",
  max_erander_offers: "5",
  listed_publicly: true,
};

const EMPTY_ITEM = {
  item_name: "",
  quantity: "1",
  estimated_unit_price: "",
  description: "",
  customer_notes: "",
};

const EMPTY_ADDRESS = {
  label: "Home",
  location_type: "residential",
  country: "Nigeria",
  state: "",
  city: "",
  street: "",
  home_address: "",
  landmark: "",
};

const EMPTY_STOP = {
  stop_type: "pickup",
  location_name: "",
  address_line_1: "",
  address_line_2: "",
  landmark: "",
  city: "",
  region: "",
  postal_code: "",
  country_code: "NG",
  contact_name: "",
  contact_phone: "",
  latitude: "",
  longitude: "",
  instructions: "",
};

const STOP_TYPE_OPTIONS = [
  { value: "pickup", label: "Pickup" },
  { value: "dropoff", label: "Drop-off" },
  { value: "intermediate", label: "Service / other stop" },
];

const STOP_FIELDS = [
  { name: "location_name", label: "Location name (e.g. Supplier)" },
  {
    name: "address_line_1",
    label: "Full street / building address",
    wide: true,
  },
  { name: "address_line_2", label: "Area / neighbourhood (optional)" },
  { name: "landmark", label: "Landmark / directions (optional)" },
  { name: "city", label: "City / town" },
  { name: "region", label: "State / region" },
  { name: "postal_code", label: "Postal code (optional)" },
  { name: "country_code", label: "Country code (NG)" },
  { name: "contact_name", label: "Contact name (optional)" },
  { name: "contact_phone", label: "Contact phone (optional)" },
  { name: "latitude", label: "Map latitude (optional)", inputMode: "decimal" },
  {
    name: "longitude",
    label: "Map longitude (optional)",
    inputMode: "decimal",
  },
  {
    name: "instructions",
    label: "Instructions for this stop (optional)",
    wide: true,
    multiline: true,
  },
];

const OFFER_PRESETS = ["3", "5", "10", "20"];

const inputClass = [
  "w-full rounded-xl border border-line bg-surface-white",
  "px-4 py-3 text-sm text-content outline-none",
  "transition duration-200 placeholder:text-content-subtle hover:border-line-strong",
  "focus:border-brand-navy focus:ring-4 focus:ring-brand-pale",
  "aria-[invalid=true]:border-rose-400 aria-[invalid=true]:focus:ring-rose-100",
  "disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-content-muted",
].join(" ");

const labelClass = "mb-1.5 block text-sm font-bold text-content";

const primaryButtonClass = [
  "inline-flex min-h-12 items-center justify-center gap-2",
  "rounded-full bg-brand-green px-7 py-3 text-sm font-extrabold",
  "text-brand-navy transition hover:brightness-95",
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy focus-visible:ring-offset-2",
  "disabled:cursor-not-allowed disabled:opacity-60",
].join(" ");

const secondaryButtonClass = [
  "inline-flex min-h-12 items-center justify-center gap-2",
  "rounded-full border border-line bg-surface-white",
  "px-6 py-3 text-sm font-bold text-content-muted",
  "transition hover:bg-surface-muted hover:text-content",
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const chipClass = (selected) =>
  [
    "inline-flex min-h-10 min-w-12 items-center justify-center rounded-full border px-4 text-sm font-bold tabular-nums transition",
    "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy",
    selected
      ? "border-brand-navy bg-brand-pale text-brand-navy"
      : "border-line bg-surface-white text-content-muted hover:border-line-strong hover:text-content",
  ].join(" ");

const textButtonClass =
  "mt-2 inline-flex items-center gap-1 rounded-md text-xs font-bold text-content-muted underline-offset-2 transition hover:text-brand-navy hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy";

/* -------------------------------------------------------------------------- */
/*                                   HELPERS                                  */
/* -------------------------------------------------------------------------- */

function getLocalDateTimeMinimum() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function toIsoDateTime(value) {
  if (!value) return null;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return date.toISOString();
}

const CURRENCY_LOCALES = {
  USD: "en-US",
  NGN: "en-NG",
  GBP: "en-GB",
  EUR: "de-DE",
};

const CURRENCY_SYMBOLS = {
  USD: "$",
  NGN: "₦",
  GBP: "£",
  EUR: "€",
};

function getCurrencySymbol(currency) {
  const code = String(currency || "")
    .trim()
    .toUpperCase();
  return CURRENCY_SYMBOLS[code] || CURRENCY_SYMBOLS.USD;
}

function formatCurrency(value, currency = "USD") {
  const code = String(currency || "")
    .trim()
    .toUpperCase();
  const locale = CURRENCY_LOCALES[code] || "en-US";
  const amount = Number(value || 0);

  return amount.toLocaleString(locale, {
    style: "currency",
    currency: CURRENCY_LOCALES[code] ? code : "USD",
    maximumFractionDigits: 2,
  });
}

function formatDateTime(value) {
  if (!value) return "Flexible";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not set";

  return date.toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function extractAddresses(response) {
  const candidates = [
    response?.data?.addresses,
    response?.data?.data?.addresses,
    response?.addresses,
    response?.data,
  ];

  return candidates.find(Array.isArray) || [];
}

const getAddressId = (address) => address?.id ?? address?.address_id ?? "";
const getAddressLabel = (address) =>
  address?.label || address?.name || "Saved address";

const isDefaultAddress = (address) =>
  address?.is_default === true ||
  address?.isDefault === true ||
  address?.is_default === "true";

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

/* -------------------------------------------------------------------------- */
/*                               SMALL COMPONENTS                             */
/* -------------------------------------------------------------------------- */

function FieldError({ children }) {
  if (!children) return null;

  return (
    <motion.p
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="mt-1.5 flex items-start gap-1.5 text-xs font-semibold text-rose-600"
      role="alert"
      data-field-error=""
    >
      <AlertCircle size={14} className="mt-px shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </motion.p>
  );
}

function FormField({
  label,
  required = false,
  optional = false,
  hint,
  error,
  htmlFor,
  counter,
  children,
}) {
  const showHint = Boolean(hint) && !error;

  return (
    <div className="min-w-0">
      {label ? (
        <label htmlFor={htmlFor} className={labelClass}>
          {label}
          {required ? (
            <>
              <span className="ml-1 text-rose-500" aria-hidden="true">
                *
              </span>
              <span className="sr-only"> (required)</span>
            </>
          ) : null}
          {optional ? (
            <span className="ml-2 text-xs font-semibold text-content-subtle">
              Optional
            </span>
          ) : null}
        </label>
      ) : null}

      {children}

      {showHint || counter ? (
        <div className="mt-1.5 flex items-start justify-between gap-3">
          <span className="text-xs leading-5 text-content-muted">
            {showHint ? hint : ""}
          </span>
          {counter ? (
            <span className="shrink-0 text-xs tabular-nums text-content-subtle">
              {counter}
            </span>
          ) : null}
        </div>
      ) : null}

      <FieldError>{error}</FieldError>
    </div>
  );
}

/** A single-line text input with its label, hint and error. */
function TextField({
  id,
  label,
  required = false,
  optional = false,
  hint,
  error,
  invalid,
  counter,
  value,
  onChange,
  className = "",
  ...inputProps
}) {
  return (
    <FormField
      label={label}
      required={required}
      optional={optional}
      hint={hint}
      error={error}
      htmlFor={id}
      counter={counter}
    >
      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${inputClass} ${className}`}
        aria-invalid={invalid ?? Boolean(error)}
        {...inputProps}
      />
    </FormField>
  );
}

/** Each part of the form is its own card with an icon and a status. */
function FormSection({
  id,
  icon: Icon,
  done = false,
  optional = false,
  hasError = false,
  title,
  description,
  children,
}) {
  let status = null;

  if (hasError) {
    status = {
      label: "Needs attention",
      className: "bg-rose-50 text-rose-700",
    };
  } else if (done) {
    status = { label: "Ready", className: "bg-brand-pale text-success-dark" };
  } else if (optional) {
    status = {
      label: "Optional",
      className: "bg-surface-muted text-content-muted",
    };
  }

  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-24 rounded-3xl border border-line bg-surface-white p-5 sm:p-7"
    >
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-brand-navy transition ${
            done ? "bg-brand-green" : "bg-brand-pale"
          }`}
        >
          {done ? <Check size={20} strokeWidth={3} /> : <Icon size={20} />}
        </span>

        <div className="min-w-0 flex-1">
          <h2
            id={`${id}-title`}
            className="text-lg font-extrabold tracking-tight text-content"
          >
            {title}
          </h2>

          {description ? (
            <p className="mt-0.5 max-w-xl text-sm leading-6 text-content-muted">
              {description}
            </p>
          ) : null}
        </div>

        {status ? (
          <span
            className={`hidden shrink-0 rounded-full px-3 py-1 text-xs font-bold sm:inline-flex ${status.className}`}
          >
            {status.label}
          </span>
        ) : null}
      </div>

      <div className="mt-6">{children}</div>
    </section>
  );
}

function Callout({ icon: Icon = Info, tone = "brand", children }) {
  const tones = {
    brand: "border-brand-green bg-brand-pale text-success-dark",
    amber: "border-amber-400 bg-amber-50 text-amber-900",
  };

  return (
    <p
      className={`flex items-start gap-3 rounded-r-2xl border-l-4 py-3 pl-4 pr-3 text-sm leading-6 ${tones[tone]}`}
    >
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

function SummaryRow({ label, children }) {
  return (
    <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <dt className="shrink-0 text-sm text-content-muted">{label}</dt>
      <dd className="min-w-0 text-sm font-semibold text-content sm:max-w-[70%] sm:text-right">
        {children}
      </dd>
    </div>
  );
}

/** A switch that behaves like a checkbox, with room for a short explanation. */
function Switch({ checked, onChange, label, description, className = "" }) {
  return (
    <label
      className={`flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line bg-surface-white px-4 py-3.5 transition hover:border-line-strong ${className}`}
    >
      <span className="min-w-0">
        <span className="block text-sm font-bold text-content">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-xs leading-5 text-content-muted">
            {description}
          </span>
        ) : null}
      </span>

      <span className="relative inline-flex h-6 w-11 shrink-0">
        <Checkbox bare
          
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-line-strong transition peer-checked:bg-brand-navy peer-focus-visible:ring-2 peer-focus-visible:ring-brand-navy peer-focus-visible:ring-offset-2"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-surface-white shadow transition-transform peer-checked:translate-x-5"
        />
      </span>
    </label>
  );
}

/** Pick one of two or three options without leaving the page. */
function SegmentedChoice({ label, value, onChange, options }) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid grid-flow-col auto-cols-fr gap-1 rounded-2xl bg-surface-muted p-1"
    >
      {options.map((option) => {
        const selected = option.value === value;
        const Icon = option.icon;

        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={[
              "flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 py-2.5 text-xs transition sm:px-4 sm:text-sm",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy",
              selected
                ? "bg-surface-white font-extrabold text-brand-navy shadow-sm"
                : "font-semibold text-content-muted hover:text-content",
            ].join(" ")}
          >
            <Icon size={16} className="hidden sm:block" aria-hidden="true" />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function QuantityStepper({ id, value, onChange, invalid }) {
  const parsed = Number.parseInt(value, 10);
  const current = Number.isFinite(parsed) ? parsed : 1;

  function step(change) {
    onChange(String(Math.min(10000, Math.max(1, current + change))));
  }

  const buttonClass =
    "flex h-12 w-11 shrink-0 items-center justify-center text-content-muted transition hover:bg-surface-muted hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-navy disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div
      className={`flex items-stretch overflow-hidden rounded-xl border bg-surface-white transition focus-within:border-brand-navy focus-within:ring-4 focus-within:ring-brand-pale ${
        invalid ? "border-rose-400" : "border-line hover:border-line-strong"
      }`}
    >
      <button
        type="button"
        onClick={() => step(-1)}
        disabled={current <= 1}
        aria-label="Decrease quantity"
        className={buttonClass}
      >
        <Minus size={16} aria-hidden="true" />
      </button>

      <input
        id={id}
        type="number"
        min="1"
        max="10000"
        step="1"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(invalid)}
        className="w-full min-w-0 border-x border-line bg-transparent px-2 text-center text-sm font-bold tabular-nums text-content outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />

      <button
        type="button"
        onClick={() => step(1)}
        disabled={current >= 10000}
        aria-label="Increase quantity"
        className={buttonClass}
      >
        <Plus size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

/** Drag-and-drop file picker with previews (replaces the native file input). */
const joinClasses = (...c) => c.filter(Boolean).join(" ");

const formatSize = (bytes) =>
  bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/**
 * Designed replacement for <input type="file">.
 * Controlled: value is File[], onChange receives the next File[].
 */
function FileInput({
  label,
  hint = "PNG, JPG or WebP · up to 5 MB each",
  accept = "image/*",
  allowedTypes,
  multiple = true,
  maxFiles = 5,
  maxSizeMB = 5,
  value = [],
  onChange,
  onReject,
  disabled = false,
  error,
  className = "",
}) {
  const id = useId();
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const previews = useMemo(
    () => value.map((file) => ({ file, url: file.type?.startsWith("image/") ? URL.createObjectURL(file) : null })),
    [value]
  );
  useEffect(() => () => previews.forEach((p) => p.url && URL.revokeObjectURL(p.url)), [previews]);

  function addFiles(list) {
    const incoming = Array.from(list || []);
    const accepted = [];
    const rejected = [];
    for (const file of incoming) {
      if (allowedTypes && !allowedTypes.includes(file.type)) rejected.push(`${file.name} is not a supported file type`);
      else if (file.size > maxSizeMB * 1048576) rejected.push(`${file.name} is larger than ${maxSizeMB} MB`);
      else accepted.push(file);
    }
    const room = multiple ? maxFiles - value.length : 1;
    if (accepted.length > room) rejected.push(`Only ${multiple ? maxFiles : 1} file${maxFiles === 1 || !multiple ? "" : "s"} allowed`);
    const next = multiple ? [...value, ...accepted.slice(0, Math.max(room, 0))] : accepted.slice(0, 1);
    if (rejected.length) onReject?.(rejected);
    if (accepted.length) onChange?.(next);
    if (inputRef.current) inputRef.current.value = "";
  }

  const remove = (index) => onChange?.(value.filter((_, i) => i !== index));

  return (
    <div className={joinClasses("w-full min-w-0", className)}>
      {label ? (
        <label htmlFor={id} className="mb-1.5 block text-sm font-extrabold text-brand-navy">{label}</label>
      ) : null}

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => addFiles(e.target.files)}
      />

      <div
        onClick={() => !disabled && inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); if (!disabled) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); if (!disabled) addFiles(e.dataTransfer.files); }}
        role="button"
        tabIndex={disabled ? -1 : 0}
        onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !disabled) { e.preventDefault(); inputRef.current?.click(); } }}
        className={joinClasses(
          "flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-7 text-center outline-none transition",
          "focus-visible:ring-2 focus-visible:ring-brand-green focus-visible:ring-offset-1",
          error
            ? "border-danger-border bg-danger-soft"
            : dragging
              ? "border-[color:var(--erander-action)] bg-[var(--erander-action-soft)]"
              : "border-[color:var(--erander-border-strong)] bg-[var(--erander-surface)] hover:border-[color:var(--erander-action)] hover:bg-[var(--erander-action-soft)]",
          disabled && "cursor-not-allowed opacity-50"
        )}
      >
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-surface-white text-[color:var(--erander-brand)] shadow-sm ring-1 ring-inset ring-[color:var(--erander-border)]">
          {dragging ? <ImagePlus size={22} /> : <UploadCloud size={22} />}
        </span>
        <p className="text-sm font-extrabold text-[color:var(--erander-text)]">
          <span className="text-[color:var(--erander-action-hover)]">Tap to upload</span>
          <span className="hidden sm:inline"> or drag and drop</span>
        </p>
        <p className="text-xs font-medium text-[color:var(--erander-text-muted)]">{hint}</p>
      </div>

      {previews.length > 0 ? (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {previews.map(({ file, url }, i) => (
            <motion.li initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.2 }} key={`${file.name}-${i}`} className="group relative overflow-hidden rounded-xl border border-[color:var(--erander-border)] bg-surface-white">
              <div className="grid aspect-[4/3] place-items-center bg-[var(--erander-surface-muted)]">
                {url ? <img src={url} alt={file.name} className="h-full w-full object-cover" /> : <FileText size={26} className="text-[color:var(--erander-text-subtle)]" />}
              </div>
              <div className="px-2.5 py-2">
                <p className="truncate text-xs font-bold text-[color:var(--erander-text)]">{file.name}</p>
                <p className="text-[11px] text-[color:var(--erander-text-muted)]">{formatSize(file.size)}</p>
              </div>
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={`Remove ${file.name}`}
                className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-[var(--erander-inverse-70)] text-[color:var(--erander-danger-text)] shadow ring-1 ring-[color:var(--erander-danger-border)] transition hover:bg-[var(--erander-danger-soft)]"
              >
                <Trash2 size={14} />
              </button>
            </motion.li>
          ))}
        </ul>
      ) : null}

      {error ? <p role="alert" className="mt-1.5 text-xs font-bold text-danger">{error}</p> : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  MAIN FORM                                 */
/* -------------------------------------------------------------------------- */

/**
 * One form for every errand category. Per-category copy, extra fields and the
 * shopping list are driven by `errandCategories.js`.
 *
 * - mode="create": rendered inside the create modal.
 * - mode="edit":   rendered as a page by EditErrandPage.
 *
 * `preferredCurrency` is supplied by the caller so this form never depends on
 * a particular auth context (customer vs business portal).
 */
export default function ErrandForm({
  category,
  mode = "create",
  initialValues,
  currentDestination = null,
  errandMeta = null,
  editable = true,
  lockedMessage = "",
  preferredCurrency = "USD",
  onCurrencyChange,
  onSubmit,
  onCancel,
}) {
  // Business accounts have no saved profile addresses.
  const businessMode = useWorkspace().isBusiness;
  const config = getCategoryConfig(category);
  const isEdit = mode === "edit";

  const [currency, setCurrencyState] = useState(() => {
    const preferred = isSupportedCurrency(preferredCurrency)
      ? normalizeCurrency(preferredCurrency)
      : "USD";
    const initial = initialValues?.currency_code || initialValues?.form?.currency_code;
    return isSupportedCurrency(initial) ? normalizeCurrency(initial) : preferred;
  });
  const setCurrency = (next) => {
    setCurrencyState(next);
    onCurrencyChange?.(next);
  };

  const currencySymbol = getCurrencySymbol(currency);

  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    ...(initialValues?.form || {}),
    category: config.value,
  }));

  const [items, setItems] = useState(() =>
    Array.isArray(initialValues?.items)
      ? initialValues.items.map((item) => ({ ...EMPTY_ITEM, ...item }))
      : [],
  );
  const [categoryDetails, setCategoryDetails] = useState(() => ({
    ...(initialValues?.form?.category_details ||
      initialValues?.category_details ||
      {}),
  }));

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [justAddedIndex, setJustAddedIndex] = useState(null);
  const [mediaFiles, setMediaFiles] = useState([]);
  const [stops, setStops] = useState(() =>
    Array.isArray(initialValues?.stops)
      ? initialValues.stops.map((stop) => ({ ...EMPTY_STOP, ...stop }))
      : [],
  );

  const [addresses, setAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [addressesError, setAddressesError] = useState("");

  const [destinationMode, setDestinationMode] = useState(
    currentDestination ? "current" : "saved",
  );
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [newAddress, setNewAddress] = useState({ ...EMPTY_ADDRESS });
  const [saveAddress, setSaveAddress] = useState(() => !businessMode);
  const [makeDefaultAddress, setMakeDefaultAddress] = useState(false);
  const [savePrompt, setSavePrompt] = useState(false);

  const initialSchedule = initialValues?.form?.scheduled_for || "";
  const initialExpiry = initialValues?.form?.expires_at || "";

  const locked = !editable || submitting;
  const isShopping = config.hasItems;
  const selectedCategory = config;

  const selectedAddress = addresses.find(
    (address) => String(getAddressId(address)) === String(selectedAddressId),
  );

  const estimatedTotal = Number(form.estimated_total);

  const totalIsValid =
    form.estimated_total.trim() !== "" &&
    Number.isFinite(estimatedTotal) &&
    estimatedTotal > 0;

  const itemSubtotal = items.reduce((total, item) => {
    const quantity = Number(item.quantity);
    const price = Number(item.estimated_unit_price);

    if (
      !Number.isFinite(quantity) ||
      !Number.isFinite(price) ||
      quantity <= 0 ||
      price < 0
    )
      return total;

    return total + quantity * price;
  }, 0);

  /* ------------------------- Load saved addresses ------------------------- */

  useEffect(() => {
    let active = true;

    async function loadAddresses() {
      setAddressesLoading(true);
      setAddressesError("");

      // Scoped: business errands load the business's saved addresses,
      // with the default one preselected.
      try {
        const response = await getMyAddresses();
        const loaded = extractAddresses(response);

        if (!active) return;

        setAddresses(loaded);

        if (loaded.length > 0) {
          const defaultAddress = loaded.find(isDefaultAddress);
          setSelectedAddressId(
            String(getAddressId(defaultAddress || loaded[0]) || ""),
          );
        }

        if (!currentDestination) {
          setDestinationMode(loaded.length > 0 ? "saved" : "new");
        }
      } catch (error) {
        if (!active) return;

        setAddresses([]);
        if (!currentDestination) setDestinationMode("new");

        setAddressesError(
          error?.message ||
            "We couldn't load your saved addresses. You can enter a new destination below.",
        );
      } finally {
        if (active) setAddressesLoading(false);
      }
    }

    loadAddresses();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessMode]);

  /* ------------------------------ Field updates ------------------------------ */

  function updateField(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "", form: "" }));
  }

  function updateCategoryDetail(name, value) {
    setCategoryDetails((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({
      ...current,
      [`category_${name}`]: "",
      form: "",
    }));
  }

  function updateItem(index, name, value) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [name]: value } : item,
      ),
    );

    setErrors((current) => ({ ...current, items: "", form: "" }));
  }

  function addItem() {
    if (items.length >= 50) {
      toast.error("You can add up to 50 shopping items.");
      return;
    }

    setJustAddedIndex(items.length);
    setItems((current) => [...current, { ...EMPTY_ITEM }]);
  }

  function removeItem(index) {
    setJustAddedIndex(null);
    setItems((current) =>
      current.filter((_, itemIndex) => itemIndex !== index),
    );
    setErrors((current) => ({ ...current, items: "", form: "" }));
  }

  function updateStop(index, name, value) {
    setStops((current) =>
      current.map((stop, stopIndex) =>
        stopIndex === index ? { ...stop, [name]: value } : stop,
      ),
    );
  }

  function addStop(stopType = "pickup") {
    if (stops.length >= MAX_STOPS) return;
    setStops((current) => [...current, { ...EMPTY_STOP, stop_type: stopType }]);
  }

  /** Address currently chosen as the errand address (A), as stop fields. */
  function errandAddressAsStop() {
    const source =
      destinationMode === "saved"
        ? addresses.find((address) => String(getAddressId(address)) === String(selectedAddressId))
        : destinationMode === "new"
          ? newAddress
          : null;
    if (!source) return null;
    const countryName = String(source.country || "").trim().toLowerCase();
    const country = Country.getAllCountries().find(
      (entry) => entry.name.toLowerCase() === countryName || entry.isoCode.toLowerCase() === countryName,
    );
    return {
      location_name: source.label || (businessMode ? "Business address" : "Errand address"),
      address_line_1: source.home_address || "",
      address_line_2: source.street || "",
      landmark: source.landmark || "",
      city: source.city || "",
      region: source.state || "",
      country_code: country?.isoCode || EMPTY_STOP.country_code,
    };
  }

  function addStopFromErrandAddress(stopType) {
    const filled = errandAddressAsStop();
    if (!filled) {
      toast.info("Choose or enter the errand address first.");
      return;
    }
    if (stops.length >= MAX_STOPS) return;
    setStops((current) => [...current, { ...EMPTY_STOP, ...filled, stop_type: stopType }]);
  }

  function removeStop(index) {
    setStops((current) =>
      current.filter((_, stopIndex) => stopIndex !== index),
    );
  }

  function updateAddressField(name, value) {
    setNewAddress((current) => ({ ...current, [name]: value }));

    setErrors((current) => ({
      ...current,
      [`address_${name}`]: "",
      destination: "",
      form: "",
    }));
  }

  function chooseDestinationMode(nextMode) {
    setDestinationMode(nextMode);
    setErrors((current) => ({ ...current, destination: "", form: "" }));
  }

  /* -------------------------------- Validation -------------------------------- */

  function validateDestination(nextErrors) {
    if (destinationMode === "current") return;

    if (destinationMode === "saved") {
      if (addressesLoading) {
        nextErrors.destination =
          "Please wait while your saved addresses finish loading.";
      } else if (!selectedAddressId) {
        nextErrors.destination =
          "Choose a saved destination or enter a new address.";
      } else if (!selectedAddress) {
        nextErrors.destination =
          "That saved address is no longer available. Choose another address.";
      }

      return;
    }

    const requiredAddressFields = [
      ["label", "Enter a label for this address."],
      ["country", "Enter the country."],
      ["state", "Enter the state."],
      ["city", "Enter the city."],
      ["home_address", "Enter the house number and address."],
    ];

    for (const [field, message] of requiredAddressFields) {
      if (!String(newAddress[field] || "").trim()) {
        nextErrors[`address_${field}`] = message;
      }
    }

    const limits = [
      ["label", 80, "The address label cannot exceed 80 characters."],
      ["country", 100, "The country cannot exceed 100 characters."],
      ["state", 100, "The state cannot exceed 100 characters."],
      ["city", 100, "The city cannot exceed 100 characters."],
      ["street", 200, "The street cannot exceed 200 characters."],
      ["home_address", 300, "The house address cannot exceed 300 characters."],
      ["landmark", 200, "The landmark cannot exceed 200 characters."],
    ];

    for (const [field, max, message] of limits) {
      if (String(newAddress[field] || "").trim().length > max) {
        nextErrors[`address_${field}`] = message;
      }
    }

    if (
      !LOCATION_TYPE_OPTIONS.some(
        (option) => option.value === newAddress.location_type,
      )
    ) {
      nextErrors.address_location_type = "Choose a valid location type.";
    }

    if (makeDefaultAddress && !saveAddress) {
      nextErrors.destination =
        "To make this your default address, enable saving the address first.";
    }
  }

  function validateForm() {
    const nextErrors = {};

    if (form.title.trim().length < 5) {
      nextErrors.title = "Enter a title with at least 5 characters.";
    } else if (form.title.trim().length > 120) {
      nextErrors.title = "The title cannot exceed 120 characters.";
    }

    if (form.description.trim().length < 20) {
      nextErrors.description =
        "Describe what you need in at least 20 characters.";
    } else if (form.description.trim().length > 5000) {
      nextErrors.description =
        "The description cannot exceed 5,000 characters.";
    }

    if (!totalIsValid) {
      nextErrors.estimated_total = `Enter an estimated budget greater than ${currencySymbol}0.`;
    } else if (estimatedTotal > 1000000000) {
      nextErrors.estimated_total = `The estimated budget cannot exceed ${currencySymbol}1,000,000,000.`;
    }

    if (form.customer_notes.trim().length > 2000) {
      nextErrors.customer_notes =
        "Additional instructions cannot exceed 2,000 characters.";
    }

    for (const field of config.detailFields) {
      const value = categoryDetails[field.name];
      if (typeof value === "string" && value.trim().length > 1000) {
        nextErrors[`category_${field.name}`] =
          `${field.label} cannot exceed 1,000 characters.`;
      }
    }
    if (config.value === "delivery" && categoryDetails.package_count) {
      const packageCount = Number(categoryDetails.package_count);
      if (
        !Number.isInteger(packageCount) ||
        packageCount < 1 ||
        packageCount > 10000
      ) {
        nextErrors.category_package_count =
          "Enter a whole number between 1 and 10,000.";
      }
    }

    if (form.max_erander_offers.trim() === "") {
      nextErrors.max_erander_offers =
        "Enter how many offers you want to receive.";
    } else {
      const maxOffers = Number(form.max_erander_offers);

      if (
        !Number.isInteger(maxOffers) ||
        maxOffers < 1 ||
        maxOffers > MAX_OFFERS
      ) {
        nextErrors.max_erander_offers = `Enter a whole number between 1 and ${MAX_OFFERS}.`;
      }
    }

    if (form.scheduled_for) {
      const scheduledDate = new Date(form.scheduled_for);
      const unchanged = isEdit && form.scheduled_for === initialSchedule;

      if (
        Number.isNaN(scheduledDate.getTime()) ||
        (!unchanged && scheduledDate.getTime() <= Date.now())
      ) {
        nextErrors.scheduled_for = "Choose a future date and time.";
      }
    }

    if (form.expires_at) {
      const expiryDate = new Date(form.expires_at);
      const unchanged = isEdit && form.expires_at === initialExpiry;

      if (
        Number.isNaN(expiryDate.getTime()) ||
        (!unchanged && expiryDate.getTime() <= Date.now())
      ) {
        nextErrors.expires_at = "The expiry time must be in the future.";
      } else if (
        form.scheduled_for &&
        expiryDate <= new Date(form.scheduled_for)
      ) {
        nextErrors.expires_at =
          "The request must expire after its scheduled time.";
      }
    }

    validateDestination(nextErrors);

    for (const stop of stops) {
      const missing = ["location_name", "address_line_1", "city", "region", "country_code"].some(
        (field) => !String(stop[field] || "").trim(),
      );
      if (missing) {
        nextErrors.stops =
          "Each pickup and drop-off needs a name, address, city, state and 2-letter country code. Remove any empty ones.";
        break;
      }
    }

    if (isShopping) {
      if (items.length === 0) {
        nextErrors.items = "Add at least one item to your shopping list.";
      }

      const invalidItem = items.some((item) => {
        const quantity = Number(item.quantity);
        const price = Number(item.estimated_unit_price);

        return (
          !item.item_name.trim() ||
          item.item_name.trim().length > 200 ||
          !Number.isInteger(quantity) ||
          quantity < 1 ||
          quantity > 10000 ||
          String(item.estimated_unit_price).trim() === "" ||
          !Number.isFinite(price) ||
          price < 0 ||
          price > 1000000000 ||
          item.description.trim().length > 1000 ||
          item.customer_notes.trim().length > 1000
        );
      });

      if (invalidItem) {
        nextErrors.items = `Complete each item name, quantity and estimated unit price. Prices may be ${currencySymbol}0 if unknown.`;
      }

      if (totalIsValid && itemSubtotal > estimatedTotal) {
        nextErrors.estimated_total =
          "Your shopping items exceed the total budget. Increase the budget or adjust the item prices.";
      }
    }

    setErrors(nextErrors);

    return Object.keys(nextErrors).length === 0;
  }

  function scrollToFirstError() {
    window.requestAnimationFrame(() => {
      document
        .querySelector('[aria-invalid="true"], [data-field-error]')
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  function handleReview(event) {
    event?.preventDefault();

    if (submitting || !editable) return;

    if (!validateForm()) {
      toast.error("Please correct the highlighted fields.");
      scrollToFirstError();
      return;
    }

    setReviewing(true);
  }

  /* --------------------------------- Submit --------------------------------- */

  function buildDestinationPayload(saveOverride) {
    if (destinationMode === "current") return undefined;

    if (destinationMode === "saved") return { address_id: selectedAddressId };

    return {
      address: {
        label: newAddress.label.trim(),
        location_type: newAddress.location_type,
        country: newAddress.country.trim(),
        state: newAddress.state.trim(),
        city: newAddress.city.trim(),
        street: newAddress.street.trim(),
        home_address: newAddress.home_address.trim(),
        landmark: newAddress.landmark.trim(),
      },
      save_address: saveOverride ?? saveAddress,
      make_default: (saveOverride ?? saveAddress) && makeDefaultAddress,
    };
  }

  async function handleSubmit(saveOverride) {
    if (submitting || !editable) return;

    if (!validateForm()) {
      setReviewing(false);
      toast.error("Please correct the highlighted fields.");
      scrollToFirstError();
      return;
    }

    // Business accounts are asked whether a new errand address should be kept
    // as an additional business address.
    if (businessMode && destinationMode === "new" && typeof saveOverride !== "boolean") {
      setReviewing(false);
      setSavePrompt(true);
      return;
    }

    const destination = buildDestinationPayload(
      typeof saveOverride === "boolean" ? saveOverride : undefined,
    );

    const payload = {
      title: form.title.trim(),
      category: form.category,
      category_details: Object.fromEntries(
        Object.entries(categoryDetails).filter(([, value]) =>
          typeof value === "boolean"
            ? value
            : String(value ?? "").trim() !== "",
        ),
      ),
      description: form.description.trim(),
      currency_code: currency,
      estimated_total: estimatedTotal,
      max_erander_offers: Number(form.max_erander_offers),
      listed_publicly: form.listed_publicly !== false,
      scheduled_for: toIsoDateTime(form.scheduled_for),
      expires_at: toIsoDateTime(form.expires_at),
      customer_notes: form.customer_notes.trim() || null,
      stops,
      mediaFiles,
      ...(destination ? { destination } : {}),
      items: isShopping
        ? items.map((item, index) => ({
            item_name: item.item_name.trim(),
            quantity: Number(item.quantity),
            unit: "item",
            estimated_unit_price: Number(item.estimated_unit_price),
            pricing_type: "flexible",
            description: item.description.trim() || null,
            customer_notes: item.customer_notes.trim() || null,
            sort_order: index,
          }))
        : [],
    };

    setSubmitting(true);

    try {
      await onSubmit(payload);
    } catch (error) {
      const message =
        error?.message ||
        (isEdit
          ? "We couldn't save your changes. Please try again."
          : "We couldn't submit your errand. Please try again.");

      toast.error(message);
      setErrors((current) => ({ ...current, form: message }));
    } finally {
      setSubmitting(false);
    }
  }

  function closeReview() {
    if (submitting) return;
    setReviewing(false);
  }

  /* ------------------------------- Progress ------------------------------- */

  const checklist = useMemo(() => {
    const detailsDone =
      form.title.trim().length >= 5 && form.description.trim().length >= 20;

    const destinationDone =
      destinationMode === "current"
        ? true
        : destinationMode === "saved"
          ? Boolean(selectedAddress)
          : ["label", "country", "state", "city", "home_address"].every(
              (field) => String(newAddress[field] || "").trim(),
            );

    const itemsDone =
      items.length > 0 &&
      items.every(
        (item) =>
          item.item_name.trim() &&
          Number.isInteger(Number(item.quantity)) &&
          Number(item.quantity) >= 1 &&
          String(item.estimated_unit_price).trim() !== "" &&
          Number(item.estimated_unit_price) >= 0,
      );

    const entries = [
      { id: "errand-details", label: "Errand details", done: detailsDone },
      { id: "errand-destination", label: "Destination", done: destinationDone },
      ...(isShopping
        ? [{ id: "errand-items", label: "Shopping list", done: itemsDone }]
        : []),
      { id: "errand-budget", label: "Estimated budget", done: totalIsValid },
    ];

    const completed = entries.filter((entry) => entry.done).length;

    return {
      entries,
      completed,
      percent: Math.round((completed / entries.length) * 100),
      done: Object.fromEntries(entries.map((entry) => [entry.id, entry.done])),
    };
  }, [
    form.title,
    form.description,
    destinationMode,
    selectedAddress,
    newAddress,
    items,
    isShopping,
    totalIsValid,
  ]);

  const destinationSummary =
    destinationMode === "current"
      ? currentDestination
      : destinationMode === "saved"
        ? selectedAddress
          ? {
              label: getAddressLabel(selectedAddress),
              description: getAddressDescription(selectedAddress),
            }
          : null
        : {
            label: newAddress.label,
            description: getAddressDescription(newAddress),
          };

  const budgetUsage =
    totalIsValid && itemSubtotal > 0
      ? Math.min(100, (itemSubtotal / estimatedTotal) * 100)
      : 0;

  const submitLabel = isEdit ? "Review changes" : "Review request";

  const categoryFields = config.detailFields;

  function sectionHasError(sectionId) {
    return Object.entries(errors).some(([key, value]) => {
      if (!value || key === "form") return false;

      switch (sectionId) {
        case "errand-details":
          return (
            ["title", "description"].includes(key) ||
            key.startsWith("category_")
          );
        case "errand-destination":
          return key === "destination" || key.startsWith("address_");
        case "errand-items":
          return key === "items";
        case "errand-budget":
          return key === "estimated_total";
        case "errand-schedule":
          return ["scheduled_for", "expires_at", "max_erander_offers"].includes(
            key,
          );
        case "errand-notes":
          return key === "customer_notes";
        case "errand-locations":
          return key === "stops";
        default:
          return false;
      }
    });
  }

  const destinationOptions = [
    ...(currentDestination
      ? [{ value: "current", label: "Keep current", icon: MapPin }]
      : []),
    ...(addresses.length > 0
      ? [{ value: "saved", label: businessMode ? "Use business address" : "Saved address", icon: Bookmark }]
      : []),
    { value: "new", label: businessMode ? "Add new address" : "New address", icon: Plus },
  ];

  const clearErrorsFor = (...keys) =>
    setErrors((current) => ({
      ...current,
      ...Object.fromEntries(keys.map((key) => [key, ""])),
    }));

  /* --------------------------------- Render --------------------------------- */

  function renderStopList(stopType, addLabel, { legacy = false } = {}) {
    const rows = stops
      .map((stop, index) => ({ stop, index }))
      .filter(({ stop }) =>
        stopType === "intermediate"
          ? !["pickup", "dropoff"].includes(stop.stop_type)
          : stop.stop_type === stopType,
      );
    const noun = stopType === "pickup" ? "Pickup" : stopType === "dropoff" ? "Drop-off" : "Stop";

    return (
      <div className="space-y-3">
        {rows.map(({ stop, index }, position) => (
          <div key={index} className="rounded-2xl border border-line p-3">
            <div className="mb-3 flex items-center justify-between">
              <strong className="text-xs">
                {noun} {position + 1}
              </strong>
              <button
                type="button"
                onClick={() => removeStop(index)}
                disabled={locked}
                className="text-xs font-bold text-rose-600"
              >
                Remove
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {STOP_FIELDS.map((field) => {
                const Control = field.multiline ? "textarea" : "input";

                return (
                  <Control
                    key={field.name}
                    value={stop[field.name] || ""}
                    onChange={(event) =>
                      updateStop(
                        index,
                        field.name,
                        field.name === "country_code"
                          ? event.target.value.toUpperCase().slice(0, 2)
                          : event.target.value,
                      )
                    }
                    placeholder={field.label}
                    aria-label={`${noun} ${position + 1}: ${field.label}`}
                    inputMode={field.inputMode}
                    rows={field.multiline ? 2 : undefined}
                    disabled={locked}
                    className={`${inputClass} ${field.wide ? "sm:col-span-2" : ""}`}
                  />
                );
              })}
            </div>
          </div>
        ))}

        {!legacy ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={locked || stops.length >= MAX_STOPS}
              onClick={() => addStop(stopType)}
              className="rounded-full bg-brand-pale px-4 py-2 text-xs font-extrabold text-brand-navy disabled:opacity-50"
            >
              {addLabel}
            </button>
            {stopType === "dropoff" && destinationMode !== "current" ? (
              <button
                type="button"
                disabled={locked || stops.length >= MAX_STOPS}
                onClick={() => addStopFromErrandAddress("dropoff")}
                className="rounded-full border border-line px-4 py-2 text-xs font-extrabold text-content disabled:opacity-50"
              >
                {businessMode ? "Use business / errand address" : "Use errand address"}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }

  const actionBar = (
    <div className="sticky bottom-3 z-10 mt-6 flex items-center gap-3 rounded-2xl border border-line bg-[color-mix(in_srgb,var(--erander-white)_95%,transparent)] p-3 shadow-erander-card backdrop-blur">
      <div className="min-w-0 flex-1 pl-2">
        <p className="truncate text-xs text-content-muted">
          Budget · {checklist.completed} of {checklist.entries.length} ready
        </p>
        <p className="truncate text-lg font-extrabold tabular-nums text-content">
          {totalIsValid
            ? formatCurrency(estimatedTotal, currency)
            : "Not set yet"}
        </p>
      </div>

      <button
        type="button"
        onClick={onCancel}
        disabled={submitting}
        className={secondaryButtonClass.replace(
          "inline-flex",
          "hidden sm:inline-flex",
        )}
      >
        Cancel
      </button>

      <button
        type="submit"
        disabled={submitting || addressesLoading || !editable}
        className={`${primaryButtonClass} !px-5 sm:!px-7`}
      >
        {submitLabel}
        <ArrowRight size={17} aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <div
      className={
        isEdit
          ? "mx-auto w-full max-w-3xl space-y-5 px-0 pb-6 sm:px-2 lg:pb-8"
          : "w-full space-y-5"
      }
    >
      {isEdit ? (
        <>

          <header className="rounded-3xl bg-[var(--erander-brand)] p-6 text-content-inverse sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[var(--erander-inverse-10)] px-3 py-1 text-xs font-bold text-content-inverse">
                {errandMeta?.reference_code
                  ? `Ref ${errandMeta.reference_code}`
                  : "Editing errand"}
              </span>

              {errandMeta?.statusLabel ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--erander-inverse-10)] px-3 py-1 text-xs font-bold text-content-inverse">
                  <Clock3 size={13} aria-hidden="true" />
                  {errandMeta.statusLabel}
                </span>
              ) : null}
            </div>

            <h1 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
              Edit your errand
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--erander-inverse-70)]">
              {config.label}. Update the request, then review your changes
              before saving.
            </p>

            <div className="mt-6 flex items-center gap-4">
              <div
                className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--erander-inverse-16)]"
                role="progressbar"
                aria-label="Request completion"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={checklist.percent}
              >
                <div
                  className="h-full rounded-full bg-[var(--erander-action)] transition-[width] duration-500"
                  style={{ width: `${checklist.percent}%` }}
                />
              </div>

              <p className="shrink-0 text-sm font-bold tabular-nums text-[var(--erander-inverse-70)]">
                {checklist.completed} of {checklist.entries.length} ready
              </p>
            </div>
          </header>
        </>
      ) : null}

      {!editable ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-r-2xl border-l-4 border-amber-400 bg-amber-50 p-4 sm:p-5"
        >
          <AlertCircle
            size={20}
            className="mt-0.5 shrink-0 text-amber-700"
            aria-hidden="true"
          />

          <div>
            <h2 className="font-extrabold text-amber-950">
              This errand can no longer be edited
            </h2>
            <p className="mt-1 text-sm leading-6 text-amber-900">
              {lockedMessage ||
                "Requests can only be edited before they are funded. The details below are shown for reference."}
            </p>
          </div>
        </div>
      ) : null}

      <form onSubmit={handleReview} noValidate className="space-y-5">
        <div className="min-w-0">
          <fieldset
            disabled={locked}
            className="m-0 min-w-0 space-y-5 border-0 p-0"
          >
            <legend className="sr-only">Errand request</legend>

            <p className="px-1 text-xs text-content-muted">
              <span className="text-rose-500" aria-hidden="true">
                *
              </span>{" "}
              Required fields
            </p>

            {/* Details */}
            <FormSection
              id="errand-details"
              icon={ClipboardList}
              done={checklist.done["errand-details"]}
              hasError={sectionHasError("errand-details")}
              title="Errand details"
              description="Start with the essentials so the right eranders understand your request."
            >
              <div className="space-y-6">
                <div className="space-y-3 sm:max-w-md">
                  <Field label="Transaction currency" required>
                    <CurrencySelect
                      value={currency}
                      onChange={setCurrency}
                      disabled={!editable}
                      label="Transaction currency"
                    />
                  </Field>
                  <p className="flex items-start gap-2.5 rounded-xl bg-surface-muted px-3.5 py-3 text-xs leading-5 text-content-muted">
                    <Info size={15} className="mt-0.5 shrink-0 text-brand-navy" aria-hidden="true" />
                    <span>
                      Your preferred currency is selected by default and applies to this errand and all proposals.{" "}
                      <span className="font-bold text-content">Paystack checkout currently supports NGN only</span>
                      ; other currencies can't be funded until their payment rails are configured.
                    </span>
                  </p>
                </div>
                {isEdit ? (
                  <p className="-mt-4 text-xs text-content-muted">
                    Changing the currency updates the budget symbol only. Existing offers and payments keep their original currency.
                  </p>
                ) : null}
                <Callout icon={config.icon || Info}>
                  {config.formHint || config.description}
                </Callout>

                <TextField
                  id="errand-title"
                  label="Errand title"
                  required
                  value={form.title}
                  onChange={(value) => updateField("title", value)}
                  error={errors.title}
                  hint="Keep it clear and specific, for example Buy groceries from the local market."
                  counter={`${form.title.length}/120`}
                  maxLength={120}
                  placeholder="What do you need done?"
                  type="text"
                />

                <FormField
                  label="Description"
                  required
                  htmlFor="errand-description"
                  error={errors.description}
                  hint="Describe what needs to be done and include any important requirements."
                  counter={`${form.description.length}/5000`}
                >
                  <textarea
                    id="errand-description"
                    value={form.description}
                    onChange={(event) =>
                      updateField("description", event.target.value)
                    }
                    rows={5}
                    maxLength={5000}
                    placeholder={
                      config.descriptionPlaceholder ||
                      "Describe your errand in detail..."
                    }
                    className={`${inputClass} min-h-32 resize-y`}
                    aria-invalid={Boolean(errors.description)}
                  />
                </FormField>

                {categoryFields.length > 0 ? (
                  <div className="rounded-2xl border border-line bg-[color-mix(in_srgb,var(--erander-surface-muted)_40%,transparent)] p-4 sm:p-5">
                    <div className="mb-4">
                      <h3 className="text-sm font-extrabold text-content">
                        {selectedCategory?.label} details
                      </h3>
                      <p className="mt-1 text-xs leading-5 text-content-muted">
                        These details help the erander understand the specific
                        requirements for this errand.
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      {categoryFields
                        .filter(
                          (field) =>
                            !field.dependsOn ||
                            categoryDetails[field.dependsOn] === true,
                        )
                        .map((field) => {
                          const fieldId = `category-detail-${field.name}`;
                          const fieldError = errors[`category_${field.name}`];

                          if (field.type === "checkbox") {
                            return (
                              <Switch
                                key={field.name}
                                className="sm:col-span-2"
                                label={field.label}
                                checked={categoryDetails[field.name] === true}
                                onChange={(checked) =>
                                  updateCategoryDetail(field.name, checked)
                                }
                              />
                            );
                          }

                          if (field.multiline) {
                            return (
                              <div key={field.name} className="sm:col-span-2">
                                <FormField
                                  label={field.label}
                                  optional
                                  htmlFor={fieldId}
                                  error={fieldError}
                                >
                                  <textarea
                                    id={fieldId}
                                    rows={3}
                                    maxLength={1000}
                                    value={categoryDetails[field.name] || ""}
                                    onChange={(event) =>
                                      updateCategoryDetail(
                                        field.name,
                                        event.target.value,
                                      )
                                    }
                                    placeholder={field.placeholder}
                                    className={`${inputClass} min-h-24 resize-y`}
                                    aria-invalid={Boolean(fieldError)}
                                  />
                                </FormField>
                              </div>
                            );
                          }

                          return (
                            <TextField
                              key={field.name}
                              id={fieldId}
                              label={field.label}
                              optional
                              type="text"
                              maxLength={1000}
                              value={categoryDetails[field.name] || ""}
                              onChange={(value) =>
                                updateCategoryDetail(field.name, value)
                              }
                              placeholder={field.placeholder}
                              error={fieldError}
                            />
                          );
                        })}
                    </div>
                  </div>
                ) : null}
              </div>
            </FormSection>

            {/* Destination */}
            <FormSection
              id="errand-destination"
              icon={MapPin}
              done={checklist.done["errand-destination"]}
              hasError={sectionHasError("errand-destination")}
              title="Errand address"
              description={
                businessMode
                  ? "Where this errand takes place (for example, a service at your office or another site). Use your business address or add a new one."
                  : "Where this errand takes place, for example when a service must be done at a location. Pickup and drop-off locations are added below."
              }
            >
              {addressesLoading ? (
                <div
                  className="flex items-center gap-3 rounded-2xl bg-[color-mix(in_srgb,var(--erander-surface-muted)_60%,transparent)] p-5 text-sm text-content-muted"
                  role="status"
                >
                  <LoaderCircle
                    size={18}
                    className="animate-spin text-success"
                    aria-hidden="true"
                  />
                  Loading your saved addresses...
                </div>
              ) : (
                <div className="space-y-5">
                  {addressesError ? (
                    <Callout icon={AlertCircle} tone="amber">
                      {addressesError}
                    </Callout>
                  ) : null}

                  {destinationOptions.length > 1 ? (
                    <SegmentedChoice
                      label="Destination source"
                      value={destinationMode}
                      onChange={chooseDestinationMode}
                      options={destinationOptions}
                    />
                  ) : null}

                  <Reveal show={destinationMode === "current" && !!currentDestination}>
                    <div className="flex items-start gap-3 rounded-2xl border border-brand-navy bg-brand-pale p-4">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-navy text-brand-mint">
                        <MapPin size={18} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-content">
                          {currentDestination?.label}
                        </p>
                        <p className="mt-1 break-words text-sm leading-6 text-content-muted">
                          {currentDestination?.description ||
                            "Address details unavailable"}
                        </p>
                        <p className="mt-2 text-xs font-semibold text-success-dark">
                          The destination stays as it is.
                        </p>
                      </div>
                    </div>
                  </Reveal>

                  <Reveal show={destinationMode === "saved" && addresses.length > 0}>
                    <ul
                      className="max-h-80 space-y-2 overflow-y-auto pr-1"
                      role="radiogroup"
                      aria-label="Saved addresses"
                    >
                      {addresses.map((address) => {
                        const addressId = String(getAddressId(address));
                        const selected =
                          addressId === String(selectedAddressId);

                        return (
                          <li key={addressId}>
                            <label
                              className={[
                                "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition",
                                selected
                                  ? "border-brand-navy bg-brand-pale"
                                  : "border-line bg-surface-white hover:border-line-strong",
                              ].join(" ")}
                            >
                              <input
                                type="radio"
                                name="destination-address"
                                value={addressId}
                                checked={selected}
                                onChange={() => {
                                  setSelectedAddressId(addressId);
                                  clearErrorsFor("destination", "form");
                                }}
                                className="peer sr-only"
                              />

                              <span
                                aria-hidden="true"
                                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand-navy peer-focus-visible:ring-offset-2 ${
                                  selected
                                    ? "border-brand-navy bg-brand-navy"
                                    : "border-line-strong bg-surface-white"
                                }`}
                              >
                                {selected ? (
                                  <span className="h-2 w-2 rounded-full bg-brand-mint" />
                                ) : null}
                              </span>

                              <span className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-extrabold text-content">
                                    {getAddressLabel(address)}
                                  </span>

                                  {isDefaultAddress(address) ? (
                                    <span className="rounded-full bg-surface-white px-2 py-0.5 text-xs font-bold text-success-dark ring-1 ring-inset ring-line">
                                      Default
                                    </span>
                                  ) : null}
                                </span>

                                <span className="mt-1 block break-words text-xs leading-5 text-content-muted">
                                  {getAddressDescription(address)}
                                </span>
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </Reveal>

                  <Reveal show={destinationMode === "new"}>
                    <div className="rounded-2xl border border-line bg-[color-mix(in_srgb,var(--erander-surface-muted)_40%,transparent)] p-4 sm:p-6">
                      <h3 className="text-base font-extrabold text-content">
                        New destination
                      </h3>
                      <p className="mt-1 text-sm leading-6 text-content-muted">
                        Enter a complete address so your erander can find the
                        right place.
                      </p>

                      <div className="mt-5 grid gap-5 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <TextField
                            id="address-home"
                            label="House number and address"
                            required
                            value={newAddress.home_address}
                            onChange={(value) =>
                              updateAddressField("home_address", value)
                            }
                            error={errors.address_home_address}
                            hint="The specific building, house number, estate or unit."
                            maxLength={300}
                            placeholder="e.g. 12 Example Street, Rumuola"
                          />
                        </div>

                        <TextField
                          id="address-street"
                          label="Street or road"
                          optional
                          value={newAddress.street}
                          onChange={(value) =>
                            updateAddressField("street", value)
                          }
                          error={errors.address_street}
                          maxLength={200}
                          placeholder="Street or road name"
                        />

                        <TextField
                          id="address-landmark"
                          label="Nearby landmark"
                          optional
                          value={newAddress.landmark}
                          onChange={(value) =>
                            updateAddressField("landmark", value)
                          }
                          error={errors.address_landmark}
                          maxLength={200}
                          placeholder="e.g. Near the main junction"
                        />

                        <TextField
                          id="address-city"
                          label="City or town"
                          required
                          value={newAddress.city}
                          onChange={(value) =>
                            updateAddressField("city", value)
                          }
                          error={errors.address_city}
                          maxLength={100}
                          placeholder="e.g. Port Harcourt"
                        />

                        <TextField
                          id="address-state"
                          label="State"
                          required
                          value={newAddress.state}
                          onChange={(value) =>
                            updateAddressField("state", value)
                          }
                          error={errors.address_state}
                          maxLength={100}
                          placeholder="e.g. Rivers"
                        />

                        <TextField
                          id="address-country"
                          label="Country"
                          required
                          value={newAddress.country}
                          onChange={(value) =>
                            updateAddressField("country", value)
                          }
                          error={errors.address_country}
                          maxLength={100}
                          placeholder="Nigeria"
                        />

                        <TextField
                          id="address-label"
                          label="Save as"
                          required
                          value={newAddress.label}
                          onChange={(value) =>
                            updateAddressField("label", value)
                          }
                          error={errors.address_label}
                          hint="A name you will recognise, like Home, Office or Shop."
                          maxLength={80}
                          placeholder="Home"
                        />

                        <div className="sm:col-span-2">
                          <FormField
                            label="Location type"
                            required
                            error={errors.address_location_type}
                          >
                            <Select
                              options={LOCATION_TYPE_OPTIONS}
                              value={newAddress.location_type}
                              onChange={(value) =>
                                updateAddressField(
                                  "location_type",
                                  Array.isArray(value)
                                    ? String(value[0] ?? "residential")
                                    : String(value ?? "residential"),
                                )
                              }
                              placeholder="Choose location type"
                              clearable={false}
                              disabled={locked}
                            />
                          </FormField>
                        </div>
                      </div>

                      {!businessMode ? (
                        <div className="mt-6 space-y-3 border-t border-line pt-5">
                          <Switch
                            label="Save this address to my profile"
                            description="Reuse it for future errands."
                            checked={saveAddress}
                            onChange={(checked) => {
                              setSaveAddress(checked);
                              if (!checked) setMakeDefaultAddress(false);
                              clearErrorsFor("destination", "form");
                            }}
                          />

                          <Reveal show={saveAddress}>
                            <Switch
                              label="Make this my default address"
                              description="Preselect it for future requests."
                              checked={makeDefaultAddress}
                              onChange={(checked) => {
                                setMakeDefaultAddress(checked);
                                clearErrorsFor("destination", "form");
                              }}
                            />
                          </Reveal>
                        </div>
                      ) : null}
                    </div>
                  </Reveal>
                </div>
              )}

              <FieldError>{errors.destination}</FieldError>
            </FormSection>

            {/* Shopping items */}
            {isShopping ? (
              <FormSection
                id="errand-items"
                icon={ShoppingBag}
                done={checklist.done["errand-items"]}
                hasError={sectionHasError("errand-items")}
                title="Shopping list"
                description="List the items you need and their estimated prices."
              >
                {items.length === 0 ? (
                  <div className="flex flex-col items-center rounded-2xl border border-dashed border-line-strong bg-[color-mix(in_srgb,var(--erander-surface-muted)_40%,transparent)] px-6 py-10 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-pale text-brand-navy">
                      <ShoppingBag size={22} aria-hidden="true" />
                    </span>
                    <p className="mt-4 text-base font-extrabold text-content">
                      Your list is empty
                    </p>
                    <p className="mt-1 max-w-sm text-sm leading-6 text-content-muted">
                      Add each thing you want bought, with how many and about
                      how much it costs.
                    </p>
                    <button
                      type="button"
                      onClick={addItem}
                      className={`${primaryButtonClass} mt-5`}
                    >
                      <Plus size={17} aria-hidden="true" />
                      Add your first item
                    </button>
                  </div>
                ) : (
                  <>
                    <ul className="space-y-3">
                      {items.map((item, index) => {
                        const lineTotal =
                          Math.max(0, Number(item.quantity) || 0) *
                          Math.max(0, Number(item.estimated_unit_price) || 0);

                        const nameInvalid = Boolean(
                          errors.items && !item.item_name.trim(),
                        );
                        const quantityInvalid = Boolean(
                          errors.items &&
                          (!Number.isInteger(Number(item.quantity)) ||
                            Number(item.quantity) < 1 ||
                            Number(item.quantity) > 10000),
                        );
                        const priceInvalid = Boolean(
                          errors.items &&
                          (String(item.estimated_unit_price).trim() === "" ||
                            !Number.isFinite(
                              Number(item.estimated_unit_price),
                            ) ||
                            Number(item.estimated_unit_price) < 0),
                        );

                        return (
                          <motion.li
                            key={index}
                            initial={justAddedIndex === index ? { opacity: 0, y: 12, scale: 0.98 } : false}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                            className="rounded-2xl border border-line bg-surface-white p-4 sm:p-5"
                          >
                            <div className="mb-4 flex items-center justify-between gap-3">
                              <h3 className="flex min-w-0 items-center gap-2.5 text-sm font-extrabold text-content">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-pale text-[11px] font-extrabold text-brand-navy">
                                  {index + 1}
                                </span>
                                <span className="truncate">
                                  {item.item_name.trim() || `Item ${index + 1}`}
                                </span>
                              </h3>

                              <div className="flex shrink-0 items-center gap-2">
                                <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-extrabold tabular-nums text-content">
                                  {formatCurrency(lineTotal, currency)}
                                </span>

                                <button
                                  type="button"
                                  onClick={() => removeItem(index)}
                                  aria-label={`Remove item ${index + 1}`}
                                  className="flex h-9 w-9 items-center justify-center rounded-full text-rose-600 transition hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                                >
                                  <Trash2 size={16} aria-hidden="true" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 sm:grid-cols-[minmax(0,1fr)_150px_170px]">
                              <div className="col-span-2 sm:col-span-1">
                                <TextField
                                  id={`item-name-${index}`}
                                  label="Item name"
                                  required
                                  value={item.item_name}
                                  onChange={(value) =>
                                    updateItem(index, "item_name", value)
                                  }
                                  invalid={nameInvalid}
                                  maxLength={200}
                                  placeholder="e.g. Rice, bread or cooking oil"
                                  autoFocus={justAddedIndex === index}
                                />
                              </div>

                              <FormField
                                label="Quantity"
                                required
                                htmlFor={`item-quantity-${index}`}
                              >
                                <QuantityStepper
                                  id={`item-quantity-${index}`}
                                  value={item.quantity}
                                  onChange={(value) =>
                                    updateItem(index, "quantity", value)
                                  }
                                  invalid={quantityInvalid}
                                />
                              </FormField>

                              <FormField
                                label={`Unit price (${currencySymbol})`}
                                required
                                htmlFor={`item-price-${index}`}
                              >
                                <div className="relative">
                                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-sm font-bold text-content-subtle">
                                    {currencySymbol}
                                  </span>

                                  <input
                                    id={`item-price-${index}`}
                                    type="number"
                                    min="0"
                                    max="1000000000"
                                    step="0.01"
                                    value={item.estimated_unit_price}
                                    onChange={(event) =>
                                      updateItem(
                                        index,
                                        "estimated_unit_price",
                                        event.target.value,
                                      )
                                    }
                                    placeholder="0.00"
                                    className={`${inputClass} h-12 pl-9`}
                                    aria-invalid={priceInvalid}
                                  />
                                </div>
                              </FormField>
                            </div>

                            <details
                              className="group mt-4"
                              open={Boolean(
                                item.description || item.customer_notes,
                              )}
                            >
                              <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-md text-xs font-bold text-content-muted transition hover:text-brand-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy [&::-webkit-details-marker]:hidden">
                                <ChevronDown
                                  size={15}
                                  className="transition-transform group-open:rotate-180"
                                  aria-hidden="true"
                                />
                                Brand, size or a note for the erander
                              </summary>

                              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                <TextField
                                  id={`item-description-${index}`}
                                  label="Item description"
                                  optional
                                  hint="Brand, size, colour or specification."
                                  value={item.description}
                                  onChange={(value) =>
                                    updateItem(index, "description", value)
                                  }
                                  maxLength={1000}
                                  placeholder="e.g. 5kg bag, preferred brand"
                                />

                                <TextField
                                  id={`item-notes-${index}`}
                                  label="Notes for the erander"
                                  optional
                                  hint="Anything the erander should know about this item."
                                  value={item.customer_notes}
                                  onChange={(value) =>
                                    updateItem(index, "customer_notes", value)
                                  }
                                  maxLength={1000}
                                  placeholder="e.g. Pick the freshest ones"
                                />
                              </div>
                            </details>
                          </motion.li>
                        );
                      })}
                    </ul>

                    <FieldError>{errors.items}</FieldError>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                      <button
                        type="button"
                        onClick={addItem}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-dashed border-brand-navy bg-brand-pale px-5 py-3 text-sm font-extrabold text-brand-navy transition hover:bg-surface-white focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy"
                      >
                        <Plus size={17} aria-hidden="true" />
                        Add another item
                      </button>

                      <p className="text-sm text-content-muted">
                        {items.length} {items.length === 1 ? "item" : "items"} ·
                        <span className="ml-1.5 text-lg font-extrabold tabular-nums text-content">
                          {formatCurrency(itemSubtotal, currency)}
                        </span>
                      </p>
                    </div>
                  </>
                )}

                {items.length === 0 ? (
                  <FieldError>{errors.items}</FieldError>
                ) : null}

                <div className="mt-5">
                  <Callout icon={Info}>
                    Item prices are estimates. They do not authorise spending
                    above your approved budget, and material changes should be
                    approved first.
                  </Callout>
                </div>
              </FormSection>
            ) : null}

            {/* Budget */}
            <FormSection
              id="errand-budget"
              icon={Wallet}
              done={checklist.done["errand-budget"]}
              hasError={sectionHasError("errand-budget")}
              title="Estimated budget"
              description="Set the total amount you expect to spend on this errand."
            >
              <FormField
                label={`Total estimated budget (${currencySymbol})`}
                required
                htmlFor="estimated-budget"
                error={errors.estimated_total}
                hint="Any service fees or other charges are shown separately."
              >
                <div className="relative sm:max-w-sm">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-lg font-extrabold text-content-muted">
                    {currencySymbol}
                  </span>

                  <input
                    id="estimated-budget"
                    type="number"
                    min="0.01"
                    max="1000000000"
                    step="0.01"
                    value={form.estimated_total}
                    onChange={(event) =>
                      updateField("estimated_total", event.target.value)
                    }
                    placeholder="e.g. 15000"
                    className={`${inputClass} py-4 pl-10 text-2xl font-extrabold tabular-nums tracking-tight`}
                    aria-invalid={Boolean(errors.estimated_total)}
                  />
                </div>
              </FormField>

              <Reveal show={isShopping && itemSubtotal > 0}>
                <button
                  type="button"
                  onClick={() =>
                    updateField("estimated_total", String(itemSubtotal))
                  }
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3.5 py-2 text-xs font-bold text-content-muted transition hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy"
                >
                  <ClipboardList size={13} aria-hidden="true" />
                  Use items total ({formatCurrency(itemSubtotal, currency)})
                </button>
              </Reveal>

              <Reveal show={isShopping && totalIsValid && itemSubtotal > 0}>
                <div className="mt-5 sm:max-w-sm">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-content-muted">
                      Shopping list uses
                    </span>
                    <span className="font-bold tabular-nums text-content">
                      {budgetUsage.toFixed(0)}% of budget
                    </span>
                  </div>

                  <div
                    className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface-muted"
                    role="progressbar"
                    aria-label="Share of budget used by shopping list"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(budgetUsage)}
                  >
                    <div
                      className={`h-full rounded-full transition-[width] duration-500 ${
                        itemSubtotal > estimatedTotal
                          ? "bg-rose-500"
                          : "bg-brand-green"
                      }`}
                      style={{ width: `${budgetUsage}%` }}
                    />
                  </div>
                </div>
              </Reveal>

              <div className="mt-5">
                <Callout icon={Info} tone="amber">
                  This is an estimate, not a payment. Funding and payment
                  authorisation are handled separately, and no extra spending
                  should happen without approval.
                </Callout>
              </div>
            </FormSection>

            {/* Schedule */}
            <FormSection
              id="errand-schedule"
              icon={CalendarClock}
              optional
              hasError={sectionHasError("errand-schedule")}
              title="Schedule and offers"
              description="Choose when you need the errand done and how many offers you want to receive."
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  label="Preferred date and time"
                  optional
                  htmlFor="scheduled-for"
                  error={errors.scheduled_for}
                  hint="Leave empty if your timing is flexible."
                >
                  <div className="relative">
                    <CalendarClock
                      size={17}
                      className="pointer-events-none absolute left-3.5 top-3.5 text-content-subtle"
                      aria-hidden="true"
                    />
                    <input
                      id="scheduled-for"
                      type="datetime-local"
                      min={getLocalDateTimeMinimum()}
                      value={form.scheduled_for}
                      onChange={(event) =>
                        updateField("scheduled_for", event.target.value)
                      }
                      className={`${inputClass} pl-10`}
                      aria-invalid={Boolean(errors.scheduled_for)}
                    />
                  </div>
                  <Reveal show={!!form.scheduled_for}>
                    <button
                      type="button"
                      onClick={() => updateField("scheduled_for", "")}
                      className={textButtonClass}
                    >
                      <X size={12} aria-hidden="true" />
                      Clear, my timing is flexible
                    </button>
                  </Reveal>
                </FormField>

                <FormField
                  label="Request expiry"
                  optional
                  htmlFor="expires-at"
                  error={errors.expires_at}
                  hint="If blank, the default expiry applies."
                >
                  <div className="relative">
                    <Clock3
                      size={17}
                      className="pointer-events-none absolute left-3.5 top-3.5 text-content-subtle"
                      aria-hidden="true"
                    />
                    <input
                      id="expires-at"
                      type="datetime-local"
                      min={getLocalDateTimeMinimum()}
                      value={form.expires_at}
                      onChange={(event) =>
                        updateField("expires_at", event.target.value)
                      }
                      className={`${inputClass} pl-10`}
                      aria-invalid={Boolean(errors.expires_at)}
                    />
                  </div>
                  <Reveal show={!!form.expires_at}>
                    <button
                      type="button"
                      onClick={() => updateField("expires_at", "")}
                      className={textButtonClass}
                    >
                      <X size={12} aria-hidden="true" />
                      Clear, use the default expiry
                    </button>
                  </Reveal>
                </FormField>
              </div>

              <div className="mt-6 rounded-2xl border border-line bg-surface-white p-4">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={form.listed_publicly !== false}
                    onChange={(event) => updateField("listed_publicly", event.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-line text-brand-green focus:ring-brand-green"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-content">List this errand publicly</span>
                    <span className="mt-1 block text-xs leading-5 text-content-muted">When enabled, eligible eranders can discover this errand in public listings. Turn it off to keep it private and use invitations instead.</span>
                  </span>
                </label>
              </div>

              <div className="mt-6">
                <FormField
                  label="Maximum number of offers"
                  required
                  htmlFor="max-offers"
                  error={errors.max_erander_offers}
                  hint={`How many eranders may send an offer, from 1 to ${MAX_OFFERS}. Whole numbers only.`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {OFFER_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        aria-pressed={form.max_erander_offers === preset}
                        onClick={() =>
                          updateField("max_erander_offers", preset)
                        }
                        className={chipClass(
                          form.max_erander_offers === preset,
                        )}
                      >
                        {preset}
                      </button>
                    ))}

                    <input
                      id="max-offers"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete="off"
                      value={form.max_erander_offers}
                      onChange={(event) =>
                        updateField(
                          "max_erander_offers",
                          sanitizeMaxOffers(event.target.value),
                        )
                      }
                      onPaste={(event) => {
                        // Replace paste content with the sanitised value
                        // so pasted `2.8` or `150` never appears in the field.
                        event.preventDefault();
                        updateField(
                          "max_erander_offers",
                          sanitizeMaxOffers(
                            window.clipboardData?.getData("text") ??
                              event.clipboardData?.getData("text") ??
                              "",
                          ),
                        );
                      }}
                      placeholder="Custom"
                      maxLength={3}
                      className={`${inputClass} !w-28 text-center font-bold tabular-nums`}
                      aria-invalid={Boolean(errors.max_erander_offers)}
                    />
                  </div>
                </FormField>
              </div>
            </FormSection>

            {/* Notes */}
            <FormSection
              id="errand-notes"
              icon={Info}
              optional
              hasError={sectionHasError("errand-notes")}
              title="Additional instructions"
              description="Share helpful details that make the errand easier to complete."
            >
              <FormField
                label="Instructions for the erander"
                optional
                htmlFor="customer-notes"
                error={errors.customer_notes}
                hint="Never include passwords, PINs or other sensitive information."
                counter={`${form.customer_notes.length}/2000`}
              >
                <textarea
                  id="customer-notes"
                  rows={4}
                  maxLength={2000}
                  value={form.customer_notes}
                  onChange={(event) =>
                    updateField("customer_notes", event.target.value)
                  }
                  placeholder="Any additional instructions..."
                  className={`${inputClass} min-h-28 resize-y`}
                  aria-invalid={Boolean(errors.customer_notes)}
                />
              </FormField>
            </FormSection>

            {/* Pickup locations (B) */}
            <FormSection
              id="errand-locations"
              icon={MapPin}
              optional
              hasError={sectionHasError("errand-locations")}
              title="Pickup locations"
              description="Where the erander should collect items. Add one for each place, each with its own contact and directions."
            >
              {renderStopList("pickup", "Add pickup location")}
            </FormSection>

            {/* Drop-off locations (C) */}
            <FormSection
              id="errand-dropoffs"
              icon={MapPin}
              optional
              hasError={sectionHasError("errand-locations")}
              title="Drop-off locations"
              description={
                businessMode
                  ? "Where items should be delivered. This can be your business address or any other address, and you can add more than one."
                  : "Where items should be delivered. You can add more than one drop-off."
              }
            >
              {renderStopList("dropoff", "Add drop-off location")}
              {stops.some((stop) => !["pickup", "dropoff"].includes(stop.stop_type))
                ? renderStopList("intermediate", "Add other stop", { legacy: true })
                : null}
              <FieldError>{errors.stops}</FieldError>
            </FormSection>

            {/* Reference images */}
            <FormSection
              id="errand-images"
              icon={ImageIcon}
              optional
              title="Reference images"
              description={`Attach up to ${MAX_IMAGES} images to help eranders understand the errand. Do not upload confidential documents or sensitive personal information.`}
            >
              <FileInput
                label="Reference images"
                value={mediaFiles}
                onChange={setMediaFiles}
                onReject={(messages) => toast.error(messages[0])}
                accept={ALLOWED_IMAGE_TYPES.join(",")}
                allowedTypes={ALLOWED_IMAGE_TYPES}
                maxFiles={MAX_IMAGES}
                maxSizeMB={MAX_IMAGE_BYTES / (1024 * 1024)}
                hint={`JPEG, PNG, WEBP or GIF · up to ${MAX_IMAGE_BYTES / (1024 * 1024)} MB each · max ${MAX_IMAGES} images`}
                disabled={mediaFiles.length >= MAX_IMAGES}
              />
            </FormSection>
          </fieldset>

          {errors.form ? (
            <div
              role="alert"
              className="mt-5 rounded-r-2xl border-l-4 border-rose-500 bg-rose-50 p-4 text-sm font-medium text-rose-900"
            >
              {errors.form}
            </div>
          ) : null}

          {actionBar}
        </div>
      </form>

      <ConfirmDialog
        open={savePrompt}
        onClose={() => setSavePrompt(false)}
        onConfirm={() => {
          setSavePrompt(false);
          handleSubmit(true);
        }}
        title="Save this as a business address?"
        description="This errand will take place at a new address."
        confirmLabel="Save and continue"
        cancelLabel="Back to form"
      >
        Saving keeps it in your business address book as an additional address, so you can pick it for future errands.
        <button
          type="button"
          onClick={() => {
            setSavePrompt(false);
            handleSubmit(false);
          }}
          className="mt-3 block text-xs font-extrabold text-brand-navy underline"
        >
          Continue without saving
        </button>
      </ConfirmDialog>

      {/* Review modal */}
      <Modal
        isOpen={reviewing}
        onClose={closeReview}
        dismissible={!submitting}
        loading={submitting}
        icon={ClipboardList}
        title={isEdit ? "Review your changes" : "Review your request"}
        subtitle={isEdit ? "Before saving" : "Before submitting"}
        description={
          isEdit
            ? "Check the details below before saving."
            : "Check the details below before submitting."
        }
        size="md"
        position="center"
        sizeStorageKey="user.errandReview"
        footer={
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={closeReview}
              className={secondaryButtonClass}
            >
              Go back and edit
            </button>

              <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className={primaryButtonClass}
            >
              {submitting ? (
                <>
                  <LoaderCircle
                    size={16}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                  {isEdit ? "Saving..." : "Submitting..."}
                </>
              ) : isEdit ? (
                <>
                  <Save size={16} aria-hidden="true" />
                  Save changes
                </>
              ) : (
                <>
                  Submit request
                  <ArrowRight size={16} aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        }
      >
        <div className="space-y-5 pb-1">
          <div className="rounded-3xl bg-[var(--erander-brand)] p-5 text-content-inverse sm:p-6">
            <p className="text-xs font-semibold text-[var(--erander-inverse-70)]">
              Estimated total budget
            </p>
            <p className="mt-1 break-words text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">
              {formatCurrency(estimatedTotal, currency)}
            </p>
            <p className="mt-2 text-xs leading-5 text-[var(--erander-inverse-70)]">
              An estimate only. It does not authorise payment.
            </p>
          </div>

          <dl className="divide-y divide-line-soft border-y border-line-soft">
            <SummaryRow label="Title">{form.title}</SummaryRow>

            <SummaryRow label="Category">
              {selectedCategory?.label || "Not selected"}
            </SummaryRow>

            <SummaryRow label="Description">
              <span className="whitespace-pre-wrap break-words font-medium leading-6">
                {form.description}
              </span>
            </SummaryRow>

            <SummaryRow label="Destination">
              {destinationSummary ? (
                <div>
                  <p className="font-extrabold">{destinationSummary.label}</p>
                  <p className="mt-1 break-words font-medium leading-6 text-content-muted">
                    {destinationSummary.description}
                  </p>

                  {destinationMode === "current" ? (
                    <p className="mt-2 text-xs font-semibold text-content-muted">
                      The destination stays as it is.
                    </p>
                  ) : null}

                  {destinationMode === "new" && saveAddress ? (
                    <p className="mt-2 text-xs font-bold text-success-dark">
                      This address will be saved to your profile.
                      {makeDefaultAddress
                        ? " It will also become your default address."
                        : ""}
                    </p>
                  ) : null}

                  {destinationMode === "new" && !saveAddress ? (
                    <p className="mt-2 text-xs font-semibold text-content-muted">
                      This address will be used for this errand only.
                    </p>
                  ) : null}
                </div>
              ) : (
                "No destination selected"
              )}
            </SummaryRow>

            {isShopping ? (
              <SummaryRow label="Shopping items">
                <ul className="space-y-2">
                  {items.map((item, index) => (
                    <li
                      key={index}
                      className="flex justify-between gap-4 sm:justify-end"
                    >
                      <span className="min-w-0 break-words font-medium text-content-muted">
                        {item.quantity} × {item.item_name}
                      </span>
                      <span className="shrink-0 font-bold tabular-nums text-content">
                        {formatCurrency(
                          Number(item.quantity) *
                            Number(item.estimated_unit_price),
                          currency,
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </SummaryRow>
            ) : null}

            {Object.entries(categoryDetails).some(
              ([, value]) =>
                value !== "" &&
                value !== null &&
                value !== undefined &&
                value !== false,
            ) ? (
              <SummaryRow label="Specific requirements">
                <dl className="space-y-2">
                  {Object.entries(categoryDetails)
                    .filter(
                      ([, value]) =>
                        value !== "" &&
                        value !== null &&
                        value !== undefined &&
                        value !== false,
                    )
                    .map(([key, value]) => (
                      <div key={key}>
                        <dt className="text-xs font-semibold capitalize text-content-muted">
                          {key.replaceAll("_", " ")}
                        </dt>
                        <dd className="whitespace-pre-wrap break-words font-medium">
                          {typeof value === "boolean" ? "Yes" : value}
                        </dd>
                      </div>
                    ))}
                </dl>
              </SummaryRow>
            ) : null}

            <SummaryRow label="Maximum offers">
              {form.max_erander_offers}
            </SummaryRow>

            <SummaryRow label="Preferred schedule">
              {formatDateTime(form.scheduled_for)}
            </SummaryRow>

            {form.expires_at ? (
              <SummaryRow label="Request expiry">
                {formatDateTime(form.expires_at)}
              </SummaryRow>
            ) : null}

            {form.customer_notes.trim() ? (
              <SummaryRow label="Additional instructions">
                <span className="whitespace-pre-wrap break-words font-medium leading-6">
                  {form.customer_notes}
                </span>
              </SummaryRow>
            ) : null}
          </dl>

          <Callout icon={Wallet}>
            {isEdit
              ? "Saving these changes does not authorise a payment. Funding is handled separately."
              : "Submitting this request does not itself authorise a payment. Review any funding terms separately before authorising them."}
          </Callout>

          {errors.form ? (
            <p
              role="alert"
              className="rounded-r-2xl border-l-4 border-rose-500 bg-rose-50 p-4 text-sm font-medium text-rose-900"
            >
              {errors.form}
            </p>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}