/**
 * Central business permission rules. Explicit permission values take
 * precedence over role defaults; an explicit false is always a denial.
 */
export function hasBusinessPermission(membership, permission, { aliases = [], defaultRoles = ["owner", "admin"] } = {}) {
  if (!membership || membership.membership_status && membership.membership_status !== "active") return false;

  const role = String(membership.membership_role || "").toLowerCase();
  const permissions = membership.permissions && typeof membership.permissions === "object"
    ? membership.permissions
    : {};

  for (const key of [permission, ...aliases]) {
    if (Object.prototype.hasOwnProperty.call(permissions, key)) {
      return permissions[key] === true;
    }
  }

  // Owners and administrators have the standard management permissions by
  // default. Managers and members need an explicit grant.
  return defaultRoles.includes(role);
}

export function requireBusinessPermission(permission, options = {}) {
  return (req, res, next) => {
    if (!hasBusinessPermission(req.business, permission, options)) {
      return res.status(403).json({
        success: false,
        message: "Your business membership does not have permission to perform this action.",
      });
    }
    return next();
  };
}
