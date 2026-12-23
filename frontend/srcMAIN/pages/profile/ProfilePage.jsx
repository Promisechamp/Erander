import { SelectInput } from "@/components/ui";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import Checkbox from "@/components/Checkbox";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertCircle,
  Building2,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock3,
  Edit3,
  Globe2,
  Home,
  Info,
  LocateFixed,
  Mail,
  MapPin,
  Phone,
  Plus,
  Save,
  ShieldCheck,
  Star,
  Trash2,
  UserRound,
  BriefcaseBusiness,
  X,
} from "lucide-react";

import { PersonalShell } from "@/workspaces/shells";
import Modal from "@/components/Modal";

import {
  createMyAddress,
  deleteMyAddress,
  getMyAddresses,
  getMyProfile,
  setMyDefaultAddress,
  updateMyAddress,
  updateMyProfile,
  uploadMyProfileImage,
} from "@/services/profiles/profilesApi";

import {
  getMyEranderDiscoverySettings,
  updateMyEranderDiscoverySettings,
} from "@/services/errands/eranderDiscoveryApi";

/* =========================================================
   DESIGN PRIMITIVES (theme tokens only)
========================================================= */

const CARD_SHADOW = "shadow-[var(--shadow-erander-card)]";

const cn = (...classes) => classes.filter(Boolean).join(" ");

const inputClass =
  "w-full rounded-2xl bg-[var(--erander-surface-muted)] px-4 py-3.5 text-sm font-medium text-[var(--erander-text)] outline-none transition placeholder:text-[var(--erander-text-subtle)] focus:bg-surface-white focus:shadow-[var(--ring-action)] focus-visible:outline-none read-only:cursor-not-allowed read-only:opacity-70";

const inputOnTile =
  "w-full rounded-2xl bg-surface-white px-4 py-3.5 text-sm font-medium text-[var(--erander-text)] outline-none transition placeholder:text-[var(--erander-text-subtle)] focus:shadow-[var(--ring-action)] focus-visible:outline-none";

const labelClass =
  "mb-1.5 block text-[13px] font-bold text-[var(--erander-text)]";

const tileLabelClass =
  "block text-xs font-bold text-[var(--erander-text-muted)]";

const pillAction =
  "inline-flex items-center gap-1.5 rounded-full bg-surface-white px-3 py-2 text-xs font-bold transition hover:brightness-95 disabled:opacity-50";

const heroPrimaryBtn =
  "dash-hero-primary inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-extrabold";

const heroGhostBtn =
  "dash-hero-ghost inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold";

const CATEGORIES = [
  ["shopping", "Shopping & groceries"],
  ["delivery", "Pickup & delivery"],
  ["confidential", "Confidential errands"],
  ["pickup", "Pickup"],
  ["home_help", "Home & everyday tasks"],
  ["personal_assistance", "Personal assistance"],
  ["business_support", "Business services"],
  ["other", "Other errands"],
];

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const TABS = [
  { id: "personal", label: "Personal", icon: UserRound },
  { id: "marketplace", label: "Marketplace", icon: BriefcaseBusiness },
  { id: "account", label: "Account", icon: ShieldCheck },
];

const MARKET_TABS = [
  { id: "services", label: "Services", icon: BriefcaseBusiness },
  { id: "areas", label: "Areas", icon: Globe2 },
  { id: "hours", label: "Hours", icon: CalendarDays },
];

const ROLE_OPTIONS = [
  {
    id: "customer",
    label: "Customer",
    description: "Post errands and hire eranders to do them.",
  },
  {
    id: "erander",
    label: "Erander",
    description: "Browse available errands and submit offers.",
  },
];

const PROFILE_FIELDS = [
  ["first_name", "First name", true],
  ["last_name", "Last name", true],
  ["other_names", "Other names", false],
  ["display_name", "Display name", false],
  ["phone", "Phone number", false],
];

const EMPTY_ADDRESS = {
  label: "Home",
  location_type: "residential",
  country: "Nigeria",
  state: "",
  city: "",
  street: "",
  home_address: "",
  landmark: "",
  make_default: false,
};

const EMPTY_AREA = {
  label: "",
  country: "",
  state: "",
  city: "",
  neighbourhood: "",
  radius_km: 25,
  is_primary: false,
};

const DEFAULT_AVAILABILITY = [1, 2, 3, 4, 5].map((day_of_week) => ({
  day_of_week,
  start_time: "08:00",
  end_time: "17:00",
  is_available: true,
}));

/* =========================================================
   HELPERS
========================================================= */

function unwrap(value) {
  return value?.data ?? value ?? {};
}

function errorMessage(error, fallback) {
  return error?.message || fallback;
}

function asString(value, fallback = "") {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  return fallback;
}

function formatDate(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function detectDeviceTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function getIanaTimezones(currentTimezone) {
  let zones = [];
  try {
    zones =
      typeof Intl.supportedValuesOf === "function"
        ? Intl.supportedValuesOf("timeZone")
        : [];
  } catch {
    zones = [];
  }
  const values = new Set(["UTC", ...zones, currentTimezone].filter(Boolean));
  return [...values].sort((a, b) => a.localeCompare(b));
}

function getProfilePayload(result) {
  const data = unwrap(result);
  return {
    data,
    user: data?.user ?? {},
    profile: data?.profile ?? data?.user?.profile ?? {},
  };
}

function getAddressesPayload(result) {
  const data = unwrap(result);
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.addresses)) return data.addresses;
  if (Array.isArray(data?.data?.addresses)) return data.data.addresses;
  return [];
}

function addressIsDefault(address) {
  return Boolean(address?.is_default ?? address?.make_default ?? false);
}

function uniqueAddressParts(parts) {
  const seen = new Set();
  return parts
    .map((part) => asString(part).trim())
    .filter(Boolean)
    .filter((part) => {
      const normalized = part.toLowerCase();
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
}

function getAddressText(address) {
  const parts = uniqueAddressParts([
    address?.home_address,
    address?.street,
    address?.city,
    address?.state,
    address?.country,
  ]);
  return parts.length ? parts.join(", ") : "No address details available";
}

function getFullName(profile) {
  return [profile.first_name, profile.other_names, profile.last_name]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
}

function getInitials(name) {
  return (
    name
      ?.split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "E"
  );
}

function formatRoles(roles) {
  if (!Array.isArray(roles) || !roles.length) return "Customer";
  const names = roles
    .map((role) => {
      if (typeof role === "string") return role.trim();
      return asString(
        role?.name ?? role?.title ?? role?.role ?? role?.label
      ).trim();
    })
    .filter(Boolean);
  return names.length ? names.join(", ") : "Customer";
}

function toAddressForm(address) {
  return {
    label: asString(address?.label, "Home"),
    location_type: asString(address?.location_type, "residential"),
    country: asString(address?.country, "Nigeria"),
    state: asString(address?.state),
    city: asString(address?.city),
    street: asString(address?.street),
    home_address: asString(address?.home_address),
    landmark: asString(address?.landmark),
    make_default: addressIsDefault(address),
  };
}

function toMinutes(time) {
  const [h, m] = String(time || "").split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

function slotMinutes(slot) {
  return Math.max(0, toMinutes(slot.end_time) - toMinutes(slot.start_time));
}

function formatHours(minutes) {
  const hours = Math.round(minutes / 6) / 10;
  return `${hours}h`;
}

function formatAreaPlace(area) {
  return [area.neighbourhood, area.city, area.state, area.country]
    .map((part) => asString(part).trim())
    .filter(Boolean)
    .join(", ");
}

/* =========================================================
   REUSABLE COMPONENTS
========================================================= */

function SectionCard({ id, children, className = "" }) {
  return (
    <section
      id={id}
      className={cn(
        "rounded-[1.75rem] bg-surface-white p-5 sm:p-6",
        CARD_SHADOW,
        className
      )}
    >
      {children}
    </section>
  );
}

function SectionHeader({ icon: Icon, title, description, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3.5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]">
          <Icon size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="section-title">{title}</h2>
          <p className="section-subtitle">{description}</p>
        </div>
      </div>
      {action}
    </div>
  );
}

function Note({ tone = "info", icon: Icon = Info, children }) {
  const styles =
    tone === "warning"
      ? "bg-[var(--erander-warning-soft)] text-[var(--erander-warning-text)]"
      : "bg-[var(--erander-info-soft)] text-[var(--erander-info-text)]";
  return (
    <div className={cn("flex items-start gap-3 rounded-2xl p-4", styles)}>
      <Icon size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
      <p className="text-[13px] leading-5">{children}</p>
    </div>
  );
}

function Switch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-7 w-12 shrink-0 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--erander-white)]",
        checked
          ? "bg-[var(--erander-action)]"
          : "bg-[color-mix(in_srgb,var(--erander-text-subtle)_55%,var(--erander-white))]"
      )}
    >
      <span
        className={cn(
          "absolute left-[3px] top-[3px] flex h-[22px] w-[22px] items-center justify-center rounded-full bg-[var(--erander-knob)] shadow-[0_1px_3px_rgb(0_0_0/0.28)] transition-transform",
          checked && "translate-x-5"
        )}
      >
        {checked ? (
          <Check size={13} strokeWidth={3.5} className="text-[#0b6e52]" />
        ) : null}
      </span>
    </button>
  );
}

function ReadField({ icon: Icon, label, value, className = "" }) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-[var(--erander-surface-muted)] p-4",
        className
      )}
    >
      <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--erander-text-subtle)]">
        {Icon ? <Icon size={13} aria-hidden="true" /> : null}
        {label}
      </p>
      <p className="mt-1.5 break-words text-sm font-extrabold text-[var(--erander-text)]">
        {value || "—"}
      </p>
    </div>
  );
}

function EditButton({ onClick, label = "Edit" }) {
  return (
    <button type="button" onClick={onClick} className="btn-secondary">
      <Edit3 size={15} aria-hidden="true" />
      {label}
    </button>
  );
}

function HeroStat({ value, label }) {
  return (
    <div className="dash-hero-tile rounded-2xl px-4 py-3.5">
      <p className="text-2xl font-extrabold tabular-nums tracking-tight">
        {value}
      </p>
      <p className="dash-hero-subtle mt-0.5 text-xs font-semibold">{label}</p>
    </div>
  );
}

function WeekStrip({ availability }) {
  return (
    <div
      className="grid grid-cols-7 gap-1.5 sm:gap-2.5"
      role="img"
      aria-label="Weekly availability overview"
    >
      {DAYS.map((day, index) => {
        const slots = availability.filter(
          (slot) =>
            Number(slot.day_of_week) === index && slot.is_available !== false
        );
        const on = slots.length > 0;
        const minutes = slots.reduce((t, s) => t + slotMinutes(s), 0);

        return (
          <div
            key={day}
            className={cn(
              "rounded-2xl px-1 py-3 text-center transition",
              on
                ? "bg-[var(--erander-brand)] text-white"
                : "bg-[var(--erander-surface-muted)] text-[var(--erander-text-subtle)]"
            )}
          >
            <p className="text-xs font-extrabold">{day.slice(0, 3)}</p>
            <p
              className={cn(
                "mt-1 text-[10px] font-bold",
                on && "text-[var(--erander-action)]"
              )}
            >
              {on ? formatHours(minutes) : "Off"}
            </p>
          </div>
        );
      })}
    </div>
  );
}

function AddressFields({ value, onChange }) {
  function setField(field, nextValue) {
    onChange((current) => ({ ...current, [field]: nextValue }));
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className={labelClass}>Address label</label>
        <input
          className={inputClass}
          value={value.label}
          onChange={(event) => setField("label", event.target.value)}
          maxLength={60}
          required
          placeholder="Home, Office..."
        />
      </div>

      <div>
        <label className={labelClass}>Location type</label>
        <SelectInput
          className={inputClass}
          value={value.location_type}
          onChange={(event) => setField("location_type", event.target.value)}
        >
          <option value="residential">Residential</option>
          <option value="business">Business</option>
          <option value="public">Public place</option>
          <option value="other">Other</option>
        </SelectInput>
      </div>

      {[
        ["country", "Country"],
        ["state", "State"],
        ["city", "City / town"],
        ["street", "Street / road"],
        ["home_address", "House number and full address"],
        ["landmark", "Landmark (optional)"],
      ].map(([field, label]) => (
        <div
          key={field}
          className={
            field === "home_address" || field === "landmark"
              ? "sm:col-span-2"
              : ""
          }
        >
          <label className={labelClass}>{label}</label>
          <input
            className={inputClass}
            value={value[field]}
            onChange={(event) => setField(field, event.target.value)}
            required={field !== "landmark"}
            maxLength={field === "home_address" ? 300 : 200}
          />
        </div>
      ))}

      <div className="flex items-center justify-between gap-4 rounded-2xl bg-[var(--erander-surface-muted)] px-4 py-3.5 sm:col-span-2">
        <span className="text-sm font-bold text-[var(--erander-text)]">
          Make this my default address
        </span>
        <Switch
          checked={Boolean(value.make_default)}
          onChange={(next) => setField("make_default", next)}
          label="Make this my default address"
        />
      </div>
    </div>
  );
}

/* =========================================================
   MARKETPLACE MODAL PANELS
========================================================= */

function ServicesPanel({ categories, onToggle }) {
  return (
    <div>
      <p className="mb-4 text-sm leading-6 text-[var(--erander-text-muted)]">
        Pick the kinds of errands you want to be offered. You can change this
        any time.
      </p>

      <div className="flex flex-wrap gap-2.5">
        {CATEGORIES.map(([value, label]) => {
          const selected = categories.includes(value);

          return (
            <label key={value} className="cursor-pointer">
              <Checkbox
                bare
                checked={selected}
                onChange={() => onToggle(value)}
                className="peer sr-only"
              />
              <span className="inline-flex items-center gap-2 rounded-full bg-[var(--erander-surface-muted)] px-4 py-3 text-[13px] font-bold text-[var(--erander-text-muted)] transition hover:bg-[var(--erander-border-soft)] peer-checked:bg-[var(--erander-brand)] peer-checked:text-white peer-focus-visible:shadow-[var(--ring-action)]">
                {selected && (
                  <Check
                    size={14}
                    className="text-[var(--erander-action)]"
                    aria-hidden="true"
                  />
                )}
                {label}
              </span>
            </label>
          );
        })}
      </div>

      <p className="mt-5 text-xs leading-5 text-[var(--erander-text-muted)]">
        Only select services you are genuinely prepared and qualified to
        perform.
      </p>
    </div>
  );
}

function AreasPanel({
  areas,
  radius,
  onUpdate,
  onAdd,
  onRemove,
  onSetPrimary,
  onCapture,
}) {
  return (
    <div className="space-y-4">
      <Note>
        Service areas are marketplace locations, not your private home address.
        Customers use them to find eranders near them.
      </Note>

      {areas.map((area, index) => (
        <div
          key={index}
          className="rounded-3xl bg-[var(--erander-surface-muted)] p-4 sm:p-5"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-white text-[var(--erander-success-dark)]">
                <MapPin size={17} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="truncate text-sm font-extrabold text-[var(--erander-text)]">
                  {area.label || area.city || `Service area ${index + 1}`}
                </h3>
                {area.is_primary && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--erander-success-dark)]">
                    <Star size={11} aria-hidden="true" />
                    Primary
                  </span>
                )}
              </div>
            </div>

            {areas.length > 1 && (
              <button
                type="button"
                onClick={() => onRemove(index)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-white text-[var(--erander-danger-text)] transition hover:brightness-95"
                aria-label="Remove service area"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ["label", "Area label", "e.g. Port Harcourt"],
              ["country", "Country", "Nigeria"],
              ["state", "State / region", "e.g. Rivers"],
              ["city", "City", "e.g. Port Harcourt"],
              ["neighbourhood", "Neighbourhood (optional)", "e.g. GRA"],
            ].map(([field, label, placeholder]) => (
              <label key={field} className={tileLabelClass}>
                {label}
                <input
                  value={area[field] || ""}
                  onChange={(event) => onUpdate(index, field, event.target.value)}
                  placeholder={placeholder}
                  required={["country", "state", "city"].includes(field)}
                  className={`${inputOnTile} mt-1.5`}
                />
              </label>
            ))}

            <label className={tileLabelClass}>
              Maximum travel radius (km)
              <input
                type="number"
                min="1"
                max="500"
                value={area.radius_km ?? radius}
                onChange={(event) =>
                  onUpdate(index, "radius_km", Number(event.target.value))
                }
                className={`${inputOnTile} mt-1.5`}
              />
            </label>

            <details className="group rounded-2xl bg-surface-white px-4 py-3 sm:col-span-2">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-xs font-bold text-[var(--erander-text-muted)]">
                <span>Map coordinates (optional)</span>
                <ChevronRight
                  size={15}
                  className="transition-transform group-open:rotate-90"
                  aria-hidden="true"
                />
              </summary>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {[
                  ["latitude", "Latitude"],
                  ["longitude", "Longitude"],
                ].map(([field, label]) => (
                  <label key={field} className={tileLabelClass}>
                    {label}
                    <input
                      type="number"
                      step="any"
                      value={area[field] ?? ""}
                      onChange={(event) =>
                        onUpdate(
                          index,
                          field,
                          event.target.value === ""
                            ? null
                            : Number(event.target.value)
                        )
                      }
                      className={`${inputClass} mt-1.5`}
                    />
                  </label>
                ))}

                <button
                  type="button"
                  onClick={() => onCapture(index)}
                  className="btn-secondary sm:col-span-2"
                >
                  <LocateFixed size={14} aria-hidden="true" />
                  Use my current location
                </button>
              </div>
            </details>

            <div className="sm:col-span-2">
              <label className="inline-flex cursor-pointer items-center">
                <input
                  type="radio"
                  name="primary-service-area"
                  checked={Boolean(area.is_primary)}
                  onChange={() => onSetPrimary(index)}
                  className="peer sr-only"
                />
                <span className="inline-flex items-center gap-2 rounded-full bg-surface-white px-4 py-2.5 text-xs font-bold text-[var(--erander-text-muted)] transition peer-checked:bg-[var(--erander-brand)] peer-checked:text-white peer-focus-visible:shadow-[var(--ring-action)]">
                  <Star size={13} aria-hidden="true" />
                  {area.is_primary ? "Primary service area" : "Set as primary"}
                </span>
              </label>
            </div>
          </div>
        </div>
      ))}

      <button type="button" onClick={onAdd} className="btn-secondary w-full">
        <Plus size={15} aria-hidden="true" />
        Add another area
      </button>
    </div>
  );
}

function HoursPanel({
  availability,
  timezone,
  radius,
  onTimezone,
  onRadius,
  onUpdateSlot,
  onAddSlot,
  onRemoveSlot,
}) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          <span className="mb-1.5 flex items-center gap-2">
            <Globe2 size={14} aria-hidden="true" />
            Your local time zone
          </span>
          <SelectInput
            value={timezone}
            onChange={(event) => onTimezone(event.target.value)}
            className={inputClass}
          >
            {getIanaTimezones(timezone).map((zone) => (
              <option key={zone} value={zone}>
                {zone}
              </option>
            ))}
          </SelectInput>
          <span className="mt-1.5 block text-xs font-normal leading-5 text-[var(--erander-text-muted)]">
            The time zone where you follow these working hours.
          </span>
        </label>

        <label className={labelClass}>
          <span className="mb-1.5 flex items-center gap-2">
            <MapPin size={14} aria-hidden="true" />
            Default service radius (km)
          </span>
          <input
            type="number"
            min="1"
            max="500"
            value={radius}
            onChange={(event) => onRadius(event.target.value)}
            className={inputClass}
          />
          <span className="mt-1.5 block text-xs font-normal leading-5 text-[var(--erander-text-muted)]">
            Default travel radius for your service profile.
          </span>
        </label>
      </div>

      <div className="space-y-3">
        {availability.map((slot, index) => {
          const available = slot.is_available !== false;

          return (
            <div
              key={index}
              className="rounded-3xl bg-[var(--erander-surface-muted)] p-4"
            >
              <div className="grid items-end gap-3 sm:grid-cols-[1.2fr_1fr_1fr_auto]">
                <label className={tileLabelClass}>
                  Day
                  <SelectInput
                    value={slot.day_of_week}
                    onChange={(event) =>
                      onUpdateSlot(index, "day_of_week", Number(event.target.value))
                    }
                    className={`${inputOnTile} mt-1.5`}
                  >
                    {DAYS.map((day, dayIndex) => (
                      <option key={dayIndex} value={dayIndex}>
                        {day}
                      </option>
                    ))}
                  </SelectInput>
                </label>

                <label className={tileLabelClass}>
                  Start time
                  <input
                    type="time"
                    value={slot.start_time}
                    onChange={(event) =>
                      onUpdateSlot(index, "start_time", event.target.value)
                    }
                    className={`${inputOnTile} mt-1.5`}
                  />
                </label>

                <label className={tileLabelClass}>
                  End time
                  <input
                    type="time"
                    value={slot.end_time}
                    onChange={(event) =>
                      onUpdateSlot(index, "end_time", event.target.value)
                    }
                    className={`${inputOnTile} mt-1.5`}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => onRemoveSlot(index)}
                  disabled={availability.length === 1}
                  className="flex h-[46px] items-center justify-center rounded-2xl bg-surface-white px-4 text-[var(--erander-danger-text)] transition hover:brightness-95 disabled:opacity-40"
                  aria-label={`Remove working period ${index + 1}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>

              <div className="mt-3.5 flex items-center gap-3">
                <Switch
                  checked={available}
                  onChange={(next) => onUpdateSlot(index, "is_available", next)}
                  label={`Available during period ${index + 1}`}
                />
                <span className="text-sm font-bold text-[var(--erander-text)]">
                  {available ? "Available during this period" : "Unavailable"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onAddSlot}
        disabled={availability.length >= 21}
        className="btn-secondary w-full"
      >
        <Plus size={15} aria-hidden="true" />
        Add working hours
      </button>
    </div>
  );
}

/* =========================================================
   MAIN PAGE
========================================================= */

export default function EranderProfilePage() {
  const [profile, setProfile] = useState({
    first_name: "",
    last_name: "",
    other_names: "",
    display_name: "",
    phone: "",
    avatar_url: "",
  });

  const [account, setAccount] = useState({
    email: "",
    created_at: "",
    account_status: "active",
    user_roles: [],
  });

  const [addresses, setAddresses] = useState([]);

  const [loading, setLoading] = useState(true);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const avatarInputRef = useRef(null);

  const [tab, setTab] = useState("personal");

  /* profile modal */
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  /* roles modal */
  const [rolesModalOpen, setRolesModalOpen] = useState(false);
  const [rolesDraft, setRolesDraft] = useState([]);
  const [savingRoles, setSavingRoles] = useState(false);

  /* address modal */
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [addressForm, setAddressForm] = useState({ ...EMPTY_ADDRESS });
  const [savingAddress, setSavingAddress] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingAddressId, setDeletingAddressId] = useState(null);
  const [settingDefaultId, setSettingDefaultId] = useState(null);

  /* marketplace (committed values) */
  const [categories, setCategories] = useState([]);
  const [areas, setAreas] = useState([{ ...EMPTY_AREA, is_primary: true }]);
  const [availability, setAvailability] = useState(DEFAULT_AVAILABILITY);
  const [timezone, setTimezone] = useState(detectDeviceTimezone());
  const [radius, setRadius] = useState(25);
  const [timezoneConfirmed, setTimezoneConfirmed] = useState(false);

  /* marketplace modal (drafts) */
  const [marketOpen, setMarketOpen] = useState(false);
  const [marketTab, setMarketTab] = useState("services");
  const [dCategories, setDCategories] = useState([]);
  const [dAreas, setDAreas] = useState([]);
  const [dAvailability, setDAvailability] = useState([]);
  const [dTimezone, setDTimezone] = useState("UTC");
  const [dRadius, setDRadius] = useState(25);
  const [savingDiscovery, setSavingDiscovery] = useState(false);

  const [responseInfoOpen, setResponseInfoOpen] = useState(false);

  /* =========================================================
     LOAD PAGE
  ========================================================= */

  const loadPage = useCallback(async () => {
    setLoading(true);

    try {
      const [profileResult, addressResult, discoveryResult] =
        await Promise.all([
          getMyProfile(),
          getMyAddresses(),
          getMyEranderDiscoverySettings(),
        ]);

      const {
        data: profileData,
        user,
        profile: loadedProfile,
      } = getProfilePayload(profileResult);

      setProfile({
        first_name: asString(loadedProfile.first_name),
        last_name: asString(loadedProfile.last_name),
        other_names: asString(loadedProfile.other_names),
        display_name: asString(loadedProfile.display_name),
        phone: asString(loadedProfile.phone),
        avatar_url: asString(loadedProfile.avatar_url),
      });

      setAccount({
        email: asString(user.email ?? profileData.email),
        created_at: asString(loadedProfile.created_at ?? user.created_at),
        account_status: asString(loadedProfile.account_status, "active"),
        user_roles: Array.isArray(loadedProfile.user_roles)
          ? loadedProfile.user_roles
          : Array.isArray(user.user_roles)
            ? user.user_roles
            : [],
      });

      setAddresses(getAddressesPayload(addressResult));

      const discovery = unwrap(discoveryResult);

      const loadedCategories = Array.isArray(discovery.categories)
        ? discovery.categories
        : [];

      const loadedAreas =
        Array.isArray(discovery.service_areas) && discovery.service_areas.length
          ? discovery.service_areas.map((area) => ({
              ...EMPTY_AREA,
              ...area,
            }))
          : [{ ...EMPTY_AREA, is_primary: true }];

      const confirmed = discovery.profile?.timezone_confirmed === true;
      const savedTimezone = discovery.profile?.timezone;
      const loadedTimezone =
        confirmed && savedTimezone ? savedTimezone : detectDeviceTimezone();
      const loadedRadius = Number(discovery.profile?.service_radius_km || 25);

      const loadedAvailability =
        Array.isArray(discovery.availability) && discovery.availability.length
          ? discovery.availability.map((slot) => ({
              day_of_week: Number(slot.day_of_week),
              start_time: String(slot.start_time).slice(0, 5),
              end_time: String(slot.end_time).slice(0, 5),
              is_available: slot.is_available !== false,
            }))
          : DEFAULT_AVAILABILITY;

      setCategories(loadedCategories);
      setAreas(loadedAreas);
      setTimezone(loadedTimezone);
      setTimezoneConfirmed(confirmed);
      setRadius(loadedRadius);
      setAvailability(loadedAvailability);
    } catch (error) {
      toast.error(errorMessage(error, "Unable to load your erander profile."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPage();
  }, [loadPage]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [profile.avatar_url]);

  /* =========================================================
     AVATAR
  ========================================================= */

  async function handleAvatarFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (
      !/^image\/(jpeg|png|webp)$/.test(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      toast.error("Choose a JPEG, PNG or WEBP image up to 5 MB.");
      event.target.value = "";
      return;
    }

    setUploadingAvatar(true);

    try {
      const result = await uploadMyProfileImage(file);
      const data = unwrap(result);
      const url = data.avatar_url || data.data?.avatar_url;

      if (!url) {
        throw new Error("The server did not return your profile picture.");
      }

      setProfile((current) => ({ ...current, avatar_url: url }));
      toast.success("Profile picture updated.");
    } catch (error) {
      toast.error(errorMessage(error, "Unable to upload your profile picture."));
    } finally {
      setUploadingAvatar(false);
      event.target.value = "";
    }
  }

  /* =========================================================
     PERSONAL INFORMATION (modal)
  ========================================================= */

  function openProfileModal() {
    setProfileDraft({ ...profile });
    setProfileModalOpen(true);
  }

  function closeProfileModal() {
    if (savingProfile) return;
    setProfileModalOpen(false);
    setProfileDraft(null);
  }

  function changeProfileDraft(field, value) {
    setProfileDraft((current) => ({ ...current, [field]: value }));
  }

  async function handleProfileSubmit(event) {
    event.preventDefault();
    if (!profileDraft || savingProfile) return;

    if (!profileDraft.first_name.trim() || !profileDraft.last_name.trim()) {
      toast.error("First name and last name are required.");
      return;
    }

    setSavingProfile(true);

    try {
      const result = await updateMyProfile({
        first_name: profileDraft.first_name.trim(),
        last_name: profileDraft.last_name.trim(),
        other_names: profileDraft.other_names.trim(),
        display_name: profileDraft.display_name.trim(),
        phone: profileDraft.phone.trim(),
        avatar_url: profile.avatar_url.trim(),
        user_roles: account.user_roles.length
          ? account.user_roles
          : ["customer"],
      });

      const data = unwrap(result);
      const updated = data.profile ?? data;

      setProfile((current) => ({
        ...current,
        first_name: asString(updated.first_name, profileDraft.first_name.trim()),
        last_name: asString(updated.last_name, profileDraft.last_name.trim()),
        other_names: asString(updated.other_names, profileDraft.other_names.trim()),
        display_name: asString(updated.display_name, profileDraft.display_name.trim()),
        phone: asString(updated.phone, profileDraft.phone.trim()),
        avatar_url: asString(updated.avatar_url, current.avatar_url),
      }));

      setAccount((current) => ({
        ...current,
        user_roles: Array.isArray(updated.user_roles)
          ? updated.user_roles
          : current.user_roles,
      }));

      toast.success("Your personal profile has been updated.");
      setProfileModalOpen(false);
      setProfileDraft(null);
    } catch (error) {
      toast.error(errorMessage(error, "Unable to update your profile."));
    } finally {
      setSavingProfile(false);
    }
  }

  /* =========================================================
     ACCOUNT ROLES (modal)
  ========================================================= */

  function openRolesModal() {
    setRolesDraft(
      account.user_roles.length ? [...account.user_roles] : ["customer"]
    );
    setRolesModalOpen(true);
  }

  function toggleRoleDraft(role) {
    setRolesDraft((current) => {
      const next = current.includes(role)
        ? current.filter((item) => item !== role)
        : [...current, role];

      return next.length ? next : current;
    });
  }

  async function saveRoles() {
    if (!rolesDraft.length || savingRoles) return;

    setSavingRoles(true);

    try {
      const result = await updateMyProfile({ user_roles: rolesDraft });

      const data = unwrap(result);
      const updated = data.profile ?? data;

      setAccount((current) => ({
        ...current,
        user_roles: Array.isArray(updated.user_roles)
          ? updated.user_roles
          : rolesDraft,
      }));

      toast.success("Your account roles have been updated.");
      setRolesModalOpen(false);
    } catch (error) {
      toast.error(errorMessage(error, "Unable to update your account roles."));
    } finally {
      setSavingRoles(false);
    }
  }

  /* =========================================================
     ADDRESS MANAGEMENT
  ========================================================= */

  function openNewAddress() {
    setEditingAddressId(null);
    setAddressForm({ ...EMPTY_ADDRESS });
    setAddressModalOpen(true);
  }

  function openEditAddress(address) {
    if (!address?.id) {
      toast.error("This address cannot be edited because its ID is missing.");
      return;
    }

    setEditingAddressId(address.id);
    setAddressForm(toAddressForm(address));
    setAddressModalOpen(true);
  }

  function closeAddressModal() {
    if (savingAddress) return;
    setAddressModalOpen(false);
    setEditingAddressId(null);
    setAddressForm({ ...EMPTY_ADDRESS });
  }

  async function refreshAddresses() {
    try {
      const result = await getMyAddresses();
      setAddresses(getAddressesPayload(result));
    } catch {
      // The primary operation has already succeeded.
    }
  }

  async function handleAddressSubmit(event) {
    event.preventDefault();

    const requiredFields = [
      "label",
      "country",
      "state",
      "city",
      "street",
      "home_address",
    ];

    if (
      requiredFields.some((field) => !String(addressForm[field] ?? "").trim())
    ) {
      toast.error("Complete all required address fields.");
      return;
    }

    setSavingAddress(true);

    const payload = {
      label: addressForm.label.trim(),
      location_type: addressForm.location_type || "residential",
      country: addressForm.country.trim(),
      state: addressForm.state.trim(),
      city: addressForm.city.trim(),
      street: addressForm.street.trim(),
      home_address: addressForm.home_address.trim(),
      landmark: addressForm.landmark.trim(),
      make_default: Boolean(addressForm.make_default),
    };

    try {
      if (editingAddressId) {
        await updateMyAddress(editingAddressId, payload);
        toast.success("Address updated.");
      } else {
        await createMyAddress(payload);
        toast.success("Address saved.");
      }

      setAddressModalOpen(false);
      setEditingAddressId(null);
      setAddressForm({ ...EMPTY_ADDRESS });

      await refreshAddresses();
    } catch (error) {
      toast.error(errorMessage(error, "Unable to save this address."));
    } finally {
      setSavingAddress(false);
    }
  }

  async function handleSetDefault(addressId) {
    if (!addressId) return;

    setSettingDefaultId(addressId);

    try {
      await setMyDefaultAddress(addressId);

      setAddresses((current) =>
        current.map((address) => ({
          ...address,
          is_default: address.id === addressId,
          make_default: address.id === addressId,
        }))
      );

      toast.success("Default address updated.");
      await refreshAddresses();
    } catch (error) {
      toast.error(errorMessage(error, "Unable to set the default address."));
    } finally {
      setSettingDefaultId(null);
    }
  }

  async function handleDeleteAddress() {
    if (!deleteTarget?.id) return;

    const targetId = deleteTarget.id;
    setDeletingAddressId(targetId);

    try {
      await deleteMyAddress(targetId);

      setAddresses((current) =>
        current.filter((address) => address.id !== targetId)
      );

      setDeleteTarget(null);
      toast.success("Address deleted.");

      await refreshAddresses();
    } catch (error) {
      toast.error(errorMessage(error, "Unable to delete this address."));
    } finally {
      setDeletingAddressId(null);
    }
  }

  /* =========================================================
     MARKETPLACE CONFIGURATION (modal with drafts)
  ========================================================= */

  function openMarket(startTab = "services") {
    setDCategories([...categories]);
    setDAreas(areas.map((area) => ({ ...area })));
    setDAvailability(availability.map((slot) => ({ ...slot })));
    setDTimezone(timezone);
    setDRadius(radius);
    setMarketTab(startTab);
    setMarketOpen(true);
  }

  function closeMarket() {
    if (savingDiscovery) return;
    setMarketOpen(false);
  }

  function toggleCategory(category) {
    setDCategories((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category]
    );
  }

  function updateArea(index, key, value) {
    setDAreas((current) =>
      current.map((area, itemIndex) =>
        itemIndex === index ? { ...area, [key]: value } : area
      )
    );
  }

  function addArea() {
    setDAreas((current) => [...current, { ...EMPTY_AREA, is_primary: false }]);
  }

  function removeArea(index) {
    setDAreas((current) => {
      const updated = current.filter((_, itemIndex) => itemIndex !== index);

      if (updated.length && !updated.some((area) => area.is_primary)) {
        updated[0] = { ...updated[0], is_primary: true };
      }

      return updated;
    });
  }

  function setPrimaryArea(index) {
    setDAreas((current) =>
      current.map((area, itemIndex) => ({
        ...area,
        is_primary: itemIndex === index,
      }))
    );
  }

  function updateAvailabilitySlot(index, key, value) {
    setDAvailability((current) =>
      current.map((slot, slotIndex) =>
        slotIndex === index ? { ...slot, [key]: value } : slot
      )
    );
  }

  function addAvailabilitySlot() {
    if (dAvailability.length >= 21) {
      toast.error("You can add a maximum of 21 working periods.");
      return;
    }

    setDAvailability((current) => [
      ...current,
      {
        day_of_week: 1,
        start_time: "09:00",
        end_time: "17:00",
        is_available: true,
      },
    ]);
  }

  function removeAvailabilitySlot(index) {
    setDAvailability((current) =>
      current.filter((_, slotIndex) => slotIndex !== index)
    );
  }

  function captureAreaCoordinates(index) {
    if (!navigator.geolocation) {
      toast.error("Your browser does not support location access.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setDAreas((current) =>
          current.map((area, itemIndex) =>
            itemIndex === index
              ? {
                  ...area,
                  latitude: coords.latitude,
                  longitude: coords.longitude,
                }
              : area
          )
        );

        toast.success("Service-area coordinates added.");
      },
      () => {
        toast.error(
          "We couldn't retrieve your location. You can enter coordinates manually."
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000,
      }
    );
  }

  async function handleDiscoverySubmit(event) {
    event.preventDefault();

    if (savingDiscovery) return;

    const fail = (section, message) => {
      setMarketTab(section);
      toast.error(message);
    };

    if (!dCategories.length) {
      return fail("services", "Select at least one service category.");
    }

    if (!dAreas.length) {
      return fail("areas", "Add at least one service area.");
    }

    if (
      dAreas.some(
        (area) =>
          !String(area.country ?? "").trim() ||
          !String(area.state ?? "").trim() ||
          !String(area.city ?? "").trim()
      )
    ) {
      return fail(
        "areas",
        "Complete the country, state and city for every service area."
      );
    }

    if (dAreas.filter((area) => area.is_primary).length !== 1) {
      return fail("areas", "Select exactly one primary service area.");
    }

    if (!dAvailability.length) {
      return fail("hours", "Add at least one working-hours period.");
    }

    const invalidSlot = dAvailability.some(
      (slot) =>
        !Number.isInteger(Number(slot.day_of_week)) ||
        Number(slot.day_of_week) < 0 ||
        Number(slot.day_of_week) > 6 ||
        !slot.start_time ||
        !slot.end_time ||
        slot.start_time === slot.end_time
    );

    if (invalidSlot) {
      return fail(
        "hours",
        "Check each working-hours period. Start and end times must be different."
      );
    }

    if (
      !Number.isFinite(Number(dRadius)) ||
      Number(dRadius) < 1 ||
      Number(dRadius) > 500
    ) {
      return fail("hours", "Default service radius must be between 1 and 500 km.");
    }

    setSavingDiscovery(true);

    try {
      await updateMyEranderDiscoverySettings({
        categories: dCategories,
        service_areas: dAreas.map((area) => ({
          ...area,
          country: String(area.country).trim(),
          state: String(area.state).trim(),
          city: String(area.city).trim(),
          neighbourhood: String(area.neighbourhood ?? "").trim(),
          radius_km: Number(area.radius_km || dRadius),
          is_primary: Boolean(area.is_primary),
        })),
        availability: dAvailability,
        timezone: dTimezone,
        service_radius_km: Number(dRadius),
      });

      setCategories(dCategories);
      setAreas(dAreas);
      setAvailability(dAvailability);
      setTimezone(dTimezone);
      setRadius(Number(dRadius));
      setTimezoneConfirmed(true);
      setMarketOpen(false);

      toast.success("Your marketplace configuration has been updated.");
    } catch (error) {
      toast.error(errorMessage(error, "Unable to save your discovery settings."));
    } finally {
      setSavingDiscovery(false);
    }
  }

  /* =========================================================
     DERIVED DATA
  ========================================================= */

  const fullName = useMemo(() => getFullName(profile), [profile]);
  const displayName = profile.display_name.trim() || fullName;
  const primaryArea = areas.find((area) => area.is_primary && area.city);

  const selectedCategoryLabels = CATEGORIES.filter(([value]) =>
    categories.includes(value)
  ).map(([, label]) => label);

  const weeklyMinutes = useMemo(
    () =>
      availability.reduce(
        (total, slot) =>
          slot.is_available !== false ? total + slotMinutes(slot) : total,
        0
      ),
    [availability]
  );

  const configuredAreaList = areas.filter((area) => area.city);
  const configuredAreas = configuredAreaList.length;

  const scheduleByDay = useMemo(
    () =>
      DAYS.map((day, index) => ({
        day,
        slots: availability.filter(
          (slot) => Number(slot.day_of_week) === index
        ),
      })).filter((row) => row.slots.length > 0),
    [availability]
  );

  const setupSteps = [
    {
      id: "personal",
      label: "Personal details",
      done: Boolean(profile.first_name.trim() && profile.last_name.trim()),
      run: () => {
        setTab("personal");
        openProfileModal();
      },
    },
    {
      id: "services",
      label: "Choose your services",
      done: categories.length > 0,
      run: () => openMarket("services"),
    },
    {
      id: "areas",
      label: "Add a service area",
      done: configuredAreas > 0,
      run: () => openMarket("areas"),
    },
    {
      id: "hours",
      label: "Confirm hours and time zone",
      done: availability.length > 0 && timezoneConfirmed,
      run: () => openMarket("hours"),
    },
  ];

  const doneSteps = setupSteps.filter((step) => step.done).length;
  const nextStep = setupSteps.find((step) => !step.done);

  /* =========================================================
     LOADING STATE
  ========================================================= */

  if (loading) {
    return (
      <PersonalShell title="Erander Profile">
        <main className="mx-auto w-full max-w-[var(--container-erander)] px-3 py-5 sm:px-5 lg:px-6 lg:py-8">
          <div className="animate-pulse space-y-5">
            <div className="dash-hero h-64 rounded-[1.75rem]" />
            <div className="h-14 rounded-2xl bg-[var(--erander-surface-muted)]" />
            <div className="h-72 rounded-[1.75rem] bg-[var(--erander-surface-muted)]" />
            <div className="h-56 rounded-[1.75rem] bg-[var(--erander-surface-muted)]" />
          </div>
        </main>
      </PersonalShell>
    );
  }

  /* =========================================================
     PAGE
  ========================================================= */

  return (
    <PersonalShell title="Erander Profile">
      <main className="mx-auto w-full max-w-[var(--container-erander)] space-y-5 px-0 pb-14 sm:px-5 sm:pt-7 lg:px-6 lg:pt-8">
        {/* PROFILE HERO */}

        <header className="dash-hero relative isolate rounded-[1.75rem] px-5 py-6 sm:px-8 sm:py-8">
          <div
            aria-hidden="true"
            className="dash-hero-ring pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full"
          />
          <div
            aria-hidden="true"
            className="dash-hero-ring pointer-events-none absolute -right-5 -top-12 h-60 w-60 rounded-full"
          />
          <div
            aria-hidden="true"
            className="dash-hero-glow pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full blur-3xl"
          />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-4 sm:gap-5">
              <div className="relative shrink-0">
                <div className="h-24 w-24 rounded-full border-2 border-[var(--hero-ghost-border)] p-1 sm:h-28 sm:w-28">
                  <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[var(--erander-action-soft)] text-2xl font-extrabold text-[var(--erander-brand-text)] sm:text-3xl">
                    {profile.avatar_url && !avatarFailed ? (
                      <img
                        src={profile.avatar_url}
                        alt="Your profile"
                        className="h-full w-full object-cover"
                        onError={() => setAvatarFailed(true)}
                      />
                    ) : (
                      getInitials(fullName)
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="Change profile image"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  className="absolute bottom-0 right-0 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--erander-action)] text-[#062b21] shadow-[var(--shadow-erander-pop)] transition hover:bg-[var(--erander-action-hover)] active:scale-95 disabled:opacity-60"
                >
                  {uploadingAvatar ? (
                    <span className="text-[10px] font-bold">…</span>
                  ) : (
                    <Camera size={16} aria-hidden="true" />
                  )}
                </button>

                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleAvatarFileChange}
                />
              </div>

              <div className="min-w-0">
                <h1 className="truncate text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {displayName || "Your name"}
                </h1>

                <p className="dash-hero-muted mt-1 flex items-center gap-1.5 text-sm">
                  <Mail size={14} className="shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {account.email || "No email available"}
                  </span>
                </p>

                {primaryArea ? (
                  <p className="dash-hero-muted mt-0.5 flex items-center gap-1.5 text-sm">
                    <MapPin size={14} className="shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {[primaryArea.city, primaryArea.state]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  </p>
                ) : null}

                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="dash-hero-tile inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold capitalize">
                    <ShieldCheck size={13} aria-hidden="true" />
                    {account.account_status || "Active"}
                  </span>

                  <span className="dash-hero-tile inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold capitalize">
                    <UserRound size={13} aria-hidden="true" />
                    {formatRoles(account.user_roles)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 lg:flex-col lg:items-stretch">
              <button
                type="button"
                onClick={openProfileModal}
                className={heroPrimaryBtn}
              >
                <Edit3 size={16} aria-hidden="true" />
                Edit profile
              </button>
              <button
                type="button"
                onClick={() => openMarket("services")}
                className={heroGhostBtn}
              >
                <BriefcaseBusiness size={16} aria-hidden="true" />
                Marketplace settings
              </button>
            </div>
          </div>

          <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <HeroStat value={categories.length} label="Services offered" />
            <HeroStat value={configuredAreas} label="Service areas" />
            <HeroStat value={formatHours(weeklyMinutes)} label="Hours per week" />
            <HeroStat value={addresses.length} label="Saved addresses" />
          </div>
        </header>

        {/* SETUP PROGRESS */}

        {nextStep ? (
          <SectionCard className="mx-3 sm:mx-0">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-[var(--erander-text)]">
                  Finish setting up your profile
                </h2>
                <p className="mt-0.5 text-xs text-[var(--erander-text-muted)]">
                  {doneSteps} of {setupSteps.length} steps done. Next:{" "}
                  {nextStep.label.toLowerCase()}.
                </p>
              </div>

              <button
                type="button"
                onClick={nextStep.run}
                className="btn-green"
              >
                Continue setup
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>

            <div
              className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--erander-surface-muted)]"
              role="progressbar"
              aria-label="Profile setup progress"
              aria-valuemin={0}
              aria-valuemax={setupSteps.length}
              aria-valuenow={doneSteps}
            >
              <div
                className="h-full rounded-full bg-[var(--erander-action)] transition-[width] duration-300"
                style={{ width: `${(doneSteps / setupSteps.length) * 100}%` }}
              />
            </div>

            <ul className="mt-4 flex flex-wrap gap-2">
              {setupSteps.map((step) => (
                <li key={step.id}>
                  <button
                    type="button"
                    onClick={step.run}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition hover:brightness-95",
                      step.done
                        ? "bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]"
                        : "bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]"
                    )}
                  >
                    {step.done ? (
                      <CheckCircle2 size={13} aria-hidden="true" />
                    ) : (
                      <Circle size={13} aria-hidden="true" />
                    )}
                    {step.label}
                  </button>
                </li>
              ))}
            </ul>
          </SectionCard>
        ) : null}

        {/* TABS */}

        <div
          role="tablist"
          aria-label="Profile sections"
          className="mx-3 grid grid-cols-3 gap-1 rounded-2xl bg-[var(--erander-surface-muted)] p-1 sm:mx-0"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;

            return (
              <button
                key={id}
                id={`tab-${id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`panel-${id}`}
                onClick={() => setTab(id)}
                className={cn(
                  "inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)]",
                  active
                    ? "bg-[var(--erander-brand)] text-white shadow-sm"
                    : "text-[var(--erander-text-muted)] hover:text-[var(--erander-text)]"
                )}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>

        {/* PERSONAL TAB */}

        {tab === "personal" ? (
          <div
            role="tabpanel"
            id="panel-personal"
            aria-labelledby="tab-personal"
            className="mx-3 space-y-5 sm:mx-0"
          >
            <SectionCard>
              <SectionHeader
                icon={UserRound}
                title="Personal information"
                description="The details attached to your account."
                action={<EditButton onClick={openProfileModal} />}
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <ReadField label="First name" value={profile.first_name} />
                <ReadField label="Last name" value={profile.last_name} />
                <ReadField label="Other names" value={profile.other_names} />
                <ReadField label="Display name" value={profile.display_name} />
                <ReadField icon={Phone} label="Phone number" value={profile.phone} />
                <ReadField icon={Mail} label="Email address" value={account.email} />
              </div>
            </SectionCard>

            <SectionCard>
              <SectionHeader
                icon={MapPin}
                title="Saved addresses"
                description="Private. Never shown as your working locations."
                action={
                  <button
                    type="button"
                    onClick={openNewAddress}
                    className="btn-primary"
                  >
                    <Plus size={16} aria-hidden="true" />
                    Add address
                  </button>
                }
              />

              {addresses.length === 0 ? (
                <div className="flex flex-col items-center rounded-3xl bg-[var(--erander-surface-muted)] px-5 py-10 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-white text-[var(--erander-success-dark)]">
                    <MapPin size={24} aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-base font-extrabold text-[var(--erander-text)]">
                    No saved addresses
                  </h3>
                  <p className="mt-1 max-w-xs text-sm text-[var(--erander-text-muted)]">
                    Add your home, office or another regular address.
                  </p>
                  <button
                    type="button"
                    className="btn-secondary mt-5"
                    onClick={openNewAddress}
                  >
                    <Plus size={16} aria-hidden="true" />
                    Add your first address
                  </button>
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {addresses.map((address) => {
                    const isDefault = addressIsDefault(address);

                    return (
                      <article
                        key={address.id}
                        className={cn(
                          "flex flex-col rounded-3xl p-4 sm:p-5",
                          isDefault
                            ? "bg-[var(--erander-action-soft)]"
                            : "bg-[var(--erander-surface-muted)]"
                        )}
                      >
                        <div className="flex items-start gap-3.5">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface-white text-[var(--erander-success-dark)]">
                            {address.location_type === "business" ? (
                              <Building2 size={19} aria-hidden="true" />
                            ) : address.location_type === "residential" ? (
                              <Home size={19} aria-hidden="true" />
                            ) : (
                              <MapPin size={19} aria-hidden="true" />
                            )}
                          </span>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-extrabold text-[var(--erander-text)]">
                                {address.label || "Saved address"}
                              </h3>

                              {isDefault && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--erander-brand)] px-2.5 py-1 text-[11px] font-bold text-white">
                                  <Star size={10} aria-hidden="true" />
                                  Default
                                </span>
                              )}
                            </div>

                            <p className="mt-1 break-words text-sm leading-6 text-[var(--erander-text-muted)]">
                              {getAddressText(address)}
                            </p>

                            {address.landmark && (
                              <p className="mt-1 text-xs text-[var(--erander-text-subtle)]">
                                Landmark: {address.landmark}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2">
                          {!isDefault && (
                            <button
                              type="button"
                              disabled={settingDefaultId === address.id}
                              onClick={() => handleSetDefault(address.id)}
                              className={`${pillAction} text-[var(--erander-success-dark)]`}
                            >
                              <Star size={13} aria-hidden="true" />
                              {settingDefaultId === address.id
                                ? "Updating..."
                                : "Make default"}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => openEditAddress(address)}
                            className={`${pillAction} text-[var(--erander-text)]`}
                          >
                            <Edit3 size={13} aria-hidden="true" />
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(address)}
                            className={`${pillAction} text-[var(--erander-danger-text)]`}
                          >
                            <Trash2 size={13} aria-hidden="true" />
                            Delete
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </SectionCard>
          </div>
        ) : null}

        {/* MARKETPLACE TAB */}

        {tab === "marketplace" ? (
          <div
            role="tabpanel"
            id="panel-marketplace"
            aria-labelledby="tab-marketplace"
            className="mx-3 space-y-5 sm:mx-0"
          >
            <SectionCard>
              <SectionHeader
                icon={BriefcaseBusiness}
                title="Services you provide"
                description="The errand categories you're ready to accept."
                action={
                  <EditButton onClick={() => openMarket("services")} />
                }
              />

              {selectedCategoryLabels.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {selectedCategoryLabels.map((label) => (
                    <span
                      key={label}
                      className="rounded-full bg-[var(--erander-action-soft)] px-3 py-1.5 text-xs font-bold text-[var(--erander-success-dark)]"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[var(--erander-text-muted)]">
                  No services selected yet.
                </p>
              )}
            </SectionCard>

            <SectionCard>
              <SectionHeader
                icon={Globe2}
                title="Where you work"
                description="Locations customers use to find you. Not your home address."
                action={<EditButton onClick={() => openMarket("areas")} />}
              />

              {configuredAreas > 0 ? (
                <ul className="grid gap-3 md:grid-cols-2">
                  {configuredAreaList.map((area, index) => (
                    <li
                      key={index}
                      className="flex items-start gap-3 rounded-2xl bg-[var(--erander-surface-muted)] p-4"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-white text-[var(--erander-success-dark)]">
                        <MapPin size={17} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-[var(--erander-text)]">
                          <span className="truncate">
                            {area.label || area.city}
                          </span>
                          {area.is_primary ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--erander-brand)] px-2 py-0.5 text-[10px] font-bold text-white">
                              <Star size={9} aria-hidden="true" />
                              Primary
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 break-words text-xs leading-5 text-[var(--erander-text-muted)]">
                          {formatAreaPlace(area)}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-[var(--erander-text-subtle)]">
                          Up to {area.radius_km ?? radius} km
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-[var(--erander-text-muted)]">
                  No service areas added yet.
                </p>
              )}
            </SectionCard>

            <SectionCard>
              <SectionHeader
                icon={CalendarDays}
                title="Working hours"
                description="When customers can reach you and expect replies."
                action={<EditButton onClick={() => openMarket("hours")} />}
              />

              <WeekStrip availability={availability} />

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <ReadField icon={Globe2} label="Time zone" value={timezone} />
                <ReadField
                  icon={MapPin}
                  label="Default service radius"
                  value={`${radius} km`}
                />
              </div>

              {scheduleByDay.length > 0 ? (
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {scheduleByDay.map((row) => (
                    <li
                      key={row.day}
                      className="flex items-start justify-between gap-3 rounded-2xl bg-[var(--erander-surface-muted)] px-4 py-3 text-sm"
                    >
                      <span className="font-bold text-[var(--erander-text)]">
                        {row.day}
                      </span>
                      <span className="text-right tabular-nums text-[var(--erander-text-muted)]">
                        {row.slots.map((slot, index) => (
                          <span
                            key={index}
                            className={cn(
                              "block",
                              slot.is_available === false &&
                                "text-[var(--erander-text-subtle)] line-through"
                            )}
                          >
                            {slot.start_time} – {slot.end_time}
                            {slot.is_available === false ? " (off)" : ""}
                          </span>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}

              {!timezoneConfirmed ? (
                <div className="mt-4">
                  <Note tone="warning" icon={AlertCircle}>
                    <strong>Time zone confirmation required.</strong> Confirm
                    your time zone and save your marketplace settings. Your
                    availability isn't used for discovery or response-reliability
                    calculations until confirmed.
                  </Note>
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => setResponseInfoOpen(true)}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--erander-info-soft)] px-4 py-2.5 text-xs font-bold text-[var(--erander-info-text)] transition hover:brightness-95"
              >
                <Clock3 size={14} aria-hidden="true" />
                How response time works
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </SectionCard>
          </div>
        ) : null}

        {/* ACCOUNT TAB */}

        {tab === "account" ? (
          <div
            role="tabpanel"
            id="panel-account"
            aria-labelledby="tab-account"
            className="mx-3 space-y-5 sm:mx-0"
          >
            <SectionCard>
              <SectionHeader
                icon={ShieldCheck}
                title="Account information"
                description="General details about your erander account."
              />

              <div className="grid gap-3 sm:grid-cols-3">
                <ReadField
                  label="Account status"
                  value={
                    <span className="capitalize">
                      {account.account_status || "Active"}
                    </span>
                  }
                />
                <ReadField
                  label="Member since"
                  value={formatDate(account.created_at)}
                />
                <ReadField
                  label="Email address"
                  value={account.email}
                />
              </div>
            </SectionCard>

            <SectionCard>
              <SectionHeader
                icon={UserRound}
                title="Account roles"
                description="Use Erander as a customer, an erander, or both."
                action={<EditButton onClick={openRolesModal} label="Manage roles" />}
              />

              <div className="grid gap-3 sm:grid-cols-2">
                {ROLE_OPTIONS.map((role) => {
                  const active = account.user_roles.includes(role.id);

                  return (
                    <div
                      key={role.id}
                      className={cn(
                        "flex items-start gap-3 rounded-2xl p-4",
                        active
                          ? "bg-[var(--erander-action-soft)]"
                          : "bg-[var(--erander-surface-muted)]"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                          active
                            ? "bg-[var(--erander-action)] text-[#062b21]"
                            : "bg-surface-white text-[var(--erander-text-subtle)]"
                        )}
                      >
                        {active ? (
                          <Check size={14} strokeWidth={3} aria-hidden="true" />
                        ) : (
                          <Circle size={12} aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-[var(--erander-text)]">
                          {role.label}
                          <span className="ml-2 text-[11px] font-bold text-[var(--erander-text-subtle)]">
                            {active ? "Enabled" : "Not enabled"}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs leading-5 text-[var(--erander-text-muted)]">
                          {role.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </SectionCard>
          </div>
        ) : null}
      </main>

      {/* EDIT PERSONAL INFORMATION */}

      <Modal
        isOpen={profileModalOpen}
        onClose={closeProfileModal}
        closeOnOverlayClick={!savingProfile}
        closeOnEscape={!savingProfile}
        icon={UserRound}
        title="Edit personal information"
        description="Update the details attached to your account."
        size="md"
        position="center"
        footer={
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              className="btn-secondary"
              onClick={closeProfileModal}
              disabled={savingProfile}
            >
              <X size={16} aria-hidden="true" />
              Cancel
            </button>
            <button
              type="submit"
              form="profile-form"
              disabled={savingProfile}
              className="btn-primary"
            >
              <Check size={16} aria-hidden="true" />
              {savingProfile ? "Saving..." : "Save changes"}
            </button>
          </div>
        }
      >
        {profileDraft ? (
          <form
            id="profile-form"
            onSubmit={handleProfileSubmit}
            className="grid gap-4 pb-1 sm:grid-cols-2"
          >
            {PROFILE_FIELDS.map(([field, label, required]) => (
              <div key={field}>
                <label className={labelClass} htmlFor={`profile-${field}`}>
                  {label}
                  {required && (
                    <span className="ml-0.5 text-[var(--erander-danger)]">*</span>
                  )}
                </label>

                <input
                  id={`profile-${field}`}
                  name={field}
                  className={inputClass}
                  type={field === "phone" ? "tel" : "text"}
                  value={profileDraft[field]}
                  onChange={(event) =>
                    changeProfileDraft(field, event.target.value)
                  }
                  maxLength={150}
                  required={required}
                  autoComplete={
                    field === "first_name"
                      ? "given-name"
                      : field === "last_name"
                        ? "family-name"
                        : field === "phone"
                          ? "tel"
                          : undefined
                  }
                  placeholder={field === "phone" ? "+234..." : ""}
                />
              </div>
            ))}

            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="profile-email">
                Email address
              </label>
              <input
                id="profile-email"
                type="email"
                className={inputClass}
                value={account.email}
                readOnly
              />
              <p className="mt-1.5 text-xs text-[var(--erander-text-muted)]">
                Email changes are handled through your account security flow.
              </p>
            </div>
          </form>
        ) : null}
      </Modal>

      {/* MANAGE ROLES */}

      <Modal
        isOpen={rolesModalOpen}
        onClose={() => !savingRoles && setRolesModalOpen(false)}
        closeOnOverlayClick={!savingRoles}
        closeOnEscape={!savingRoles}
        icon={UserRound}
        title="Account roles"
        description="Choose one role or both."
        size="sm"
        position="center"
        footer={
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setRolesModalOpen(false)}
              disabled={savingRoles}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={saveRoles}
              disabled={savingRoles || !rolesDraft.length}
            >
              <Check size={16} aria-hidden="true" />
              {savingRoles ? "Saving..." : "Save roles"}
            </button>
          </div>
        }
      >
        <div className="space-y-3 pb-1">
          {ROLE_OPTIONS.map((role) => {
            const active = rolesDraft.includes(role.id);

            return (
              <button
                key={role.id}
                type="button"
                role="checkbox"
                aria-checked={active}
                onClick={() => toggleRoleDraft(role.id)}
                className={cn(
                  "flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)]",
                  active
                    ? "border-[color-mix(in_srgb,var(--erander-action)_50%,var(--erander-border))] bg-[var(--erander-action-soft)]"
                    : "border-[var(--erander-border)] bg-surface-white hover:bg-[var(--erander-surface-muted)]"
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                    active
                      ? "bg-[var(--erander-action)] text-[#062b21]"
                      : "bg-[var(--erander-surface-muted)] text-[var(--erander-text-subtle)]"
                  )}
                >
                  {active ? (
                    <Check size={14} strokeWidth={3} aria-hidden="true" />
                  ) : (
                    <Circle size={12} aria-hidden="true" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-extrabold text-[var(--erander-text)]">
                    {role.label}
                  </span>
                  <span className="mt-0.5 block text-xs leading-5 text-[var(--erander-text-muted)]">
                    {role.description}
                  </span>
                </span>
              </button>
            );
          })}

          <p className="text-xs text-[var(--erander-text-muted)]">
            You need at least one role.
          </p>
        </div>
      </Modal>

      {/* MARKETPLACE SETTINGS */}

      <Modal
        isOpen={marketOpen}
        onClose={closeMarket}
        dismissible={!savingDiscovery}
        loading={savingDiscovery}
        closeOnOverlayClick={!savingDiscovery}
        closeOnEscape={!savingDiscovery}
        icon={BriefcaseBusiness}
        title="Marketplace settings"
        description="Your services, where you work and when you're available."
        size="lg"
        position="center"
        footer={
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              className="btn-secondary"
              onClick={closeMarket}
              disabled={savingDiscovery}
            >
              <X size={16} aria-hidden="true" />
              Cancel
            </button>
            <button
              type="submit"
              form="market-form"
              disabled={savingDiscovery}
              className="btn-green"
            >
              <Save size={17} aria-hidden="true" />
              {savingDiscovery ? "Saving..." : "Save marketplace settings"}
            </button>
          </div>
        }
      >
        <form id="market-form" onSubmit={handleDiscoverySubmit} className="space-y-5 pb-1">
          <div
            role="tablist"
            aria-label="Marketplace settings sections"
            className="grid grid-cols-3 gap-1 rounded-2xl bg-[var(--erander-surface-muted)] p-1"
          >
            {MARKET_TABS.map(({ id, label, icon: Icon }) => {
              const active = marketTab === id;
              const count =
                id === "services"
                  ? dCategories.length
                  : id === "areas"
                    ? dAreas.length
                    : dAvailability.length;

              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMarketTab(id)}
                  className={cn(
                    "inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[13px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)]",
                    active
                      ? "bg-[var(--erander-brand)] text-white shadow-sm"
                      : "text-[var(--erander-text-muted)] hover:text-[var(--erander-text)]"
                  )}
                >
                  <Icon size={15} aria-hidden="true" />
                  {label}
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-[10px] font-extrabold tabular-nums",
                      active
                        ? "bg-white/20"
                        : "bg-[var(--erander-border-soft)]"
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {marketTab === "services" ? (
            <ServicesPanel categories={dCategories} onToggle={toggleCategory} />
          ) : null}

          {marketTab === "areas" ? (
            <AreasPanel
              areas={dAreas}
              radius={dRadius}
              onUpdate={updateArea}
              onAdd={addArea}
              onRemove={removeArea}
              onSetPrimary={setPrimaryArea}
              onCapture={captureAreaCoordinates}
            />
          ) : null}

          {marketTab === "hours" ? (
            <HoursPanel
              availability={dAvailability}
              timezone={dTimezone}
              radius={dRadius}
              onTimezone={setDTimezone}
              onRadius={setDRadius}
              onUpdateSlot={updateAvailabilitySlot}
              onAddSlot={addAvailabilitySlot}
              onRemoveSlot={removeAvailabilitySlot}
            />
          ) : null}
        </form>
      </Modal>

      {/* RESPONSE EXPECTATIONS */}

      <Modal
        isOpen={responseInfoOpen}
        onClose={() => setResponseInfoOpen(false)}
        icon={Clock3}
        title="How response time works"
        size="sm"
        position="center"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setResponseInfoOpen(false)}
            >
              Close
            </button>
          </div>
        }
      >
        <div className="space-y-4 pb-1 text-sm leading-6 text-[var(--erander-text-muted)]">
          <p>
            When a customer starts a chat during your declared working hours,
            you have{" "}
            <strong className="text-[var(--erander-text)]">
              30 minutes of active availability
            </strong>{" "}
            to respond.
          </p>
          <p>
            Time outside your schedule doesn't count. The clock resumes during
            your next working period, and chats started outside your declared
            hours don't affect response reliability.
          </p>
          <p className="text-xs leading-5">
            Repeated eligible missed responses may gradually reduce your
            visibility in customer discovery and can result in a temporary
            discovery pause. This private reliability measure is separate from
            customer ratings and is never shown as a public score.
          </p>
        </div>
      </Modal>

      {/* ADD / EDIT ADDRESS */}

      <Modal
        isOpen={addressModalOpen}
        onClose={closeAddressModal}
        closeOnOverlayClick={!savingAddress}
        closeOnEscape={!savingAddress}
        icon={MapPin}
        title={editingAddressId ? "Edit address" : "Add saved address"}
        size="md"
        position="center"
        footer={
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              className="btn-secondary"
              onClick={closeAddressModal}
              disabled={savingAddress}
            >
              <X size={16} aria-hidden="true" />
              Cancel
            </button>

            <button
              type="submit"
              form="address-form"
              className="btn-primary"
              disabled={savingAddress}
            >
              <Check size={16} aria-hidden="true" />
              {savingAddress ? "Saving..." : "Save address"}
            </button>
          </div>
        }
      >
        <form id="address-form" onSubmit={handleAddressSubmit} className="pb-1">
          <AddressFields value={addressForm} onChange={setAddressForm} />
        </form>
      </Modal>

      {/* DELETE ADDRESS */}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteAddress}
        loading={Boolean(deletingAddressId)}
        tone="danger"
        title="Delete saved address?"
        confirmLabel="Delete address"
      >
        Delete <strong>{deleteTarget?.label || "this address"}</strong>? This
        cannot be undone. Existing errands keep their saved location snapshot.
      </ConfirmDialog>
    </PersonalShell>
  );
}
