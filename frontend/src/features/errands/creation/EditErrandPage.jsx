import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { AlertCircle, ArrowLeft, RefreshCw } from "lucide-react";

import DashboardLayout from "@/components/layout/DashboardLayout";
import { getErrandById, updateErrand } from "@/services/errands/errandsApi";

import CustomerErrandForm from "./components/CustomerErrandForm";
import { isSupportedCategory } from "./errandCategories";
import {
  formatStatus,
  getCurrentDestination,
  recordToInitialValues,
  unwrapErrand,
} from "./errandFormUtils";
import { imageFailureMessage, uploadErrandImages } from "./uploadErrandImages";
import { getEditLockReason } from "../shared/errandEditRules";

const LIST_ROUTE = "/dashboard/erands";

function LoadingState() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading errand details"
      className="mx-auto w-full max-w-3xl space-y-6 px-0 py-6 sm:px-2 lg:py-8"
    >
      <span className="sr-only">Getting your current request ready</span>
      <div className="h-5 w-40 animate-pulse rounded-lg bg-surface-muted" />
      <div className="h-48 animate-pulse rounded-3xl bg-brand-navy/90" />
      <div className="space-y-6 rounded-3xl border border-line bg-surface-white p-8 shadow-erander-card">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="space-y-3">
            <div className="h-4 w-40 animate-pulse rounded bg-surface-muted" />
            <div className="h-12 w-full animate-pulse rounded-xl bg-surface-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry, onBack }) {
  return (
    <div className="mx-auto w-full max-w-2xl px-0 py-10 sm:px-2">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-content-muted transition hover:text-brand-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy"
      >
        <ArrowLeft size={17} aria-hidden="true" />
        My errands
      </button>

      <div
        role="alert"
        className="rounded-r-3xl border-l-4 border-red-500 bg-red-50 p-6 sm:p-8"
      >
        <div className="flex items-start gap-3">
          <AlertCircle
            size={22}
            className="mt-0.5 shrink-0 text-red-600"
            aria-hidden="true"
          />

          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-extrabold text-red-950">
              We couldn't open this errand
            </h1>
            <p className="mt-1 break-words text-sm leading-6 text-red-800">
              {message || "This errand could not be found."}
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              {onRetry ? (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-2 rounded-full bg-red-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-red-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2"
                >
                  <RefreshCw size={15} aria-hidden="true" />
                  Try again
                </button>
              ) : null}

              <button
                type="button"
                onClick={onBack}
                className="rounded-full border border-line bg-surface-white px-5 py-2.5 text-sm font-bold text-content transition hover:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy"
              >
                My errands
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Edit an existing errand. Loads the record, picks the form for its category
 * and saves through updateErrand. Locked (funded, accepted, ended) errands
 * open read-only so the details stay viewable.
 */
export default function EditErrandPage() {
  const { errandId } = useParams();
  const navigate = useNavigate();

  const [errand, setErrand] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const loadErrand = useCallback(async () => {
    if (!errandId) {
      setErrand(null);
      setPageError("The errand ID is missing from the page address.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setPageError("");

    try {
      const record = unwrapErrand(await getErrandById(errandId));

      if (!record) {
        throw new Error("We couldn't read this errand from the server response.");
      }

      setErrand(record);
    } catch (error) {
      setErrand(null);
      setPageError(error?.message || "Unable to load this errand. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [errandId]);

  useEffect(() => {
    loadErrand();
  }, [loadErrand]);

  const goToDetails = useCallback(
    () => navigate(`/dashboard/erands/${encodeURIComponent(errandId)}`),
    [navigate, errandId]
  );

  async function handleSubmit(payload) {
    const { mediaFiles = [], ...changes } = payload;

    // If the API did not return this errand's stops, an empty list means
    // "not loaded", not "remove them all", so leave stops out of the update.
    const stopsLoaded =
      Array.isArray(errand?.stops) || Array.isArray(errand?.errand_stops);
    if (!stopsLoaded && changes.stops?.length === 0) delete changes.stops;

    await updateErrand(errandId, changes);

    const failedImages = await uploadErrandImages(errandId, mediaFiles);

    toast.success("Your errand has been updated successfully.");
    if (failedImages) toast.error(imageFailureMessage(failedImages));

    goToDetails();
  }

  if (loading) {
    return (
      <DashboardLayout title="Edit errand">
        <LoadingState />
      </DashboardLayout>
    );
  }

  const category = String(errand?.category || "").toLowerCase();

  if (pageError || !errand || !isSupportedCategory(category)) {
    return (
      <DashboardLayout title="Edit errand">
        <ErrorState
          message={
            pageError ||
            (errand
              ? "This type of errand can't be edited from here."
              : "")
          }
          onRetry={pageError || !errand ? loadErrand : undefined}
          onBack={() => navigate(LIST_ROUTE)}
        />
      </DashboardLayout>
    );
  }

  const lockReason = getEditLockReason(errand);

  return (
    <DashboardLayout title="Edit errand">
      <CustomerErrandForm
        key={errandId}
        category={category}
        mode="edit"
        initialValues={recordToInitialValues(errand)}
        currentDestination={getCurrentDestination(errand)}
        errandMeta={{
          reference_code: errand.reference_code,
          statusLabel: formatStatus(errand.status),
        }}
        editable={!lockReason}
        lockedMessage={
          lockReason
            ? `${lockReason}. The details below are shown for reference.`
            : ""
        }
        onSubmit={handleSubmit}
        onCancel={goToDetails}
        backLabel="Back to errand details"
      />
    </DashboardLayout>
  );
}
