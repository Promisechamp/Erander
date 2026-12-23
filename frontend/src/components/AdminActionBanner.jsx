import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "@/services/api";

/** Unread admin alerts, stacked so many of them stay compact. */
export default function AdminActionBanner() {
  const [items, setItems] = useState([]);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const load = () => apiRequest("/admin/notifications?limit=25")
      .then((r) => setItems((r.data?.notifications || []).filter((n) => !n.read_at)))
      .catch(() => {});
    load();
    const timer = setInterval(load, 60000);
    return () => clearInterval(timer);
  }, []);

  if (!items.length) return null;

  return (
    <section className="space-y-2">
      <div className={expanded ? "max-h-80 space-y-2 overflow-y-auto" : ""}>
        {(expanded ? items : items.slice(0, 1)).map((item) => (
          <Link key={item.id} to={item.action_url || "/admin/notifications"} className="block rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            <strong className="block">{item.title}</strong>
            {item.body}
          </Link>
        ))}
      </div>
      {items.length > 1 ? (
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className="text-xs font-extrabold underline">
          {expanded ? "Show less" : `Show ${items.length - 1} more`}
        </button>
      ) : null}
    </section>
  );
}
