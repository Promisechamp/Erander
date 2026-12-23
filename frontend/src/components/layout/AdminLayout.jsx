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

/* -------------------------------------------------------------------------- */
/*                                    LOGO                                    */
/* -------------------------------------------------------------------------- */

const LOGO_LETTERS_PATH =
  "M 1179,131 L1166,131 L1165,132 L1161,132 L1155,134 L1148,138 L1142,145 L1140,144 L1140,134 L1107,134 L1107,248 L1140,248 L1140,187 L1141,186 L1141,182 L1144,176 L1152,168 L1167,163 L1179,163 Z M 1018,133 L1006,138 L997,144 L987,155 L980,168 L978,174 L978,178 L977,179 L977,184 L976,185 L976,197 L977,198 L977,204 L978,205 L979,212 L981,215 L982,219 L990,231 L1000,240 L1013,247 L1023,249 L1024,250 L1030,250 L1031,251 L1050,250 L1051,249 L1061,247 L1077,238 L1084,231 L1089,224 L1093,214 L1061,210 L1060,212 L1051,220 L1049,220 L1046,222 L1042,222 L1041,223 L1034,223 L1033,222 L1029,222 L1023,220 L1017,216 L1011,209 L1009,202 L1010,201 L1096,201 L1096,181 L1095,180 L1095,176 L1093,172 L1093,169 L1087,157 L1080,148 L1073,142 L1063,136 L1061,136 L1055,133 L1047,132 L1046,131 L1027,131 L1026,132 Z M 1009,177 L1013,169 L1018,164 L1025,160 L1031,159 L1032,158 L1041,158 L1054,163 L1060,169 L1063,175 L1063,178 L1062,179 L1010,179 Z M 818,140 L814,137 L802,132 L798,132 L797,131 L779,131 L765,136 L755,144 L754,143 L754,134 L721,134 L721,248 L754,248 L754,181 L757,172 L765,164 L772,161 L783,161 L789,163 L795,168 L798,173 L800,179 L800,248 L832,248 L833,247 L833,173 L832,172 L832,164 L831,163 L830,157 L826,149 Z M 593,151 L586,162 L586,164 L584,167 L581,176 L581,180 L580,181 L580,200 L581,201 L581,205 L582,206 L583,213 L586,218 L587,222 L593,231 L601,239 L614,247 L620,249 L623,249 L624,250 L630,250 L631,251 L640,251 L641,250 L646,250 L647,249 L653,248 L661,244 L665,241 L669,236 L671,237 L671,248 L703,248 L703,237 L704,236 L703,235 L703,212 L704,211 L704,203 L703,202 L703,134 L671,134 L671,144 L669,145 L665,140 L655,134 L649,132 L645,132 L644,131 L627,131 L626,132 L619,133 L606,139 Z M 638,160 L650,161 L660,166 L668,175 L671,183 L671,188 L672,189 L671,198 L669,204 L665,210 L655,218 L649,220 L643,220 L642,221 L632,219 L623,214 L616,206 L613,199 L613,193 L612,192 L613,183 L615,177 L619,171 L627,164 Z M 579,131 L567,131 L566,132 L562,132 L556,134 L549,138 L543,144 L541,143 L541,134 L508,134 L508,248 L540,248 L541,247 L541,185 L544,177 L547,173 L554,167 L562,164 L579,163 Z M 410,136 L399,143 L389,153 L386,157 L378,175 L377,188 L376,189 L377,203 L378,204 L379,211 L384,222 L388,228 L399,239 L411,246 L420,249 L431,250 L432,251 L442,251 L443,250 L450,250 L451,249 L459,248 L470,243 L476,239 L487,228 L494,214 L462,210 L456,217 L449,221 L442,222 L441,223 L434,223 L433,222 L426,221 L419,217 L413,211 L410,206 L409,202 L410,201 L493,201 L494,200 L497,200 L497,185 L496,184 L496,178 L494,174 L493,168 L488,158 L483,151 L476,144 L469,139 L455,133 L447,132 L446,131 L427,131 L426,132 L422,132 Z M 410,175 L415,167 L421,162 L428,159 L441,158 L453,162 L461,170 L464,178 L463,179 L411,179 L410,178 Z M 965,92 L933,92 L933,107 L932,108 L932,112 L933,113 L933,138 L931,143 L925,138 L912,132 L908,132 L907,131 L890,131 L872,137 L860,146 L852,156 L847,166 L844,175 L844,180 L843,181 L843,202 L844,203 L844,207 L847,216 L855,230 L865,240 L877,247 L883,249 L886,249 L887,250 L902,251 L903,250 L909,250 L918,247 L925,243 L931,237 L933,238 L933,248 L965,248 Z M 896,161 L907,160 L908,161 L915,162 L921,165 L928,172 L933,182 L934,194 L933,195 L932,202 L929,208 L921,216 L912,220 L906,220 L903,221 L902,220 L897,220 L888,216 L879,207 L875,198 L875,184 L879,174 L885,167 Z";

const LOGO_MARK_PATH =
  "M 306,89 L299,84 L283,76 L271,72 L268,72 L267,71 L263,71 L257,69 L251,69 L250,68 L239,68 L238,67 L213,68 L212,69 L205,69 L204,70 L199,70 L198,71 L194,71 L193,72 L186,73 L182,75 L179,75 L170,78 L160,83 L158,83 L139,93 L124,103 L113,112 L97,128 L89,138 L81,150 L72,169 L69,178 L69,181 L68,182 L67,193 L66,194 L66,210 L67,211 L67,218 L68,219 L68,222 L69,223 L69,226 L71,232 L72,232 L73,227 L81,213 L100,193 L120,180 L135,173 L142,171 L145,163 L153,151 L166,138 L174,132 L189,124 L204,119 L208,119 L209,118 L218,118 L219,117 L232,118 L233,119 L241,120 L252,125 L258,129 L263,134 L265,138 L258,142 L256,142 L251,145 L249,145 L236,151 L220,156 L217,158 L201,163 L198,165 L187,168 L184,170 L171,174 L168,176 L156,180 L151,183 L149,183 L144,186 L142,186 L123,196 L110,205 L104,210 L95,220 L91,226 L86,238 L86,251 L87,252 L87,255 L95,269 L106,280 L110,282 L116,287 L127,293 L129,293 L139,298 L148,301 L155,302 L156,303 L160,303 L166,305 L172,305 L173,306 L182,306 L183,307 L209,307 L210,306 L218,306 L219,305 L225,305 L226,304 L235,303 L236,302 L247,300 L259,296 L262,294 L267,293 L284,285 L286,283 L298,277 L318,262 L334,246 L343,234 L352,218 L283,218 L275,230 L266,239 L255,247 L238,255 L235,255 L230,257 L226,257 L225,258 L217,258 L216,259 L196,257 L180,251 L168,243 L161,236 L154,225 L155,222 L165,217 L170,216 L173,214 L178,213 L189,208 L204,203 L207,203 L249,189 L252,187 L266,183 L269,181 L284,176 L289,173 L295,171 L309,162 L319,152 L325,142 L326,136 L327,135 L327,121 L326,120 L325,113 L321,105 Z M 254,31 L231,31 L230,32 L219,32 L218,33 L210,33 L209,34 L204,34 L203,35 L198,35 L197,36 L188,37 L187,38 L172,41 L165,44 L162,44 L147,49 L144,51 L139,52 L129,57 L127,57 L99,71 L75,86 L56,101 L30,128 L17,147 L7,168 L4,177 L3,184 L2,185 L2,190 L1,191 L1,198 L0,199 L0,215 L1,216 L1,222 L2,223 L2,227 L3,228 L5,238 L15,259 L30,278 L42,289 L64,304 L84,314 L86,314 L94,318 L109,323 L112,323 L120,326 L139,329 L140,330 L146,330 L147,331 L185,333 L186,332 L200,332 L201,331 L208,331 L209,330 L215,330 L216,329 L225,328 L226,327 L237,325 L241,323 L244,323 L247,321 L258,318 L285,305 L302,294 L312,286 L302,293 L280,304 L278,304 L275,306 L270,307 L267,309 L255,313 L252,313 L240,317 L236,317 L235,318 L231,318 L225,320 L219,320 L218,321 L209,321 L208,322 L173,322 L172,321 L165,321 L164,320 L153,319 L152,318 L137,315 L125,311 L122,309 L120,309 L97,297 L78,283 L65,270 L52,252 L46,240 L41,225 L41,221 L39,215 L39,207 L38,206 L38,193 L39,192 L40,177 L41,176 L42,169 L46,157 L55,138 L59,133 L64,124 L72,114 L95,91 L112,78 L126,69 L155,54 L157,54 L172,47 L190,41 L197,40 L201,38 L214,36 L215,35 L219,35 L220,34 L232,33 L233,32 L241,32 L242,31 Z";

const LOGO_DOT_PATH =
  "M 306,0 L296,4 L285,14 L280,25 L279,39 L284,52 L287,56 L295,63 L307,68 L320,68 L331,64 L342,54 L348,42 L348,26 L346,20 L342,13 L332,4 L322,0 Z";

function Logo({ mark = false, className = "" }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={mark ? "0 0 353 334" : "0 0 1180 334"}
      className={className}
      role="img"
      aria-label="ERANDER"
    >
      <title>ERANDER</title>

      {mark ? null : (
        <path
          d={LOGO_LETTERS_PATH}
          fill="var(--erander-brand)"
          fillRule="evenodd"
        />
      )}

      <path
        d={LOGO_MARK_PATH}
        fill="var(--erander-brand)"
        fillRule="evenodd"
      />

      <path
        d={LOGO_DOT_PATH}
        fill="var(--erander-action)"
        fillRule="evenodd"
      />
    </svg>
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
            <Logo className="h-8 w-auto max-w-[110px]" />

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