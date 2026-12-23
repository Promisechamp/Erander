import { apiRequest } from "../api";
import { pick, scopedRequestOptions } from "../workspaceScope";

// Personal addresses live on the profile; business addresses on the business.
const addressBase = () => pick("/profiles/addresses", "/auth/business/addresses");

/**
 * Retrieves the authenticated user's profile.
 * Expected response: { data: { user, profile } }
 */
export async function getMyProfile() {
  const result = await apiRequest("/auth/me");
  const data = result?.data ?? result ?? {};

  return {
    ...result,
    data: {
      ...data,
      user: data.user ?? null,
      profile: data.profile ?? null,
    },
  };
}

/**
 * Updates personal profile information.
 *
 * Assumed backend endpoint: PATCH /profiles/me
 * Adjust the path if your existing profile update route differs.
 */
export function updateMyProfile(payload) {
  return apiRequest("/profiles/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

/**
 * Retrieves the authenticated user's saved addresses.
 */
export async function getMyAddresses() {
  const result = await apiRequest(addressBase(), scopedRequestOptions());
  const data = result?.data ?? result ?? {};

  return {
    ...result,
    data: {
      ...data,
      addresses: Array.isArray(data.addresses)
        ? data.addresses
        : [],
    },
  };
}

/**
 * Creates a saved address.
 */
export function createMyAddress(payload) {
  return apiRequest(addressBase(), {
    ...scopedRequestOptions(),
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Updates a saved address.
 */
export function updateMyAddress(addressId, payload) {
  if (!addressId) {
    throw new Error("An address ID is required.");
  }

  return apiRequest(
    `${addressBase()}/${encodeURIComponent(addressId)}`,
    {
      ...scopedRequestOptions(),
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

/**
 * Makes a saved address the default address.
 */
export function setMyDefaultAddress(addressId) {
  if (!addressId) {
    throw new Error("An address ID is required.");
  }

  return apiRequest(
    `${addressBase()}/${encodeURIComponent(addressId)}/default`,
    {
      ...scopedRequestOptions(),
      method: "PATCH",
      body: JSON.stringify({}),
    }
  );
}

/**
 * Deletes a saved address.
 */
export function deleteMyAddress(addressId) {
  if (!addressId) {
    throw new Error("An address ID is required.");
  }

  return apiRequest(
    `${addressBase()}/${encodeURIComponent(addressId)}`,
    {
      ...scopedRequestOptions(),
      method: "DELETE",
    }
  );
}
export function uploadMyProfileImage(file) {
  if (!(file instanceof File)) throw new Error("Choose a profile picture first.");
  const form = new FormData();
  form.append("avatar", file);
  return apiRequest("/profiles/me/avatar", { method: "POST", body: form });
}

const preferencesPath = () => pick("/profiles/me/preferences", "/auth/business/preferences");

export function getMyPreferences() {
  return apiRequest(preferencesPath(), scopedRequestOptions());
}

export function updateMyPreferences(preferences) {
  return apiRequest(preferencesPath(), scopedRequestOptions({ method: "PATCH", body: { preferences } }));
}

/** Theme sync uses an explicit scope so it never depends on the mounted workspace. */
const themePath = (scope) => (scope === "business" ? "/auth/business/preferences" : "/profiles/me/preferences");
const themeOptions = (scope, extra = {}) => (scope === "business" ? { notifyUnauthenticated: false, ...extra } : { ...extra });

export function getThemePreferences(scope) {
  return apiRequest(themePath(scope), themeOptions(scope));
}

export function saveThemePreference(scope, theme) {
  return apiRequest(themePath(scope), themeOptions(scope, { method: "PATCH", body: { preferences: { theme } } }));
}

export function getPublicProfile(profileId) {
  return apiRequest(`/profiles/${encodeURIComponent(profileId)}/public`, { notifyUnauthenticated: false });
}

export function getPublicBusinessProfile(businessId) {
  return apiRequest(`/profiles/business/${encodeURIComponent(businessId)}/public`, { notifyUnauthenticated: false });
}

export function submitUserReview(payload) {
  return apiRequest("/profiles/reviews", { method: "POST", body: payload });
}

export function getMyErrandReview(errandId) { return apiRequest(`/profiles/reviews/errand/${encodeURIComponent(errandId)}`); }
