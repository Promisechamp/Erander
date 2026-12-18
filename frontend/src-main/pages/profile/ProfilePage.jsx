
import { SelectInput } from "@/components/ui";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import Checkbox from "@/components/Checkbox";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertCircle,
  Building2,
  Check,
  Clock3,
  Edit3,
  Home,
  MapPin,
  Plus,
  Save,
  ShieldCheck,
  Star,
  Trash2,
  UserRound,
  BriefcaseBusiness,
  X,
  Globe2,
  CalendarDays,
  Camera,
  LocateFixed,
  Info,
  Mail,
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
   DESIGN PRIMITIVES
========================================================= */

const CARD_SHADOW = "shadow-[var(--shadow-erander-card)]";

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

const NAV = [
  { id: "personal", label: "Personal", icon: UserRound },
  { id: "addresses", label: "Addresses", icon: MapPin },
  { id: "services", label: "Services", icon: BriefcaseBusiness },
  { id: "areas", label: "Service areas", icon: Globe2 },
  { id: "hours", label: "Working hours", icon: CalendarDays },
  { id: "account", label: "Account", icon: ShieldCheck },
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

function formatAreaText(area, fallbackRadius) {
  const place = [area.neighbourhood, area.city, area.state, area.country]
    .map((part) => asString(part).trim())
    .filter(Boolean)
    .join(", ");
  return `${place} · ${area.radius_km ?? fallbackRadius} km radius`;
}

/* =========================================================
   REUSABLE COMPONENTS
========================================================= */

function SectionCard({ id, children, className = "" }) {
  return (
    <section
      id={id}
      className={`rounded-[1.75rem] bg-surface-white p-5 sm:p-7 ${CARD_SHADOW} ${className}`}
    >
      {children}
    </section>
  );
}

function SectionHeader({ icon: Icon, title, description, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3.5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]">
          <Icon size={22} />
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
    <div className={`flex items-start gap-3 rounded-2xl p-4 ${styles}`}>
      <Icon size={17} className="mt-0.5 shrink-0" />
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
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
        checked
          ? "bg-[var(--erander-action)]"
          : "bg-[var(--erander-border-strong)]"
      }`}
    >
      <span
        className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-surface-white shadow transition-transform ${
          checked ? "translate-x-5" : ""
        }`}
      />
    </button>
  );
}

function StatTile({ value, label }) {
  return (
    <div className="rounded-2xl bg-[var(--erander-surface-muted)] px-4 py-3.5">
      <p className="text-2xl font-extrabold tabular-nums tracking-tight text-[var(--erander-text)]">
        {value}
      </p>
      <p className="mt-0.5 text-xs font-semibold text-[var(--erander-text-muted)]">
        {label}
      </p>
    </div>
  );
}

function ReadField({ label, value, className = "" }) {
  return (
    <div
      className={`rounded-2xl bg-[var(--erander-surface-muted)] p-4 ${className}`}
    >
      <p className="text-xs font-bold text-[var(--erander-text-subtle)]">
        {label}
      </p>
      <p className="mt-1.5 break-words font-extrabold text-[var(--erander-text)]">
        {value || "—"}
      </p>
    </div>
  );
}

function EditButton({ onClick, label = "Edit" }) {
  return (
    <button type="button" onClick={onClick} className="btn-secondary">
      <Edit3 size={15} />
      {label}
    </button>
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
            className={`rounded-2xl px-1 py-3 text-center transition ${
              on
                ? "bg-[var(--erander-brand)] text-content-inverse"
                : "bg-[var(--erander-surface-muted)] text-[var(--erander-text-subtle)]"
            }`}
          >
            <p className="text-xs font-extrabold">{day.slice(0, 3)}</p>
            <p
              className={`mt-1 text-[10px] font-bold ${
                on ? "text-[var(--erander-action)]" : ""
              }`}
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
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef(null);

  const [editingProfile, setEditingProfile] = useState(false);
  const [profileSnapshot, setProfileSnapshot] = useState(null);

  const [editingMarket, setEditingMarket] = useState(false);
  const [marketSnapshot, setMarketSnapshot] = useState(null);

  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [addressForm, setAddressForm] = useState({ ...EMPTY_ADDRESS });
  const [savingAddress, setSavingAddress] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingAddressId, setDeletingAddressId] = useState(null);
  const [settingDefaultId, setSettingDefaultId] = useState(null);

  const [categories, setCategories] = useState([]);
  const [areas, setAreas] = useState([{ ...EMPTY_AREA, is_primary: true }]);
  const [availability, setAvailability] = useState(DEFAULT_AVAILABILITY);
  const [timezone, setTimezone] = useState(detectDeviceTimezone());
  const [radius, setRadius] = useState(25);
  const [timezoneConfirmed, setTimezoneConfirmed] = useState(false);
  const [savingDiscovery, setSavingDiscovery] = useState(false);

  const [activeSection, setActiveSection] = useState("personal");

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

      if (!loadedCategories.length) {
        setMarketSnapshot({
          categories: loadedCategories,
          areas: loadedAreas,
          availability: loadedAvailability,
          timezone: loadedTimezone,
          radius: loadedRadius,
          timezoneConfirmed: confirmed,
        });
        setEditingMarket(true);
      }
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
    if (loading) return undefined;

    const elements = NAV.map((item) => document.getElementById(item.id)).filter(
      Boolean
    );

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [loading]);

  function scrollToSection(id) {
    setActiveSection(id);
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* =========================================================
     PROFILE MANAGEMENT
  ========================================================= */

  function changeProfile(field, value) {
    setProfile((current) => ({ ...current, [field]: value }));
  }

  function startEditProfile() {
    setProfileSnapshot(profile);
    setEditingProfile(true);
  }

  function cancelEditProfile() {
    if (savingProfile) return;
    if (profileSnapshot) setProfile(profileSnapshot);
    setEditingProfile(false);
  }

  function focusAvatarField() {
    if (!editingProfile) startEditProfile();
    scrollToSection("personal");
    setTimeout(
      () =>
        document
          .getElementById("profile-avatar_url")
          ?.focus({ preventScroll: true }),
      400
    );
  }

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

  function toggleProfileRole(role) {
    setAccount((current) => {
      const roles = current.user_roles || [];
      const next = roles.includes(role)
        ? roles.filter((item) => item !== role)
        : [...roles, role];

      if (!next.length) return current;
      return { ...current, user_roles: next };
    });
  }

  async function saveProfileRoles() {
    if (!account.user_roles.length || savingProfile) return;

    setSavingProfile(true);

    try {
      const result = await updateMyProfile({
        user_roles: account.user_roles,
      });

      const data = unwrap(result);
      const updated = data.profile ?? data;

      setAccount((current) => ({
        ...current,
        user_roles: Array.isArray(updated.user_roles)
          ? updated.user_roles
          : current.user_roles,
      }));

      toast.success("Your account roles have been updated.");
    } catch (error) {
      toast.error(errorMessage(error, "Unable to update your account roles."));
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleProfileSubmit(event) {
    event.preventDefault();

    if (!profile.first_name.trim() || !profile.last_name.trim()) {
      toast.error("First name and last name are required.");
      return;
    }

    setSavingProfile(true);

    try {
      const result = await updateMyProfile({
        first_name: profile.first_name.trim(),
        last_name: profile.last_name.trim(),
        other_names: profile.other_names.trim(),
        display_name: profile.display_name.trim(),
        phone: profile.phone.trim(),
        avatar_url: profile.avatar_url.trim(),
        user_roles: account.user_roles.length
          ? account.user_roles
          : ["customer"],
      });

      const data = unwrap(result);
      const updated = data.profile ?? data;

      setProfile((current) => ({
        ...current,
        first_name: asString(updated.first_name, current.first_name),
        last_name: asString(updated.last_name, current.last_name),
        other_names: asString(updated.other_names, current.other_names),
        display_name: asString(updated.display_name, current.display_name),
        phone: asString(updated.phone, current.phone),
        avatar_url: asString(updated.avatar_url, current.avatar_url),
      }));

      setAccount((current) => ({
        ...current,
        user_roles: Array.isArray(updated.user_roles)
          ? updated.user_roles
          : current.user_roles,
      }));

      toast.success("Your personal profile has been updated.");
      setEditingProfile(false);
      setProfileSnapshot(null);
    } catch (error) {
      toast.error(errorMessage(error, "Unable to update your profile."));
    } finally {
      setSavingProfile(false);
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
      requiredFields.some(
        (field) => !String(addressForm[field] ?? "").trim()
      )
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
     DISCOVERY CONFIGURATION
  ========================================================= */

  function startEditMarket() {
    setMarketSnapshot({
      categories,
      areas,
      availability,
      timezone,
      radius,
      timezoneConfirmed,
    });
    setEditingMarket(true);
  }

  function cancelEditMarket() {
    if (savingDiscovery) return;

    if (marketSnapshot) {
      setCategories(marketSnapshot.categories);
      setAreas(marketSnapshot.areas);
      setAvailability(marketSnapshot.availability);
      setTimezone(marketSnapshot.timezone);
      setRadius(marketSnapshot.radius);
      setTimezoneConfirmed(marketSnapshot.timezoneConfirmed);
    }

    setEditingMarket(false);
  }

  function toggleCategory(category) {
    setCategories((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category]
    );
  }

  function updateArea(index, key, value) {
    setAreas((current) =>
      current.map((area, itemIndex) =>
        itemIndex === index ? { ...area, [key]: value } : area
      )
    );
  }

  function addArea() {
    setAreas((current) => [...current, { ...EMPTY_AREA, is_primary: false }]);
  }

  function removeArea(index) {
    setAreas((current) => {
      const updated = current.filter((_, itemIndex) => itemIndex !== index);

      if (updated.length && !updated.some((area) => area.is_primary)) {
        updated[0] = { ...updated[0], is_primary: true };
      }

      return updated;
    });
  }

  function setPrimaryArea(index) {
    setAreas((current) =>
      current.map((area, itemIndex) => ({
        ...area,
        is_primary: itemIndex === index,
      }))
    );
  }

  function updateAvailabilitySlot(index, key, value) {
    setAvailability((current) =>
      current.map((slot, slotIndex) =>
        slotIndex === index ? { ...slot, [key]: value } : slot
      )
    );
  }

  function addAvailabilitySlot() {
    if (availability.length >= 21) {
      toast.error("You can add a maximum of 21 working periods.");
      return;
    }

    setAvailability((current) => [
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
    setAvailability((current) =>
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
        setAreas((current) =>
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

    if (!editingMarket) return;

    if (!categories.length) {
      toast.error("Select at least one service category.");
      return;
    }

    if (!areas.length) {
      toast.error("Add at least one service area.");
      return;
    }

    if (
      areas.some(
        (area) =>
          !String(area.country ?? "").trim() ||
          !String(area.state ?? "").trim() ||
          !String(area.city ?? "").trim()
      )
    ) {
      toast.error(
        "Complete the country, state and city for every service area."
      );
      return;
    }

    if (areas.filter((area) => area.is_primary).length !== 1) {
      toast.error("Select exactly one primary service area.");
      return;
    }

    if (!availability.length) {
      toast.error("Add at least one working-hours period.");
      return;
    }

    const invalidSlot = availability.some(
      (slot) =>
        !Number.isInteger(Number(slot.day_of_week)) ||
        Number(slot.day_of_week) < 0 ||
        Number(slot.day_of_week) > 6 ||
        !slot.start_time ||
        !slot.end_time ||
        slot.start_time === slot.end_time
    );

    if (invalidSlot) {
      toast.error(
        "Check each working-hours period. Start and end times must be different."
      );
      return;
    }

    if (
      !Number.isFinite(Number(radius)) ||
      Number(radius) < 1 ||
      Number(radius) > 500
    ) {
      toast.error("Default service radius must be between 1 and 500 km.");
      return;
    }

    setSavingDiscovery(true);

    try {
      await updateMyEranderDiscoverySettings({
        categories,
        service_areas: areas.map((area) => ({
          ...area,
          country: String(area.country).trim(),
          state: String(area.state).trim(),
          city: String(area.city).trim(),
          neighbourhood: String(area.neighbourhood ?? "").trim(),
          radius_km: Number(area.radius_km || radius),
          is_primary: Boolean(area.is_primary),
        })),
        availability,
        timezone,
        service_radius_km: Number(radius),
      });

      setTimezoneConfirmed(true);
      setEditingMarket(false);
      setMarketSnapshot(null);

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
  const primaryArea = areas.find((area) => area.is_primary);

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

  const configuredAreas = areas.filter((area) => area.city).length;

  /* =========================================================
     LOADING STATE
  ========================================================= */

  if (loading) {
    return (
      <PersonalShell title="Erander Profile">
        <main className="mx-auto w-full max-w-[var(--container-erander)] px-3 py-5 sm:px-5 lg:px-6 lg:py-8">
          <div className="animate-pulse space-y-5">
            <div className="h-80 rounded-[1.75rem] bg-[var(--erander-surface-muted)]" />
            <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
              <div className="hidden h-64 rounded-[1.75rem] bg-[var(--erander-surface-muted)] lg:block" />
              <div className="space-y-5">
                <div className="h-80 rounded-[1.75rem] bg-[var(--erander-surface-muted)]" />
                <div className="h-60 rounded-[1.75rem] bg-[var(--erander-surface-muted)]" />
              </div>
            </div>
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
      <main className="mx-auto w-full max-w-[var(--container-erander)] px-0 pb-14 sm:px-5 sm:pt-7 lg:px-6 lg:pt-8">
        {/* PROFILE HERO */}

        <section
          className={`overflow-hidden rounded-[1.75rem] bg-surface-white ${CARD_SHADOW}`}
        >
          <div className="relative h-36 overflow-hidden bg-[image:var(--erander-gradient-hero)] sm:h-44">
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background:
                  "radial-gradient(circle at 85% 0%, color-mix(in srgb, var(--erander-action) 35%, transparent), transparent 45%), radial-gradient(circle at 10% 110%, color-mix(in srgb, var(--erander-action) 18%, transparent), transparent 40%)",
              }}
            />
            <div
              aria-hidden="true"
              className="absolute -right-16 top-6 h-64 w-64 rounded-full"
              style={{
                background:
                  "color-mix(in srgb, var(--erander-text-inverse) 4%, transparent)",
              }}
            />
            <div
              aria-hidden="true"
              className="absolute right-24 top-20 h-28 w-28 rounded-full"
              style={{
                background:
                  "color-mix(in srgb, var(--erander-text-inverse) 5%, transparent)",
              }}
            />

            <div className="relative p-5 sm:p-7">
              <span
                className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-bold text-[color:color-mix(in_srgb,var(--erander-text-inverse)_85%,transparent)]"
                style={{
                  background:
                    "color-mix(in srgb, var(--erander-text-inverse) 10%, transparent)",
                }}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--erander-action)]" />
                Erander profile
              </span>
            </div>
          </div>

          <div className="px-5 pb-6 sm:px-8 sm:pb-8">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-5">
                <div className="relative -mt-14 shrink-0 sm:-mt-16">
                  <div className="h-28 w-28 rounded-full bg-surface-white p-1.5 shadow-[var(--shadow-erander-pop)] sm:h-32 sm:w-32">
                    <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[var(--erander-action-soft)] text-3xl font-extrabold text-[var(--erander-brand)]">
                      {profile.avatar_url ? (
                        <img
                          src={profile.avatar_url}
                          alt="Profile"
                          className="h-full w-full object-cover"
                          onError={(event) => {
                            event.currentTarget.style.display = "none";
                          }}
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
                    className="absolute bottom-1 right-1 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--erander-action)] text-[var(--erander-brand)] shadow-[var(--shadow-erander-pop)] transition hover:bg-[var(--erander-action-hover)] active:scale-95"
                  >
                    {uploadingAvatar ? (
                      <span className="text-[10px] font-bold">…</span>
                    ) : (
                      <Camera size={16} />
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

                <div className="min-w-0 pb-1">
                  <h1 className="truncate text-2xl font-extrabold tracking-tight text-[var(--erander-text)] sm:text-3xl">
                    {displayName || "Your name"}
                  </h1>

                  <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--erander-text-muted)]">
                    <Mail size={14} className="shrink-0" />
                    <span className="truncate">
                      {account.email || "No email available"}
                    </span>
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--erander-action-soft)] px-3 py-1.5 text-xs font-bold capitalize text-[var(--erander-success-dark)]">
                      <ShieldCheck size={13} />
                      {account.account_status || "Active"}
                    </span>

                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--erander-surface-muted)] px-3 py-1.5 text-xs font-bold capitalize text-[var(--erander-text-muted)]">
                      <UserRound size={13} />
                      {formatRoles(account.user_roles)}
                    </span>

                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--erander-brand)] px-3 py-1.5 text-xs font-bold text-content-inverse">
                      <BriefcaseBusiness size={13} />
                      Erander
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="mr-1 text-xs font-bold text-[var(--erander-text-muted)]">
                      Account roles
                    </span>

                    {[
                      { id: "customer", label: "Customer" },
                      { id: "erander", label: "Erander" },
                    ].map((role) => {
                      const active = account.user_roles.includes(role.id);

                      return (
                        <button
                          key={role.id}
                          type="button"
                          onClick={() => toggleProfileRole(role.id)}
                          className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                            active
                              ? "bg-[var(--erander-action)] text-content-inverse"
                              : "bg-[var(--erander-surface-muted)] text-[var(--erander-text-muted)]"
                          }`}
                        >
                          {active ? "✓ " : "+ "}
                          {role.label}
                        </button>
                      );
                    })}

                    <span className="basis-full text-[11px] text-[var(--erander-text-muted)]">
                      Choose one role or both. Save to apply the change.
                    </span>

                    <button
                      type="button"
                      onClick={saveProfileRoles}
                      disabled={savingProfile || !account.user_roles.length}
                      className="mt-1 rounded-full bg-[var(--erander-brand)] px-3 py-2 text-[11px] font-extrabold text-content-inverse disabled:opacity-50"
                    >
                      {savingProfile ? "Saving…" : "Save roles"}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl bg-[var(--erander-surface-muted)] px-4 py-3.5 lg:min-w-60">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-white text-[var(--erander-success-dark)]">
                  <MapPin size={18} />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-[var(--erander-text-subtle)]">
                    Primary service area
                  </p>
                  <p className="truncate text-sm font-extrabold text-[var(--erander-text)]">
                    {primaryArea?.city || "Not configured"}
                  </p>
                  <p className="truncate text-xs text-[var(--erander-text-muted)]">
                    {primaryArea?.state || "Add a service area"}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile value={categories.length} label="Services offered" />
              <StatTile value={configuredAreas} label="Service areas" />
              <StatTile
                value={formatHours(weeklyMinutes)}
                label="Hours per week"
              />
              <StatTile value={addresses.length} label="Saved addresses" />
            </div>

            {selectedCategoryLabels.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {selectedCategoryLabels.map((label) => (
                  <span
                    key={label}
                    className="rounded-full bg-[var(--erander-action-soft)] px-3 py-1.5 text-xs font-bold text-[var(--erander-success-dark)]"
                  >
                    {label}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* NAVIGATION AND CONTENT */}

        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-6">
          <nav
            aria-label="Profile sections"
            className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:-mx-5 sm:px-5 lg:sticky lg:top-24 lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:rounded-[1.75rem] lg:bg-surface-white lg:p-3 lg:shadow-[var(--shadow-erander-card)]"
          >
            {NAV.map(({ id, label, icon: Icon }) => {
              const active = activeSection === id;

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => scrollToSection(id)}
                  aria-current={active ? "true" : undefined}
                  className={`inline-flex shrink-0 items-center gap-2.5 rounded-full px-4 py-2.5 text-[13px] font-bold transition lg:w-full lg:rounded-2xl lg:py-3 ${
                    active
                      ? "bg-[var(--erander-brand)] text-content-inverse"
                      : "bg-surface-white text-[var(--erander-text-muted)] shadow-sm hover:bg-[var(--erander-surface-muted)] lg:bg-transparent lg:shadow-none"
                  }`}
                >
                  <Icon size={16} />
                  {label}
                </button>
              );
            })}
          </nav>

          <div className="min-w-0 space-y-5">
            {/* PERSONAL INFORMATION */}

            <SectionCard id="personal">
              <SectionHeader
                icon={UserRound}
                title="Personal information"
                description="The details attached to your account."
                action={
                  !editingProfile && <EditButton onClick={startEditProfile} />
                }
              />

              {!editingProfile ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <ReadField label="First name" value={profile.first_name} />
                  <ReadField label="Last name" value={profile.last_name} />
                  <ReadField label="Other names" value={profile.other_names} />
                  <ReadField
                    label="Display name"
                    value={profile.display_name}
                  />
                  <ReadField label="Phone number" value={profile.phone} />
                  <ReadField label="Email address" value={account.email} />
                </div>
              ) : (
                <form onSubmit={handleProfileSubmit} className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    {[
                      ["first_name", "First name", true],
                      ["last_name", "Last name", true],
                      ["other_names", "Other names", false],
                      ["display_name", "Display name", false],
                      ["phone", "Phone number", false],
                    ].map(([field, label, required]) => (
                      <div key={field}>
                        <label
                          className={labelClass}
                          htmlFor={`profile-${field}`}
                        >
                          {label}
                          {required && (
                            <span className="ml-0.5 text-[var(--erander-danger)]">
                              *
                            </span>
                          )}
                        </label>

                        <input
                          id={`profile-${field}`}
                          name={field}
                          className={inputClass}
                          type={field === "phone" ? "tel" : "text"}
                          value={profile[field]}
                          onChange={(event) =>
                            changeProfile(field, event.target.value)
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
                        Email changes are handled through your account security
                        flow.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={cancelEditProfile}
                      disabled={savingProfile}
                    >
                      <X size={16} />
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="btn-primary"
                    >
                      <Check size={16} />
                      {savingProfile
                        ? "Saving..."
                        : "Save personal information"}
                    </button>
                  </div>
                </form>
              )}
            </SectionCard>

            {/* SAVED ADDRESSES */}

            <SectionCard id="addresses">
              <SectionHeader
                icon={MapPin}
                title="Saved addresses"
                description="Your personal addresses for errands and account use."
                action={
                  <button
                    type="button"
                    onClick={openNewAddress}
                    className="btn-primary"
                  >
                    <Plus size={16} />
                    Add address
                  </button>
                }
              />

              <div className="mb-5">
                <Note>
                  These are your private saved addresses. They are separate from
                  your public service areas and are never shown to customers as
                  your working locations.
                </Note>
              </div>

              {addresses.length === 0 ? (
                <div className="flex flex-col items-center rounded-3xl bg-[var(--erander-surface-muted)] px-5 py-12 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-white text-[var(--erander-success-dark)]">
                    <MapPin size={24} />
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
                    <Plus size={16} />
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
                        className={`flex flex-col rounded-3xl p-4 sm:p-5 ${
                          isDefault
                            ? "bg-[var(--erander-action-soft)]"
                            : "bg-[var(--erander-surface-muted)]"
                        }`}
                      >
                        <div className="flex items-start gap-3.5">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface-white text-[var(--erander-success-dark)]">
                            {address.location_type === "business" ? (
                              <Building2 size={19} />
                            ) : address.location_type === "residential" ? (
                              <Home size={19} />
                            ) : (
                              <MapPin size={19} />
                            )}
                          </span>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-extrabold text-[var(--erander-text)]">
                                {address.label || "Saved address"}
                              </h3>

                              {isDefault && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--erander-brand)] px-2.5 py-1 text-[11px] font-bold text-content-inverse">
                                  <Star size={10} />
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
                              <Star size={13} />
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
                            <Edit3 size={13} />
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(address)}
                            className={`${pillAction} text-[var(--erander-danger-text)]`}
                          >
                            <Trash2 size={13} />
                            Delete
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </SectionCard>

            {/* MARKETPLACE CONFIGURATION */}

            <form onSubmit={handleDiscoverySubmit} className="space-y-5">
              {/* SERVICES */}

              <SectionCard id="services">
                <SectionHeader
                  icon={BriefcaseBusiness}
                  title="Services you provide"
                  description="Choose the errand categories you're ready to accept."
                  action={
                    editingMarket ? (
                      <span className="rounded-full bg-[var(--erander-surface-muted)] px-3 py-1.5 text-xs font-bold tabular-nums text-[var(--erander-text-muted)]">
                        {categories.length} selected
                      </span>
                    ) : (
                      <EditButton
                        onClick={startEditMarket}
                        label="Edit marketplace"
                      />
                    )
                  }
                />

                {editingMarket ? (
                  <>
                    <div className="flex flex-wrap gap-2.5">
                      {CATEGORIES.map(([value, label]) => {
                        const selected = categories.includes(value);

                        return (
                          <label key={value} className="cursor-pointer">
                            <Checkbox bare
                              
                              checked={selected}
                              onChange={() => toggleCategory(value)}
                              className="peer sr-only"
                            />
                            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--erander-surface-muted)] px-4 py-3 text-[13px] font-bold text-[var(--erander-text-muted)] transition hover:bg-[var(--erander-border-soft)] peer-checked:bg-[var(--erander-brand)] peer-checked:text-content-inverse peer-focus-visible:shadow-[var(--ring-action)]">
                              {selected && (
                                <Check
                                  size={14}
                                  className="text-[var(--erander-action)]"
                                />
                              )}
                              {label}
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    <p className="mt-5 text-xs leading-5 text-[var(--erander-text-muted)]">
                      Only select services you are genuinely prepared and
                      qualified to perform.
                    </p>
                  </>
                ) : selectedCategoryLabels.length > 0 ? (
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

              {/* SERVICE AREAS */}

              <SectionCard id="areas">
                <SectionHeader
                  icon={Globe2}
                  title="Where you work"
                  description="The locations you're willing to serve."
                  action={
                    editingMarket && (
                      <button
                        type="button"
                        onClick={addArea}
                        className="btn-secondary"
                      >
                        <Plus size={15} />
                        Add area
                      </button>
                    )
                  }
                />

                <div className="mb-5">
                  <Note>
                    Service areas are marketplace locations, not your private
                    residential address. Customers use them to discover
                    available eranders.
                  </Note>
                </div>

                {!editingMarket ? (
                  configuredAreas > 0 ? (
                    <div className="grid gap-3 md:grid-cols-2">
                      {areas
                        .filter((area) => area.city)
                        .map((area, index) => (
                          <ReadField
                            key={index}
                            label={
                              area.is_primary
                                ? `Primary area${area.label ? ` · ${area.label}` : ""}`
                                : area.label || "Service area"
                            }
                            value={formatAreaText(area, radius)}
                          />
                        ))}
                    </div>
                  ) : (
                    <p className="text-sm text-[var(--erander-text-muted)]">
                      No service areas added yet.
                    </p>
                  )
                ) : (
                  <div className="space-y-3">
                    {areas.map((area, index) => (
                      <div
                        key={index}
                        className="rounded-3xl bg-[var(--erander-surface-muted)] p-4 sm:p-5"
                      >
                        <div className="mb-4 flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-white text-[var(--erander-success-dark)]">
                              <MapPin size={17} />
                            </span>
                            <div className="min-w-0">
                              <h3 className="truncate text-sm font-extrabold text-[var(--erander-text)]">
                                {area.label ||
                                  area.city ||
                                  `Service area ${index + 1}`}
                              </h3>
                              {area.is_primary && (
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--erander-success-dark)]">
                                  <Star size={11} />
                                  Primary
                                </span>
                              )}
                            </div>
                          </div>

                          {areas.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeArea(index)}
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
                            [
                              "neighbourhood",
                              "Neighbourhood (optional)",
                              "e.g. GRA",
                            ],
                          ].map(([field, label, placeholder]) => (
                            <label key={field} className={tileLabelClass}>
                              {label}
                              <input
                                value={area[field] || ""}
                                onChange={(event) =>
                                  updateArea(index, field, event.target.value)
                                }
                                placeholder={placeholder}
                                required={["country", "state", "city"].includes(
                                  field
                                )}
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
                                updateArea(
                                  index,
                                  "radius_km",
                                  Number(event.target.value)
                                )
                              }
                              className={`${inputOnTile} mt-1.5`}
                            />
                          </label>

                          <label className={tileLabelClass}>
                            Latitude (optional)
                            <input
                              type="number"
                              step="any"
                              value={area.latitude ?? ""}
                              onChange={(event) =>
                                updateArea(
                                  index,
                                  "latitude",
                                  event.target.value === ""
                                    ? null
                                    : Number(event.target.value)
                                )
                              }
                              className={`${inputOnTile} mt-1.5`}
                            />
                          </label>

                          <label className={tileLabelClass}>
                            Longitude (optional)
                            <input
                              type="number"
                              step="any"
                              value={area.longitude ?? ""}
                              onChange={(event) =>
                                updateArea(
                                  index,
                                  "longitude",
                                  event.target.value === ""
                                    ? null
                                    : Number(event.target.value)
                                )
                              }
                              className={`${inputOnTile} mt-1.5`}
                            />
                          </label>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 sm:col-span-2">
                            <label className="inline-flex cursor-pointer items-center">
                              <input
                                type="radio"
                                name="primary-service-area"
                                checked={Boolean(area.is_primary)}
                                onChange={() => setPrimaryArea(index)}
                                className="peer sr-only"
                              />
                              <span className="inline-flex items-center gap-2 rounded-full bg-surface-white px-4 py-2.5 text-xs font-bold text-[var(--erander-text-muted)] transition peer-checked:bg-[var(--erander-brand)] peer-checked:text-content-inverse peer-focus-visible:shadow-[var(--ring-action)]">
                                <Star size={13} />
                                {area.is_primary
                                  ? "Primary service area"
                                  : "Set as primary"}
                              </span>
                            </label>

                            <button
                              type="button"
                              onClick={() => captureAreaCoordinates(index)}
                              className={`${pillAction} px-4 py-2.5 text-[var(--erander-text)]`}
                            >
                              <LocateFixed size={14} />
                              Use current location
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </SectionCard>

              {/* AVAILABILITY */}

              <SectionCard id="hours">
                <SectionHeader
                  icon={CalendarDays}
                  title="Working hours & availability"
                  description="When customers can reach you and expect replies."
                  action={
                    editingMarket && (
                      <button
                        type="button"
                        onClick={addAvailabilitySlot}
                        disabled={availability.length >= 21}
                        className="btn-secondary"
                      >
                        <Plus size={15} />
                        Add hours
                      </button>
                    )
                  }
                />

                <WeekStrip availability={availability} />

                {!editingMarket ? (
                  <>
                    <div className="mt-6 grid gap-3 sm:grid-cols-2">
                      <ReadField label="Time zone" value={timezone} />
                      <ReadField
                        label="Default service radius"
                        value={`${radius} km`}
                      />
                    </div>

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {availability.map((slot, index) => (
                        <ReadField
                          key={index}
                          label={`${DAYS[Number(slot.day_of_week)] ?? "Day"}${
                            slot.is_available === false ? " · Unavailable" : ""
                          }`}
                          value={`${slot.start_time} – ${slot.end_time}`}
                        />
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    <label className={labelClass}>
                      <span className="mb-1.5 flex items-center gap-2">
                        <Globe2 size={14} />
                        Your local time zone
                      </span>
                      <SelectInput
                        value={timezone}
                        onChange={(event) => {
                          setTimezone(event.target.value);
                          setTimezoneConfirmed(false);
                        }}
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
                        <MapPin size={14} />
                        Default service radius (km)
                      </span>
                      <input
                        type="number"
                        min="1"
                        max="500"
                        value={radius}
                        onChange={(event) => setRadius(event.target.value)}
                        className={inputClass}
                      />
                      <span className="mt-1.5 block text-xs font-normal leading-5 text-[var(--erander-text-muted)]">
                        Default travel radius for your service profile.
                      </span>
                    </label>
                  </div>
                )}

                {!timezoneConfirmed && (
                  <div className="mt-4">
                    <Note tone="warning" icon={AlertCircle}>
                      <strong>Time zone confirmation required.</strong> Please
                      verify your time zone and save your marketplace
                      configuration. Your availability won't be used for
                      discovery or response-reliability calculations until
                      confirmed.
                    </Note>
                  </div>
                )}

                {editingMarket && (
                  <div className="mt-6 space-y-3">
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
                                  updateAvailabilitySlot(
                                    index,
                                    "day_of_week",
                                    Number(event.target.value)
                                  )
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
                                  updateAvailabilitySlot(
                                    index,
                                    "start_time",
                                    event.target.value
                                  )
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
                                  updateAvailabilitySlot(
                                    index,
                                    "end_time",
                                    event.target.value
                                  )
                                }
                                className={`${inputOnTile} mt-1.5`}
                              />
                            </label>

                            <button
                              type="button"
                              onClick={() => removeAvailabilitySlot(index)}
                              disabled={availability.length === 1}
                              className="flex h-[46px] items-center justify-center rounded-2xl bg-surface-white px-4 text-[var(--erander-danger-text)] transition hover:brightness-95 disabled:opacity-40"
                              aria-label={`Remove working period ${index + 1}`}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>

                          <div className="mt-3.5 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <Switch
                                checked={available}
                                onChange={(next) =>
                                  updateAvailabilitySlot(
                                    index,
                                    "is_available",
                                    next
                                  )
                                }
                                label={`Available during period ${index + 1}`}
                              />
                              <span className="text-sm font-bold text-[var(--erander-text)]">
                                Available during this period
                              </span>
                            </div>

                            <span
                              className={`hidden rounded-full px-3 py-1 text-xs font-bold sm:inline-block ${
                                available
                                  ? "bg-[var(--erander-action-soft)] text-[var(--erander-success-dark)]"
                                  : "bg-surface-white text-[var(--erander-text-subtle)]"
                              }`}
                            >
                              {available ? "Available" : "Unavailable"}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* RESPONSE EXPECTATIONS */}

                <div className="relative mt-6 overflow-hidden rounded-3xl bg-[image:var(--erander-gradient-hero)] p-5 text-content-inverse sm:p-6">
                  <div
                    aria-hidden="true"
                    className="absolute -right-10 -top-12 h-44 w-44 rounded-full"
                    style={{
                      background:
                        "radial-gradient(circle, color-mix(in srgb, var(--erander-action) 35%, transparent), transparent 70%)",
                    }}
                  />

                  <div className="relative">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--erander-action)] text-[var(--erander-brand)]">
                        <Clock3 size={18} />
                      </span>
                      <h3 className="text-base font-extrabold">
                        Response expectations
                      </h3>
                    </div>

                    <p className="mt-4 text-sm leading-6 text-[color:color-mix(in_srgb,var(--erander-text-inverse)_85%,transparent)]">
                      When a customer starts a chat during your declared
                      working hours, you have{" "}
                      <strong className="text-[var(--erander-action)]">
                        30 minutes of active availability
                      </strong>{" "}
                      to respond.
                    </p>

                    <p className="mt-2 text-sm leading-6 text-[color:color-mix(in_srgb,var(--erander-text-inverse)_75%,transparent)]">
                      Time outside your schedule doesn't count. The clock
                      resumes during your next working period, and chats
                      started outside your declared hours don't affect response
                      reliability.
                    </p>

                    <p className="mt-3 text-xs leading-5 text-[color:color-mix(in_srgb,var(--erander-text-inverse)_60%,transparent)]">
                      Repeated eligible missed responses may gradually reduce
                      your visibility in customer discovery and can result in a
                      temporary discovery pause. This private reliability
                      measure is separate from customer ratings and is never
                      shown as a public score.
                    </p>
                  </div>
                </div>
              </SectionCard>

              {/* SAVE MARKETPLACE CONFIGURATION */}

              {editingMarket && (
                <div
                  className={`flex flex-col gap-4 rounded-[1.75rem] bg-surface-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6 ${CARD_SHADOW}`}
                >
                  <div>
                    <h3 className="font-extrabold text-[var(--erander-text)]">
                      Save marketplace configuration
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--erander-text-muted)]">
                      Updates your services, service areas and working hours.
                    </p>
                  </div>

                  <div className="flex flex-col-reverse gap-3 sm:flex-row">
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={cancelEditMarket}
                      disabled={savingDiscovery}
                    >
                      <X size={16} />
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={savingDiscovery}
                      className="btn-green min-h-12 px-7"
                    >
                      <Save size={17} />
                      {savingDiscovery
                        ? "Saving..."
                        : "Save marketplace settings"}
                    </button>
                  </div>
                </div>
              )}
            </form>

            {/* ACCOUNT INFORMATION */}

            <SectionCard id="account">
              <SectionHeader
                icon={ShieldCheck}
                title="Account information"
                description="General details about your erander account."
              />

              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  [
                    "Account status",
                    account.account_status || "Active",
                    "capitalize",
                  ],
                  ["Member since", formatDate(account.created_at), ""],
                  [
                    "Account roles",
                    formatRoles(account.user_roles),
                    "break-words capitalize",
                  ],
                ].map(([label, value, extra]) => (
                  <div
                    key={label}
                    className="rounded-2xl bg-[var(--erander-surface-muted)] p-4"
                  >
                    <p className="text-xs font-bold text-[var(--erander-text-subtle)]">
                      {label}
                    </p>
                    <p
                      className={`mt-1.5 font-extrabold text-[var(--erander-text)] ${extra}`}
                    >
                      {value}
                    </p>
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>
        </div>
      </main>

      {/* ADD / EDIT ADDRESS MODAL */}

      <Modal
        isOpen={addressModalOpen}
        onClose={closeAddressModal}
        closeOnOverlayClick={!savingAddress}
        closeOnEscape={!savingAddress}
        title={editingAddressId ? "Edit address" : "Add saved address"}
        size="md"
        position="center"
      >
        <form onSubmit={handleAddressSubmit} className="space-y-5">
          <AddressFields value={addressForm} onChange={setAddressForm} />

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              className="btn-secondary"
              onClick={closeAddressModal}
              disabled={savingAddress}
            >
              <X size={16} />
              Cancel
            </button>

            <button
              type="submit"
              className="btn-primary"
              disabled={savingAddress}
            >
              <Check size={16} />
              {savingAddress ? "Saving..." : "Save address"}
            </button>
          </div>
        </form>
      </Modal>

      {/* DELETE ADDRESS MODAL */}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteAddress}
        loading={Boolean(deletingAddressId)}
        tone="danger"
        title="Delete saved address?"
        confirmLabel="Delete address"
      >
        Delete <strong>{deleteTarget?.label || "this address"}</strong>? This cannot be undone. Existing errands keep their saved location snapshot.
      </ConfirmDialog>
    </PersonalShell>
  );
}
