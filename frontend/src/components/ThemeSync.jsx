import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";

import { useAuth } from "@/contexts/AuthContext";
import { useBusinessAuth } from "@/contexts/BusinessAuthContext";
import { THEME_OPTIONS, THEME_STORAGE_KEY, useTheme } from "@/contexts/ThemeContext";
import { getThemePreferences, saveThemePreference } from "@/services/profiles/profilesApi";

function hasLocalChoice() {
  try {
    return THEME_OPTIONS.includes(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return false;
  }
}

/**
 * Keeps the colour theme in step with the signed-in account.
 *  - Personal / erander users and business members: the choice is stored in
 *    profiles.preferences.theme, loaded after sign-in and saved on every change.
 *  - localStorage stays as a per-device cache so the page never flashes.
 *  - Admin and public pages are device-only.
 * Renders nothing.
 */
export default function ThemeSync() {
  const { user } = useAuth();
  const { business } = useBusinessAuth();
  const { applyPreference, setPersister } = useTheme();
  const { pathname } = useLocation();

  const inBusiness = pathname.startsWith("/business");
  const inAdmin = pathname.startsWith("/admin");
  const scope = inAdmin ? null : inBusiness ? (business ? "business" : null) : user ? "personal" : null;
  const identity = scope === "business" ? business?.id : scope === "personal" ? user?.id : null;

  useEffect(() => {
    if (!scope || !identity) {
      setPersister(null);
      return undefined;
    }

    let active = true;

    setPersister((next) => {
      saveThemePreference(scope, next).catch((error) => {
        if (active) toast.error(error?.message || "Your theme was applied here but could not be saved to your account.");
      });
    });

    (async () => {
      try {
        const response = await getThemePreferences(scope);
        if (!active) return;
        const saved = response?.data?.preferences?.theme;
        if (THEME_OPTIONS.includes(saved)) {
          applyPreference(saved);
        } else if (hasLocalChoice()) {
          // First sign-in since saving became account-wide: keep the device's choice.
          const local = window.localStorage.getItem(THEME_STORAGE_KEY);
          saveThemePreference(scope, local).catch(() => {});
        }
      } catch {
        // Offline or not yet available: the cached device choice keeps working.
      }
    })();

    return () => {
      active = false;
      setPersister(null);
    };
  }, [scope, identity, applyPreference, setPersister]);

  return null;
}
