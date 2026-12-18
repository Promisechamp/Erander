/**
 * Active workspace scope for the API layer.
 *
 * Shared pages (wallet, support, chat, favourites, activity, funding) are ONE
 * implementation. Which backend they talk to - the personal session or the
 * business session - is decided here, from the workspace the page is mounted
 * in. `WorkspaceProvider` sets it; personal is the default.
 */
let activeScope = "personal";

export function setActiveScope(scope) {
  activeScope = scope === "business" ? "business" : "personal";
}

export function isBusinessScope() {
  return activeScope === "business";
}

/** Pick the personal or business value for the active workspace. */
export function pick(personal, business) {
  return activeScope === "business" ? business : personal;
}

/** Business calls must not trigger the personal "signed out" handler. */
export function scopedRequestOptions(extra = {}) {
  return activeScope === "business" ? { notifyUnauthenticated: false, ...extra } : { ...extra };
}
