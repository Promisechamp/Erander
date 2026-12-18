import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getMyPreferences, updateMyPreferences } from "@/services/profiles/profilesApi";

/**
 * Theme preference: "light" | "dark" | "system".
 * The resolved theme is written to <html data-theme="light|dark"> and all
 * colours come from CSS variables in index.css, so no component needs to
 * know which theme is active.
 */

export const THEME_STORAGE_KEY = "erander.theme";
export const THEME_OPTIONS = ["light", "dark", "system"];

const META_COLOR = { light: "#0b3d2e", dark: "#0f1729" };

const ThemeContext = createContext(null);

function readPreference() {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return THEME_OPTIONS.includes(value) ? value : "system";
  } catch {
    return "system";
  }
}

function systemTheme() {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(resolved, animate) {
  const root = document.documentElement;

  if (animate) {
    root.classList.add("theme-transition");
    window.setTimeout(() => root.classList.remove("theme-transition"), 300);
  }

  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", META_COLOR[resolved]);
}

export function ThemeProvider({ children }) {
  const [preference, setPreferenceState] = useState(readPreference);
  const [system, setSystem] = useState(() => (typeof window === "undefined" ? "light" : systemTheme()));
  const [forced, setForced] = useState(null);
  const [loaded, setLoaded] = useState(false);

  const resolved = forced || (preference === "system" ? system : preference);

  // Load the authenticated account preference; local storage is the fast first-paint fallback.
  useEffect(() => {
    let active = true;
    const loadSavedTheme = () => getMyPreferences().then((response) => {
      const saved = response?.data?.preferences?.theme;
      if (active && THEME_OPTIONS.includes(saved)) {
        setPreferenceState(saved);
        try { window.localStorage.setItem(THEME_STORAGE_KEY, saved); } catch { /* session still works */ }
      }
    }).catch(() => { /* use the cached preference when offline or signed out */ })
      .finally(() => { if (active) setLoaded(true); });
    loadSavedTheme();
    // Workspace changes also change the preference owner (personal profile vs business).
    window.addEventListener("erander:workspace-change", loadSavedTheme);
    return () => { active = false; window.removeEventListener("erander:workspace-change", loadSavedTheme); };
  }, []);

  // Follow the operating-system setting live.
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media) return undefined;

    const onChange = (event) => setSystem(event.matches ? "dark" : "light");
    media.addEventListener?.("change", onChange);
    return () => media.removeEventListener?.("change", onChange);
  }, []);

  // Keep several tabs in sync.
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === THEME_STORAGE_KEY) setPreferenceState(readPreference());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const [first, setFirst] = useState(true);
  useEffect(() => {
    applyTheme(resolved, !first);
    setFirst(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolved]);

  const setPreference = useCallback((next) => {
    if (!THEME_OPTIONS.includes(next)) return;
    setPreferenceState(next);
    try { window.localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* session still works */ }
    // Persist per profile or per active business workspace. The UI updates optimistically.
    updateMyPreferences({ theme: next }).catch(() => { /* cached locally; retry on next settings visit */ });
  }, []);

  const value = useMemo(
    () => ({ preference, resolved, setPreference, setForced, loaded }),
    [preference, resolved, setPreference, loaded],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside <ThemeProvider>.");
  return context;
}

/** Pin a page (e.g. the public landing page) to one theme while it is mounted. */
export function useForcedTheme(theme) {
  const { setForced } = useTheme();

  useEffect(() => {
    setForced(theme);
    return () => setForced(null);
  }, [theme, setForced]);
}
