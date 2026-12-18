import { useCallback, useMemo } from "react";
import { useBusinessAuth } from "@/contexts/BusinessAuthContext";

/** Roles that hold a permission when the membership has no explicit override. */
export const PERMISSION_DEFAULTS = {
  create_errands: ["owner", "admin", "manager"],
  edit_errands: ["owner", "admin", "manager"],
  close_errands: ["owner", "admin", "manager"],
  delete_errands: ["owner", "admin", "manager"],
  fund_errands: ["owner"],
  view_reports: ["owner", "admin"],
  approve_procurement: ["owner", "admin", "manager"],
  manage_budgets: ["owner", "admin"],
  manage_approvals: ["owner", "admin"],
  manage_members: ["owner", "admin"],
  manage_business: ["owner", "admin"],
};

/**
 * One place for the permission rules every business page repeats:
 * an explicit `permissions[key]` wins, otherwise the membership role decides.
 */
export default function useBusinessPermissions() {
  const { business } = useBusinessAuth();
  const role = String(business?.membership_role || "").toLowerCase();
  const assigned = business?.permissions && typeof business.permissions === "object" ? business.permissions : {};

  const can = useCallback(
    (key, defaults) => {
      if (Object.prototype.hasOwnProperty.call(assigned, key)) return assigned[key] === true;
      return (defaults || PERMISSION_DEFAULTS[key] || ["owner", "admin"]).includes(role);
    },
    [assigned, role]
  );

  return useMemo(() => {
    const verified = ["verified", "approved"].includes(business?.verification_status);
    return {
      business,
      role,
      verified,
      can,
      isOwnerOrAdmin: ["owner", "admin"].includes(role),
      canManageErrands: can("manage_errands", ["owner", "admin", "manager"]),
    };
  }, [business, role, can]);
}
