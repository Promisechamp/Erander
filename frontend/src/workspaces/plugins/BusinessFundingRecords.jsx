import { useCallback, useEffect, useState } from "react";
import { CreditCard, RefreshCw, Wallet } from "lucide-react";
import { toast } from "sonner";
import RecordCollection from "@/pages/business/components/RecordCollection";
import { Card, IconBtn, Notice, Skeleton, StatusBadge } from "@/components/ui";
import { formatDateTime, formatMoney } from "@/components/ui/utils";
import RecordsPagination from "@/components/data-table/RecordsPagination";
import { getBusinessFinanceSummary } from "@/services/business/businessWorkspaceApi";
import { useBusinessAuth } from "@/contexts/BusinessAuthContext";

/**
 * Business-only extra on the shared wallet page: confirmed/pending funding
 * payments made for business errands, with a searchable record table.
 */
export default function BusinessFundingRecords() {
  const { business } = useBusinessAuth();
  const [data, setData] = useState({ summary: [], transactions: [], categories: [] });
  const [pagination, setPagination] = useState({ page: 1, limit: 50, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (quiet = false, requestedPage = page) => {
    quiet ? setRefreshing(true) : setLoading(true);
    setError("");
    try {
      const response = await getBusinessFinanceSummary({ page: requestedPage, limit: 50 });
      setData(response?.data || { summary: [], transactions: [], categories: [] });
      setPagination(response?.data?.pagination || { page: requestedPage, limit: 50, total: 0, totalPages: 1 });
    } catch (loadError) {
      const message = loadError?.message || "Unable to load business funding activity.";
      setError(message);
      if (!quiet) toast.error(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, business?.business_id]);

  useEffect(() => { load(false, page); }, [load, page]);

  const columns = [
    { key: "reference_code", label: "Errand", render: (row) => <span><span className="block font-bold">{row.reference_code || row.title || "Errand"}</span>{row.reference_code && row.title ? <span className="block max-w-[240px] truncate text-[11px] text-content-subtle">{row.title}</span> : null}</span> },
    { key: "payer_name", label: "Paid by", render: (row) => row.payer_name || "Business member" },
    { key: "amount", label: "Amount", align: "right", sortValue: (row) => Number(row.amount || 0), render: (row) => <span className="font-extrabold">{formatMoney(row.amount, row.currency_code)}</span> },
    { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status} /> },
    { key: "created_at", label: "Date", render: (row) => formatDateTime(row.created_at) },
  ];

  return (
    <section aria-label="Business funding records" className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-content">Funding & expenses</h2>
          <p className="mt-0.5 text-sm text-content-muted">Payments made for business errands, across all members.</p>
        </div>
        <IconBtn icon={RefreshCw} label="Refresh funding records" onClick={() => load(true, page)} disabled={refreshing} loading={refreshing} />
      </div>
      {error ? <Notice tone="danger">{error}</Notice> : null}

      <section aria-label="Payment totals" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {loading ? [0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-32" />) : data.summary.map((item) => (
          <Card key={item.currency_code} as="article" className="p-5">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-pale text-brand"><CreditCard size={17} aria-hidden="true" /></span>
              <span className="rounded-full bg-surface-muted px-2.5 py-1 text-[10px] font-extrabold tracking-wide text-content-muted">{item.currency_code}</span>
            </div>
            <p className="mt-4 text-xs font-semibold text-content-muted">Confirmed payments</p>
            <p className="mt-1 text-2xl font-extrabold tracking-tight tabular-nums text-content">{formatMoney(item.confirmed_total, item.currency_code)}</p>
            <div className="mt-3 flex justify-between border-t border-line-soft pt-3 text-xs">
              <span className="text-content-muted">Pending</span>
              <b className="tabular-nums text-warning-text">{formatMoney(item.pending_total, item.currency_code)}</b>
            </div>
          </Card>
        ))}
        {!loading && !data.summary.length ? (
          <Card className="flex items-center gap-3 border-dashed p-5 sm:col-span-2 xl:col-span-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-muted text-content-muted"><Wallet size={18} /></span>
            <div>
              <p className="text-sm font-extrabold text-content">No business payments recorded yet</p>
              <p className="mt-0.5 text-xs text-content-muted">Payments appear here after a business errand enters the funding stage.</p>
            </div>
          </Card>
        ) : null}
      </section>

      <div>
        <RecordCollection
          storageKey="business-finance-transactions"
          title="Payment records"
          subtitle="Every funding payment made for business errands."
          rows={data.transactions}
          columns={columns}
          loading={loading}
          noun="payments"
          initialView="table"
          searchPlaceholder="Search reference, payer or status"
          getSearchText={(row) => [row.reference_code, row.title, row.payer_name, row.provider_reference, row.status, row.category].join(" ")}
          emptyTitle="No funding activity yet"
          emptyDescription="Business errand payment records will appear here."
          renderCard={(row) => (
            <Card as="article" className="h-full p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-content-subtle">{row.reference_code || "Business errand"}</p>
                  <h3 className="mt-1 truncate text-sm font-extrabold text-content">{row.title || "Errand payment"}</h3>
                </div>
                <StatusBadge status={row.status} />
              </div>
              <p className="mt-4 text-xl font-extrabold tabular-nums text-content">{formatMoney(row.amount, row.currency_code)}</p>
              <div className="mt-3 flex items-center justify-between border-t border-line-soft pt-3 text-[11px] text-content-muted">
                <span>{row.payer_name || "Business member"}</span>
                <span>{formatDateTime(row.created_at)}</span>
              </div>
              {row.provider_reference ? <p className="mt-2 break-all text-[10px] text-content-subtle">Ref: {row.provider_reference}</p> : null}
            </Card>
          )}
        />
        {!loading && pagination.totalPages > 1 ? (
          <Card className="mt-3 overflow-hidden">
            <RecordsPagination
              page={Number(pagination.page) || page}
              pageSize={Number(pagination.limit) || 50}
              total={Number(pagination.total) || 0}
              totalPages={Number(pagination.totalPages) || 1}
              count={data.transactions.length}
              noun="payment records"
              loading={loading}
              onPageChange={setPage}
            />
          </Card>
        ) : null}
      </div>

      <Notice tone="info">Wallet balances and payment records are separate views. Deposits are credited only after provider verification; card deposits are currently available in NGN.</Notice>
    </section>
  );
}
