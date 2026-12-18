import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CircleAlert,
  ImagePlus,
  Info,
  LoaderCircle,
  Pencil,
  Plus,
  Send,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";

import { PersonalShell } from "@/workspaces/shells";
import Modal from "@/components/Modal";
import { apiRequest } from "@/services/api";
import {
  createErandOffer,
  getErandOffer,
  updateErandOffer,
} from "@/services/offers/offersApi";
import { uploadOfferImage } from "@/services/errands/errandMediaApi";

/* -------------------------------------------------------------------------- */
/*                                  CONSTANTS                                 */
/* -------------------------------------------------------------------------- */

const MAX_IMAGES = 5;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_AMOUNT = 999999999999;
const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;

const AVAILABLE_ERRANDS_ROUTE = "/dashboard/available-errands";
const MY_OFFERS_ROUTE = "/dashboard/my-offers";

const CATEGORY_LABELS = {
  shopping: "Shopping",
  delivery: "Pickup and delivery",
  confidential: "Confidential documents",
  pickup: "Pickup",
  home_help: "Home help",
  personal_assistance: "Personal assistance",
  business_support: "Business support",
  other: "Other errands",
};

const inputClass = [
  "w-full rounded-xl border border-transparent bg-[var(--erander-surface-muted)] px-4 py-3 text-sm text-[var(--erander-text)] outline-none",
  "transition duration-200 placeholder:text-[var(--erander-text-subtle)] hover:border-[var(--erander-border-strong)]",
  "focus:border-[var(--erander-action)] focus:bg-surface-white focus:[box-shadow:var(--ring-action)]",
  "aria-[invalid=true]:border-[var(--erander-danger)] aria-[invalid=true]:bg-[var(--erander-danger-soft)]",
  "disabled:cursor-not-allowed disabled:opacity-60",
].join(" ");

const cn = (...classes) => classes.filter(Boolean).join(" ");

/* -------------------------------------------------------------------------- */
/*                                   HELPERS                                  */
/* -------------------------------------------------------------------------- */

function formatMoney(amount, currency = "NGN") {
  const value = Number(amount);
  if (!Number.isFinite(value)) return "—";

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString("en-NG")}`;
  }
}

function formatAmountForInput(rawValue, locale = "en-NG") {
  const raw = String(rawValue ?? "").replace(/,/g, "").trim();
  if (raw === "") return "";

  const cleaned = raw.replace(/[^\d.]/g, "");
  if (!cleaned) return "";

  const dotIndex = cleaned.indexOf(".");
  const integerPart =
    dotIndex === -1 ? cleaned : cleaned.slice(0, dotIndex);
  const decimalPart =
    dotIndex === -1 ? null : cleaned.slice(dotIndex + 1).replace(/\./g, "");

  const groupedInteger = integerPart
    ? new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(
        Number(integerPart),
      )
    : "0";

  if (decimalPart === null) return groupedInteger;
  return `${groupedInteger}.${decimalPart.slice(0, 2)}`;
}

function parseAmountInput(input) {
  return String(input ?? "").replace(/[^\d.]/g, "");
}

function formatDate(value) {
  if (!value) return "Flexible";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Flexible";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function parseAmount(value) {
  if (value === "" || value === null || value === undefined) return 0;
  const amount = Number(String(value).replace(/,/g, ""));
  return Number.isFinite(amount) ? amount : 0;
}

function validAmount(value) {
  const cleaned = String(value ?? "").replace(/,/g, "");
  return AMOUNT_PATTERN.test(cleaned) && Number(cleaned) <= MAX_AMOUNT;
}

function initialPrices(items) {
  return Object.fromEntries(
    items.map((item) => [
      item.id,
      { unitPrice: String(item.estimated_unit_price ?? ""), notes: "" },
    ]),
  );
}

async function uploadImages(offerId, files) {
  let failed = 0;

  for (const file of files) {
    try {
      await uploadOfferImage(offerId, file);
    } catch {
      failed += 1;
    }
  }

  return failed;
}

/* -------------------------------------------------------------------------- */
/*                         EDIT-MODE DATA NORMALIZERS                         */
/* -------------------------------------------------------------------------- */

function hydrateFromOffer(offer) {
  const errand = offer?.errand || offer?.erand || offer?.request || {};
  const offerItems = Array.isArray(offer?.items) ? offer.items : [];

  const offerItemByErrandItem = new Map();
  for (const row of offerItems) {
    if (row?.erand_item_id) {
      offerItemByErrandItem.set(row.erand_item_id, row);
    }
  }

  const errandItems =
    Array.isArray(errand?.items) && errand.items.length
      ? errand.items
      : offerItems.map((row) => ({
          id: row.erand_item_id,
          item_name: row.item_name,
          quantity: row.quantity ?? row.proposed_quantity,
          unit: row.unit,
          estimated_unit_price: row.estimated_unit_price,
          description: row.description,
          customer_notes: row.customer_notes,
        }));

  return {
    errand: {
      ...errand,
      items: errandItems,
    },
    offer: {
      id: offer?.id,
      status: offer?.status,
      currency_code: offer?.currency_code || errand?.currency_code,
      proposed_service_fee: offer?.proposed_service_fee,
      proposed_delivery_fee: offer?.proposed_delivery_fee,
      proposed_other_fees: offer?.proposed_other_fees,
      proposed_items_total: offer?.proposed_item_total,
      offer_message: offer?.offer_message,
      expires_at: offer?.expires_at,
      item_overrides: Object.fromEntries(
        Array.from(offerItemByErrandItem.entries()).map(
          ([errandItemId, row]) => [
            errandItemId,
            {
              unitPrice: String(row?.proposed_unit_price ?? ""),
              notes: row?.notes || "",
            },
          ],
        ),
      ),
    },
  };
}

/* -------------------------------------------------------------------------- */
/*                               SMALL COMPONENTS                             */
/* -------------------------------------------------------------------------- */

function FieldError({ children }) {
  if (!children) return null;

  return (
    <p
      role="alert"
      data-field-error=""
      className="mt-1.5 flex items-start gap-1.5 text-xs font-semibold text-[var(--erander-danger-text)]"
    >
      <AlertCircle size={14} className="mt-px shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

function MoneyField({
  id,
  label,
  value,
  onChange,
  currency,
  hint,
  error,
  compact = false,
  srOnlyLabel = false,
  disabled = false,
}) {
  const displayValue = formatAmountForInput(value);

  return (
    <div>
      <label
        htmlFor={id}
        className={
          srOnlyLabel
            ? "sr-only"
            : "mb-1.5 block text-sm font-bold text-[var(--erander-text)]"
        }
      >
        {label}
      </label>

      <div className="relative">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--erander-text-subtle)]"
        >
          {currency}
        </span>

        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={displayValue}
          disabled={disabled}
          onChange={(event) => onChange(parseAmountInput(event.target.value))}
          placeholder="0.00"
          aria-invalid={Boolean(error)}
          className={cn(
            inputClass,
            "pl-14 text-right font-bold tabular-nums",
            compact && "py-2.5",
          )}
        />
      </div>

      {hint ? (
        <p className="mt-1.5 text-xs leading-5 text-[var(--erander-text-muted)]">
          {hint}
        </p>
      ) : null}
      <FieldError>{error}</FieldError>
    </div>
  );
}

function Step({ number, title, description, children }) {
  return (
    <section className="rounded-[1.25rem] bg-surface-white p-5 shadow-[var(--shadow-erander-card)] sm:p-7">
      <div className="flex items-start gap-3.5">
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--erander-action-soft)] text-sm font-extrabold text-[var(--erander-success-dark)]"
        >
          {number}
        </span>

        <div className="min-w-0">
          <h2 className="text-lg font-extrabold leading-8 tracking-tight text-[var(--erander-text)]">
            {title}
          </h2>

          {description ? (
            <p className="max-w-xl text-sm leading-6 text-[var(--erander-text-muted)]">
              {description}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-6">{children}</div>
    </section>
  );
}

function SummaryLine({ label, value, strong = false, dim = false }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
      <dt
        className={cn(
          strong
            ? "font-extrabold text-[var(--erander-text)]"
            : "text-[var(--erander-text-muted)]",
        )}
      >
        {label}
      </dt>
      <dd
        className={cn(
          "tabular-nums",
          strong
            ? "font-extrabold text-[var(--erander-text)]"
            : dim
              ? "font-semibold text-[var(--erander-text-subtle)]"
              : "font-semibold text-[var(--erander-text)]",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function BudgetMeter({ hasBudget, overBudget, percent, total, budget, currency }) {
  if (!hasBudget) {
    return (
      <p className="text-xs leading-5 text-[var(--erander-text-muted)]">
        The customer didn't set a budget for this errand.
      </p>
    );
  }

  return (
    <div>
      <div
        className="h-2 overflow-hidden rounded-full bg-[var(--erander-surface-muted)]"
        role="progressbar"
        aria-label="Offer total compared with the customer's budget"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
      >
        <div
          className="h-full rounded-full transition-[width] duration-300"
          style={{
            width: `${percent}%`,
            background: overBudget
              ? "var(--erander-warning)"
              : "var(--erander-action)",
          }}
        />
      </div>

      <p
        className={cn(
          "mt-2 text-xs font-bold",
          overBudget
            ? "text-[var(--erander-warning-text)]"
            : "text-[var(--erander-success-dark)]",
        )}
      >
        {overBudget
          ? `${formatMoney(total - budget, currency)} over the customer's budget`
          : `${formatMoney(budget - total, currency)} under the customer's budget`}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    PAGE                                    */
/* -------------------------------------------------------------------------- */

export default function OfferSubmissionPage({ mode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: idParam, errandId: namedErrandId, offerId: offerIdParam } =
    useParams();

  const errandId = idParam || namedErrandId || null;

  const isEdit =
    mode === "edit" ||
    (mode === undefined &&
      Boolean(offerIdParam) &&
      location.pathname.endsWith("/edit"));

  const directMode = new URLSearchParams(location.search).get("direct");
  const isAcceptTermsOnly = !isEdit && directMode === "accept";

  const [errand, setErrand] = useState(() => location.state?.errand || null);
  const [offerId, setOfferId] = useState(offerIdParam || null);

  const [itemPrices, setItemPrices] = useState(() =>
    initialPrices(
      Array.isArray(location.state?.errand?.items)
        ? location.state.errand.items
        : [],
    ),
  );
  const [openNotes, setOpenNotes] = useState({});
  const [lumpSum, setLumpSum] = useState(() => {
    const seedErrand = location.state?.errand;
    if (!seedErrand) return "";
    const items = Array.isArray(seedErrand.items) ? seedErrand.items : [];
    return items.length === 0 && parseAmount(seedErrand.estimated_total) > 0
      ? String(seedErrand.estimated_total)
      : "";
  });
  const [serviceFee, setServiceFee] = useState("");
  const [deliveryFee, setDeliveryFee] = useState("");
  const [otherFees, setOtherFees] = useState("");
  const [offerMessage, setOfferMessage] = useState("");
  const [offerImages, setOfferImages] = useState([]);

  const [errors, setErrors] = useState({});
  const [reviewing, setReviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [loadingOffer, setLoadingOffer] = useState(isEdit);
  const [loadError, setLoadError] = useState("");

  const editHydratedRef = useRef(false);
  const createHydratedRef = useRef(Boolean(location.state?.errand));

  const items = useMemo(
    () => (Array.isArray(errand?.items) ? errand.items : []),
    [errand],
  );
  const currency = errand?.currency_code || "NGN";

  /* --------------------------------------------------------------------- */
  /* Edit-mode loader                                                       */
  /* --------------------------------------------------------------------- */

  useEffect(() => {
    if (!isEdit || !offerIdParam || editHydratedRef.current) return;
    let cancelled = false;

    (async () => {
      setLoadingOffer(true);
      setLoadError("");
      try {
        const result = await getErandOffer(offerIdParam);
        const raw = result?.data?.offer ?? result?.data ?? result;

        if (!raw) {
          throw new Error("We couldn't load this offer.");
        }

        const { errand: loadedErrand, offer: loadedOffer } =
          hydrateFromOffer(raw);

        if (cancelled) return;

        const normalizedStatus = String(loadedOffer.status || "").toLowerCase();
        const errandStatus = String(loadedErrand.status || "").toLowerCase();
        const errandDeleted = Boolean(
          loadedErrand.deleted_at || loadedErrand.is_deleted,
        );

        if (normalizedStatus !== "pending") {
          throw new Error("This offer can no longer be edited.");
        }
        if (errandDeleted) {
          throw new Error(
            "The customer removed this errand, so this offer can no longer be edited.",
          );
        }
        if (
          [
            "funded",
            "in_progress",
            "completion_submitted",
            "completed",
            "cancelled",
            "expired",
            "disputed",
          ].includes(errandStatus)
        ) {
          throw new Error(
            "The errand has progressed, so this offer can no longer be edited.",
          );
        }

        editHydratedRef.current = true;

        setErrand(loadedErrand);
        setOfferId(loadedOffer.id);

        const loadedItems = Array.isArray(loadedErrand.items)
          ? loadedErrand.items
          : [];

        if (loadedItems.length > 0) {
          setItemPrices(
            Object.fromEntries(
              loadedItems.map((item) => {
                const override = loadedOffer.item_overrides?.[item.id];
                const fallback = item.estimated_unit_price;
                return [
                  item.id,
                  {
                    unitPrice: override?.unitPrice ?? String(fallback ?? ""),
                    notes: override?.notes ?? "",
                  },
                ];
              }),
            ),
          );
        } else if (loadedOffer.proposed_items_total) {
          setLumpSum(String(Number(loadedOffer.proposed_items_total)));
        }

        setServiceFee(
          loadedOffer.proposed_service_fee
            ? String(Number(loadedOffer.proposed_service_fee))
            : "",
        );
        setDeliveryFee(
          loadedOffer.proposed_delivery_fee
            ? String(Number(loadedOffer.proposed_delivery_fee))
            : "",
        );
        setOtherFees(
          loadedOffer.proposed_other_fees
            ? String(Number(loadedOffer.proposed_other_fees))
            : "",
        );
        setOfferMessage(loadedOffer.offer_message || "");
      } catch (error) {
        if (cancelled) return;
        setLoadError(
          error?.message || "We couldn't load this offer for editing.",
        );
      } finally {
        if (!cancelled) setLoadingOffer(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isEdit, offerIdParam]);

  /* --------------------------------------------------------------------- */
  /* Create-mode hydration (direct URL / refresh)                           */
  /* --------------------------------------------------------------------- */

  useEffect(() => {
    if (isEdit || createHydratedRef.current || !errandId) return;
    let cancelled = false;

    (async () => {
      try {
        const result = await apiRequest(
          `/erands/${encodeURIComponent(errandId)}`,
        );
        const loaded = result?.data?.errand ?? result?.data ?? result;

        if (cancelled || !loaded) return;

        createHydratedRef.current = true;
        setErrand(loaded);

        const loadedItems = Array.isArray(loaded.items) ? loaded.items : [];
        if (loadedItems.length > 0) {
          setItemPrices(initialPrices(loadedItems));
        } else if (parseAmount(loaded.estimated_total) > 0) {
          setLumpSum(String(loaded.estimated_total));
        }
      } catch {
        // The missing-errand guard will render.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isEdit, errandId]);

  /* --------------------------------------------------------------------- */
  /* Photo previews                                                         */
  /* --------------------------------------------------------------------- */

  const previews = useMemo(
    () =>
      offerImages.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    [offerImages],
  );

  useEffect(
    () => () => previews.forEach((preview) => URL.revokeObjectURL(preview.url)),
    [previews],
  );

  /* --------------------------------------------------------------------- */
  /* Calculations                                                           */
  /* --------------------------------------------------------------------- */

  const unitPriceOf = (item) =>
    parseAmount(itemPrices[item.id]?.unitPrice ?? item.estimated_unit_price);

  const itemTotal = items.reduce(
    (sum, item) => sum + unitPriceOf(item) * parseAmount(item.quantity),
    0,
  );

  const parsedServiceFee = parseAmount(serviceFee);
  const parsedDeliveryFee = parseAmount(deliveryFee);
  const parsedOtherFees = parseAmount(otherFees);

  const lumpCost = items.length === 0 ? parseAmount(lumpSum) : 0;

  const total =
    itemTotal + lumpCost + parsedServiceFee + parsedDeliveryFee + parsedOtherFees;

  const budget = parseAmount(errand?.estimated_total);
  const hasBudget = budget > 0;
  const overBudget = hasBudget && total > budget;
  const budgetPercent = hasBudget ? Math.min(100, (total / budget) * 100) : 0;

  /* --------------------------------------------------------------------- */
  /* Handlers                                                               */
  /* --------------------------------------------------------------------- */

  const handleBack = useCallback(() => {
    if (window.history.length > 1) navigate(-1);
    else navigate(isEdit ? MY_OFFERS_ROUTE : AVAILABLE_ERRANDS_ROUTE);
  }, [navigate, isEdit]);

  function clearError(key) {
    setErrors((current) =>
      current[key] ? { ...current, [key]: "" } : current,
    );
  }

  function updateItem(itemId, field, value) {
    setItemPrices((current) => ({
      ...current,
      [itemId]: { ...current[itemId], [field]: value },
    }));
    clearError(`item_${itemId}`);
  }

  function selectImages(event) {
    const selected = Array.from(event.target.files || []);
    const allowed = selected.filter(
      (file) =>
        ALLOWED_IMAGE_TYPES.includes(file.type) &&
        file.size <= MAX_IMAGE_BYTES,
    );

    if (allowed.length !== selected.length) {
      toast.error(
        "Choose JPEG, PNG, WEBP or GIF images, each no larger than 8 MB.",
      );
    }

    setOfferImages((current) => [...current, ...allowed].slice(0, MAX_IMAGES));
    event.target.value = "";
  }

  function validateOffer() {
    const next = {};

    if (!errand?.id) {
      next.form =
        "The selected errand is invalid. Return to Available Errands and select it again.";
    } else if (!isEdit && errandId && errand.id !== errandId) {
      next.form =
        "The selected errand is invalid. Return to Available Errands and select it again.";
    }

    for (const [key, label, value] of [
      ["service_fee", "Service fee", serviceFee],
      ["delivery_fee", "Delivery fee", deliveryFee],
      ["other_fees", "Other fees", otherFees],
    ]) {
      if (value !== "" && !validAmount(value)) {
        next[key] = `${label} must be an amount with up to two decimal places.`;
      }
    }

    if (items.length === 0 && lumpSum !== "" && !validAmount(lumpSum)) {
      next.lump_sum = "Enter an amount with up to two decimal places.";
    }

    for (const item of items) {
      const price = itemPrices[item.id]?.unitPrice ?? "";

      if (!validAmount(price)) {
        next[`item_${item.id}`] =
          "Enter a price with up to two decimal places.";
      } else if (parseAmount(item.quantity) <= 0) {
        next[`item_${item.id}`] = "This item has an invalid quantity.";
      }
    }

    if (offerMessage.trim().length > 2000) {
      next.message = "Your message must be 2,000 characters or fewer.";
    }

    setErrors(next);
    return next;
  }

  function handleReview(event) {
    event.preventDefault();

    const found = validateOffer();

    if (Object.values(found).some(Boolean)) {
      toast.error(found.form || "Please correct the highlighted fields.");
      window.requestAnimationFrame(() => {
        document
          .querySelector('[aria-invalid="true"], [data-field-error]')
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      return;
    }

    setReviewing(true);
  }

  function buildPayload() {
    return {
      offer_message: offerMessage.trim() || null,
      proposed_service_fee: parsedServiceFee.toFixed(2),
      proposed_delivery_fee: parsedDeliveryFee.toFixed(2),
      proposed_other_fees: parsedOtherFees.toFixed(2),
      ...(items.length === 0
        ? { proposed_items_total: lumpCost.toFixed(2) }
        : {}),
      items: items.map((item) => ({
        erand_item_id: item.id,
        proposed_quantity: String(item.quantity),
        proposed_unit_price: unitPriceOf(item).toFixed(2),
        notes: itemPrices[item.id]?.notes?.trim() || null,
      })),
    };
  }

  async function handleSubmit() {
    if (submitting) return;

    const found = validateOffer();

    if (Object.values(found).some(Boolean)) {
      setReviewing(false);
      toast.error(found.form || "Please correct the highlighted fields.");
      return;
    }

    setSubmitting(true);

    try {
      const payload = buildPayload();
      const result = isEdit
        ? await updateErandOffer(offerId, payload)
        : await createErandOffer(errand.id, payload);

      const resolvedOfferId =
        (result?.data?.offer ?? result?.data)?.id || offerId;

      const failedImages =
        resolvedOfferId && offerImages.length
          ? await uploadImages(resolvedOfferId, offerImages)
          : 0;

      setReviewing(false);
      toast.success(
        isEdit
          ? "Your offer has been updated."
          : "Your offer has been submitted.",
      );

      if (failedImages) {
        toast.error(
          `${failedImages} image${failedImages === 1 ? "" : "s"} could not be uploaded. Your offer was ${isEdit ? "saved" : "submitted"} without ${failedImages === 1 ? "it" : "them"}.`,
        );
      }

      navigate(MY_OFFERS_ROUTE, { replace: true });
    } catch (error) {
      toast.error(
        error?.message ||
          (isEdit
            ? "We couldn't update your offer. Please try again."
            : "We couldn't submit your offer. Please try again."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  /* --------------------------------------------------------------------- */
  /* Render guards                                                         */
  /* --------------------------------------------------------------------- */

  const pageTitle = isEdit ? "Edit offer" : "Submit an offer";

  if (isEdit && loadingOffer) {
    return (
      <PersonalShell title="Edit offer">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-center px-0 pb-24">
          <div className="flex items-center gap-3 text-sm font-semibold text-[var(--erander-text-muted)]">
            <LoaderCircle
              size={18}
              className="animate-spin text-[var(--erander-action)]"
              aria-hidden="true"
            />
            Loading your offer…
          </div>
        </div>
      </PersonalShell>
    );
  }

  if (isEdit && loadError) {
    return (
      <PersonalShell title="Edit offer">
        <div className="mx-auto w-full max-w-2xl px-0 pb-10">
          <section className="rounded-[1.25rem] bg-surface-white p-8 text-center shadow-[var(--shadow-erander-card)]">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--erander-danger-soft)] text-[var(--erander-danger)]">
              <CircleAlert size={26} aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-xl font-extrabold text-[var(--erander-text)]">
              This offer can't be edited
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--erander-text-muted)]">
              {loadError}
            </p>
            <button
              type="button"
              onClick={() => navigate(MY_OFFERS_ROUTE)}
              className="btn-primary mt-6"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Back to my offers
            </button>
          </section>
        </div>
      </PersonalShell>
    );
  }

  if (!errand) {
    return (
      <PersonalShell title={pageTitle}>
        <div className="p-0 sm:p-5">
          <section className="mx-auto max-w-2xl rounded-[1.25rem] bg-surface-white p-8 text-center shadow-[var(--shadow-erander-card)] sm:p-12">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--erander-warning-soft)] text-[var(--erander-warning)]">
              <CircleAlert size={26} aria-hidden="true" />
            </span>

            <h2 className="mt-5 text-xl font-extrabold text-[var(--erander-text)]">
              We couldn't find this errand
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--erander-text-muted)]">
              {isEdit
                ? "Open the offer again from My Offers to edit it."
                : errandId
                  ? "Open the errand again from Available Errands to prepare your offer."
                  : "An errand ID is required to prepare an offer."}
            </p>

            <button
              type="button"
              onClick={() =>
                navigate(isEdit ? MY_OFFERS_ROUTE : AVAILABLE_ERRANDS_ROUTE)
              }
              className="btn-primary mt-6"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              {isEdit ? "Back to my offers" : "Browse available errands"}
            </button>
          </section>
        </div>
      </PersonalShell>
    );
  }

  /* --------------------------------------------------------------------- */
  /* Ready to render                                                       */
  /* --------------------------------------------------------------------- */

  const feeRows = [
    { label: "Service fee", value: parsedServiceFee },
    { label: "Delivery or transport", value: parsedDeliveryFee },
    { label: "Other fees", value: parsedOtherFees },
  ];

  const reviewButtonLabel = isEdit ? "Review changes" : "Review offer";
  const submitLabel = isEdit ? "Save changes" : "Submit offer";
  const submittingLabel = isEdit ? "Saving..." : "Submitting...";

  const reviewButton = (className) => (
    <button
      type="submit"
      disabled={submitting}
      className={cn("btn-green", className)}
    >
      {reviewButtonLabel}
      <ArrowRight size={17} aria-hidden="true" />
    </button>
  );

  return (
    <PersonalShell title={pageTitle}>
      <div className="mx-auto w-full max-w-6xl space-y-5 px-0 pb-6">
        <header className="page-hero relative isolate !px-5 !py-6 sm:!px-8 sm:!py-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[var(--erander-brand-soft)]"
          />

          <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div className="min-w-0">
              <p className="inline-flex max-w-full items-center rounded-full bg-[color-mix(in_srgb,var(--erander-white)_10%,transparent)] px-3 py-1.5 text-xs font-bold text-[color:color-mix(in_srgb,var(--erander-text-inverse)_85%,transparent)]">
                <span className="truncate">
                  {CATEGORY_LABELS[errand.category] || CATEGORY_LABELS.other}
                  {errand.reference_code
                    ? ` · Ref ${errand.reference_code}`
                    : ""}
                  {isEdit ? " · Editing" : ""}
                </span>
              </p>

              <h1 className="mt-3 break-words text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
                {errand.title}
              </h1>

              <p className="mt-2 line-clamp-3 max-w-2xl whitespace-pre-wrap break-words text-sm leading-6 text-[color:color-mix(in_srgb,var(--erander-text-inverse)_75%,transparent)]">
                {errand.description ||
                  "The customer did not add a description."}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-3 lg:w-[420px]">
              <div className="rounded-2xl bg-[color-mix(in_srgb,var(--erander-white)_10%,transparent)] p-4">
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-[color:color-mix(in_srgb,var(--erander-text-inverse)_70%,transparent)]">
                  <Wallet size={14} aria-hidden="true" />
                  Customer's budget
                </dt>
                <dd className="mt-1 break-words text-lg font-black tabular-nums text-[var(--erander-action)] sm:text-xl">
                  {hasBudget ? formatMoney(budget, currency) : "Not set"}
                </dd>
              </div>

              <div className="rounded-2xl bg-[color-mix(in_srgb,var(--erander-white)_10%,transparent)] p-4">
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-[color:color-mix(in_srgb,var(--erander-text-inverse)_70%,transparent)]">
                  <CalendarClock size={14} aria-hidden="true" />
                  Requested time
                </dt>
                <dd className="mt-1 text-sm font-bold leading-6">
                  {formatDate(errand.scheduled_for)}
                </dd>
              </div>
            </dl>
          </div>
        </header>

        <form
          onSubmit={handleReview}
          noValidate
          className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start"
        >
          <fieldset
            disabled={submitting}
            className="m-0 min-w-0 space-y-5 border-0 p-0"
          >
            {!isEdit && directMode ? (
              <div className="rounded-2xl border border-[var(--erander-info-border)] bg-[var(--erander-info-soft)] p-4 text-sm leading-6 text-[var(--erander-info-text)]">
                <strong>
                  {isAcceptTermsOnly
                    ? "Accepting the customer's item estimates"
                    : "Re-proposing the item prices"}
                </strong>
                <p className="mt-1">
                  {isAcceptTermsOnly
                    ? "The customer's item prices are locked for this response. Enter only your service, delivery and other fees below."
                    : "You can propose your own item prices and fees. The customer will review the complete proposal before the errand is confirmed."}
                </p>
              </div>
            ) : null}

            {isEdit ? (
              <div className="rounded-2xl border border-[var(--erander-info-border)] bg-[var(--erander-info-soft)] p-4 text-sm leading-6 text-[var(--erander-info-text)]">
                <strong className="flex items-center gap-1.5">
                  <Pencil size={14} aria-hidden="true" />
                  Editing your pending offer
                </strong>
                <p className="mt-1">
                  You can update your prices and message while the customer is
                  still reviewing. Once they accept or reject, your offer can
                  no longer be edited.
                </p>
              </div>
            ) : null}

            <legend className="sr-only">Offer details</legend>

            <Step
              number={1}
              title={items.length ? "Item prices" : "Errand cost"}
              description={
                items.length
                  ? "Enter the unit price you propose for each requested item."
                  : "Set what you expect the errand itself to cost, such as goods you'll buy."
              }
            >
              {items.length === 0 ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 rounded-2xl bg-[var(--erander-surface-muted)] p-4">
                    <Info
                      size={18}
                      className="mt-0.5 shrink-0 text-[var(--erander-text-subtle)]"
                      aria-hidden="true"
                    />
                    <p className="text-sm leading-6 text-[var(--erander-text-muted)]">
                      This errand has no itemised list. Enter the total you
                      expect to spend on it, and add your own fees in the next
                      step.
                    </p>
                  </div>

                  <div className="sm:max-w-sm">
                    <MoneyField
                      id="errand-cost"
                      label="Total errand cost"
                      currency={currency}
                      value={lumpSum}
                      onChange={(value) => {
                        setLumpSum(value);
                        clearError("lump_sum");
                      }}
                      error={errors.lump_sum}
                      disabled={isAcceptTermsOnly}
                      hint={
                        hasBudget
                          ? `The customer budgeted ${formatMoney(budget, currency)}. You can propose more or less.`
                          : "The customer didn't set a budget, so enter what you expect to spend."
                      }
                    />

                    {hasBudget &&
                    Math.abs(lumpCost - budget) >= 0.005 ? (
                      <p
                        className={cn(
                          "mt-1.5 text-xs font-bold tabular-nums",
                          lumpCost > budget
                            ? "text-[var(--erander-warning-text)]"
                            : "text-[var(--erander-success-dark)]",
                        )}
                      >
                        {formatMoney(
                          Math.abs(lumpCost - budget),
                          currency,
                        )}{" "}
                        {lumpCost > budget ? "above" : "below"} the customer's
                        budget
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : (
                <ul className="space-y-3">
                  {items.map((item, index) => {
                    const quantity = parseAmount(item.quantity);
                    const notesOpen =
                      openNotes[item.id] ||
                      Boolean(itemPrices[item.id]?.notes);
                    const diff =
                      (unitPriceOf(item) -
                        parseAmount(item.estimated_unit_price)) *
                      quantity;
                    const hasDiff = Math.abs(diff) >= 0.005;

                    return (
                      <li
                        key={item.id}
                        className="rounded-2xl bg-[var(--erander-surface)] p-4 sm:p-5"
                      >
                        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_210px] sm:items-start">
                          <div className="min-w-0">
                            <h3 className="break-words text-sm font-extrabold text-[var(--erander-text)]">
                              {item.item_name || `Item ${index + 1}`}
                            </h3>

                            <p className="mt-1 text-xs font-semibold tabular-nums text-[var(--erander-text-muted)]">
                              {item.quantity}
                              {item.unit ? ` ${item.unit}` : ""} requested,
                              customer estimate{" "}
                              {formatMoney(
                                item.estimated_unit_price,
                                currency,
                              )}{" "}
                              each
                            </p>

                            {item.description ? (
                              <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-5 text-[var(--erander-text-muted)]">
                                {item.description}
                              </p>
                            ) : null}

                            {item.customer_notes ? (
                              <p className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-surface-white p-3 text-xs leading-5 text-[var(--erander-text-muted)]">
                                <span className="font-bold text-[var(--erander-text)]">
                                  Customer note:{" "}
                                </span>
                                {item.customer_notes}
                              </p>
                            ) : null}
                          </div>

                          <div>
                            <MoneyField
                              id={`unit-price-${item.id}`}
                              label={`Unit price for ${item.item_name || `item ${index + 1}`}`}
                              srOnlyLabel
                              compact
                              currency={currency}
                              value={
                                itemPrices[item.id]?.unitPrice ??
                                String(item.estimated_unit_price ?? "")
                              }
                              onChange={(value) =>
                                updateItem(item.id, "unitPrice", value)
                              }
                              error={errors[`item_${item.id}`]}
                              disabled={isAcceptTermsOnly}
                            />

                            <p className="mt-2 text-right text-xs text-[var(--erander-text-muted)]">
                              Line total{" "}
                              <span className="font-extrabold tabular-nums text-[var(--erander-text)]">
                                {formatMoney(
                                  unitPriceOf(item) * quantity,
                                  currency,
                                )}
                              </span>
                            </p>

                            {hasDiff ? (
                              <p
                                className={cn(
                                  "mt-0.5 text-right text-[11px] font-bold tabular-nums",
                                  diff > 0
                                    ? "text-[var(--erander-warning-text)]"
                                    : "text-[var(--erander-success-dark)]",
                                )}
                              >
                                {formatMoney(Math.abs(diff), currency)}{" "}
                                {diff > 0 ? "above" : "below"} the estimate
                              </p>
                            ) : null}
                          </div>
                        </div>

                        {!isAcceptTermsOnly && notesOpen ? (
                          <div className="mt-3">
                            <label
                              htmlFor={`item-notes-${item.id}`}
                              className="mb-1.5 block text-xs font-bold text-[var(--erander-text)]"
                            >
                              Note on this item
                            </label>
                            <input
                              id={`item-notes-${item.id}`}
                              type="text"
                              maxLength={500}
                              value={itemPrices[item.id]?.notes || ""}
                              onChange={(event) =>
                                updateItem(
                                  item.id,
                                  "notes",
                                  event.target.value,
                                )
                              }
                              placeholder="Substitutions, brand, or why the price differs"
                              className={cn(inputClass, "!bg-surface-white")}
                            />
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setOpenNotes((current) => ({
                                ...current,
                                [item.id]: true,
                              }))
                            }
                            className="mt-3 inline-flex items-center gap-1 rounded-md text-xs font-bold text-[var(--erander-text-muted)] underline-offset-2 transition hover:text-[var(--erander-brand)] hover:underline"
                          >
                            <Plus size={13} aria-hidden="true" />
                            Add a note
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              {items.length ? (
                <div className="mt-4 flex items-baseline justify-between gap-4 rounded-2xl bg-[var(--erander-action-soft)] p-4">
                  <span className="text-sm font-semibold text-[var(--erander-success-dark)]">
                    Items subtotal
                  </span>
                  <span className="text-lg font-extrabold tabular-nums text-[var(--erander-brand)]">
                    {formatMoney(itemTotal, currency)}
                  </span>
                </div>
              ) : null}
            </Step>

            <Step
              number={2}
              title="Your fees"
              description="Enter 0 for any fee that doesn't apply."
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <MoneyField
                  id="service-fee"
                  label="Service fee"
                  currency={currency}
                  value={serviceFee}
                  onChange={(value) => {
                    setServiceFee(value);
                    clearError("service_fee");
                  }}
                  error={errors.service_fee}
                  hint="Your pay for doing the errand."
                />
                <MoneyField
                  id="delivery-fee"
                  label="Delivery or transport fee"
                  currency={currency}
                  value={deliveryFee}
                  onChange={(value) => {
                    setDeliveryFee(value);
                    clearError("delivery_fee");
                  }}
                  error={errors.delivery_fee}
                  hint="Travel and delivery costs."
                />
                <MoneyField
                  id="other-fees"
                  label="Other fees"
                  currency={currency}
                  value={otherFees}
                  onChange={(value) => {
                    setOtherFees(value);
                    clearError("other_fees");
                  }}
                  error={errors.other_fees}
                  hint="Explain any extra cost in your message."
                />
              </div>
            </Step>

            <Step
              number={3}
              title="Message and photos"
              description="Tell the customer how you'll handle the errand. Both are optional."
            >
              <div>
                <label
                  htmlFor="offer-message"
                  className="mb-1.5 block text-sm font-bold text-[var(--erander-text)]"
                >
                  Message to the customer
                </label>
                <textarea
                  id="offer-message"
                  rows={5}
                  maxLength={2000}
                  value={offerMessage}
                  onChange={(event) => {
                    setOfferMessage(event.target.value);
                    clearError("message");
                  }}
                  aria-invalid={Boolean(errors.message)}
                  placeholder="Explain your approach, what your fees cover, and anything the customer should know."
                  className={cn(inputClass, "min-h-32 resize-y leading-6")}
                />
                <div className="mt-1.5 flex justify-between gap-3">
                  <FieldError>{errors.message}</FieldError>
                  <p className="ml-auto text-xs font-semibold tabular-nums text-[var(--erander-text-subtle)]">
                    {offerMessage.length}/2000
                  </p>
                </div>
              </div>

              <div className="mt-6">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-bold text-[var(--erander-text)]">
                    Photos
                  </p>
                  <p className="text-xs font-semibold tabular-nums text-[var(--erander-text-subtle)]">
                    {offerImages.length}/{MAX_IMAGES}
                  </p>
                </div>

                <p className="mb-3 mt-1 text-xs leading-5 text-[var(--erander-text-muted)]">
                  Such as the items you plan to buy or examples of your work.
                  Don't include confidential documents.
                </p>

                <input
                  id="offer-images"
                  type="file"
                  accept={ALLOWED_IMAGE_TYPES.join(",")}
                  multiple
                  disabled={offerImages.length >= MAX_IMAGES}
                  onChange={selectImages}
                  className="sr-only"
                />

                <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                  {previews.map((preview, index) => (
                    <li
                      key={`${preview.file.name}-${index}`}
                      className="relative aspect-square overflow-hidden rounded-xl bg-[var(--erander-surface-muted)]"
                    >
                      <img
                        src={preview.url}
                        alt={preview.file.name}
                        className="h-full w-full object-cover"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setOfferImages((current) =>
                            current.filter((_, i) => i !== index),
                          )
                        }
                        aria-label={`Remove ${preview.file.name}`}
                        className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--erander-dark)_75%,transparent)] text-content-inverse transition hover:bg-[var(--erander-dark)]"
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    </li>
                  ))}

                  {offerImages.length < MAX_IMAGES ? (
                    <li>
                      <label
                        htmlFor="offer-images"
                        className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl bg-[var(--erander-action-soft)] text-center text-[11px] font-extrabold text-[var(--erander-success-dark)] transition hover:bg-[var(--erander-action-ring)]"
                      >
                        <ImagePlus size={20} aria-hidden="true" />
                        Add photos
                      </label>
                    </li>
                  ) : null}
                </ul>
              </div>
            </Step>

            {errors.form ? (
              <div
                role="alert"
                className="rounded-2xl bg-[var(--erander-danger-soft)] p-4 text-sm font-semibold text-[var(--erander-danger-text)]"
              >
                {errors.form}
              </div>
            ) : null}
          </fieldset>

          <aside
            aria-label="Offer summary"
            className="rounded-[1.25rem] bg-surface-white p-5 shadow-[var(--shadow-erander-card)] sm:p-6 lg:sticky lg:top-24"
          >
            <h2 className="text-base font-extrabold tracking-tight text-[var(--erander-text)]">
              Your offer
            </h2>

            <dl className="mt-3">
              <SummaryLine
                label={items.length ? "Items" : "Errand cost"}
                value={formatMoney(items.length ? itemTotal : lumpCost, currency)}
              />

              {feeRows.map((row) => (
                <SummaryLine
                  key={row.label}
                  label={row.label}
                  value={formatMoney(row.value, currency)}
                  dim={row.value === 0}
                />
              ))}
            </dl>

            <div className="mt-2 rounded-2xl bg-[var(--erander-brand)] p-4 text-content-inverse">
              <p className="text-xs font-semibold text-[color:color-mix(in_srgb,var(--erander-text-inverse)_70%,transparent)]">
                Total offer
              </p>
              <p className="mt-0.5 break-words text-3xl font-black tabular-nums tracking-tight">
                {formatMoney(total, currency)}
              </p>
            </div>

            <div className="mt-4">
              <BudgetMeter
                hasBudget={hasBudget}
                overBudget={overBudget}
                percent={budgetPercent}
                total={total}
                budget={budget}
                currency={currency}
              />
            </div>

            {reviewButton("mt-5 hidden w-full lg:inline-flex")}

            <p className="mt-3 hidden text-center text-xs leading-5 text-[var(--erander-text-muted)] lg:block">
              {isEdit
                ? "You'll be able to review your changes once more before saving."
                : "You'll check everything once more before it's sent."}
            </p>
          </aside>

          <div className="sticky bottom-3 z-10 rounded-2xl bg-surface-white p-3 shadow-[var(--shadow-erander-pop)] lg:hidden">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1 pl-2">
                <p
                  className={cn(
                    "truncate text-xs font-semibold",
                    overBudget
                      ? "text-[var(--erander-warning-text)]"
                      : "text-[var(--erander-text-muted)]",
                  )}
                >
                  {!hasBudget
                    ? "Your total"
                    : overBudget
                      ? `${formatMoney(total - budget, currency)} over budget`
                      : `${formatMoney(budget - total, currency)} under budget`}
                </p>
                <p className="truncate text-lg font-extrabold tabular-nums text-[var(--erander-text)]">
                  {formatMoney(total, currency)}
                </p>
              </div>

              <button
                type="button"
                onClick={handleBack}
                disabled={submitting}
                className="btn-secondary hidden sm:inline-flex"
              >
                Cancel
              </button>

              {reviewButton("")}
            </div>

            {hasBudget ? (
              <div
                className="mx-2 mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--erander-surface-muted)]"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${budgetPercent}%`,
                    background: overBudget
                      ? "var(--erander-warning)"
                      : "var(--erander-action)",
                  }}
                />
              </div>
            ) : null}
          </div>
        </form>
      </div>

      <Modal
        isOpen={reviewing}
        onClose={() => !submitting && setReviewing(false)}
        dismissible={!submitting}
        loading={submitting}
        icon={isEdit ? Pencil : Send}
        title={isEdit ? "Review your changes" : "Review your offer"}
        subtitle={isEdit ? "Before saving" : "Before submitting"}
        description={
          isEdit
            ? "Check every amount. The customer will see exactly what's below."
            : "Check every amount. The customer sees exactly what's below."
        }
        size="md"
        position="center"
        sizeStorageKey="user.offerReview"
        footer={
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setReviewing(false)}
              className="btn-secondary"
            >
              Keep editing
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="btn-green"
            >
              {submitting ? (
                <>
                  <LoaderCircle
                    size={16}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                  {submittingLabel}
                </>
              ) : (
                <>
                  {submitLabel}
                  <ArrowRight size={16} aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        }
      >
        <div className="space-y-5 pb-1">
          <div className="rounded-2xl bg-[var(--erander-surface-muted)] p-4">
            <p className="break-words text-sm font-extrabold text-[var(--erander-text)]">
              {errand.title}
            </p>
            {errand.reference_code ? (
              <p className="mt-1 text-xs text-[var(--erander-text-muted)]">
                Ref {errand.reference_code}
              </p>
            ) : null}
          </div>

          <dl className="divide-y divide-[var(--erander-border-soft)]">
            <SummaryLine
              label={items.length ? "Items" : "Errand cost"}
              value={formatMoney(items.length ? itemTotal : lumpCost, currency)}
            />
            {feeRows.map((row) => (
              <SummaryLine
                key={row.label}
                label={row.label}
                value={formatMoney(row.value, currency)}
                dim={row.value === 0}
              />
            ))}
            <SummaryLine
              strong
              label="Total offer"
              value={formatMoney(total, currency)}
            />
          </dl>

          {overBudget ? (
            <div className="flex items-start gap-3 rounded-2xl bg-[var(--erander-warning-soft)] p-4">
              <Info
                size={18}
                className="mt-0.5 shrink-0 text-[var(--erander-warning)]"
                aria-hidden="true"
              />
              <p className="text-xs leading-6 text-[var(--erander-warning-text)]">
                This is {formatMoney(total - budget, currency)} above the
                customer's budget of {formatMoney(budget, currency)}. They can
                still accept it, but they'll see the difference.
              </p>
            </div>
          ) : null}

          <div className="flex items-start gap-3 rounded-2xl bg-[var(--erander-action-soft)] p-4">
            <ShieldCheck
              size={18}
              className="mt-0.5 shrink-0 text-[var(--erander-success-dark)]"
              aria-hidden="true"
            />
            <p className="text-xs leading-6 text-[var(--erander-success-dark)]">
              {isEdit
                ? "Saving replaces your earlier offer. The customer will see the new amount and message; nothing else changes."
                : "Submitting doesn't mean the customer has accepted. Don't start work or spend their money until the offer is accepted and funded."}
            </p>
          </div>
        </div>
      </Modal>
    </PersonalShell>
  );
}