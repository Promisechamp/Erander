import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart3,
  BanknoteArrowDown,
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Building2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  CornerDownLeft,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Ticket,
  Search,
  Settings,
  SatelliteDish,
  Logs,
  Shield,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { ANALYTICS_PERMISSIONS, ANALYTICS_SECTIONS } from "@/pages/admin/analytics/analyticsConfig";
import { ThemeSwitch } from "@/components/ThemeSettings";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import NotificationBell from "@/pages/notification/NotificationBell";
import NavCountBadge from "@/components/ui/NavCountBadge";
import useNavCounts from "@/hooks/useNavCounts";
import { NavCountsContext, useNavCountsContext } from "@/hooks/navCountsContext";
import {
  EranderIconMono,
  EranderLogoHorizontal,
} from "/public/icons/EranderIcon";

/* -------------------------------------------------------------------------- */
/*                                    LOGO                                    */
/* -------------------------------------------------------------------------- */

function Logo({ mark = false, className = "" }) {
  if (mark) {
    return (
      <EranderIconMono
        size={20}
        color="var(--erander-text)"
        dotColor="var(--erander-action)"
        title="ERANDER"
        className={className}
      />
    );
  }

  return (
    <EranderLogoHorizontal
      size={24}
      color="var(--erander-text"
      dotColor="var(--erander-action)"
      title="ERANDER"
      className={className}
    />
  );
}

/* -------------------------------------------------------------------------- */
/* NAVIGATION                                                                 */
/* -------------------------------------------------------------------------- */

const NAVIGATION = [
  {
    title: "Main",
    items: [
      {
        label: "Overview",
        path: "/admin",
        icon: LayoutDashboard,
        permission: "dashboard:read",
        exact: true,
      },
    ],
  },
  {
    title: "Insights",
    items: [
      { label: "Analytics", path: "/admin/analytics", icon: BarChart3, permission: ANALYTICS_PERMISSIONS },
    ],
  },
  {
    title: "Marketplace",
    items: [
      { label: "Users", path: "/admin/users", icon: Users, permission: "users:read" },
      { label: "Errand monitoring", path: "/admin/errands", icon: ClipboardList, permission: "errands:read" },
      { label: "Chat monitoring", path: "/admin/chats", countKey: "chats", icon: MessageCircle, permission: "chats:read" },
      { label: "Disputes & support", path: "/admin/disputes", countKey: "disputes", icon: AlertTriangle, permission: "disputes:read" },
      { label: "Businesses", path: "/admin/businesses", icon: Building2, permission: "businesses:read" },
      { label: "Business verification", path: "/admin/verification", countKey: "verification", icon: BadgeCheck, permission: "verification:read" },
    ],
  },
  {
    title: "Financial operations",
    items: [
      { label: "Finance", path: "/admin/finance", icon: CreditCard, permission: "finance:read" },
      { label: "Wallets", path: "/admin/wallets", icon: Wallet, permission: "wallets:read" },
      { label: "Withdrawal requests", path: "/admin/withdrawals", countKey: "withdrawals", icon: Building2, permission: "withdrawals:read" },
      { label: "Errand fund releases", path: "/admin/fund-releases", countKey: "fund_releases", icon: BanknoteArrowDown, permission: "finance:read" },
      { label: "Security deposits", path: "/admin/security-deposits", countKey: "security_deposits", icon: ShieldCheck, permission: "security_deposits:read" },
      { label: "Reconciliation", path: "/admin/reconciliation", countKey: "reconciliation", icon: Activity, permission: "reconciliation:read" },
      { label: "Supports", path: "/admin/support", countKey: "support", icon: Ticket, permission: "support:read" },
    ],
  },
  {
    title: "Administration",
    items: [
      { label: "Audit activity", path: "/admin/audit-logs", icon: Shield, permission: "audit_logs:read" },
      { label: "Features", path: "/admin/features", icon: Logs, permission: "settings:manage" },
      { label: "Broadcasts", path: "/admin/broadcasts", icon: SatelliteDish, permission: "settings:manage" },
      { label: "Settings", path: "/admin/settings", icon: Settings, permission: "settings:manage" },
    ],
  },
];

/* The analytics menu that replaces NAVIGATION while on /admin/analytics/*. */
const ANALYTICS_GROUPS = Object.values(
  ANALYTICS_SECTIONS.reduce((groups, section) => {
    (groups[section.group] ||= { title: section.group, items: [] }).items.push({
      label: section.label,
      path: `/admin/analytics/${section.key}`,
      icon: section.icon,
      permission: section.permission,
    });
    return groups;
  }, {}),
);

const SIDEBAR_KEY = "erander.admin.sidebarRail";
const GROUPS_KEY = "erander.admin.sidebarClosedGroups";

/* -------------------------------------------------------------------------- */
/* HELPERS                                                                    */
/* -------------------------------------------------------------------------- */

function canAccess(admin, permission) {
  const permissions = admin?.permissions || [];

  if (Array.isArray(permission)) {
    return permission.some((item) => canAccess(admin, item));
  }

  return (
    permission === "dashboard:read" ||
    permissions.includes("*") ||
    permissions.includes(permission)
  );
}

const isAnalyticsPath = (pathname) =>
  pathname === "/admin/analytics" || pathname.startsWith("/admin/analytics/");

function readableRole(role = "administrator") {
  return role
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function getAdminName(admin) {
  return (
    admin?.profile?.display_name ||
    [admin?.profile?.first_name, admin?.profile?.last_name]
      .filter(Boolean)
      .join(" ") ||
    admin?.email ||
    "Administrator"
  );
}

function getAdminRole(admin) {
  const roles = admin?.roles || [];

  if (!roles.length) return "Administrator";

  if (roles.length > 1) {
    return `${readableRole(roles[0])} +${roles.length - 1}`;
  }

  return readableRole(roles[0]);
}

function getInitials(name) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "A"
  );
}

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable.
  }
}

/* -------------------------------------------------------------------------- */
/* RESPONSIVE DETECTION                                                       */
/* -------------------------------------------------------------------------- */

function useIsDesktop() {
  const query = "(min-width: 768px)";

  const [matches, setMatches] = useState(() =>
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia(query).matches
      : true
  );

  useEffect(() => {
    if (!window.matchMedia) return undefined;

    const media = window.matchMedia(query);
    const handler = (event) => setMatches(event.matches);

    setMatches(media.matches);

    if (media.addEventListener) {
      media.addEventListener("change", handler);
    } else {
      media.addListener(handler);
    }

    return () => {
      if (media.removeEventListener) {
        media.removeEventListener("change", handler);
      } else {
        media.removeListener(handler);
      }
    };
  }, []);

  return matches;
}

function useOutsideClose(ref, open, onClose) {
  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event) => {
      if (ref.current && !ref.current.contains(event.target)) {
        onClose();
      }
    };

    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [ref, open, onClose]);
}

/* -------------------------------------------------------------------------- */
/* SIDEBAR ITEMS                                                              */
/* -------------------------------------------------------------------------- */

function SidebarItem({ item, compact, onNavigate }) {
  const Icon = item.icon;
  const navCounts = useNavCountsContext();

  return (
    <NavLink
      to={item.search ? { pathname: item.path, search: item.search } : item.path}
      end={item.exact}
      onClick={onNavigate}
      title={compact ? item.label : undefined}
      className={({ isActive }) =>
        `group relative flex h-10 items-center rounded-lg text-[13px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
          compact ? "justify-center px-0" : "gap-3 px-3"
        } ${
          isActive
            ? "bg-surface-muted text-content"
            : "text-content-muted hover:bg-surface-muted hover:text-content"
        }`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span
              aria-hidden="true"
              className="absolute -left-3 top-2 bottom-2 w-1 rounded-r-full bg-brand"
            />
          )}

          <Icon
            size={18}
            strokeWidth={1.9}
            aria-hidden="true"
            className={`shrink-0 ${
              isActive
                ? "text-brand"
                : "text-content-subtle group-hover:text-content-muted"
            }`}
          />

          {!compact && (
            <span className="min-w-0 flex-1 truncate">
              {item.label}
            </span>
          )}

          <NavCountBadge count={item.countKey ? navCounts[item.countKey] : 0} compact={compact} />
        </>
      )}
    </NavLink>
  );
}

/* -------------------------------------------------------------------------- */
/* SIDEBAR BODY                                                               */
/* -------------------------------------------------------------------------- */

function SidebarBody({
  compact,
  mobile,
  admin,
  name,
  role,
  initials,
  onClose,
  onNavigate,
  onReturn,
  onLogout,
  analytics = false,
  search = "",
  onBackToMain,
}) {
  const reduceMotion = useReducedMotion();
  const [closedGroups, setClosedGroups] = useState(() =>
    readJson(GROUPS_KEY, [])
  );

  const toggleGroup = (title) => {
    setClosedGroups((previous) => {
      const next = previous.includes(title)
        ? previous.filter((item) => item !== title)
        : [...previous, title];

      writeJson(GROUPS_KEY, next);
      return next;
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface-white">

      {/* FIXED SIDEBAR HEADER */}

      <div
        className={`flex h-16 shrink-0 items-center border-b border-line ${
          compact ? "justify-center px-2" : "justify-between px-5"
        }`}
      >
        {compact ? (
          <Logo mark className="h-9 w-auto max-w-[20px]" />
        ) : (
          <div className="flex min-w-0 items-center gap-3">
            <Logo className="h-9 w-auto max-w-[160px]" />

            <span className="rounded-md bg-brand-pale px-2 py-1 text-[9px] font-extrabold uppercase tracking-wider text-brand">
              {analytics ? "Analytics" : "Admin"}
            </span>
          </div>
        )}

        {mobile && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded-lg p-2 text-content-muted hover:bg-surface-muted"
          >
            <X size={19} />
          </button>
        )}
      </div>

      {/* INDEPENDENTLY SCROLLABLE NAVIGATION */}

      <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={analytics ? "analytics" : "main"}
        initial={reduceMotion ? false : { opacity: 0, x: analytics ? 24 : -24 }}
        animate={{ opacity: 1, x: 0 }}
        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: analytics ? 24 : -24 }}
        transition={{ duration: 0.16, ease: "easeOut" }}
        className="flex min-h-0 flex-1 flex-col"
      >
      {analytics && (
        <div className={compact ? "px-3 pt-3" : "px-4 pt-3"}>
          <button
            type="button"
            onClick={onBackToMain}
            title={compact ? "Back to main menu" : undefined}
            aria-label="Back to main menu"
            className={`group flex h-10 w-full items-center rounded-lg border border-line text-[13px] font-bold text-content transition hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
              compact ? "justify-center" : "gap-3 px-3"
            }`}
          >
            <ArrowLeft size={17} className="shrink-0 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
            {!compact && "Back to main menu"}
          </button>
        </div>
      )}

      <nav
        aria-label={analytics ? "Analytics reports" : "Admin navigation"}
        className={`min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain py-4 [scrollbar-width:thin] ${
          compact ? "px-3" : "px-4"
        }`}
      >
        {(analytics ? ANALYTICS_GROUPS : NAVIGATION).map((group) => {
          const visible = group.items.filter((item) =>
            canAccess(admin, item.permission)
          );

          if (!visible.length) return null;

          const collapsed =
            !compact && closedGroups.includes(group.title);

          return (
            <div key={group.title}>
              {compact ? (
                <div className="mx-2 mb-2 h-px bg-line" />
              ) : (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.title)}
                  aria-expanded={!collapsed}
                  className="mb-1.5 flex w-full items-center justify-between rounded-md px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-content-subtle hover:text-content-muted"
                >
                  {group.title}

                  <ChevronDown
                    size={12}
                    className={`transition-transform ${
                      collapsed ? "-rotate-90" : ""
                    }`}
                  />
                </button>
              )}

              {!collapsed && (
                <div className="space-y-1">
                  {visible.map((item) => (
                    <SidebarItem
                      key={item.path}
                      item={analytics ? { ...item, search } : item}
                      compact={compact}
                      onNavigate={onNavigate}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
      </motion.div>
      </AnimatePresence>

      {/* FIXED SIDEBAR FOOTER */}

      <div
        className={`shrink-0 border-t border-line ${
          compact ? "p-3" : "p-4"
        }`}
      >
        <div
          className={`flex items-center rounded-xl ${
            compact ? "justify-center" : "gap-3 bg-surface-muted p-2.5"
          }`}
        >
          <span
            title={compact ? name : undefined}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-pale text-xs font-extrabold text-brand"
          >
            {initials}
          </span>

          {!compact && (
            <>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-content">
                  {name}
                </p>

                <p className="truncate text-[11px] text-content-muted">
                  {role}
                </p>
              </div>

              <button
                type="button"
                onClick={onLogout}
                aria-label="Sign out"
                title="Sign out"
                className="rounded-lg p-2 text-content-subtle hover:bg-rose-50 hover:text-rose-600"
              >
                <LogOut size={16} />
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onReturn}
          title={compact ? "Return to user workspace" : undefined}
          className={`mt-2 flex h-10 w-full items-center rounded-lg text-xs font-semibold text-content-muted hover:bg-surface-muted hover:text-content ${
            compact ? "justify-center" : "gap-3 px-3"
          }`}
        >
          <ArrowLeft size={16} />

          {!compact && "Return to user workspace"}
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* COMMAND PALETTE                                                            */
/* -------------------------------------------------------------------------- */

function CommandPalette({ open, onClose, items, onSelect }) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef(null);

  const results = useMemo(() => {
    const text = query.trim().toLowerCase();

    return items.filter(
      (item) =>
        !text ||
        item.label.toLowerCase().includes(text) ||
        item.group.toLowerCase().includes(text)
    );
  }, [items, query]);

  useEffect(() => {
    if (!open) return;

    setQuery("");
    setIndex(0);

    const timer = window.setTimeout(
      () => inputRef.current?.focus(),
      50
    );

    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    setIndex(0);
  }, [query]);

  if (!open) return null;

  const onKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();

      setIndex((value) =>
        results.length ? (value + 1) % results.length : 0
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();

      setIndex((value) =>
        results.length
          ? (value - 1 + results.length) % results.length
          : 0
      );
    } else if (event.key === "Enter") {
      event.preventDefault();

      if (results[index]) onSelect(results[index]);
    } else if (event.key === "Escape") {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center bg-slate-900/40 p-4 pt-[12vh] backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search admin pages"
        className="w-full max-w-lg overflow-hidden rounded-3xl border border-line bg-surface-white shadow-[0_24px_70px_rgba(9,20,38,0.35)]"
      >
        <div className="flex items-center gap-3 border-b border-line-soft px-4">
          <Search size={17} className="shrink-0 text-content-subtle" />

          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Jump to a page"
            aria-label="Search pages"
            className="h-14 min-w-0 flex-1 bg-transparent text-sm font-medium text-content outline-none placeholder:text-content-subtle"
          />

          <kbd className="rounded-md border border-line bg-surface-muted px-1.5 py-0.5 text-[10px] font-bold text-content-muted">
            Esc
          </kbd>
        </div>

        <ul role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <li className="px-4 py-8 text-center text-sm text-content-muted">
              No pages match “{query}”.
            </li>
          ) : (
            results.map((item, position) => {
              const Icon = item.icon;
              const active = position === index;

              return (
                <li key={item.path} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onMouseEnter={() => setIndex(position)}
                    onClick={() => onSelect(item)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                      active
                        ? "bg-brand text-white"
                        : "text-content hover:bg-surface-muted"
                    }`}
                  >
                    <Icon
                      size={17}
                      className={active ? "text-brand-mint" : "text-content-muted"}
                    />

                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">
                        {item.label}
                      </span>

                      <span
                        className={`block text-[11px] ${
                          active ? "text-white/70" : "text-content-subtle"
                        }`}
                      >
                        {item.group}
                      </span>
                    </span>

                    {active && (
                      <CornerDownLeft size={14} className="text-white/70" />
                    )}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* ADMIN LAYOUT                                                               */
/* -------------------------------------------------------------------------- */

export default function AdminLayout() {
  const { admin, signOut } = useAdminAuth();
  const navCounts = useNavCounts("admin", Boolean(admin));

  const navigate = useNavigate();
  const location = useLocation();
  const isDesktop = useIsDesktop();

  const inAnalytics = isAnalyticsPath(location.pathname);
  const lastMainPath = useRef("/admin");

  useEffect(() => {
    if (!isAnalyticsPath(location.pathname)) {
      lastMainPath.current = location.pathname + location.search;
    }
  }, [location.pathname, location.search]);

  const backToMain = useCallback(() => {
    navigate(lastMainPath.current || "/admin");
  }, [navigate]);

  const [rail, setRail] = useState(() =>
    readJson(SIDEBAR_KEY, false)
  );

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const accountRef = useRef(null);

  const name = getAdminName(admin);
  const role = getAdminRole(admin);
  const initials = getInitials(name);

  const closeAccount = useCallback(
    () => setAccountOpen(false),
    []
  );

  useOutsideClose(accountRef, accountOpen, closeAccount);

  /* Toggle desktop sidebar */

  const toggleRail = useCallback(() => {
    setRail((previous) => {
      const next = !previous;
      writeJson(SIDEBAR_KEY, next);
      return next;
    });
  }, []);

  /* Accessible pages */

  const pages = useMemo(
    () =>
      [...NAVIGATION, ...ANALYTICS_GROUPS.map((g) => ({ ...g, title: `Analytics · ${g.title}` }))].flatMap((group) =>
        group.items
          .filter((item) => canAccess(admin, item.permission))
          .map((item) => ({
            ...item,
            group: group.title,
          }))
      ),
    [admin]
  );

  /* Current page */

  const currentPage = useMemo(() => {
    const matches = pages.filter((item) =>
      item.exact
        ? location.pathname === item.path
        : location.pathname === item.path ||
          location.pathname.startsWith(`${item.path}/`)
    );

    return (
      matches.sort((a, b) => b.path.length - a.path.length)[0] || {
        label: "Administration",
        path: "/admin",
        group: "Admin",
      }
    );
  }, [pages, location.pathname]);

  /* Route changes */

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  /* Browser title */

  useEffect(() => {
    document.title = `${currentPage.label} · ${inAnalytics ? "Analytics · " : ""}ERANDER Admin`;
  }, [currentPage.label, inAnalytics]);

  /* Lock body scroll when mobile drawer opens */

  useEffect(() => {
    if (!mobileOpen) return undefined;

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  /* Close mobile drawer on desktop */

  useEffect(() => {
    if (isDesktop) setMobileOpen(false);
  }, [isDesktop]);

  /* Keyboard shortcuts */

  useEffect(() => {
    const onKeyDown = (event) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setPaletteOpen((value) => !value);
        return;
      }

      if (
        event.key !== "[" ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }

      const tag = event.target?.tagName;

      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
      if (event.target?.isContentEditable) return;

      if (isDesktop) toggleRail();
    };

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isDesktop, toggleRail]);

  /* Logout */

  async function logout() {
    setLoggingOut(true);

    try {
      await signOut();

      toast.success("Signed out of the admin workspace.");

      navigate("/admin/login", {
        replace: true,
      });
    } catch (error) {
      toast.error(error.message || "Unable to sign out.");
    } finally {
      setLoggingOut(false);
      setAccountOpen(false);
    }
  }

  const sidebarProps = {
    analytics: inAnalytics,
    search: location.search,
    onBackToMain: () => {
      setMobileOpen(false);
      backToMain();
    },
    admin,
    name,
    role,
    initials,
    onReturn: () => navigate("/dashboard"),
    onLogout: logout,
  };

  /* Sidebar dimensions */

  const desktopSidebarWidth = rail ? 76 : 272;

  return (
    <NavCountsContext.Provider value={navCounts}>
    <div className="min-h-screen w-full bg-surface-muted/40 text-content">

      {/* SKIP NAVIGATION */}

      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        Skip to content
      </a>

      {/* ------------------------------------------------------------------ */}
      {/* FIXED DESKTOP SIDEBAR                                               */}
      {/* ------------------------------------------------------------------ */}

      {isDesktop && (
        <aside
          aria-label="Sidebar"
          className="fixed left-0 top-0 z-40 hidden h-screen border-r border-line bg-surface-white md:block print:hidden"
          style={{
            width: `${desktopSidebarWidth}px`,
          }}
        >
          <SidebarBody
            {...sidebarProps}
            compact={rail}
            mobile={false}
          />
        </aside>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* SIDEBAR COLLAPSE BUTTON                                             */}
      {/* ------------------------------------------------------------------ */}

      {isDesktop && (
        <button
          type="button"
          onClick={toggleRail}
          aria-label={rail ? "Expand sidebar" : "Collapse sidebar"}
          title={rail ? "Expand sidebar" : "Collapse sidebar"}
          className="fixed top-1/2 z-50 hidden print:hidden h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface-white text-content-muted shadow-md transition hover:bg-surface-muted md:flex"
          style={{
            left: `${desktopSidebarWidth}px`,
          }}
        >
          {rail ? (
            <PanelLeftOpen size={18} />
          ) : (
            <PanelLeftClose size={18} />
          )}
        </button>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* MOBILE OVERLAY                                                      */}
      {/* ------------------------------------------------------------------ */}

      {!isDesktop && (
        <div
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
          className={`fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] transition-opacity duration-300 ${
            mobileOpen
              ? "opacity-100"
              : "pointer-events-none opacity-0"
          }`}
        />
      )}

      {/* ------------------------------------------------------------------ */}
      {/* MOBILE SIDEBAR                                                      */}
      {/* ------------------------------------------------------------------ */}

      {!isDesktop && (
        <aside
          aria-label="Navigation drawer"
          aria-hidden={!mobileOpen}
          className={`fixed inset-y-0 left-0 z-50 w-[288px] max-w-[85vw] bg-surface-white shadow-2xl transition-[transform,visibility] duration-300 ease-in-out ${
            mobileOpen
              ? "visible translate-x-0"
              : "invisible -translate-x-full"
          }`}
        >
          <SidebarBody
            {...sidebarProps}
            compact={false}
            mobile
            onClose={() => setMobileOpen(false)}
            onNavigate={() => setMobileOpen(false)}
            onReturn={() => {
              setMobileOpen(false);
              navigate("/dashboard");
            }}
          />
        </aside>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* MAIN WORKSPACE                                                      */}
      {/* ------------------------------------------------------------------ */}

      <div
        className="admin-shell-main flex min-h-screen min-w-0 flex-col transition-[margin] duration-300"
        style={{
          marginLeft: isDesktop ? `${desktopSidebarWidth}px` : "0px",
        }}
      >

        {/* TOP NAVBAR */}

        <header className="sticky top-0 z-[40] h-16 shrink-0 border-b border-line bg-surface-white/85 backdrop-blur print:hidden">
          <div className="flex h-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">

            {/* LEFT SIDE */}

            <div className="flex min-w-0 items-center gap-2 sm:gap-3">

              {!isDesktop && (
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Open navigation"
                  className="rounded-xl p-2 text-content-muted hover:bg-surface-muted"
                >
                  <Menu size={21} />
                </button>
              )}

              <div className="min-w-0">
                <nav
                  aria-label="Breadcrumb"
                  className="hidden items-center gap-1.5 text-[11px] font-medium text-content-subtle sm:flex"
                >
                  <span>ERANDER</span>

                  <ChevronRight size={11} />

                  <span>Admin</span>

                  {inAnalytics && (
                    <>
                      <ChevronRight size={11} />
                      <span className="text-content-muted">Analytics</span>
                    </>
                  )}

                  {!inAnalytics && currentPage.path !== "/admin" && (
                    <>
                      <ChevronRight size={11} />

                      <span className="text-content-muted">
                        {currentPage.group}
                      </span>
                    </>
                  )}
                </nav>

                <h1 className="truncate text-[15px] font-extrabold tracking-tight text-content sm:text-base">
                  {currentPage.label}
                </h1>
              </div>
            </div>

            {/* RIGHT SIDE */}

            <div className="flex items-center gap-1.5 sm:gap-2">

              {/* SEARCH */}

              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label="Search pages"
                className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface-white px-3 text-sm text-content-muted hover:bg-surface-muted md:w-56 md:justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  <Search size={16} />

                  <span className="hidden md:inline">
                    Search pages
                  </span>
                </span>

                <kbd className="hidden rounded-md border border-line bg-surface-muted px-1.5 py-0.5 text-[10px] font-bold md:inline">
                  Ctrl K
                </kbd>
              </button>

              {/* SESSION STATUS */}

              <div className="hidden items-center gap-2 rounded-full bg-brand-pale px-3 py-2 xl:flex">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-50" />

                  <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
                </span>

                <span className="text-[11px] font-bold text-success-dark">
                  Secure session
                </span>
              </div>

              {/* NOTIFICATIONS */}

              <NotificationBell basePath="/admin/notifications" />

              <div className="mx-1 hidden h-7 w-px bg-line sm:block" />

              {/* ACCOUNT MENU */}

              <div ref={accountRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((value) => !value)}
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2.5 rounded-full p-1 hover:bg-surface-muted sm:pr-3"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-xs font-extrabold text-brand-mint">
                    {initials}
                  </span>

                  <span className="hidden min-w-0 text-left sm:block">
                    <span className="block max-w-[140px] truncate text-xs font-bold text-content">
                      {name}
                    </span>

                    <span className="block text-[10px] text-content-muted">
                      {role}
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
                    className="absolute right-0 top-full z-50 mt-2 w-[270px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-line bg-surface-white shadow-erander-pop"
                  >
                    <div className="border-b border-line-soft bg-surface-muted/60 p-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-extrabold text-brand-mint">
                          {initials}
                        </span>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-content">
                            {name}
                          </p>

                          <p className="truncate text-[11px] text-content-muted">
                            {admin?.email}
                          </p>
                        </div>
                      </div>

                      <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-brand-pale px-2.5 py-1 text-[10px] font-bold text-success-dark">
                        <ShieldCheck size={12} />
                        {role}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-b border-line-soft px-4 py-3">
                      <span className="text-xs font-semibold text-content-muted">Theme</span>
                      <ThemeSwitch />
                    </div>

                    <div className="p-2">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountOpen(false);
                          navigate("/admin/settings");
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
                        disabled={loggingOut}
                        onClick={logout}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <LogOut size={16} />

                        {loggingOut ? "Signing out" : "Sign out"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* ACTIVE ADMIN PAGE */}

        <main id="admin-main" className="min-w-0 flex-1">
          <div className="mx-auto w-full max-w-[1800px] p-4 sm:p-6 lg:p-8">
            <Outlet />
          </div>
        </main>

        {/* FOOTER */}

        <footer className="shrink-0 border-t border-line bg-surface-white px-5 py-4 sm:px-8 print:hidden">
          <div className="flex flex-col items-center justify-between gap-2 text-[11px] text-content-subtle sm:flex-row">
            <p>
              © {new Date().getFullYear()} ERANDER. All rights reserved.
            </p>

            <p className="font-semibold">
              Administrative control panel
            </p>
          </div>
        </footer>
      </div>

      {/* COMMAND PALETTE */}

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        items={pages}
        onSelect={(item) => {
          setPaletteOpen(false);
          navigate(item.path);
        }}
      />
    </div>
    </NavCountsContext.Provider>
  );
}