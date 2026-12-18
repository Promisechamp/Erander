import React, {
  cloneElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { createPortal } from "react-dom";
import { Link } from "react-router-dom";

import {
  AnimatePresence,
  motion,
  useReducedMotion,
} from "framer-motion";

import {
  Check,
  LoaderCircle,
  MoreVertical,
  ChevronRight,
  Monitor,
} from "lucide-react";

// ---------------------------------------------------------
// Utilities
// ---------------------------------------------------------

const cn = (...classes) => classes.flat(Infinity).filter(Boolean).join(" ");

const VIEWPORT_PADDING = 12;
const MENU_GAP = 8;
const POSITION_EPSILON = 1;
const EASE = [0.22, 1, 0.36, 1];

const VALID_PLACEMENTS = ["auto", "top", "bottom", "left", "right", "center"];

const VALID_ALIGNMENTS = [
  "start", "center", "end", "left", "right",
  "top-left", "top-right", "bottom-left", "bottom-right",
];

const VALID_TONES = ["light", "dark"];

const isItemLoading = (item) => Boolean(item?.loading || item?.busy);
const isItemDisabled = (item) => Boolean(item?.disabled || isItemLoading(item));
const isItemActive = (item) => Boolean(item?.active ?? item?.checked);

const clamp = (value, min, max) =>
  Math.min(Math.max(value, min), Math.max(min, max));

const getViewportSize = () => ({
  width: window.visualViewport?.width ?? window.innerWidth,
  height: window.visualViewport?.height ?? window.innerHeight,
});

const getViewportOffset = () => ({
  left: window.visualViewport?.offsetLeft ?? 0,
  top: window.visualViewport?.offsetTop ?? 0,
});

// ---------------------------------------------------------
// Alignment normalization
// ---------------------------------------------------------

const normalizeAlign = (align) =>
  VALID_ALIGNMENTS.includes(align) ? align : "bottom-right";

const getOppositePlacement = (placement) => {
  const opposites = { top: "bottom", bottom: "top", left: "right", right: "left" };
  return opposites[placement] ?? placement;
};

const getPlacementOrder = (preferredPlacement) => {
  if (
    preferredPlacement &&
    preferredPlacement !== "auto" &&
    preferredPlacement !== "center"
  ) {
    return [
      preferredPlacement,
      getOppositePlacement(preferredPlacement),
      "bottom", "top", "right", "left",
    ].filter(
      (placement, index, list) =>
        VALID_PLACEMENTS.includes(placement) &&
        placement !== "auto" &&
        list.indexOf(placement) === index
    );
  }
  return ["bottom", "top", "right", "left"];
};

const getAvailableSpace = (placement, rect, viewport) => {
  switch (placement) {
    case "top": return rect.top - viewport.top - VIEWPORT_PADDING;
    case "bottom": return viewport.top + viewport.height - rect.bottom - VIEWPORT_PADDING;
    case "left": return rect.left - viewport.left - VIEWPORT_PADDING;
    case "right": return viewport.left + viewport.width - rect.right - VIEWPORT_PADDING;
    default: return 0;
  }
};

const getMotionOffset = (placement) => {
  switch (placement) {
    case "top": return { x: 0, y: 6 };
    case "left": return { x: 6, y: 0 };
    case "right": return { x: -6, y: 0 };
    case "center": return { x: 0, y: 4 };
    case "bottom":
    default: return { x: 0, y: -6 };
  }
};

// ---------------------------------------------------------
// Corner alignment helpers
// ---------------------------------------------------------

const CORNER_ALIGNMENTS = {
  "top-left": { vertical: "top", horizontal: "left" },
  "top-right": { vertical: "top", horizontal: "right" },
  "bottom-left": { vertical: "bottom", horizontal: "left" },
  "bottom-right": { vertical: "bottom", horizontal: "right" },
};

const getCornerAlignment = (align) => CORNER_ALIGNMENTS[align] ?? null;

// ---------------------------------------------------------
// Theme Swatch (matches ThemeDropdown)
// ---------------------------------------------------------

function MenuSwatch({ swatch, active, isDanger }) {
  if (!swatch) return null;

  const isLight = swatch === "light";
  const isDark = swatch === "dark";
  const isSystem = swatch === "system";

  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative flex h-9 w-9 shrink-0 overflow-hidden rounded-lg border transition-all duration-200",
        isDanger
          ? "border-danger-border"
          : active
            ? "border-action ring-2 ring-action/20"
            : "border-line/80 group-hover:border-action/40"
      )}
    >
      {isLight && (
        <span className="flex h-full w-full flex-col justify-between bg-[#f8fafc] p-1.5">
          <span className="h-1 w-3 rounded-full bg-[#cbd5e1]" />
          <span className="h-3 w-full rounded-[3px] border border-[#e2e8f0] bg-white shadow-2xs" />
        </span>
      )}

      {isDark && (
        <span className="flex h-full w-full flex-col justify-between bg-[#0f172a] p-1.5">
          <span className="h-1 w-3 rounded-full bg-[#475569]" />
          <span className="h-3 w-full rounded-[3px] border border-[#334155] bg-[#1e293b]" />
        </span>
      )}

      {isSystem && (
        <span className="relative h-full w-full">
          <span className="absolute inset-0 bg-[#f8fafc]" />
          <span
            className="absolute inset-0 bg-[#0f172a]"
            style={{ clipPath: "polygon(55% 0, 100% 0, 100% 100%, 45% 100%)" }}
          />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full border border-line/60 bg-surface-white/90 text-content shadow-2xs">
              <Monitor size={10} strokeWidth={2.5} />
            </span>
          </span>
        </span>
      )}
    </span>
  );
}

// ---------------------------------------------------------
// Positioning
// ---------------------------------------------------------

function calculateMenuPosition({
  triggerRect,
  menuRect,
  preferredPlacement,
  align,
  preferredMaxHeight,
}) {
  const viewportSize = getViewportSize();
  const viewportOffset = getViewportOffset();

  const viewport = {
    left: viewportOffset.left,
    top: viewportOffset.top,
    width: viewportSize.width,
    height: viewportSize.height,
  };

  const availableWidth = Math.max(120, viewport.width - VIEWPORT_PADDING * 2);
  const viewportAvailableHeight = Math.max(
    120,
    viewport.height - VIEWPORT_PADDING * 2
  );

  const availableHeight =
    typeof preferredMaxHeight === "number" && preferredMaxHeight > 0
      ? Math.min(viewportAvailableHeight, preferredMaxHeight)
      : viewportAvailableHeight;

  const menuWidth = Math.min(menuRect.width || 240, availableWidth);
  const menuHeight = Math.min(menuRect.height || 240, availableHeight);

  const cornerAlignment = getCornerAlignment(align);

  if (preferredPlacement === "center") {
    return {
      placement: "center",
      top: clamp(
        triggerRect.top + triggerRect.height / 2 - menuHeight / 2,
        viewport.top + VIEWPORT_PADDING,
        viewport.top + viewport.height - menuHeight - VIEWPORT_PADDING
      ),
      left: clamp(
        triggerRect.left + triggerRect.width / 2 - menuWidth / 2,
        viewport.left + VIEWPORT_PADDING,
        viewport.left + viewport.width - menuWidth - VIEWPORT_PADDING
      ),
      maxHeight: availableHeight,
      maxWidth: availableWidth,
      menuWidth,
    };
  }

  const placements = getPlacementOrder(preferredPlacement);

  const spaceCandidates = placements.map((placement, index) => ({
    placement,
    index,
    space: getAvailableSpace(placement, triggerRect, viewport),
  }));

  const firstCandidate = spaceCandidates[0];
  const bestCandidate = spaceCandidates.reduce(
    (best, current) => (current.space > best.space ? current : best),
    firstCandidate
  );

  let placement = bestCandidate.placement;

  if (
    firstCandidate.space >= menuHeight + MENU_GAP &&
    ["top", "bottom"].includes(firstCandidate.placement)
  ) {
    placement = firstCandidate.placement;
  } else if (
    firstCandidate.space >= menuWidth + MENU_GAP &&
    ["left", "right"].includes(firstCandidate.placement)
  ) {
    placement = firstCandidate.placement;
  }

  let top = triggerRect.bottom + MENU_GAP;
  let left = triggerRect.left;

  switch (placement) {
    case "top":
      top = triggerRect.top - menuHeight - MENU_GAP;
      break;
    case "left":
      top = triggerRect.top + triggerRect.height / 2 - menuHeight / 2;
      left = triggerRect.left - menuWidth - MENU_GAP;
      break;
    case "right":
      top = triggerRect.top + triggerRect.height / 2 - menuHeight / 2;
      left = triggerRect.right + MENU_GAP;
      break;
    case "bottom":
    default:
      top = triggerRect.bottom + MENU_GAP;
      break;
  }

  if (cornerAlignment) {
    top =
      cornerAlignment.vertical === "top"
        ? triggerRect.top
        : triggerRect.bottom - menuHeight;
    left =
      cornerAlignment.horizontal === "left"
        ? triggerRect.left
        : triggerRect.right - menuWidth;
  } else {
    if (placement === "top" || placement === "bottom") {
      switch (align) {
        case "start":
        case "left":
          left = triggerRect.left;
          break;
        case "center":
          left = triggerRect.left + triggerRect.width / 2 - menuWidth / 2;
          break;
        case "end":
        case "right":
        default:
          left = triggerRect.right - menuWidth;
          break;
      }
    }
    if (placement === "left" || placement === "right") {
      switch (align) {
        case "start":
          top = triggerRect.top;
          break;
        case "end":
          top = triggerRect.bottom - menuHeight;
          break;
        case "center":
        case "left":
        case "right":
        default:
          top = triggerRect.top + triggerRect.height / 2 - menuHeight / 2;
          break;
      }
    }
  }

  top = clamp(
    top,
    viewport.top + VIEWPORT_PADDING,
    viewport.top + viewport.height - menuHeight - VIEWPORT_PADDING
  );
  left = clamp(
    left,
    viewport.left + VIEWPORT_PADDING,
    viewport.left + viewport.width - menuWidth - VIEWPORT_PADDING
  );

  return {
    placement,
    top,
    left,
    maxHeight: availableHeight,
    maxWidth: availableWidth,
    menuWidth,
  };
}

// ---------------------------------------------------------
// ActionMenu
// ---------------------------------------------------------

export default function ActionMenu({
  items = [],
  menuHeader,
  footerLabel,
  footerValue,
  placement = "auto",
  align = "bottom-right",
  triggerIcon: TriggerIcon = MoreVertical,
  triggerSize = 16,
  triggerLabel,
  trigger = null,
  tone = "light",
  buttonClassName = "",
  menuClassName = "",
  ariaLabel = "Open actions",
  direction,
  disabled = false,
  hidden = false,
  menuWidth = 240,
  maxHeight,
  minHeight,
  closeOnSelect = true,
  open: openProp,
  onOpenChange,
}) {
  const generatedId = useId();
  const menuId = `action-menu-${generatedId.replace(/:/g, "")}`;

  const shouldReduceMotion = useReducedMotion();

  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const firstOpenRef = useRef(false);
  const animationFrameRef = useRef(null);

  const isControlled = openProp !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const open = isControlled ? openProp : internalOpen;

  const [position, setPosition] = useState(null);
  const [positionReady, setPositionReady] = useState(false);

  const normalizedAlign = normalizeAlign(align);
  const requestedPlacement = direction ?? placement;
  const normalizedTone = VALID_TONES.includes(tone) ? tone : "light";

  const safePlacement = VALID_PLACEMENTS.includes(requestedPlacement)
    ? requestedPlacement
    : "auto";

  const normalizedItems = useMemo(() => {
    const visible = items.filter((item) => item && !item.hidden);
    const cleaned = [];
    for (const item of visible) {
      if (item.divider) {
        if (!cleaned.length) continue;
        if (cleaned[cleaned.length - 1].divider) continue;
        cleaned.push(item);
      } else {
        cleaned.push(item);
      }
    }
    while (cleaned.length && cleaned[cleaned.length - 1].divider) {
      cleaned.pop();
    }
    return cleaned;
  }, [items]);

  const hasBusyItems = normalizedItems.some(
    (item) => !item.divider && !item.header && isItemLoading(item)
  );

  const busyRef = useRef(false);
  busyRef.current = hasBusyItems;

  const hasActionableItems = useMemo(
    () =>
      normalizedItems.some(
        (item) =>
          !item.divider &&
          !item.header &&
          (isItemLoading(item) || !isItemDisabled(item))
      ),
    [normalizedItems]
  );

  const setMenuOpen = useCallback(
    (nextOpen, { force = false } = {}) => {
      if (!nextOpen && busyRef.current && !force) return;

      if (!isControlled) setInternalOpen(nextOpen);
      onOpenChange?.(nextOpen);

      if (!nextOpen) {
        setPositionReady(false);
        setPosition(null);
      }
    },
    [isControlled, onOpenChange]
  );

  useEffect(() => {
    if (open && (hidden || disabled || !hasActionableItems)) {
      setMenuOpen(false);
    }
  }, [open, hidden, disabled, hasActionableItems, setMenuOpen]);

  // -------------------------------------------------------
  // Position updates
  // -------------------------------------------------------

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return;

    const triggerRect = trigger.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();

    const nextPosition = calculateMenuPosition({
      triggerRect,
      menuRect,
      preferredPlacement: safePlacement,
      align: normalizedAlign,
      preferredMaxHeight: maxHeight,
    });

    setPosition((current) => {
      if (
        current &&
        current.placement === nextPosition.placement &&
        Math.abs(current.top - nextPosition.top) < POSITION_EPSILON &&
        Math.abs(current.left - nextPosition.left) < POSITION_EPSILON &&
        current.maxHeight === nextPosition.maxHeight &&
        current.maxWidth === nextPosition.maxWidth &&
        current.menuWidth === nextPosition.menuWidth
      ) {
        return current;
      }
      return nextPosition;
    });

    setPositionReady(true);
  }, [safePlacement, normalizedAlign, maxHeight]);

  const schedulePositionUpdate = useCallback(() => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    animationFrameRef.current = requestAnimationFrame(() => {
      animationFrameRef.current = null;
      updatePosition();
    });
  }, [updatePosition]);

  useLayoutEffect(() => {
    if (!open) return undefined;

    updatePosition();

    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return undefined;

    window.addEventListener("scroll", schedulePositionUpdate, true);
    window.addEventListener("resize", schedulePositionUpdate);
    window.visualViewport?.addEventListener("resize", schedulePositionUpdate);
    window.visualViewport?.addEventListener("scroll", schedulePositionUpdate);

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(schedulePositionUpdate)
        : null;

    resizeObserver?.observe(trigger);
    resizeObserver?.observe(menu);

    let previousRect = null;
    let trackingFrame = null;
    let cancelled = false;

    const trackTrigger = () => {
      if (cancelled || !triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const nextRect = {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      };
      const moved =
        !previousRect ||
        Math.abs(previousRect.top - nextRect.top) > 0.5 ||
        Math.abs(previousRect.left - nextRect.left) > 0.5 ||
        Math.abs(previousRect.width - nextRect.width) > 0.5 ||
        Math.abs(previousRect.height - nextRect.height) > 0.5;
      if (moved) {
        previousRect = nextRect;
        schedulePositionUpdate();
      }
      trackingFrame = requestAnimationFrame(trackTrigger);
    };

    trackingFrame = requestAnimationFrame(trackTrigger);

    return () => {
      cancelled = true;
      window.removeEventListener("scroll", schedulePositionUpdate, true);
      window.removeEventListener("resize", schedulePositionUpdate);
      window.visualViewport?.removeEventListener("resize", schedulePositionUpdate);
      window.visualViewport?.removeEventListener("scroll", schedulePositionUpdate);
      resizeObserver?.disconnect();
      if (trackingFrame !== null) cancelAnimationFrame(trackingFrame);
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [open, schedulePositionUpdate, updatePosition]);

  // -------------------------------------------------------
  // Close on outside click, Escape & keyboard navigation
  // -------------------------------------------------------

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      const target = event.target;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setMenuOpen(false);
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setMenuOpen(false);
        requestAnimationFrame(() => {
          triggerRef.current?.focus();
        });
        return;
      }

      if (event.key === "Tab") {
        setMenuOpen(false);
        return;
      }

      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        return;
      }

      const menu = menuRef.current;
      if (!menu) return;

      const elements = Array.from(
        menu.querySelectorAll(
          '[role="menuitem"]:not([aria-disabled="true"]), [role="menuitemradio"]:not([aria-disabled="true"])'
        )
      ).filter((element) => !element.hasAttribute("data-menu-divider"));

      if (!elements.length) return;

      const activeIndex = elements.indexOf(document.activeElement);
      let nextIndex = activeIndex;

      if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = elements.length - 1;
      } else if (event.key === "ArrowDown") {
        nextIndex = activeIndex < 0 ? 0 : (activeIndex + 1) % elements.length;
      } else if (event.key === "ArrowUp") {
        nextIndex =
          activeIndex < 0
            ? elements.length - 1
            : (activeIndex - 1 + elements.length) % elements.length;
      }

      event.preventDefault();
      elements[nextIndex]?.focus();
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, setMenuOpen]);

  // -------------------------------------------------------
  // Focus management
  // -------------------------------------------------------

  useEffect(() => {
    if (!open) {
      firstOpenRef.current = false;
      return undefined;
    }
    if (firstOpenRef.current) return undefined;
    firstOpenRef.current = true;

    const focusFirstItem = () => {
      const menu = menuRef.current;
      if (!menu) return;
      const firstItem = menu.querySelector(
        '[role="menuitem"]:not([aria-disabled="true"]), [role="menuitemradio"]:not([aria-disabled="true"])'
      );
      firstItem?.focus({ preventScroll: true });
    };

    const frame = requestAnimationFrame(focusFirstItem);
    return () => cancelAnimationFrame(frame);
  }, [open]);

  // -------------------------------------------------------
  // Action handling
  // -------------------------------------------------------

  const handleItemSelect = async (item, event) => {
    if (isItemDisabled(item)) return;

    const shouldClose = item.closeOnSelect ?? closeOnSelect;

    try {
      await item.onClick?.(event);

      if (shouldClose) {
        setMenuOpen(false, { force: true });
      }
    } catch (error) {
      console.error("Action menu item failed:", error);
    }
  };

  // -------------------------------------------------------
  // Animation variants
  // -------------------------------------------------------

  const motionOffset = getMotionOffset(position?.placement ?? safePlacement);

  const menuVariants = {
    hidden: {
      opacity: 0,
      scale: shouldReduceMotion ? 1 : 0.95,
      x: shouldReduceMotion ? 0 : motionOffset.x,
      y: shouldReduceMotion ? 0 : motionOffset.y,
    },
    visible: {
      opacity: 1,
      scale: 1,
      x: 0,
      y: 0,
      transition: {
        duration: shouldReduceMotion ? 0 : 0.18,
        ease: EASE,
      },
    },
    exit: {
      opacity: 0,
      scale: shouldReduceMotion ? 1 : 0.96,
      y: shouldReduceMotion ? 0 : motionOffset.y * 0.6,
      transition: {
        duration: shouldReduceMotion ? 0 : 0.12,
        ease: "easeOut",
      },
    },
  };

  // -------------------------------------------------------
  // Menu item rendering
  // -------------------------------------------------------

  const renderMenuItem = (item, index) => {
    if (item.divider) {
      return (
        <div
          key={item.id ?? `divider-${index}`}
          data-menu-divider=""
          role="separator"
          className={cn("mx-1.5 my-1.5 border-t border-line/70", item.className)}
        />
      );
    }

    if (item.header) {
      return (
        <div
          key={item.id ?? `header-${index}`}
          className={cn("px-2.5 pt-1.5 pb-1", item.className)}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-content-muted">
            {item.header}
          </span>
        </div>
      );
    }

    const Icon = item.icon;
    const isLoading = isItemLoading(item);
    const isDanger = Boolean(item.danger);
    const isDisabled = isItemDisabled(item);
    const isActive = isItemActive(item);
    const isRadio = item.role === "menuitemradio" || typeof item.checked === "boolean";
    const isLink = Boolean(item.to && !isDisabled);
    const hasSwatch = Boolean(item.swatch);

    const itemClassName = cn(
      "group relative flex w-full items-center gap-3",
      hasSwatch ? "rounded-xl px-2 py-2" : "rounded-xl px-2.5 py-2",
      "text-left text-sm leading-tight outline-none select-none",
      "transition-colors duration-150",
      "focus-visible:ring-2 focus-visible:ring-action",
      isDanger
        ? "text-danger-text hover:bg-danger-soft focus-visible:bg-danger-soft"
        : isActive
          ? "bg-action-soft/60 text-content"
          : "text-content-muted hover:bg-surface-muted hover:text-content",
      isDisabled && "cursor-not-allowed opacity-50 hover:bg-transparent",
      item.className
    );

    const iconClassName = cn(
      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-150",
      isDanger
        ? "bg-danger-soft text-danger"
        : isActive
          ? "bg-action text-[var(--erander-action-foreground)]"
          : "bg-surface-muted text-content-muted group-hover:bg-action-soft group-hover:text-action"
    );

    const content = (
      <>
        {hasSwatch ? (
          <MenuSwatch swatch={item.swatch} active={isActive} isDanger={isDanger} />
        ) : (
          (isLoading || Icon) && (
            <span className={iconClassName} aria-hidden="true">
              {isLoading ? (
                <LoaderCircle size={15} className="animate-spin" />
              ) : (
                <Icon size={16} strokeWidth={2} />
              )}
            </span>
          )
        )}

        <span className="min-w-0 flex-1">
          <span
            className={cn(
              "block truncate text-sm leading-tight",
              isActive ? "font-bold text-content" : "font-semibold"
            )}
            aria-live="polite"
            aria-atomic="true"
          >
            {item.label}
          </span>

          {item.description && (
            <span
              className={cn(
                "mt-0.5 block truncate text-[11px] leading-4",
                isDanger
                  ? "text-[color:color-mix(in_srgb,var(--erander-danger)_80%,transparent)]"
                  : "text-content-muted"
              )}
            >
              {item.description}
            </span>
          )}
        </span>

        {isRadio ? (
          <span
            aria-hidden="true"
            className={cn(
              "flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-all duration-200",
              isActive
                ? "scale-100 bg-action text-[var(--erander-action-foreground)] opacity-100"
                : "scale-75 opacity-0"
            )}
          >
            <Check size={12} strokeWidth={3} />
          </span>
        ) : (
          isActive && (
            <span
              aria-hidden="true"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-action text-[var(--erander-action-foreground)]"
            >
              <Check size={12} strokeWidth={3} />
            </span>
          )
        )}

        {item.external && (
          <ChevronRight
            size={14}
            className="shrink-0 text-content-subtle transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        )}
      </>
    );

    const commonProps = {
      key: item.id ?? item.key ?? `item-${index}`,
      className: itemClassName,
      role: isRadio ? "menuitemradio" : "menuitem",
      "aria-checked": isRadio ? isActive : undefined,
      tabIndex: isDisabled ? -1 : 0,
      "aria-disabled": isDisabled ? "true" : undefined,
      "aria-busy": isLoading ? "true" : undefined,
      onClick: (event) => {
        if (isDisabled) {
          event.preventDefault();
          return;
        }
        handleItemSelect(item, event);
      },
      onKeyDown: (event) => {
        if (isDisabled && ["Enter", " "].includes(event.key)) {
          event.preventDefault();
        }
        item.onKeyDown?.(event);
      },
    };

    if (isLink) {
      return (
        <Link
          {...commonProps}
          to={item.to}
          target={item.target}
          rel={item.target === "_blank" ? "noopener noreferrer" : undefined}
        >
          {content}
        </Link>
      );
    }

    return (
      <button
        {...commonProps}
        type="button"
        disabled={Boolean(item.disabled) && !isLoading}
      >
        {content}
      </button>
    );
  };

  // -------------------------------------------------------
  // Trigger
  // -------------------------------------------------------

  const toneClasses =
    normalizedTone === "dark"
      ? open
        ? "border-surface-white bg-surface-white text-brand-navy"
        : "border-transparent bg-[color-mix(in_srgb,var(--erander-white)_10%,transparent)] text-content-inverse hover:bg-[color-mix(in_srgb,var(--erander-white)_20%,transparent)] focus-visible:ring-brand-mint focus-visible:ring-offset-brand-navy"
      : open
        ? "border-action bg-surface-white text-content shadow-sm ring-2 ring-action/15"
        : "border-line bg-surface-muted/70 text-content hover:border-action/60 hover:bg-surface-white focus-visible:ring-action focus-visible:ring-offset-surface-white";

  const triggerClasses = cn(
    "relative inline-flex shrink-0 items-center justify-center",
    triggerLabel ? "gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold" : "rounded-xl",
    "border transition-all duration-200 ease-out",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
    "disabled:pointer-events-none disabled:opacity-40",
    "active:scale-[0.98]",
    toneClasses,
    buttonClassName
  );

  const defaultTrigger = (
    <button
      ref={triggerRef}
      type="button"
      className={triggerClasses}
      style={{ minWidth: 36, minHeight: 36 }}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={open ? menuId : undefined}
      title={ariaLabel}
      onClick={() => {
        if (disabled) return;
        setMenuOpen(!open);
      }}
    >
      <TriggerIcon
        size={triggerSize}
        strokeWidth={2}
        className={cn("transition-transform duration-200", open && "rotate-90")}
        aria-hidden="true"
      />

      {triggerLabel && <span>{triggerLabel}</span>}

      <span className="sr-only">
        {open ? "Close actions menu" : ariaLabel}
      </span>
    </button>
  );

  const customTrigger =
    trigger && React.isValidElement(trigger)
      ? cloneElement(trigger, {
          ref: triggerRef,
          "aria-haspopup": "menu",
          "aria-expanded": open,
          "aria-controls": open ? menuId : undefined,
          "aria-label": trigger.props?.["aria-label"] ?? ariaLabel,
          onClick: (event) => {
            trigger.props?.onClick?.(event);
            if (event.defaultPrevented) return;
            if (disabled) return;
            setMenuOpen(!open);
          },
        })
      : null;

  // -------------------------------------------------------
  // Menu
  // -------------------------------------------------------

  const resolvedMaxHeight =
    typeof maxHeight === "number" && maxHeight > 0
      ? Math.min(maxHeight, position?.maxHeight ?? maxHeight)
      : position?.maxHeight ?? "calc(100vh - 24px)";

  const resolvedMinHeight =
    typeof minHeight === "number" && minHeight > 0
      ? Math.min(minHeight, resolvedMaxHeight)
      : undefined;

  const hasFooter = Boolean(footerLabel || footerValue);

  const menu = (
    <AnimatePresence
      onExitComplete={() => {
        setPosition(null);
        setPositionReady(false);
      }}
    >
      {open && (
        <motion.div
          key="action-menu"
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={menuHeader || "Available actions"}
          initial="hidden"
          animate="visible"
          exit="exit"
          variants={menuVariants}
          style={{
            position: "fixed",
            top: position?.top ?? -10000,
            left: position?.left ?? -10000,
            width: position?.menuWidth ?? menuWidth,
            maxWidth: position?.maxWidth ?? "calc(100vw - 24px)",
            maxHeight: resolvedMaxHeight,
            minHeight: resolvedMinHeight,
            visibility: positionReady ? "visible" : "hidden",
            zIndex: 9999,
            transformOrigin:
              position?.placement === "bottom"
                ? normalizedAlign.includes("left") || normalizedAlign === "start"
                  ? "top left"
                  : "top right"
                : "center center",
          }}
          className={cn(
            "flex flex-col overflow-hidden",
            "rounded-2xl border border-line bg-surface-white p-1.5",
            "shadow-xl ring-1 ring-black/5",
            menuClassName
          )}
        >
          {menuHeader && (
            <div className="px-2.5 pt-1.5 pb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-content-muted">
                {menuHeader}
              </span>
            </div>
          )}

          <div
            className={cn(
              "min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain",
              "[scrollbar-width:thin]"
            )}
          >
            {normalizedItems.length > 0 ? (
              normalizedItems.map(renderMenuItem)
            ) : (
              <div className="px-3 py-6 text-center">
                <p className="text-[13px] font-medium text-content-muted">
                  No actions available
                </p>
              </div>
            )}
          </div>

          {hasFooter && (
            <div className="mt-1.5 flex items-center justify-between border-t border-line/70 px-2.5 pt-2 pb-1 text-[11px] text-content-muted">
              <span>{footerLabel ?? "Status"}</span>
              <span className="inline-flex items-center gap-1.5 font-semibold capitalize text-content">
                <span className="h-1.5 w-1.5 rounded-full bg-action" />
                {footerValue}
              </span>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (hidden) return null;

  return (
    <>
      {customTrigger ?? defaultTrigger}
      {typeof document !== "undefined" && createPortal(menu, document.body)}
    </>
  );
}
