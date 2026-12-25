
import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Activity, BadgeCheck, BarChart3, Building2, ChevronDown, ChevronRight, CircleHelp,
  ClipboardList, CreditCard, Heart, Home, LifeBuoy, LogOut, Menu, MessageCircle,
  PanelLeftClose, PanelLeftOpen, Plus, Settings, ShieldAlert, ShieldCheck, UserRound,
  Users, Wallet, X,
} from "lucide-react";
import { toast } from "sonner";
import { useBusinessAuth } from "@/contexts/BusinessAuthContext";
import { ThemeSwitch } from "@/components/ThemeSettings";
import NotificationBell from "@/pages/notification/NotificationBell";
import NavCountBadge from "@/components/ui/NavCountBadge";
import useNavCounts from "@/hooks/useNavCounts";

const GROUPS = [
  {
    title: "Workspace",
    items: [
      { to: "/business", label: "Overview", icon: Home, end: true },
      { to: "/business/errands", label: "Business errands", icon: ClipboardList, countKey: "errands", excludePaths: ["/business/errands/new"] },
      { to: "/business/errands/new", label: "Create errand", icon: Plus, permission: "create_errands", defaultRoles: ["owner", "admin", "manager"] },
      { to: "/business/favorites", label: "Favourite eranders", icon: Heart },
    ],
  },
  {
    title: "Communication",
    items: [
      { to: "/business/activity", label: "Activity centre", icon: Activity, countKey: "notifications" },
      { to: "/business/messages", label: "Messages", icon: MessageCircle, countKey: "messages" },
      { to: "/business/support", label: "Support", icon: LifeBuoy, countKey: "support" },
    ],
  },
  {
    title: "Finance & reporting",
    items: [
      { to: "/business/wallet", label: "Wallet & expenses", icon: CreditCard, permission: "view_reports" },
      { to: "/business/reports", label: "Reports", icon: BarChart3, permission: "view_reports" },
    ],
  },
  {
    title: "Administration",
    items: [
      { to: "/business/staff", label: "Staff & members", icon: Users, permission: "manage_members", countKey: "members", countLabel: "pending invitations" },
      { to: "/business/budgets", label: "Budgets & limits", icon: Wallet, permission: "manage_budgets" },
      { to: "/business/approvals", label: "Approvals", icon: ShieldCheck, permission: "manage_approvals", countKey: "approvals", countLabel: "pending approvals" },
      { to: "/business/profile", label: "Business profile", icon: UserRound, permission: "manage_business" },
      { to: "/business/settings", label: "Settings", icon: Settings },
    ],
  },
];

function initials(value) {
  return String(value || "Business")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "B";
}

function readableRole(value = "") {
  return String(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim() || "Member";
}

function useIsDesktop() {
  const [desktop, setDesktop] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(min-width: 768px)").matches
      : false
  );

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const handler = (e) => setDesktop(e.matches);

    mq.addEventListener
      ? mq.addEventListener("change", handler)
      : mq.addListener(handler);

    return () =>
      mq.removeEventListener
        ? mq.removeEventListener("change", handler)
        : mq.removeListener(handler);
  }, []);

  return desktop;
}

export const BUSINESS_RAIL_KEY = "erander.business.sidebar.rail";

export const readBusinessRail = () => {
  try {
    return window.localStorage.getItem(BUSINESS_RAIL_KEY) === "1";
  } catch {
    return false;
  }
};

export { useIsDesktop };

export default function BusinessLayout({
  rail,
  onToggleRail,
  desktop,
  width,
}) {
  const { business, signOut } = useBusinessAuth();
  const navCounts = useNavCounts("business", Boolean(business));
  const navigate = useNavigate();
  const location = useLocation();

  const accountRef = useRef(null);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  /* The business workspace role is business.membership_role
     (owner/admin/manager/member), not platform user roles. */
  const role = String(business?.membership_role || "").toLowerCase();

  const permissions =
    business?.permissions && typeof business.permissions === "object"
      ? business.permissions
      : {};

  const hasPermission = (key, defaults = ["owner", "admin"]) =>
    Object.prototype.hasOwnProperty.call(permissions, key)
      ? permissions[key] === true
      : defaults.includes(role);

  const verified = ["verified", "approved"].includes(
    business?.verification_status
  );

  const displayName =
    business?.profile?.display_name ||
    [
      business?.profile?.first_name,
      business?.profile?.last_name,
    ].filter(Boolean).join(" ") ||
    business?.name ||
    "Business workspace";

  const email = business?.email || business?.profile?.email || "";
  const avatarUrl = business?.profile?.avatar_url || business?.logo_url || "";

  const visibleGroups = GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (item.permission) {
        return hasPermission(
          item.permission,
          item.defaultRoles || ["owner", "admin"]
        );
      }

      if (item.anyPermissions) {
        return item.anyPermissions.some((key) => hasPermission(key));
      }

      return true;
    }),
  })).filter((group) => group.items.length > 0);

  const active = visibleGroups
    .flatMap((group) => group.items)
    .sort((a, b) => b.to.length - a.to.length)
    .find((item) =>
      item.excludePaths?.some(
        (path) =>
          location.pathname === path ||
          location.pathname.startsWith(`${path}/`)
      )
        ? false
        : item.end
          ? location.pathname === item.to
          : location.pathname === item.to ||
            location.pathname.startsWith(`${item.to}/`)
    );

  const canCreate =
    hasPermission("create_errands", ["owner", "admin", "manager"]) &&
    verified;

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!accountOpen) return undefined;

    const onPointer = (event) => {
      if (!accountRef.current?.contains(event.target)) {
        setAccountOpen(false);
      }
    };

    const onKey = (event) => {
      if (event.key === "Escape") setAccountOpen(false);
    };

    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [accountOpen]);

  async function logout() {
    if (signingOut) return;

    setSigningOut(true);

    try {
      await signOut();
      toast.success("Business session ended.");
      navigate("/business/login", { replace: true });
    } catch (error) {
      toast.error(error?.message || "Unable to sign out.");
    } finally {
      setSigningOut(false);
    }
  }

  const sidebar = (compact = false, mobile = false) => (
    <div className="flex h-full flex-col rounded-xl bg-[var(--erander-white)]">
      <div
        className={`flex h-16 shrink-0 items-center border-b border-line-soft ${
          compact ? "justify-center px-2" : "gap-3 px-5"
        }`}
      >
        {business?.logo_url ? (
          <img
            src={business.logo_url}
            alt=""
            className="h-9 w-9 shrink-0 rounded-xl border border-line object-cover"
          />
        ) : (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-green">
            <Building2 size={18} />
          </span>
        )}

        {!compact && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-extrabold text-content">
              {business?.name || "Business workspace"}
            </p>
            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-content-subtle">
              ERANDER Business
            </p>
          </div>
        )}

        {mobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="ml-auto rounded-lg p-2 text-content-muted hover:bg-surface-muted"
          >
            <X size={18} />
          </button>
        )}
      </div>

      <nav
        className="min-h-0 flex-1 space-y-6 overflow-y-auto px-3 py-5"
        aria-label="Business workspace navigation"
      >
        {visibleGroups.map((group) => (
          <section key={group.title}>
            {!compact && (
              <p className="mb-2 px-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-content-subtle">
                {group.title}
              </p>
            )}

            <div className="space-y-0.5">
              {group.items.map(
                ({
                  to,
                  label,
                  icon: Icon,
                  end,
                  badge,
                  countKey,
                  countLabel,
                  excludePaths,
                }) => {
                  const excluded = Boolean(
                    excludePaths?.some(
                      (path) =>
                        location.pathname === path ||
                        location.pathname.startsWith(`${path}/`)
                    )
                  );

                  return (
                    <NavLink
                      key={to}
                      to={to}
                      end={end}
                      title={compact ? label : undefined}
                      className={({ isActive: routeActive }) => {
                        const isActive = routeActive && !excluded;

                        return `group relative flex h-10 items-center rounded-xl text-[13px] font-semibold transition ${
                          compact ? "justify-center px-0" : "gap-3 px-3"
                        } ${
                          isActive
                            ? "bg-brand-pale text-brand"
                            : "text-content-muted hover:bg-surface-muted hover:text-content"
                        }`;
                      }}
                    >
                      {({ isActive: routeActive }) => {
                        const isActive = routeActive && !excluded;

                        return (
                          <>
                            {isActive && !compact && (
                              <span
                                aria-hidden="true"
                                className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-brand"
                              />
                            )}

                            <Icon
                              size={18}
                              strokeWidth={isActive ? 2.2 : 1.9}
                              className="shrink-0"
                            />

                            <span className={compact ? "sr-only" : "truncate"}>
                              {label}
                            </span>

                            {badge && !compact && (
                              <span className="ml-auto rounded-full bg-action px-2 py-0.5 text-[9px] font-extrabold text-brand">
                                {badge}
                              </span>
                            )}

                            <NavCountBadge
                              count={countKey ? navCounts[countKey] : 0}
                              compact={compact}
                              label={countLabel || "need attention"}
                            />
                          </>
                        );
                      }}
                    </NavLink>
                  );
                }
              )}
            </div>
          </section>
        ))}
      </nav>

      {!compact && (
        <div className="border-t border-line-soft p-4">
          <div className="rounded-2xl border border-line bg-surface-offwhite p-3.5">
            <div className="flex items-center gap-2">
              {verified ? (
                <BadgeCheck size={16} className="text-success-dark" />
              ) : (
                <ShieldAlert size={16} className="text-warning-text" />
              )}

              <p className="text-xs font-extrabold text-content">
                {verified ? "Business verified" : "Verification pending"}
              </p>
            </div>

            <p className="mt-1.5 text-[11px] leading-4 text-content-muted">
              {verified
                ? "You can create, fund and manage business errands."
                : "Creating and funding errands unlocks once your business is verified."}
            </p>

            <p className="mt-2 text-[10px] font-bold uppercase tracking-wide text-content-subtle">
              {role ? `${role.replaceAll("_", " ")} access` : "Member access"}
            </p>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {desktop ? (
        <aside
          className="fixed inset-y-0 left-0 z-40 border-r border-line bg-surface-white transition-[width] duration-300"
          style={{ width: `${width}px` }}
        >
          {sidebar(rail, false)}
        </aside>
      ) : (
        <>
          <div
            onClick={() => setMobileOpen(false)}
            className={`fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px] transition ${
              mobileOpen
                ? "visible opacity-100"
                : "pointer-events-none invisible opacity-0"
            }`}
          />

          <aside
            className={`fixed inset-y-0 left-0 z-50 w-[288px] max-w-[86vw] transition-transform md:hidden ${
              mobileOpen
                ? "h-[99%] my-auto ms-2 rounded-xl translate-x-0 shadow-erander-pop"
                : "-translate-x-full"
            }`}
          >
            {sidebar(false, true)}
          </aside>
        </>
      )}

      {desktop && (
        <button
          type="button"
          onClick={onToggleRail}
          aria-label={rail ? "Expand sidebar" : "Collapse sidebar"}
          className="fixed top-1/2 z-50 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface-white text-content-muted shadow-erander-pop transition-[left] duration-300 hover:bg-surface-muted hover:text-brand"
          style={{ left: `${width}px` }}
        >
          {rail ? (
            <PanelLeftOpen size={16} />
          ) : (
            <PanelLeftClose size={16} />
          )}
        </button>
      )}

      {/* Sticky business navbar.
          Keeping it in normal document flow allows the broadcast banner
          to appear above it without replacing or covering it. */}
      <header
        className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface-white px-4 transition-[margin,width] duration-300 lg:px-6"
        style={
          desktop
            ? {
                marginLeft: `${width}px`,
                width: `calc(100% - ${width}px)`,
              }
            : undefined
        }
      >
        <div className="flex min-w-0 items-center gap-3">
          {!desktop && (
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="rounded-xl p-2 text-content-muted hover:bg-surface-muted"
            >
              <Menu size={20} />
            </button>
          )}

          <nav
            aria-label="Breadcrumb"
            className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-content-subtle"
          >
            <span className="hidden sm:inline">Business</span>

            {active ? (
              <>
                <ChevronRight size={12} className="hidden sm:inline" />
                <span className="truncate font-bold text-content">
                  {active.label}
                </span>
              </>
            ) : (
              <span className="truncate font-bold text-content">
                Workspace
              </span>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {canCreate && (
            <button
              type="button"
              onClick={() => navigate("/business/errands/new")}
              className="hidden h-9 items-center gap-1.5 rounded-full bg-brand px-4 text-xs font-bold text-content-inverse transition hover:bg-brand-deep md:inline-flex"
            >
              <Plus size={14} />
              New errand
            </button>
          )}

          <div className="flex h-10 w-10 items-center justify-center">
            <NotificationBell
              basePath="/business/notifications"
              viewAllPath="/business/activity"
            />
          </div>

          <div className="relative" ref={accountRef}>
            <button
              type="button"
              onClick={() => setAccountOpen((value) => !value)}
              aria-expanded={accountOpen}
              aria-haspopup="menu"
              className="flex h-10 items-center gap-2 rounded-full p-1 pr-2 transition hover:bg-surface-muted"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-brand text-[11px] font-extrabold text-brand-green">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={`${displayName} avatar`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials(displayName)
                )}
              </span>

              <span className="hidden min-w-0 text-left sm:block">
                <span className="block max-w-[140px] truncate text-xs font-bold text-content">
                  {displayName}
                </span>
                <span className="block text-[10px] text-content-muted">
                  {role ? readableRole(role) : "Member"}
                </span>
              </span>

              <ChevronDown
                size={14}
                className="hidden text-content-subtle sm:block"
              />
            </button>

            {accountOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-50 mt-2 w-[290px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-line bg-surface-white shadow-erander-pop"
              >
                <div className="border-b border-line-soft bg-surface-muted/60 p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-brand text-sm font-extrabold text-brand-green">
                      {avatarUrl ? (
                        <img
                          src={avatarUrl}
                          alt={`${displayName} avatar`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        initials(displayName)
                      )}
                    </span>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-content">
                        {displayName}
                      </p>

                      {email && (
                        <p className="truncate text-[11px] text-content-muted">
                          {email}
                        </p>
                      )}
                    </div>
                  </div>

                  {role && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-pale px-2.5 py-1 text-[10px] font-bold text-success-dark">
                        <ShieldCheck size={12} />
                        {readableRole(role)}
                      </span>

                      <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-1 text-[10px] font-bold text-content-muted">
                        {verified
                          ? "Verified business"
                          : "Verification pending"}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 border-b border-line-soft px-4 py-3">
                  <span className="text-xs font-semibold text-content-muted">
                    Theme
                  </span>
                  <ThemeSwitch />
                </div>

                <div className="p-2">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountOpen(false);
                      navigate("/business/profile");
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold text-content-muted hover:bg-surface-muted hover:text-content"
                  >
                    <UserRound size={16} />
                    Profile
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountOpen(false);
                      navigate("/business/settings");
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold text-content-muted hover:bg-surface-muted hover:text-content"
                  >
                    <Settings size={16} />
                    Account settings
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountOpen(false);
                      toast.info(
                        "Contact your system administrator for assistance."
                      );
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold text-content-muted hover:bg-surface-muted hover:text-content"
                  >
                    <CircleHelp size={16} />
                    Help & support
                  </button>

                  <div className="my-1 border-t border-line-soft" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={logout}
                    disabled={signingOut}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                  >
                    <LogOut size={16} />
                    {signingOut ? "Signing out…" : "Sign out"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
