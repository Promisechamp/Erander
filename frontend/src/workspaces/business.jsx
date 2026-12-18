import {
  acceptBusinessErandOffer,
  closeBusinessErrand,
  counterBusinessErandOffer,
  createBusinessErrand,
  getAllBusinessErrands,
  createBusinessDirectEranderAssignment,
  uploadBusinessErrandImage,
  getBusinessErrandById,
  getBusinessOffersForErrand,
  removeBusinessErrand,
  duplicateBusinessErrand,
  listBusinessErrandInvitations,
  cancelBusinessDirectAssignment,
  updateBusinessErrandBiddingSettings,
  editBusinessLatestProposal,
  respondToBusinessOfferNegotiation,
  updateBusinessErrand,
} from "@/services/business/businessErrandsApi";
import { useBusinessAuth } from "@/contexts/BusinessAuthContext";
import { BusinessShell } from "./shells";
import { normalizeErrandList } from "./normalize";
import { useBusinessPermissions } from "./permissions";
import { useBusinessDiscussionPlugin } from "./plugins/businessDiscussion";
import { useBusinessErrandsListPlugin } from "./plugins/businessErrandsList";
import { useBusinessProcurementPlugin } from "./plugins/businessProcurement";
import { useBusinessWalletPlugin } from "./plugins/businessWallet";

const enc = encodeURIComponent;

/**
 * Business workspace.
 *
 * Same pages, different data source + a few extras. Anything a business
 * account has that a personal account does not is declared under `plugins`.
 */
export const businessWorkspace = Object.freeze({
  key: "business",
  isBusiness: true,
  label: "Business",
  Shell: BusinessShell,

  /** Notifications are written with personal-style links; map them to business pages. */
  resolvePath: (path) => {
    if (typeof path !== "string") return path;
    return path
      .replace(/^\/dashboard\/erands/, "/business/errands")
      .replace(/^\/dashboard\/support/, "/business/support")
      .replace(/^\/dashboard\/wallet/, "/business/wallet")
      .replace(/^\/dashboard\/notifications/, "/business/activity")
      .replace(/^\/dashboard\/favorite-erranders/, "/business/favorites")
      .replace(/^\/chat/, "/business/messages");
  },

  routes: {
    errands: "/business/errands",
    newErrand: "/business/errands/new",
    errand: (id) => `/business/errands/${enc(id)}`,
    editErrand: (id) => `/business/errands/${enc(id)}/edit`,
    offers: (id) => `/business/errands/${enc(id)}/offers`,
    availableErranders: (id) => `/business/errands/${enc(id)}/available-erranders`,
    favorites: "/business/favorites",
    support: "/business/support",
    newSupportTicket: "/business/support/new",
    supportTicket: (id) => `/business/support/${enc(id)}`,
    messages: "/business/messages",
    chat: (id) => `/business/messages/${enc(id)}`,
    wallet: "/business/wallet",
    activity: "/business/activity",
    profile: "/business/profile",
  },

  api: {
    listErrands: async () => normalizeErrandList(await getAllBusinessErrands({ pageSize: 100 })),
    listRawErrands: () => getAllBusinessErrands({ pageSize: 100 }),
    assignErranderDirectly: (errandId, payload) => createBusinessDirectEranderAssignment(errandId, payload),
    listInvitations: (errandId) => listBusinessErrandInvitations(errandId),
    cancelInvitation: (_errandId, assignmentId) => cancelBusinessDirectAssignment(assignmentId),
    updateBiddingSettings: (errandId, settings) => updateBusinessErrandBiddingSettings(errandId, settings),
    editLatestProposal: (errandId, offerId, terms) => editBusinessLatestProposal(errandId, offerId, terms),
    closeErrand: (errandId) => closeBusinessErrand(errandId),
    removeErrand: (errandId) => removeBusinessErrand(errandId),
    duplicateErrand: (errandId) => duplicateBusinessErrand(errandId),
    getErrand: (errandId) => getBusinessErrandById(errandId),
    createErrand: (payload) => createBusinessErrand(payload),
    uploadErrandImage: (errandId, file) => uploadBusinessErrandImage(errandId, file),
    updateErrand: (errandId, payload) => updateBusinessErrand(errandId, payload),
    getOffers: (errandId) => getBusinessOffersForErrand(errandId),
    acceptOffer: (errandId, offerId) => acceptBusinessErandOffer(errandId, offerId),
    counterOffer: (errandId, offerId, terms) =>
      counterBusinessErandOffer(errandId, offerId, terms),
    respondToNegotiation: (errandId, offerId, payload) =>
      respondToBusinessOfferNegotiation(errandId, offerId, payload),
  },

  usePermissions: useBusinessPermissions,

  useAccountUser: () => useBusinessAuth().user,

  /** Business default currency (set on the business profile). */
  useDefaultCurrency: () => useBusinessAuth().business?.default_currency || "NGN",

  plugins: {
    errandsList: [useBusinessErrandsListPlugin],
    errandDetails: [useBusinessProcurementPlugin, useBusinessDiscussionPlugin],
    wallet: [useBusinessWalletPlugin],
  },
});
