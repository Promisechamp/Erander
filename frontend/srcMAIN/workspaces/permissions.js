import { useBusinessAuth } from "@/contexts/BusinessAuthContext";

const ALLOW_ALL = Object.freeze({
  canCreate: true,
  canEdit: true,
  canClose: true,
  canDelete: true,
  reasons: Object.freeze({}),
});

/** Personal accounts own their errands outright. */
export function usePersonalPermissions() {
  return ALLOW_ALL;
}

/** Business members are limited by their role and the business verification state. */
export function useBusinessPermissions() {
  const { business } = useBusinessAuth();
  const verified = business?.verification_status === "verified";
  const role = String(business?.membership_role || "").toLowerCase();
  const permissions = business?.permissions || {};

  const has = (key, aliases = [], defaults = ["owner", "admin", "manager"]) => {
    for (const candidate of [key, ...aliases]) {
      if (Object.prototype.hasOwnProperty.call(permissions, candidate)) {
        return permissions[candidate] === true;
      }
    }
    return defaults.includes(role);
  };

  return {
    canCreate: verified && has("create_errands"),
    canEdit: has("edit_errands", ["manage_errands"]),
    canClose: has("close_errands", ["manage_errands"]),
    canDelete: has("delete_errands", ["manage_errands"]),
    reasons: {
      create: verified ? "Your business membership cannot create errands." : "Your business must be verified before you can create errands.",
      edit: "Your business membership cannot edit errands.",
      close: "Your business membership cannot close requests.",
      delete: "Your business membership cannot remove errands.",
    },
  };
}
