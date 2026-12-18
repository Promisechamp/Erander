import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, BarChart3, Building2, Download, Plus, RefreshCw, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import BusinessPage, { PageHeader } from "./components/BusinessPage";
import RecordCollection from "./components/RecordCollection";
import useBusinessPermissions from "./components/useBusinessPermissions";
import { Badge, Btn, Card, EmptyState, Field, IconBtn, Notice, ProgressBar, SectionCard, SelectInput, Skeleton, StatusBadge, Tabs, TextInput } from "@/components/ui";
import { formatDate, formatMoney, humanize } from "@/components/ui/utils";
import RecordsPagination from "@/components/data-table/RecordsPagination";
import CurrencySelect, { CURRENCY_SELECT_OPTIONS } from "@/components/CurrencySelect";
import { getBusinessFinanceSummary, getBusinessProcurementReport, getBusinessSuppliers, saveBusinessSupplier, setBusinessSupplierStatus } from "@/services/business/businessWorkspaceApi";

const ALL_CURRENCIES = "all";

const CURRENCY_FILTER_OPTIONS = [
  {
    value: ALL_CURRENCIES,
    label: "All currencies",
    description: "Show records in every supported currency",
  },
  ...CURRENCY_SELECT_OPTIONS,
];

const EMPTY_REPORT = { summary: [], categories: [], items: [], price_history: [], budgets: [], suppliers: [], supplier_performance: [], supplier_price_comparisons: [], supplier_reporting_available: false };
const EMPTY_SUPPLIER = { name: "", contact_name: "", phone: "", email: "", address: "" };
const varianceClass = (value) => { const n = Number(value || 0); return n > 0 ? "text-danger-text" : n < 0 ? "text-success-text" : "text-content-muted"; };
const money = (v, c) => formatMoney(v, c, { empty: "—" });
const rate = (v) => (v == null ? "Not reviewed" : `${v}%`);

function Note({ children }) { return <p className="mt-2 text-[11px] leading-5 text-content-subtle">{children}</p>; }
function Heading({ icon: Icon, children, hint }) {
  return (
    <div className="mb-3">
      <h3 className="flex items-center gap-2 text-[15px] font-extrabold tracking-tight text-content">{Icon ? <Icon size={16} className="text-brand" aria-hidden="true" /> : null}{children}</h3>
      {hint ? <p className="mt-1 text-xs leading-5 text-content-muted">{hint}</p> : null}
    </div>
  );
}

export default function BusinessReportsPage() {
  const { can } = useBusinessPermissions();
  const canManageSuppliers = can("manage_business");
  const [tab, setTab] = useState("overview");
  const [filters, setFilters] = useState({ from: "", to: "", currency: "" });
  const [report, setReport] = useState(EMPTY_REPORT);
  const [paymentSummary, setPaymentSummary] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [supplierForm, setSupplierForm] = useState(EMPTY_SUPPLIER);
  const [supplierBusy, setSupplierBusy] = useState(false);
  const [itemExporting, setItemExporting] = useState(false);
  const [itemPagination, setItemPagination] = useState({ page: 1, limit: 50, total: 0, totalPages: 1 });
  const [itemsPage, setItemsPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [secondaryWarning, setSecondaryWarning] = useState("");

  const load = useCallback(async (nextFilters = filters, quiet = false, requestedItemsPage = itemsPage) => {
    quiet ? setRefreshing(true) : setLoading(true);
    setError("");
    try {
      const [procurementResult, financeResult, supplierResult] = await Promise.allSettled([
        getBusinessProcurementReport({ ...nextFilters, itemsPage: requestedItemsPage, itemsLimit: 50 }),
        getBusinessFinanceSummary({ page: 1, limit: 1 }),
        getBusinessSuppliers(),
      ]);
      if (procurementResult.status !== "fulfilled") throw procurementResult.reason;
      const procurement = procurementResult.value;
      setReport({ ...EMPTY_REPORT, ...(procurement?.data || {}) });
      setItemPagination(procurement?.data?.item_pagination || { page: requestedItemsPage, limit: 50, total: procurement?.data?.items?.length || 0, totalPages: 1 });
      const warnings = [];
      if (financeResult.status === "fulfilled") setPaymentSummary(financeResult.value?.data?.summary || []);
      else warnings.push("Funding payment totals could not be loaded.");
      if (supplierResult.status === "fulfilled") setSuppliers(supplierResult.value?.data?.suppliers || []);
      else warnings.push("The saved supplier directory could not be loaded.");
      setSecondaryWarning(warnings.join(" "));
    } catch (e) {
      setError(e.message || "Unable to load business reports.");
      setReport(EMPTY_REPORT);
      setItemPagination({ page: 1, limit: 50, total: 0, totalPages: 1 });
      setSecondaryWarning("");
      if (!quiet) toast.error(e.message || "Unable to load business reports.");
    } finally { setLoading(false); setRefreshing(false); }
  }, [filters, itemsPage]);

  useEffect(() => { load(filters, false, 1); /* initial load */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submitSupplier = async (event) => {
    event.preventDefault();
    if (!supplierForm.name.trim() || supplierBusy) return;
    setSupplierBusy(true);
    try {
      const result = await saveBusinessSupplier(supplierForm);
      setSuppliers((current) => { const next = [...current]; const i = next.findIndex((x) => x.id === result?.data?.supplier?.id); if (i >= 0) next[i] = result.data.supplier; else next.unshift(result.data.supplier); return next; });
      setSupplierForm(EMPTY_SUPPLIER);
      toast.success("Supplier saved.");
    } catch (e) { toast.error(e.message || "Unable to save supplier."); }
    finally { setSupplierBusy(false); }
  };
  const toggleSupplier = async (supplier) => {
    try {
      const status = supplier.status === "inactive" ? "active" : "inactive";
      await setBusinessSupplierStatus(supplier.id, status);
      setSuppliers((current) => current.map((x) => (x.id === supplier.id ? { ...x, status } : x)));
    } catch (e) { toast.error(e.message || "Unable to update supplier."); }
  };

  const exportProcurementItems = async () => {
    if (itemExporting) return;
    setItemExporting(true);
    try {
      const first = await getBusinessProcurementReport({ ...filters, itemsOnly: true, itemsPage: 1, itemsLimit: 100 });
      const allItems = [...(first?.data?.items || [])];
      const pages = Number(first?.data?.item_pagination?.totalPages || 1);
      for (let page = 2; page <= pages; page += 1) {
        const result = await getBusinessProcurementReport({ ...filters, itemsOnly: true, itemsPage: page, itemsLimit: 100 });
        allItems.push(...(result?.data?.items || []));
      }
      if (!allItems.length) { toast.info("There are no procurement item records to export."); return; }
      const fields = ["reference_code", "errand_title", "category", "item_name", "unit", "supplier_name", "currency_code", "estimated_quantity", "agreed_quantity", "actual_quantity", "estimated_unit_price", "accepted_unit_price", "actual_unit_price", "agreed_total", "actual_total", "variance_amount", "variance_percent", "procurement_status", "procurement_submitted_at"];
      const quote = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
      const csv = [fields.join(","), ...allItems.map((row) => fields.map((field) => quote(row[field])).join(","))].join("\r\n");
      const blob = new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `erander-procurement-items-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
      toast.success(`${allItems.length.toLocaleString()} procurement item records exported.`);
    } catch (e) { toast.error(e?.message || "Unable to export procurement records."); }
    finally { setItemExporting(false); }
  };

  const goToItemsPage = (next) => { setItemsPage(next); load(filters, true, next); };

  const variance = (row) => (
    <span className={`font-extrabold tabular-nums ${varianceClass(row.variance_amount)}`}>
      {money(row.variance_amount, row.currency_code)}{row.variance_percent != null ? ` (${Number(row.variance_percent).toFixed(2)}%)` : ""}
    </span>
  );
  const itemColumns = [
    { key: "item_name", label: "Item", render: (row) => <div><p className="font-bold">{row.item_name}</p><p className="mt-0.5 text-[11px] text-content-subtle">{row.reference_code} · {row.errand_title}</p></div> },
    { key: "supplier_name", label: "Supplier", render: (row) => row.supplier_name || "—" },
    { key: "agreed_total", label: "Agreed", align: "right", sortValue: (r) => Number(r.agreed_total || 0), render: (row) => money(row.agreed_total, row.currency_code) },
    { key: "actual_total", label: "Actual", align: "right", sortValue: (r) => Number(r.actual_total || 0), render: (row) => <b>{money(row.actual_total, row.currency_code)}</b> },
    { key: "variance_amount", label: "Variance", align: "right", sortValue: (r) => Number(r.variance_amount || 0), render: variance },
    { key: "procurement_status", label: "Review", render: (row) => <StatusBadge status={row.procurement_status} /> },
  ];
  const historyColumns = [
    { key: "item_name", label: "Item", render: (row) => <span className="font-bold">{row.item_name} <span className="font-normal text-content-muted">/ {row.unit}</span></span> },
    { key: "actual_unit_price", label: "Unit price", align: "right", sortValue: (r) => Number(r.actual_unit_price || 0), render: (row) => <b>{money(row.actual_unit_price, row.currency_code)}</b> },
    { key: "actual_quantity", label: "Quantity" },
    { key: "procurement_submitted_at", label: "Recorded", render: (row) => formatDate(row.procurement_submitted_at) },
    { key: "reference_code", label: "Errand" },
  ];
  const categoryColumns = [
    { key: "category", label: "Category", render: (row) => <b>{humanize(row.category || "other")}</b> },
    { key: "currency_code", label: "Currency" },
    { key: "actual_spend", label: "Reported spend", align: "right", sortValue: (r) => Number(r.actual_spend || 0), render: (row) => <b>{money(row.actual_spend, row.currency_code)}</b> },
    { key: "agreed_cost", label: "Agreed cost", align: "right", sortValue: (r) => Number(r.agreed_cost || 0), render: (row) => money(row.agreed_cost, row.currency_code) },
    { key: "variance_amount", label: "Variance", align: "right", sortValue: (r) => Number(r.variance_amount || 0), render: (row) => <span className={`font-bold ${varianceClass(row.variance_amount)}`}>{money(row.variance_amount, row.currency_code)}</span> },
    { key: "errands_count", label: "Errands" },
  ];
  const performanceColumns = [
    { key: "supplier_name", label: "Supplier", render: (row) => <b>{row.supplier_name}</b> },
    { key: "currency_code", label: "Currency" },
    { key: "submitted_items", label: "Items" },
    { key: "approval_rate_percent", label: "Approval rate", render: (row) => rate(row.approval_rate_percent) },
    { key: "dispute_rate_percent", label: "Dispute rate", render: (row) => row.dispute_rate_percent == null ? "Not reviewed" : <span className={Number(row.dispute_rate_percent) > 0 ? "font-bold text-danger-text" : ""}>{row.dispute_rate_percent}%</span> },
    { key: "recorded_spend", label: "Recorded spend", align: "right", sortValue: (r) => Number(r.recorded_spend || 0), render: (row) => money(row.recorded_spend, row.currency_code) },
    { key: "last_purchase_at", label: "Last purchase", render: (row) => formatDate(row.last_purchase_at) },
  ];
  const comparisonColumns = [
    { key: "item_name", label: "Item", render: (row) => <b>{row.item_name} / {row.unit}</b> },
    { key: "supplier_name", label: "Supplier" },
    { key: "average_unit_price", label: "Average", align: "right", sortValue: (r) => Number(r.average_unit_price || 0), render: (row) => <b>{money(row.average_unit_price, row.currency_code)}</b> },
    { key: "lowest_unit_price", label: "Lowest", align: "right", render: (row) => money(row.lowest_unit_price, row.currency_code) },
    { key: "highest_unit_price", label: "Highest", align: "right", render: (row) => money(row.highest_unit_price, row.currency_code) },
    { key: "purchase_count", label: "Purchases" },
  ];

  const tabs = [
    { id: "overview", label: "Overview", icon: BarChart3 },
    { id: "items", label: "Items & prices", count: itemPagination.total || undefined },
    { id: "suppliers", label: "Suppliers", icon: Building2 },
  ];
  const busy = loading || refreshing;

  return (
    <BusinessPage size="full">
      <PageHeader
        eyebrow="Business intelligence"
        title="Spending & procurement reports"
        description="Compare accepted item costs with reported purchase costs, review price history and monitor budget commitments. Amounts remain in their original currencies."
        actions={<>
          <Btn variant="secondary" icon={Download} onClick={exportProcurementItems} loading={itemExporting} disabled={loading}>{itemExporting ? "Preparing export…" : "Export item records"}</Btn>
          <IconBtn icon={RefreshCw} label="Refresh reports" onClick={() => load(filters, true, itemsPage)} disabled={busy} loading={refreshing} />
        </>}
      />

      <Card as="form" className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_190px_auto] lg:items-end" onSubmit={(event) => { event.preventDefault(); setItemsPage(1); load(filters, false, 1); }}>
        <Field label="From date"><TextInput type="date" value={filters.from} onChange={(e) => setFilters((v) => ({ ...v, from: e.target.value }))} /></Field>
        <Field label="To date"><TextInput type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => setFilters((v) => ({ ...v, to: e.target.value }))} /></Field>
        <Field label="Currency">
          <CurrencySelect
            value={filters.currency || ALL_CURRENCIES}
            options={CURRENCY_FILTER_OPTIONS}
            onChange={(v) => setFilters((prev) => ({ ...prev, currency: v === ALL_CURRENCIES ? "" : v }))}
          />
        </Field>
        <Btn type="submit" disabled={loading}>Apply filters</Btn>
      </Card>

      {error ? <Notice tone="danger">{error}</Notice> : null}
      {secondaryWarning ? <Notice tone="warning">{secondaryWarning} Procurement reports remain available.</Notice> : null}

      <Tabs tabs={tabs} value={tab} onChange={setTab} label="Report sections" />

      {tab === "overview" ? (
        <div className="space-y-8">
          <section>
            <Heading icon={BarChart3}>Procurement cost summary</Heading>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {loading ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-36" />) : report.summary.map((row) => (
                <Card as="article" key={row.currency_code} className="p-5">
                  <div className="flex items-center justify-between"><p className="text-[11px] font-bold text-content-muted">Reported purchase cost</p><Badge>{row.currency_code}</Badge></div>
                  <p className="mt-2 text-2xl font-extrabold tracking-tight tabular-nums">{money(row.actual_spend, row.currency_code)}</p>
                  <dl className="mt-3 space-y-1.5 border-t border-line-soft pt-3 text-xs">
                    <div className="flex justify-between gap-2"><dt className="text-content-muted">Agreed item cost</dt><dd className="font-bold tabular-nums">{money(row.agreed_cost, row.currency_code)}</dd></div>
                    <div className="flex justify-between gap-2"><dt className="text-content-muted">Variance</dt><dd className={`font-bold tabular-nums ${varianceClass(row.variance_amount)}`}>{money(row.variance_amount, row.currency_code)}</dd></div>
                  </dl>
                  <p className="mt-3 text-[11px] text-content-muted">{row.items_reported} reported · {row.approved_items} approved · {row.disputed_items} disputed</p>
                </Card>
              ))}
              {!loading && !report.summary.length ? <EmptyState className="sm:col-span-2 xl:col-span-4" compact icon={BarChart3} title="No purchase records match these filters" description="Procurement reports appear after an erander submits actual purchase details." /> : null}
            </div>
            <Note>Reported cost includes submitted, approved and disputed item records. Review status is shown separately so disputed amounts are not mistaken for approved purchases.</Note>
          </section>

          <section>
            <Heading>Active budget utilisation</Heading>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {report.budgets.map((budget) => {
                const used = Number(budget.committed_amount || 0);
                const cap = Number(budget.amount_limit || 0);
                const percent = cap > 0 ? (used / cap) * 100 : 0;
                const over = used > cap;
                return (
                  <Card as="article" key={budget.id} className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div><p className="text-sm font-extrabold">{budget.name}</p><p className="mt-0.5 text-[11px] text-content-muted">{humanize(budget.period)} · {budget.currency_code}</p></div>
                      {over ? <AlertTriangle size={17} className="text-danger-text" aria-label="Over budget" /> : null}
                    </div>
                    <div className="mt-4 flex items-end justify-between gap-2"><p className="text-xl font-extrabold tabular-nums">{money(budget.committed_amount, budget.currency_code)}</p><p className="text-xs text-content-muted">of {money(budget.amount_limit, budget.currency_code)}</p></div>
                    <ProgressBar className="mt-3" value={Math.min(percent, 100)} tone={over ? "danger" : percent >= 80 ? "warning" : "brand"} label={`${budget.name} utilisation`} />
                    <div className="mt-2 flex justify-between text-[11px] text-content-muted"><span>{percent.toFixed(1)}% committed</span><span>{budget.errands_count} errand(s)</span></div>
                    {over ? <p className="mt-3 text-xs font-bold text-danger-text">Budget commitment exceeds its configured limit.</p> : null}
                  </Card>
                );
              })}
              {!loading && !report.budgets.length ? <EmptyState className="md:col-span-2 xl:col-span-3" compact title="No active budgets" description="Budgets can be configured in Staff, budgets & approvals." /> : null}
            </div>
            <Note>Budget utilisation shows accepted errand-offer commitments, matching the funding controls. It is not a substitute for settled-payment or final procurement totals.</Note>
          </section>

          <RecordCollection storageKey="business-procurement-by-category" title="Procurement spend by category" rows={report.categories} columns={categoryColumns} loading={loading} noun="categories" initialView="table"
            searchPlaceholder="Search category or currency" getSearchText={(r) => [r.category, r.currency_code].join(" ")}
            emptyTitle="No category spending yet" emptyDescription="Category totals appear when actual item purchase details are submitted."
            renderCard={(row) => (
              <Card as="article" className="p-5">
                <p className="text-sm font-extrabold">{humanize(row.category || "other")} · {row.currency_code}</p>
                <p className="mt-3 text-xl font-extrabold tabular-nums">{money(row.actual_spend, row.currency_code)}</p>
                <p className="mt-2 text-xs text-content-muted">Agreed {money(row.agreed_cost, row.currency_code)} · Variance <span className={varianceClass(row.variance_amount)}>{money(row.variance_amount, row.currency_code)}</span></p>
                <p className="mt-2 text-[11px] text-content-subtle">{row.errands_count} errand(s)</p>
              </Card>
            )} />

          <section>
            <Heading>Funding payment records</Heading>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {paymentSummary.map((row) => (
                <Card as="article" key={row.currency_code} className="p-4">
                  <p className="text-[11px] font-bold text-content-muted">{row.currency_code} confirmed payments</p>
                  <p className="mt-1.5 text-lg font-extrabold tabular-nums">{money(row.confirmed_total, row.currency_code)}</p>
                  <p className="mt-1 text-[11px] text-content-muted">{row.confirmed_count} confirmed · {row.pending_count} pending</p>
                </Card>
              ))}
              {!loading && !paymentSummary.length ? <EmptyState className="sm:col-span-2 xl:col-span-4" compact title="No payment records yet" /> : null}
            </div>
            <Note>Funding payment totals are shown separately from actual procurement costs; a confirmed funding payment does not by itself mean the final purchase costs have been settled.</Note>
          </section>

          <Notice tone="info" icon={TrendingUp}>Positive variance means the reported purchase cost was higher than the accepted or estimated item cost; negative means lower. Items without a usable agreed price are excluded from monetary variance totals.</Notice>
        </div>
      ) : null}

      {tab === "items" ? (
        <div className="space-y-8">
          <div>
            <RecordCollection storageKey="business-procurement-variance" title="Item cost variance" subtitle="Agreed versus actual cost for every submitted item." rows={report.items} columns={itemColumns} loading={loading} noun="items" initialView="table"
              searchPlaceholder="Search items, errands or categories" getSearchText={(r) => [r.item_name, r.errand_title, r.reference_code, r.category, r.currency_code, r.supplier_name].join(" ")}
              emptyTitle="No procurement variance data" emptyDescription="Submitted item purchase records will appear here with their agreed and actual costs."
              renderCard={(row) => (
                <Card as="article" className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div><p className="text-sm font-extrabold">{row.item_name}</p><p className="mt-0.5 text-[11px] text-content-muted">{row.reference_code} · {row.currency_code}{row.supplier_name ? ` · ${row.supplier_name}` : ""}</p></div>
                    <span className={`text-xs font-extrabold tabular-nums ${varianceClass(row.variance_amount)}`}>{money(row.variance_amount, row.currency_code)}</span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs"><div><p className="text-content-muted">Agreed</p><b>{money(row.agreed_total, row.currency_code)}</b></div><div><p className="text-content-muted">Actual</p><b>{money(row.actual_total, row.currency_code)}</b></div></div>
                  <div className="mt-3 flex items-center justify-between"><StatusBadge status={row.procurement_status} /><span className="text-[11px] text-content-muted">{formatDate(row.procurement_submitted_at)}</span></div>
                </Card>
              )} />
            {itemPagination.totalPages > 1 ? (
              <Card className="mt-3 overflow-hidden">
                <RecordsPagination page={itemsPage} pageSize={Number(itemPagination.limit) || 50} total={Number(itemPagination.total) || 0} totalPages={Number(itemPagination.totalPages) || 1} count={report.items.length} noun="item records" loading={busy} onPageChange={goToItemsPage} />
              </Card>
            ) : null}
          </div>

          <div>
            <RecordCollection storageKey="business-item-price-history" title="Recent item price history" rows={report.price_history} columns={historyColumns} loading={loading} noun="prices" initialView="table"
              searchPlaceholder="Search item names or errand references" getSearchText={(r) => [r.item_name, r.reference_code, r.errand_title, r.currency_code].join(" ")}
              emptyTitle="No price history yet" emptyDescription="As purchases are recorded, the latest five prices for each item and unit will appear here."
              renderCard={(row) => (
                <Card as="article" className="p-4">
                  <div className="flex items-center justify-between gap-3"><p className="text-sm font-extrabold">{row.item_name} <span className="font-normal text-content-muted">/ {row.unit}</span></p><b className="tabular-nums">{money(row.actual_unit_price, row.currency_code)}</b></div>
                  <p className="mt-2 text-[11px] text-content-muted">{row.currency_code} · {row.reference_code} · {formatDate(row.procurement_submitted_at)}</p>
                </Card>
              )} />
            <Note>Price history is grouped by item, unit and currency. Supplier names are captured when the assigned erander records each purchase; contact details are managed in the supplier directory.</Note>
          </div>
        </div>
      ) : null}

      {tab === "suppliers" ? (
        <div className="space-y-8">
          <div className="grid items-start gap-5 xl:grid-cols-[1.2fr_.8fr]">
            <section>
              <Heading icon={Building2}>Purchase history by supplier</Heading>
              <div className="grid gap-3 md:grid-cols-2">
                {(report.suppliers || []).map((row) => {
                  const supplier = suppliers.find((x) => x.id === row.supplier_id);
                  return (
                    <Card as="article" key={`${row.supplier_id}-${row.currency_code}`} className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div><p className="text-sm font-extrabold">{row.supplier_name}</p><p className="mt-0.5 text-[11px] text-content-muted">{row.currency_code} · {row.items_count} item(s) · {row.errands_count} errand(s)</p></div>
                        <b className="tabular-nums">{money(row.actual_spend, row.currency_code)}</b>
                      </div>
                      {supplier?.phone ? <p className="mt-2 text-xs text-content-muted">{supplier.phone}</p> : null}
                    </Card>
                  );
                })}
                {!loading && !(report.suppliers || []).length ? <EmptyState className="md:col-span-2" compact title="No supplier purchases yet" description="Supplier purchase history appears when an erander records a supplier during procurement." /> : null}
              </div>
            </section>

            <SectionCard title="Saved suppliers" description="Your supplier directory." icon={Building2}>
              {canManageSuppliers ? (
                <form onSubmit={submitSupplier} className="mb-5 grid gap-3 border-b border-line-soft pb-5 sm:grid-cols-2">
                  <Field label="Supplier name" required className="sm:col-span-2"><TextInput required maxLength={180} value={supplierForm.name} onChange={(e) => setSupplierForm((v) => ({ ...v, name: e.target.value }))} /></Field>
                  <Field label="Contact person"><TextInput maxLength={120} value={supplierForm.contact_name} onChange={(e) => setSupplierForm((v) => ({ ...v, contact_name: e.target.value }))} /></Field>
                  <Field label="Phone"><TextInput maxLength={40} value={supplierForm.phone} onChange={(e) => setSupplierForm((v) => ({ ...v, phone: e.target.value }))} /></Field>
                  <Field label="Email" className="sm:col-span-2"><TextInput type="email" maxLength={180} value={supplierForm.email} onChange={(e) => setSupplierForm((v) => ({ ...v, email: e.target.value }))} /></Field>
                  <Btn type="submit" icon={Plus} loading={supplierBusy} className="sm:col-span-2">Add supplier</Btn>
                </form>
              ) : <Notice tone="info" className="mb-4">You can view supplier reporting, but managing the directory requires business-profile permission.</Notice>}
              <ul className="divide-y divide-line-soft">
                {suppliers.map((supplier) => (
                  <li key={supplier.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0"><p className="truncate text-sm font-bold">{supplier.name}</p><p className="truncate text-[11px] text-content-muted">{supplier.contact_name || supplier.phone || supplier.email || "No contact details"} · {humanize(supplier.status)}</p></div>
                    {canManageSuppliers ? <Btn size="xs" variant="secondary" onClick={() => toggleSupplier(supplier)}>{supplier.status === "inactive" ? "Reactivate" : "Deactivate"}</Btn> : null}
                  </li>
                ))}
                {!suppliers.length ? <li className="py-3 text-xs text-content-muted">No suppliers saved yet.</li> : null}
              </ul>
            </SectionCard>
          </div>

          <div>
            <RecordCollection storageKey="business-supplier-performance" title="Supplier performance" subtitle="Based on recorded procurement item reviews, not an independent quality or delivery assessment." rows={report.supplier_performance || []} columns={performanceColumns} loading={loading} noun="suppliers" initialView="table"
              searchPlaceholder="Search supplier performance" getSearchText={(r) => [r.supplier_name, r.currency_code].join(" ")}
              emptyTitle="No supplier performance data" emptyDescription="Supplier performance appears after purchase records have been submitted and reviewed."
              renderCard={(row) => (
                <Card as="article" className="p-4">
                  <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-extrabold">{row.supplier_name}</p><p className="mt-0.5 text-[11px] text-content-muted">{row.currency_code} · {row.submitted_items} submitted · {row.errands_count} errands</p></div><b className="tabular-nums">{money(row.recorded_spend, row.currency_code)}</b></div>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs"><p>Approval <b>{row.approval_rate_percent == null ? "—" : `${row.approval_rate_percent}%`}</b></p><p>Dispute <b className={Number(row.dispute_rate_percent) > 0 ? "text-danger-text" : ""}>{row.dispute_rate_percent == null ? "—" : `${row.dispute_rate_percent}%`}</b></p></div>
                </Card>
              )} />
          </div>

          <div>
            <RecordCollection storageKey="business-supplier-price-comparisons" title="Supplier price comparisons" subtitle="Average recorded unit prices for the same item, unit and currency — historical, not a live quotation." rows={report.supplier_price_comparisons || []} columns={comparisonColumns} loading={loading} noun="comparisons" initialView="table"
              searchPlaceholder="Search item or supplier" getSearchText={(r) => [r.item_name, r.supplier_name, r.currency_code].join(" ")}
              emptyTitle="No comparable supplier prices yet" emptyDescription="Comparisons appear when the same item has purchase records from at least two suppliers."
              renderCard={(row) => (
                <Card as="article" className="p-4">
                  <p className="text-sm font-extrabold">{row.item_name} / {row.unit}</p>
                  <p className="mt-0.5 text-[11px] text-content-muted">{row.supplier_name} · {row.currency_code}</p>
                  <p className="mt-3 text-lg font-extrabold tabular-nums">{money(row.average_unit_price, row.currency_code)} <span className="text-xs font-semibold text-content-muted">average</span></p>
                  <p className="mt-1 text-[11px] text-content-muted">Range {money(row.lowest_unit_price, row.currency_code)}–{money(row.highest_unit_price, row.currency_code)} · {row.purchase_count} purchase(s)</p>
                </Card>
              )} />
          </div>
        </div>
      ) : null}
    </BusinessPage>
  );
}