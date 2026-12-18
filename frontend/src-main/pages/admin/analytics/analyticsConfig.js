import {
  Activity,
  Building2,
  ClipboardList,
  Globe2,
  Headset,
  Repeat2,
  ShieldCheck,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";

/** One source of truth for the analytics menu, routes and permissions. */
export const ANALYTICS_SECTIONS = [
  { key: "overview", label: "Overview", icon: Activity, permission: "analytics:overview", group: "Marketplace", description: "The marketplace at a glance." },
  { key: "users", label: "Users & growth", icon: Users, permission: "analytics:users", group: "Marketplace", description: "Who is joining and who is taking part." },
  { key: "geography", label: "Geography", icon: Globe2, permission: "analytics:geography", group: "Marketplace", description: "Where errands, users and businesses are." },
  { key: "errands", label: "Errands", icon: ClipboardList, permission: "analytics:errands", group: "Marketplace", description: "How errands move from posted to completed." },
  { key: "eranders", label: "Erander performance", icon: UserCheck, permission: "analytics:eranders", group: "People", description: "Offers, acceptance and completed work." },
  { key: "businesses", label: "Businesses", icon: Building2, permission: "analytics:businesses", group: "People", description: "Verification and business errand activity." },
  { key: "retention", label: "Retention", icon: Repeat2, permission: "analytics:retention", group: "People", description: "Who comes back after their first activity." },
  { key: "financial", label: "Financial", icon: Wallet, permission: "analytics:financial", group: "Money, safety and service", description: "Fees, payments, refunds and wallets, by currency." },
  { key: "trust-safety", label: "Trust & safety", icon: ShieldCheck, permission: "analytics:trust_safety", group: "Money, safety and service", description: "Disputes, claims, reports and restrictions." },
  { key: "operations", label: "Support & operations", icon: Headset, permission: "analytics:operations", group: "Money, safety and service", description: "Support backlog, fund releases, assignments and reviews." },
];

export const ANALYTICS_PERMISSIONS = ANALYTICS_SECTIONS.map((s) => s.permission);

export function allowedSections(admin) {
  const permissions = admin?.permissions || [];
  return ANALYTICS_SECTIONS.filter((s) => permissions.includes("*") || permissions.includes(s.permission));
}
