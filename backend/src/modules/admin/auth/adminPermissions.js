const ROLE_PERMISSIONS = {
  super_admin: ["*"],
  finance_admin: [
    "finance:read", "finance:manage", "wallets:read", "wallets:manage",
    "security_deposits:read", "security_deposits:manage", "security_deposits:settle",
    "reconciliation:read", "reconciliation:manage", "settings:manage", "system_config:read", "commission:manage", "analytics:overview", "analytics:financial", "analytics:operations",
  ],
  support_admin: ["users:read", "errands:read", "disputes:read", "disputes:manage", "analytics:overview", "analytics:trust_safety", "analytics:retention", "analytics:users", "analytics:operations"],
  trust_safety_admin: ["users:read", "users:restrict", "errands:read", "errands:safety_manage", "disputes:read", "disputes:manage", "security_deposits:read", "security_deposits:review", "analytics:overview", "analytics:trust_safety"],
  verification_admin: ["users:read", "verification:read", "verification:manage", "businesses:read", "analytics:overview", "analytics:geography", "analytics:businesses", "analytics:users"],
  operations_admin: ["users:read", "errands:read", "errands:manage", "verification:read", "businesses:read", "analytics:overview", "analytics:geography", "analytics:businesses", "analytics:errands", "analytics:eranders", "analytics:retention", "analytics:users", "analytics:operations"],
  read_only_auditor: ["users:read", "errands:read", "finance:read", "wallets:read", "security_deposits:read", "disputes:read", "verification:read", "businesses:read", "reconciliation:read", "audit_logs:read", "analytics:overview", "analytics:geography", "analytics:businesses", "analytics:errands", "analytics:eranders", "analytics:financial", "analytics:trust_safety", "analytics:retention", "analytics:users", "analytics:operations"],
};

export function getAdminPermissions(roles = []) {
  const permissions = new Set(roles.flatMap((role) => ROLE_PERMISSIONS[role] || []));
  return permissions.has("*") ? ["*"] : [...permissions].sort();
}

export function hasAdminPermission(admin, permission) {
  const permissions = admin?.permissions || [];
  return permissions.includes("*") || permissions.includes(permission);
}
