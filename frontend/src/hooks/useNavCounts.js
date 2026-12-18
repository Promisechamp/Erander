import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { getNavCounts } from "@/services/navCounts/navCountsApi";

const POLL_MS = 60000;

/**
 * Live sidebar counters. Refreshes on mount, on every route change, when the
 * tab becomes visible again, and once a minute while visible.
 */
export default function useNavCounts(scope, enabled = true) {
  const [counts, setCounts] = useState({});
  const { pathname } = useLocation();
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    const ticket = ++latest.current;
    const next = await getNavCounts(scope);
    if (ticket === latest.current && next) setCounts(next);
  }, [scope, enabled]);

  useEffect(() => { refresh(); }, [refresh, pathname]);

  useEffect(() => {
    if (!enabled) return undefined;
    const tick = () => { if (!document.hidden) refresh(); };
    const timer = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [refresh, enabled]);

  return counts;
}
