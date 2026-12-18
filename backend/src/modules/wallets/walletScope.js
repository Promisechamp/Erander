import { getDatabasePool } from "../../config/database.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Wallet scope = whose money are we touching.
 *
 *   personal : { profileId: <user id>,           businessId: null }
 *   business : { profileId: <business owner id>, businessId: <business id> }
 *
 * A business wallet row stores the business owner's profile id (the existing
 * schema requires profile_id NOT NULL and the withdrawal FKs are keyed on it),
 * so every query must ALSO filter on business_id to keep a person's personal
 * wallet and their business wallet apart, even when they share one email.
 */
export function walletScopeOf(req) {
  const scope = req.walletScope;
  if (scope?.businessId) {
    if (!UUID.test(String(scope.businessId))) throw new Error("Invalid business wallet scope.");
    return { profileId: scope.profileId, businessId: scope.businessId, isBusiness: true };
  }
  return { profileId: req.user?.id ?? null, businessId: null, isBusiness: false };
}

/**
 * SQL predicate for the scope. The business id comes from the authenticated
 * membership and is UUID-validated above, so inlining it as a literal is safe
 * and keeps existing positional parameters untouched.
 */
export function scopeCond(scope, alias = "") {
  const col = alias ? `${alias}.business_id` : "business_id";
  return scope.businessId ? `${col} = '${scope.businessId}'::uuid` : `${col} IS NULL`;
}

/** Personal routes: nothing to resolve, scope falls back to req.user. */
export function attachPersonalWalletScope(req, _res, next) {
  req.walletScope = null;
  next();
}

/** Business routes: run after requireBusinessAuth. Owners and admins only. */
export async function attachBusinessWalletScope(req, res, next) {
  try {
    const membership = req.business;
    if (!membership?.business_id) {
      return res.status(401).json({ success: false, message: "A business session is required." });
    }
    if (!["owner", "admin"].includes(membership.membership_role)) {
      return res.status(403).json({
        success: false,
        message: "Only business owners and administrators can use the business wallet.",
      });
    }
    const owner = await getDatabasePool().query(
      `SELECT created_by FROM public.businesses WHERE id = $1`,
      [membership.business_id],
    );
    if (!owner.rowCount) {
      return res.status(404).json({ success: false, message: "Business not found." });
    }
    req.walletScope = { profileId: owner.rows[0].created_by, businessId: membership.business_id };
    return next();
  } catch (error) {
    return next(error);
  }
}
