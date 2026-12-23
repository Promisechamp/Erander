import { useMemo } from "react";
import { AlertTriangle, ArrowDownToLine, CreditCard, ShieldAlert, ShieldCheck } from "lucide-react";

const QUEUE_STATUSES = ["pending", "approved", "processing"];
const WITHDRAWAL_ORDER = ["pending", "approved", "processing", "completed", "paid", "successful", "rejected", "failed", "cancelled"];
const SEVERITY_ORDER = ["critical", "high", "medium", "low"];
const formatNumber = (value) => new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 }).format(Number(value || 0));
const sortByOrder = (items, order, key) => [...items].sort((a, b) => {
  const first = order.indexOf(String(a[key]).toLowerCase());
  const second = order.indexOf(String(b[key]).toLowerCase());
  return (first === -1 ? 99 : first) - (second === -1 ? 99 : second);
});

export default function useAdminDashboardData(overview, currency) {
  /* ------------------------------ Currencies ------------------------------ */
  const currencies = useMemo(() => {
    const set = new Set();

    overview?.payments?.byCurrency?.forEach((item) => set.add(item.currencyCode));
    overview?.wallets?.byCurrency?.forEach((item) => set.add(item.currencyCode));
    overview?.wallets?.withdrawalsByCurrencyAndStatus?.forEach((item) => set.add(item.currencyCode));
    overview?.securityDeposits?.claimsByCurrencyAndStatus?.forEach((item) => set.add(item.currencyCode));

    return [...set].filter(Boolean);
  }, [overview]);

  const activeCurrency = currencies.includes(currency) ? currency : currencies[0] || "";

  const finance = useMemo(() => {
    if (!overview || !activeCurrency) return null;

    const payments = overview.payments?.byCurrency?.find(
      (item) => item.currencyCode === activeCurrency
    );
    const wallet = overview.wallets?.byCurrency?.find(
      (item) => item.currencyCode === activeCurrency
    );

    const withdrawals = sortByOrder(
      (overview.wallets?.withdrawalsByCurrencyAndStatus || []).filter(
        (item) => item.currencyCode === activeCurrency
      ),
      WITHDRAWAL_ORDER,
      "status"
    );

    const claims = (overview.securityDeposits?.claimsByCurrencyAndStatus || []).filter(
      (item) => item.currencyCode === activeCurrency
    );

    const queueAmount = withdrawals
      .filter((item) => QUEUE_STATUSES.includes(String(item.status).toLowerCase()))
      .reduce((sum, item) => sum + Number(item.amountMinor || 0), 0);

    const queueCount = withdrawals
      .filter((item) => QUEUE_STATUSES.includes(String(item.status).toLowerCase()))
      .reduce((sum, item) => sum + Number(item.requestCount || 0), 0);

    const paymentTotal = payments
      ? Number(payments.confirmedCount || 0) +
        Number(payments.pendingCount || 0) +
        Number(payments.failedCount || 0) +
        Number(payments.reversedCount || 0)
      : 0;

    return {
      payments,
      wallet,
      withdrawals,
      claims,
      queueAmount,
      queueCount,
      paymentTotal,
      successRate: paymentTotal
        ? (Number(payments.confirmedCount || 0) / paymentTotal) * 100
        : null,
    };
  }, [overview, activeCurrency]);

  /* ----------------------------- Attention queue --------------------------- */
  const queue = useMemo(() => {
    if (!overview) return [];

    const items = [];

    if (overview.wallets) {
      const waiting = (overview.wallets.withdrawalsByCurrencyAndStatus || [])
        .filter((item) => QUEUE_STATUSES.includes(String(item.status).toLowerCase()))
        .reduce((sum, item) => sum + Number(item.requestCount || 0), 0);

      items.push({
        key: "withdrawals",
        label: "Withdrawals in the queue",
        detail: "Pending, approved or processing",
        count: waiting,
        tone: "attention",
        icon: ArrowDownToLine,
        to: "/admin/withdrawals",
      });
    }

    if (overview.securityDeposits) {
      items.push({
        key: "claims",
        label: "Claims awaiting review",
        detail: "Security-deposit claims",
        count: Number(overview.securityDeposits.submittedClaims || 0),
        tone: "attention",
        icon: ShieldCheck,
        to: "/admin/security-deposits",
      });
    }

    if (overview.reconciliation) {
      const critical = Number(overview.reconciliation.criticalOpenIssues || 0);

      items.push({
        key: "reconciliation",
        label: "Open reconciliation issues",
        detail: `${formatNumber(critical)} critical`,
        count: Number(overview.reconciliation.openIssues || 0),
        tone: critical ? "danger" : "attention",
        icon: ShieldAlert,
        to: "/admin/reconciliation",
      });
    }

    if (overview.errands) {
      items.push({
        key: "disputes",
        label: "Disputed errands",
        detail: "Need Trust & Safety attention",
        count: Number(overview.errands.disputed || 0),
        tone: "danger",
        icon: AlertTriangle,
        to: "/admin/disputes",
      });
    }

    if (overview.payments) {
      const failed = (overview.payments.byCurrency || []).reduce(
        (sum, item) => sum + Number(item.failedCount || 0),
        0
      );

      items.push({
        key: "failed-payments",
        label: "Failed payments",
        detail: "Across all currencies",
        count: failed,
        tone: "danger",
        icon: CreditCard,
        to: "/admin/finance",
      });
    }

    return items;
  }, [overview]);

  const needsAction = queue.filter((item) => item.count > 0).length;

  /* -------------------------------- Errands -------------------------------- */
  const errandSegments = useMemo(() => {
    if (!overview?.errands) return [];

    const { total, open, active, completed, disputed } = overview.errands;
    const other = Math.max(
      0,
      Number(total || 0) -
        Number(open || 0) -
        Number(active || 0) -
        Number(completed || 0) -
        Number(disputed || 0)
    );

    return [
      { label: "Completed", value: Number(completed || 0), stroke: "stroke-emerald-500", bar: "bg-emerald-500" },
      { label: "In progress", value: Number(active || 0), stroke: "stroke-sky-500", bar: "bg-sky-500" },
      { label: "Open", value: Number(open || 0), stroke: "stroke-amber-400", bar: "bg-amber-400" },
      { label: "Disputed", value: Number(disputed || 0), stroke: "stroke-rose-500", bar: "bg-rose-500" },
      { label: "Other", value: other, stroke: "stroke-slate-400", bar: "bg-slate-400" },
    ];
  }, [overview]);

  const completionRate = overview?.errands?.total
    ? (Number(overview.errands.completed || 0) / Number(overview.errands.total)) * 100
    : 0;

  /* ----------------------------- Reconciliation ---------------------------- */
  const heatmap = useMemo(() => {
    const rows = overview?.reconciliation?.byStatusAndSeverity || [];
    if (!rows.length) return null;

    const statuses = [...new Set(rows.map((item) => String(item.status).toLowerCase()))];
    const extra = [...new Set(rows.map((item) => String(item.severity).toLowerCase()))].filter(
      (item) => !SEVERITY_ORDER.includes(item)
    );
    const severities = [...SEVERITY_ORDER, ...extra].filter((severity) =>
      rows.some((item) => String(item.severity).toLowerCase() === severity)
    );

    const count = (status, severity) =>
      rows
        .filter(
          (item) =>
            String(item.status).toLowerCase() === status &&
            String(item.severity).toLowerCase() === severity
        )
        .reduce((sum, item) => sum + Number(item.count || 0), 0);

    return { statuses, severities, count };
  }, [overview]);

  return { currencies, activeCurrency, finance, queue, needsAction, errandSegments, completionRate, heatmap };
}
