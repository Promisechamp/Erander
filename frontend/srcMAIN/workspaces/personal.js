import {
  closeErrand,
  createErrand,
  deleteErrand,
  duplicateErrand,
  getErrandById,
  getMyErrands,
  updateErrand,
} from "@/services/errands/errandsApi";
import {
  acceptErandOffer,
  counterErandOffer,
  getOffersForErrand,
  respondToOfferNegotiation,
} from "@/services/offers/offersApi";
import { uploadErrandImage } from "@/services/errands/errandMediaApi";
import { useAuth } from "@/contexts/AuthContext";
import { PersonalShell } from "./shells";
import { normalizeErrandList } from "./normalize";
import { usePersonalPermissions } from "./permissions";

import {
  cancelDirectAssignment,
  createDirectEranderAssignment,
  editLatestProposal,
  listErrandInvitations,
  updateErrandBiddingSettings,
} from "@/services/offers/offersApi";

const enc = encodeURIComponent;

/**
 * Personal (customer / erander) workspace.
 *
 * Every `api` function takes the same arguments as its business twin so shared
 * pages can call `workspace.api.*` without knowing which account is signed in.
 */
export const personalWorkspace = Object.freeze({
  key: "personal",
  isBusiness: false,
  label: "Personal",
  Shell: PersonalShell,

  /** Maps a server-provided link (notification action_url) onto this workspace. */
  resolvePath: (path) => path,

  routes: {
    errands: "/dashboard/erands",
    newErrand: "/dashboard/erands/new",
    errand: (id) => `/dashboard/erands/${enc(id)}`,
    editErrand: (id) => `/dashboard/erands/${enc(id)}/edit`,
    offers: (id) => `/dashboard/erands/${enc(id)}/offers`,
    availableErranders: (id) => `/dashboard/erands/${enc(id)}/available-erranders`,
    favorites: "/dashboard/favorite-erranders",
    support: "/dashboard/support",
    newSupportTicket: "/dashboard/support/new",
    supportTicket: (id) => `/dashboard/support/${enc(id)}`,
    messages: "/chat",
    chat: (id) => `/chat/${enc(id)}`,
    wallet: "/dashboard/wallet",
    activity: "/dashboard/notifications",
    profile: "/dashboard/profile",
  },

  api: {
    listErrands: async () => normalizeErrandList(await getMyErrands()),
    listRawErrands: () => getMyErrands({ limit: 100 }),
    assignErranderDirectly: (errandId, payload) => createDirectEranderAssignment(errandId, payload),
    listInvitations: (errandId) => listErrandInvitations(errandId),
    cancelInvitation: (_errandId, assignmentId) => cancelDirectAssignment(assignmentId),
    updateBiddingSettings: (errandId, settings) => updateErrandBiddingSettings(errandId, settings),
    editLatestProposal: (_errandId, offerId, terms) => editLatestProposal(offerId, terms),
    closeErrand: (errandId) => closeErrand(errandId),
    removeErrand: (errandId) => deleteErrand(errandId),
    duplicateErrand: (errandId) => duplicateErrand(errandId),
    getErrand: (errandId) => getErrandById(errandId),
    createErrand: (payload) => createErrand(payload),
    uploadErrandImage: (errandId, file) => uploadErrandImage(errandId, file),
    updateErrand: (errandId, payload) => updateErrand(errandId, payload),
    getOffers: (errandId) => getOffersForErrand(errandId),
    acceptOffer: (_errandId, offerId) => acceptErandOffer(offerId),
    counterOffer: (_errandId, offerId, terms) => counterErandOffer(offerId, terms),
    respondToNegotiation: (_errandId, offerId, payload) =>
      respondToOfferNegotiation(offerId, payload),
  },

  usePermissions: usePersonalPermissions,

  /** Signed-in account (used for preferred currency etc.). */
  useAccountUser: () => useAuth().user,

  /** Default currency for new money amounts (wallet, errands). */
  useDefaultCurrency: () => useAuth().user?.preferred_currency || "USD",

  /** Personal accounts need no extras: the shared pages are the full feature. */
  plugins: {},
});
