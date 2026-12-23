import { useEffect, useId, useMemo, useState } from "react";
import Checkbox from "@/components/Checkbox";
import { ChevronRight, Clock3, Compass, Crosshair, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";

import Modal from "@/components/Modal";
import Select from "@/components/Select";
import {
  getMyEranderDiscoverySettings,
  updateMyEranderDiscoverySettings,
} from "@/services/errands/eranderDiscoveryApi";

/* -------------------------------------------------------------------------- */
/*                                  CONSTANTS                                 */
/* -------------------------------------------------------------------------- */

const CATEGORY_OPTIONS = [
  { value: "shopping", label: "Shopping & groceries" },
  { value: "delivery", label: "Pickup & delivery" },
  { value: "confidential", label: "Confidential errands" },
  { value: "pickup", label: "Pickup" },
  { value: "home_help", label: "Home & everyday tasks" },
  { value: "personal_assistance", label: "Personal assistance" },
  { value: "business_support", label: "Business services" },
  { value: "other", label: "Other errands" },
];

const DAY_OPTIONS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
].map((label, value) => ({ value, label }));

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

const MAX_SLOTS = 21;

const inputClass =
  "h-11 w-full rounded-xl border border-[var(--erander-border)] bg-surface-white px-3.5 text-sm font-semibold text-[var(--erander-text)] outline-none transition-colors placeholder:font-medium placeholder:text-[var(--erander-text-subtle)] hover:border-[var(--erander-border-strong)] focus:border-[var(--erander-action)] focus:shadow-[var(--ring-action)]";

/* -------------------------------------------------------------------------- */
/*                                   HELPERS                                  */
/* -------------------------------------------------------------------------- */

const unwrap = (value) => value?.data ?? value ?? {};

function detectDeviceTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function getIanaTimezones(current) {
  let zones = [];
  try {
    zones =
      typeof Intl.supportedValuesOf === "function"
        ? Intl.supportedValuesOf("timeZone")
        : [];
  } catch {
    zones = [];
  }
  return [...new Set(["UTC", ...zones, current].filter(Boolean))].sort((a, b) =>
    a.localeCompare(b)
  );
}

function toCoordinate(value) {
  if (value === "" || value === null || value === undefined) return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

/* -------------------------------------------------------------------------- */
/*                                SMALL PIECES                                */
/* -------------------------------------------------------------------------- */

function Section({ title, description, action, children }) {
  return (
    <section className="py-5 first:pt-1">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[15px] font-extrabold tracking-tight text-[var(--erander-text)]">
            {title}
          </h3>
          {description && (
            <p className="mt-1 max-w-xl text-[13px] leading-5 text-[var(--erander-text-muted)]">
              {description}
            </p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Field({ label, hint, className = "", children }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-1.5 block text-xs font-extrabold text-[var(--erander-text)]">
        {label}
      </span>
      {children}
      {hint && (
        <span className="mt-1.5 block text-[11px] font-medium leading-4 text-[var(--erander-text-muted)]">
          {hint}
        </span>
      )}
    </label>
  );
}

function AddButton({ onClick, disabled, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--erander-border)] bg-surface-white px-3.5 text-xs font-bold text-[var(--erander-text-muted)] transition hover:bg-[var(--erander-surface-muted)] hover:text-[var(--erander-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] disabled:cursor-not-allowed disabled:opacity-40"
    >
      <Plus size={14} aria-hidden="true" />
      {children}
    </button>
  );
}

function IconDeleteButton({ onClick, disabled, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--erander-border)] text-[var(--erander-danger-text)] transition hover:bg-[var(--erander-danger-soft)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] disabled:cursor-not-allowed disabled:opacity-40"
    >
      <Trash2 size={16} aria-hidden="true" />
    </button>
  );
}

function LoadingBody() {
  return (
    <div className="space-y-4 py-4" aria-hidden="true">
      {[0, 1, 2].map((item) => (
        <div key={item} className="h-28 animate-pulse rounded-2xl bg-[var(--erander-surface-muted)]" />
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    MODAL                                   */
/* -------------------------------------------------------------------------- */

export default function EranderDiscoveryModal({ isOpen, onClose, onSaved }) {
  const formId = useId();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState([]);
  const [areas, setAreas] = useState([{ ...EMPTY_AREA, is_primary: true }]);
  const [availability, setAvailability] = useState(DEFAULT_AVAILABILITY);
  const [timezone, setTimezone] = useState(detectDeviceTimezone());
  const [radius, setRadius] = useState(25);
  const [timezoneConfirmed, setTimezoneConfirmed] = useState(false);

  const timezoneOptions = useMemo(() => getIanaTimezones(timezone), [timezone]);

  /* Load fresh settings every time the modal opens. */
  useEffect(() => {
    if (!isOpen) return undefined;

    let active = true;
    setLoading(true);

    getMyEranderDiscoverySettings()
      .then((response) => {
        if (!active) return;
        const data = unwrap(response);

        setCategories(data.categories || []);
        setAreas(
          data.service_areas?.length
            ? data.service_areas.map((area) => ({ ...area }))
            : [{ ...EMPTY_AREA, is_primary: true }]
        );
        setTimezone(
          data.profile?.timezone_confirmed && data.profile?.timezone
            ? data.profile.timezone
            : detectDeviceTimezone()
        );
        setTimezoneConfirmed(data.profile?.timezone_confirmed === true);
        setRadius(Number(data.profile?.service_radius_km || 25));

        if (data.availability?.length) {
          setAvailability(
            data.availability.map((slot) => ({
              day_of_week: Number(slot.day_of_week),
              start_time: String(slot.start_time).slice(0, 5),
              end_time: String(slot.end_time).slice(0, 5),
              is_available: slot.is_available !== false,
            }))
          );
        }
      })
      .catch((error) =>
        toast.error(error?.message || "Unable to load discovery settings.")
      )
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  /* ------------------------------- Updaters -------------------------------- */

  const updateArea = (index, key, value) =>
    setAreas((current) =>
      current.map((area, i) => (i === index ? { ...area, [key]: value } : area))
    );

  const setPrimaryArea = (index) =>
    setAreas((current) =>
      current.map((area, i) => ({ ...area, is_primary: i === index }))
    );

  const removeArea = (index) =>
    setAreas((current) => {
      const next = current.filter((_, i) => i !== index);
      if (next.length && !next.some((area) => area.is_primary)) {
        next[0] = { ...next[0], is_primary: true };
      }
      return next;
    });

  const updateSlot = (index, key, value) =>
    setAvailability((current) =>
      current.map((slot, i) => (i === index ? { ...slot, [key]: value } : slot))
    );

  const addSlot = () =>
    setAvailability((current) => [
      ...current,
      { day_of_week: 1, start_time: "09:00", end_time: "17:00", is_available: true },
    ]);

  const removeSlot = (index) =>
    setAvailability((current) => current.filter((_, i) => i !== index));

  function captureCoordinates(index) {
    if (!navigator.geolocation) {
      toast.error("Your browser does not support location access.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setAreas((current) =>
          current.map((area, i) =>
            i === index
              ? { ...area, latitude: coords.latitude, longitude: coords.longitude }
              : area
          )
        );
        toast.success("Service-area coordinates added.");
      },
      () =>
        toast.error(
          "We couldn't retrieve your location. You can enter the coordinates manually."
        ),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    );
  }

  /* --------------------------------- Save ---------------------------------- */

  async function save(event) {
    event.preventDefault();

    if (!categories.length) return toast.error("Select at least one service category.");
    if (
      !areas.length ||
      areas.some((a) => !a.country?.trim() || !a.state?.trim() || !a.city?.trim())
    )
      return toast.error("Complete the country, state and city for every service area.");
    if (!availability.length) return toast.error("Add at least one working-hours period.");
    if (
      availability.some(
        (slot) =>
          !Number.isInteger(Number(slot.day_of_week)) ||
          !slot.start_time ||
          !slot.end_time ||
          slot.start_time === slot.end_time
      )
    )
      return toast.error(
        "Check each working-hours period. Start and end times must be different."
      );

    const hasPrimary = areas.some((area) => area.is_primary);
    const service_areas = areas.map((area, index) => {
      const next = {
        ...area,
        is_primary: hasPrimary ? Boolean(area.is_primary) : index === 0,
        radius_km: Number(area.radius_km) || Number(radius) || 25,
      };
      const latitude = toCoordinate(area.latitude);
      const longitude = toCoordinate(area.longitude);
      if (latitude === undefined || longitude === undefined) {
        delete next.latitude;
        delete next.longitude;
      } else {
        next.latitude = latitude;
        next.longitude = longitude;
      }
      return next;
    });

    setSaving(true);
    try {
      await updateMyEranderDiscoverySettings({
        categories,
        service_areas,
        availability,
        timezone,
        service_radius_km: Number(radius),
      });
      setTimezoneConfirmed(true);
      toast.success("Your discovery profile has been updated.");
      onSaved?.();
      onClose?.();
    } catch (error) {
      toast.error(error?.message || "Unable to save discovery settings.");
    } finally {
      setSaving(false);
    }
  }

  /* --------------------------------- Footer -------------------------------- */

  const footer = (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
      <button
        type="button"
        onClick={onClose}
        disabled={saving}
        className="inline-flex h-12 items-center justify-center rounded-xl border border-[var(--erander-border)] bg-surface-white px-5 text-sm font-extrabold text-[var(--erander-text-muted)] transition hover:bg-[var(--erander-surface-muted)] hover:text-[var(--erander-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] disabled:opacity-50"
      >
        Cancel
      </button>
      <button
        type="submit"
        form={formId}
        disabled={saving || loading}
        className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[var(--erander-action)] px-6 text-sm font-extrabold text-[#062b21] shadow-sm transition hover:bg-[#2fe0aa] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)] focus-visible:ring-offset-2 disabled:opacity-50"
      >
        <Save size={16} aria-hidden="true" />
        {saving ? "Saving…" : "Save discovery profile"}
      </button>
    </div>
  );

  /* --------------------------------- Render -------------------------------- */

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      icon={Compass}
      tone="success"
      subtitle="Marketplace profile"
      title="Service areas & availability"
      //description="Customers use these details to find eranders who can do the right errand, in the right place, at the right time."
      size="md"
						height="full"
      position="center"
      sizeStorageKey="erander-discovery-modal-size"
      loading={loading || saving}
      dismissible={!saving}
						footer={footer}
    >
      {loading ? (
        <LoadingBody />
      ) : (
        <form
          id={formId}
          onSubmit={save}
          className="divide-y divide-[var(--erander-border-soft)]"
          noValidate
        >
          {/* SERVICES */}
          <Section
            title="Services you provide"
            description="Choose every category you are prepared to accept."
          >
            <Select
              multiple
              searchable={false}
              value={categories}
              onChange={setCategories}
              options={CATEGORY_OPTIONS}
              placeholder="Select categories"
              label="Service categories"
              maxDisplayed={3}
              closeOnSelect={false}
            />
          </Section>

          {/* AREAS */}
          <Section
            title="Where you work"
            description="Add the cities and areas you are willing to serve. This is not your private home address."
            action={
              <AddButton
                onClick={() =>
                  setAreas((current) => [...current, { ...EMPTY_AREA }])
                }
              >
                Add area
              </AddButton>
            }
          >
            <div className="space-y-4">
              {areas.map((area, index) => {
                const isPrimary = Boolean(area.is_primary) || (index === 0 && !areas.some((a) => a.is_primary));
                return (
                  <div
                    key={index}
                    className="rounded-2xl border border-[var(--erander-border)] bg-[color-mix(in_srgb,var(--erander-surface-muted)_40%,transparent)] p-4"
                  >
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <p className="text-sm font-extrabold text-[var(--erander-text)]">
                        Service area {index + 1}
                        {isPrimary && (
                          <span className="ml-2 rounded-full bg-[var(--erander-action-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--erander-success-dark)]">
                            Primary
                          </span>
                        )}
                      </p>
                      {areas.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeArea(index)}
                          aria-label={`Remove service area ${index + 1}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--erander-danger-text)] transition hover:bg-[var(--erander-danger-soft)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)]"
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Country">
                        <input
                          value={area.country || ""}
                          onChange={(e) => updateArea(index, "country", e.target.value)}
                          className={inputClass}
                          autoComplete="country-name"
                        />
                      </Field>
                      <Field label="State / region">
                        <input
                          value={area.state || ""}
                          onChange={(e) => updateArea(index, "state", e.target.value)}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="City">
                        <input
                          value={area.city || ""}
                          onChange={(e) => updateArea(index, "city", e.target.value)}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Neighbourhood (optional)">
                        <input
                          value={area.neighbourhood || ""}
                          onChange={(e) =>
                            updateArea(index, "neighbourhood", e.target.value)
                          }
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Maximum travel radius (km)" className="sm:col-span-2">
                        <input
                          type="number"
                          min="1"
                          max="500"
                          value={area.radius_km || radius}
                          onChange={(e) =>
                            updateArea(index, "radius_km", Number(e.target.value))
                          }
                          className={inputClass}
                        />
                      </Field>
                      <details className="group rounded-xl border border-[var(--erander-border)] bg-surface-white px-3.5 py-3 sm:col-span-2">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-xs font-bold text-[var(--erander-text-muted)]">
                          <span>Map coordinates (optional)</span>
                          <ChevronRight
                            size={15}
                            className="transition-transform group-open:rotate-90"
                            aria-hidden="true"
                          />
                        </summary>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          <Field label="Latitude">
                            <input
                              type="number"
                              step="any"
                              value={area.latitude ?? ""}
                              onChange={(e) => updateArea(index, "latitude", e.target.value)}
                              className={inputClass}
                            />
                          </Field>
                          <Field label="Longitude">
                            <input
                              type="number"
                              step="any"
                              value={area.longitude ?? ""}
                              onChange={(e) => updateArea(index, "longitude", e.target.value)}
                              className={inputClass}
                            />
                          </Field>
                        </div>
                      </details>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[var(--erander-text)]">
                        <Checkbox
                          
                          checked={isPrimary}
                          onChange={() => setPrimaryArea(index)}
                        />
                        Primary service area
                      </label>
                      <button
                        type="button"
                        onClick={() => captureCoordinates(index)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--erander-border)] bg-surface-white px-3.5 text-xs font-bold text-[var(--erander-text-muted)] transition hover:bg-[var(--erander-surface-muted)] hover:text-[var(--erander-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-action)]"
                      >
                        <Crosshair size={14} aria-hidden="true" />
                        Use my current location
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Section>

          {/* HOURS */}
          <Section
            title="Your working hours"
            description="Set when customers can expect a response. Add several periods per day; overnight shifts are supported."
            action={
              <AddButton onClick={addSlot} disabled={availability.length >= MAX_SLOTS}>
                Add hours
              </AddButton>
            }
          >
            <div className="grid gap-4 sm:grid-cols-[1.6fr_1fr]">
              <Select
                label="Your local time zone"
                value={timezone}
                onChange={(next) => {
                  setTimezone(next);
                  setTimezoneConfirmed(false);
                }}
                options={timezoneOptions}
                searchPlaceholder="Search time zones"
                clearable={false}
                hint="The IANA time zone where you follow these hours. Independent of your country, your customers and the server."
              />
              <Field label="Default service radius (km)">
                <input
                  type="number"
                  min="1"
                  max="500"
                  value={radius}
                  onChange={(e) => setRadius(e.target.value)}
                  className={`${inputClass} min-h-[48px]`}
                />
              </Field>
            </div>

            {!timezoneConfirmed && (
              <div
                role="status"
                className="mt-4 flex gap-3 rounded-xl border border-[var(--erander-warning-border)] bg-[var(--erander-warning-soft)] p-3.5 text-xs leading-5 text-[var(--erander-warning-text)]"
              >
                <Clock3 size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <p>
                  Confirm the time zone above and save. Your availability isn't used
                  for discovery or response-reliability until you do.
                </p>
              </div>
            )}

            <div className="mt-4 space-y-3">
              {availability.map((slot, index) => (
                <div
                  key={index}
                  className="grid grid-cols-2 items-end gap-3 rounded-2xl border border-[var(--erander-border)] bg-[color-mix(in_srgb,var(--erander-surface-muted)_40%,transparent)] p-3 sm:grid-cols-[1.4fr_1fr_1fr_auto]"
                >
                  <div className="col-span-2 sm:col-span-1">
                    <Select
                      label="Day"
                      value={slot.day_of_week}
                      onChange={(next) => updateSlot(index, "day_of_week", Number(next))}
                      options={DAY_OPTIONS}
                      searchable={false}
                      clearable={false}
                    />
                  </div>
                  <Field label="Start">
                    <input
                      type="time"
                      value={slot.start_time}
                      onChange={(e) => updateSlot(index, "start_time", e.target.value)}
                      className={`${inputClass} min-h-[48px]`}
                    />
                  </Field>
                  <Field label="End">
                    <input
                      type="time"
                      value={slot.end_time}
                      onChange={(e) => updateSlot(index, "end_time", e.target.value)}
                      className={`${inputClass} min-h-[48px]`}
                    />
                  </Field>
                  <div className="col-span-2 sm:col-span-1">
                    <IconDeleteButton
                      onClick={() => removeSlot(index)}
                      disabled={availability.length === 1}
                      label={`Remove working-hours period ${index + 1}`}
                    />
                  </div>
                </div>
              ))}
            </div>

            <details className="group mt-5 rounded-2xl border border-[var(--erander-action-ring)] bg-[color-mix(in_srgb,var(--erander-success-soft)_70%,transparent)] p-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-extrabold text-[var(--erander-success-dark)]">
                <span className="inline-flex items-center gap-2">
                  <Clock3 size={16} aria-hidden="true" />
                  Response expectations
                </span>
                <ChevronRight
                  size={16}
                  className="transition-transform group-open:rotate-90"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-3 text-[13px] leading-6 text-[var(--erander-success-dark)]">
                When a customer starts a chat during your declared hours, you have{" "}
                <strong>30 minutes of active availability</strong> to respond. Time
                outside your schedule doesn't count, and the clock resumes in your next
                working period. Chats started outside your hours don't affect response
                reliability.
              </p>
              <p className="mt-2 text-xs leading-5 text-[var(--erander-success-dark)]">
                Repeated missed responses can gradually reduce your visibility and may
                cause a temporary discovery pause. This private measure is separate from
                customer ratings and is never shown as a public score.
              </p>
            </details>
          </Section>
								
        </form>
      )}
    </Modal>
  );
}
