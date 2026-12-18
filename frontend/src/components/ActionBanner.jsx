import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, X } from "lucide-react";

import { useWorkspace } from "@/workspaces/WorkspaceContext";
import { getNotifications, markNotificationRead } from "@/services/notifications/notificationsApi";

/**
 * Notification types that need a person's attention. While one of these is
 * unread, the dashboard shows it as a banner until it is opened or dismissed.
 */
const IMPORTANT_TYPES = new Set([
  // Negotiation and bidding
  "offer_received",
  "offer_updated",
  "offer_counter_proposed",
  "offer_revised_by_erander",
  "offer_selected",
  "offer_agreement_confirmed",
  "offer_negotiation_rejected",
  "direct_assignment_received",
  "direct_assignment_response",
  "direct_assignment_declined",
  "direct_assignment_cancelled",
  // Money and errand progress
  "errand_funded",
  "errand_completion_submitted",
  "fund_release_requested",
  "fund_release_completed",
  "fund_release_failed",
  "fund_release_rejected",
  "procurement_item_submitted",
  // Business approvals and account
  "business_approval_requested",
  "business_approval_approved",
  "business_approval_rejected",
  "business_verification",
  "account_status",
  "support_reply",
]);

const REFRESH_MS = 60_000;

export default function ActionBanner({ className = "", max = 3 }) {
  const ws = useWorkspace();
  const [items, setItems] = useState([]);

  const load = useCallback(async () => {
    try {
      const data = await getNotifications({ limit: 25 });
      const important = (data?.notifications || []).filter(
        (item) => !item.read_at && IMPORTANT_TYPES.has(item.notification_type),
      );
      setItems(important.slice(0, max));
    } catch {
      // The banner is a convenience; failing to load it should never break the page.
    }
  }, [max]);

  useEffect(() => {
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  async function dismiss(item) {
    setItems((current) => current.filter((entry) => entry.id !== item.id));
    try {
      await markNotificationRead(item.id);
    } catch {
      /* it will reappear on the next refresh */
    }
  }

  if (!items.length) return null;

  return (
    <section aria-label="Needs your attention" className={`space-y-2 ${className}`}>
      {items.map((item) => (
        <div
          key={item.id}
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-950"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold">{item.title}</p>
            {item.body ? <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-amber-900/80">{item.body}</p> : null}
            {item.action_url ? (
              <Link
                to={ws.resolvePath ? ws.resolvePath(item.action_url) : item.action_url}
                onClick={() => dismiss(item)}
                className="mt-1.5 inline-block text-xs font-extrabold underline underline-offset-2"
              >
                Review now
              </Link>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => dismiss(item)}
            aria-label="Dismiss"
            className="rounded-full p-1 text-amber-700 hover:bg-amber-100"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
    </section>
  );
}
