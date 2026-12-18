import { apiRequest } from "../api";

const PATHS = {
  personal: "/nav-counts",
  business: "/business/nav-counts",
  admin: "/admin/nav-counts",
};

/** Sidebar "needs attention" counters for one workspace. Never throws. */
export async function getNavCounts(scope = "personal") {
  try {
    const result = await apiRequest(PATHS[scope] || PATHS.personal, { notifyUnauthenticated: false });
    return result?.data?.counts || {};
  } catch {
    return null;
  }
}
