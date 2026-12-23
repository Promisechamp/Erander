// AdminAnalyticsPage.jsx
// Section navigation lives in the admin sidebar (analytics mode); the active
// section and every filter are kept in the URL so views can be shared and
// survive a refresh.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useParams, useSearchParams } from "react-router-dom";
import {
  Activity,
  Building2,
  CheckCircle2,
  ClipboardList,
  LoaderCircle,
  RefreshCw,
  Users,
} from "lucide-react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getAdminAnalyticsReport } from "@/services/admin/adminAnalyticsApi";
import Checkbox from "@/components/Checkbox";
import RecordsExport from "@/components/data-table/RecordsExport";
import { ANALYTICS_SECTIONS, allowedSections } from "./analyticsConfig";
import { csvCell, downloadBlob, fmt, hours, humanize, monthLabel, moneyMajor, moneyMinor, pct } from "./analyticsFormat";
import {
  AnalyticsToolbar,
  BarCompare,
  DataTable,
  Donut,
  Empty,
  Metric,
  MetricGroup,
  Note,
  Panel,
  Trend,
} from "./AnalyticsLayout";

/* -------------------------------------------------------------------------- */
/* Column / series helpers                                                    */
/* -------------------------------------------------------------------------- */

const RENDER = {
  n: fmt,
  p: pct,
  d: (v) => v ?? "—",
  h: humanize,
  hr: hours,
  mm: (v, row) => moneyMinor(v, row.currencyCode),
  mj: (v, row) => moneyMajor(v, row.currencyCode),
};

const cols = (...specs) =>
  specs.map((spec) => {
    const [key, label, type] = spec.split("|");
    return { key, label, render: RENDER[type] };
  });

const series = (...specs) =>
  specs.map((spec) => {
    const [key, name] = spec.split("|");
    return { key, name };
  });

const two = "grid grid-cols-1 gap-4 xl:grid-cols-2";
const four = "grid grid-cols-2 gap-3 xl:grid-cols-4";

/* -------------------------------------------------------------------------- */
/* Export                                                                     */
/* -------------------------------------------------------------------------- */

function buildReportRows(report) {
  const entries = Object.entries(report || {}).filter(([k]) => k !== "range" && k !== "generatedAt");
  return [
    ...entries
      .filter(([, v]) => Array.isArray(v) && v.length)
      .flatMap(([dataset, values]) => values.map((v) => ({ dataset, ...v }))),
    ...entries
      .filter(([, v]) => v && typeof v === "object" && !Array.isArray(v))
      .flatMap(([dataset, obj]) => Object.entries(obj).map(([metric, value]) => ({ dataset, metric, value }))),
  ];
}

function fileStem(section, filters) {
  const range = filters.from || filters.to ? `-${filters.from || "start"}_to_${filters.to || "today"}` : "";
  return `erander-${section}-analytics${range}${filters.country ? `-${filters.country}` : ""}`;
}

function exportCSV(section, report, filters) {
  const rows = buildReportRows(report);
  if (!rows.length) return;
  const keys = [...new Set(rows.flatMap(Object.keys))];
  const csv = [keys.map(csvCell).join(","), ...rows.map((r) => keys.map((k) => csvCell(r[k])).join(","))].join("\r\n");
  downloadBlob(`${fileStem(section, filters)}.csv`, new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
}

function exportJSON(section, report, filters) {
  const payload = {
    exportedAt: new Date().toISOString(),
    report: section,
    filters: { from: filters.from || null, to: filters.to || null, country: filters.country || null },
    data: report || {},
  };
  downloadBlob(`${fileStem(section, filters)}.json`, new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" }));
}

function exportTSV(section, report, filters) {
  const rows = buildReportRows(report);
  if (!rows.length) return;
  const keys = [...new Set(rows.flatMap(Object.keys))];
  const tsv = [keys.join("\t"), ...rows.map((r) => keys.map((k) => (r[k] == null ? "" : String(r[k]))).join("\t"))].join("\r\n");
  downloadBlob(`${fileStem(section, filters)}.tsv`, new Blob(["\uFEFF", tsv], { type: "text/tab-separated-values;charset=utf-8" }));
}

/* -------------------------------------------------------------------------- */
/* Reports                                                                    */
/* -------------------------------------------------------------------------- */

function Overview({ d, filters }) {
  const cmp = d.comparison?.metrics;

  return (
    <>
      <div className={four}>
        <Metric featured label="Registered users" value={d.users?.total} hint={`${fmt(d.users?.active)} active accounts`} icon={Users} />
        <Metric featured label="Errands posted" value={d.errands?.total} hint={d.errands?.drafts ? `${fmt(d.errands.drafts)} more still drafts` : undefined} icon={ClipboardList} delta={cmp?.errandsPosted} />
        <Metric label="Completed errands" value={d.errands?.completed} hint={`${d.errands?.completionRate || 0}% of posted`} icon={CheckCircle2} delta={cmp?.errandsCompleted} />
        <Metric label="Open errands" value={d.errands?.open} hint={`${fmt(d.errands?.inProgress)} in progress`} icon={Activity} />
      </div>

      {cmp ? (
        <Panel
          title="Compared with the previous period"
          subtitle={`Previous period: ${d.comparison.previousRange.from.slice(0, 10)} to ${d.comparison.previousRange.to.slice(0, 10)}.`}
        >
          <div className={four}>
            <Metric label="New users" value={cmp.newUsers.current} delta={cmp.newUsers} icon={Users} />
            <Metric label="New businesses" value={cmp.newBusinesses.current} delta={cmp.newBusinesses} icon={Building2} />
            <Metric label="Confirmed payments" value={cmp.confirmedPayments.current} delta={cmp.confirmedPayments} icon={CheckCircle2} />
            <Metric label="Errands posted" value={cmp.errandsPosted.current} delta={cmp.errandsPosted} icon={ClipboardList} />
          </div>
        </Panel>
      ) : (
        !filters.from && <Note tone="info">Pick a date range to see how this period compares with the one before it.</Note>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <Panel title="Errands posted per day" subtitle="Non-draft errands created each day in the selected period (last 30 days by default).">
            <Trend data={d.errandCreationTrend} xKey="date" lines={[["count", "Errands"]]} empty="No errand activity in this date range." />
          </Panel>
        </div>
        <Panel title="Confirmed payments" subtitle="Payment confirmations, not platform revenue.">
          {d.paymentsByCurrency?.length ? (
            <ul className="space-y-3">
              {d.paymentsByCurrency.map((p) => (
                <li key={p.currencyCode} className="rounded-2xl bg-surface-muted p-4">
                  <p className="text-2xl font-extrabold tabular-nums text-content">{moneyMajor(p.confirmedAmount, p.currencyCode)}</p>
                  <p className="text-xs text-content-muted">{fmt(p.confirmedCount)} confirmed, {fmt(p.failedCount)} failed</p>
                </li>
              ))}
            </ul>
          ) : <Empty />}
        </Panel>
      </div>

      <MetricGroup title="Community and issues" items={[
        ["Customers", d.users?.customers], ["New registrations, last 30 days", d.users?.newLast30Days],
        ["Eranders", d.users?.eranders], ["Businesses", d.businesses?.total],
        ["Verified businesses", d.businesses?.verified], ["Disputed errands", d.errands?.disputed],
        ["Cancelled errands", d.errands?.cancelled], ["Expired errands", d.errands?.expired],
      ]} />
      <p className="text-xs text-content-subtle">
        Payment values are kept separate by currency and are not platform revenue or profit. User totals stay global when a country is selected; use Geography for saved-address country breakdowns.
      </p>
    </>
  );
}

function UsersReport({ d }) {
  const u = d.users || {};
  let running = d.registrationBaseline || 0;
  const growth = (d.registrationTrend || []).map((x) => ({ ...x, total: (running += x.registrations) }));

  return (
    <>
      <div className={four}>
        <Metric featured label="Registered users" value={u.total} hint="Within the selected period" icon={Users} />
        <Metric label="Active accounts" value={u.active} />
        <Metric label="Customers" value={u.customers} />
        <Metric label="Eranders" value={u.eranders} hint={`${fmt(u.bothRoles)} are both`} />
      </div>
      <div className={two}>
        <Panel title="Registrations per day" subtitle="New customer and erander registrations.">
          <Trend data={d.registrationTrend} lines={[["customers", "Customers"], ["eranders", "Eranders"]]} empty="No registration activity in this date range." />
        </Panel>
        <Panel title="Total accounts over time" subtitle="Cumulative accounts, including everyone registered before the chart starts.">
          <Trend data={growth} lines={[["total", "Total accounts"]]} empty="No accounts yet." />
        </Panel>
      </div>
      <MetricGroup title="Participation" items={[
        ["New registrations, last 30 days", u.newLast30Days], ["Customers who posted errands", u.customersCreatedErrands],
        ["Eranders who submitted offers", u.erandersSubmittedOffers], ["Eranders who completed errands", u.erandersCompleted],
        ["Never assigned (lifetime)", u.erandersNeverAssigned], ["Suspended accounts", u.suspended], ["Deactivated accounts", u.deactivated],
      ]} />
      <p className="text-xs text-content-subtle">A user may hold both customer and erander roles, so role totals overlap.</p>
    </>
  );
}

function Geography({ d }) {
  return (
    <div className={two}>
      <Panel title="Businesses by country" subtitle="Registered businesses and verified accounts.">
        <BarCompare layout="vertical" data={d.businessesByCountry} xKey="countryCode" bars={series("businesses|Businesses", "verified|Verified")} />
      </Panel>
      <Panel title="Errands by country" subtitle="Country of the first saved stop of each posted errand.">
        <BarCompare layout="vertical" data={d.errandsByCountry} xKey="countryCode" bars={series("errands|Errands", "completed|Completed")} />
      </Panel>
      <Panel title="Top cities by errand activity" subtitle="Only errands with a saved first-stop city are included.">
        <DataTable rows={d.citiesByErrands} columns={cols("city|City", "countryCode|Country", "errands|Errands|n", "completed|Completed|n")} />
      </Panel>
      <Panel title="Marketplace-active users by country" subtitle="Saved profile address country.">
        <BarCompare layout="vertical" data={d.usersBySavedAddressCountry} xKey="country" bars={series("users|Users", "marketplaceActiveUsers|Marketplace active")} />
      </Panel>
      <div className="min-w-0 xl:col-span-2">
        <Panel title="Users by saved-address country" subtitle="Profile address text, normalised by case and whitespace.">
          <DataTable rows={d.usersBySavedAddressCountry} columns={cols("country|Country", "users|Users|n", "activeAccounts|Active accounts|n", "marketplaceActiveUsers|Marketplace active|n")} />
        </Panel>
      </div>
      <div className="xl:col-span-2"><Note>{d.note}</Note></div>
    </div>
  );
}

function Errands({ d }) {
  const f = d.funnel || {};
  const l = d.liquidity || {};

  return (
    <>
      <div className={four}>
        <Metric featured label="Posted" value={f.eligible} hint={f.drafts ? `${fmt(f.drafts)} drafts not counted` : undefined} />
        <Metric label="Completed" value={f.completed} />
        <Metric label="Completion rate" value={f.completionRate} suffix="%" hint="Of errands assigned to an erander" />
        <Metric label="Assignment rate" value={f.assignmentRate} suffix="%" hint="Of posted errands" />
      </div>
      <div className={two}>
        <Panel title="Errand lifecycle" subtitle="How far posted errands get.">
          <BarCompare
            data={[["Posted", f.eligible], ["Offers", f.withOffers], ["Assigned", f.assigned], ["Completed", f.completed]].map(([stage, count]) => ({ stage, count: count || 0 }))}
            xKey="stage" bars={series("count|Errands")} />
        </Panel>
        <Panel title="Where errands stand now" subtitle="Current status of every errand created in the period.">
          <Donut data={d.byStatus} nameKey="status" valueKey="total" format={humanize} empty="No errands in this period." />
        </Panel>
      </div>
      <Panel title="Errands by category">
        <DataTable rows={d.byCategory} columns={cols("category|Category|h", "errands|Posted|n", "completed|Completed|n", "cancelled|Cancelled|n", "completionRate|Completion|p")} initialSort={{ key: "errands", dir: "desc" }} />
      </Panel>
      <Panel title="Outcomes by creation day" subtitle="For the errands posted on each day, how many have since been completed or cancelled.">
        <BarCompare data={d.daily} xKey="date" formatX={(v) => v?.slice(5)} bars={series("created|Posted", "completed|Completed", "cancelled|Cancelled")} />
      </Panel>
      <MetricGroup title="Volume and mix" items={[
        ["With offers", f.withOffers], ["No offers", f.withoutOffers], ["Assigned", f.assigned],
        ["Cancelled", f.cancelled], ["Disputed", f.disputed], ["Expired", f.expired],
        ["Personal", f.personalErrands], ["Business", f.businessErrands],
        ["Publicly listed", f.publiclyListed], ["Private", f.private],
      ]} />
      <MetricGroup title="Rates and speed" items={[
        ["Offer rate", f.offerRate, "%"], ["Cancellation rate", f.cancellationRate, "%"], ["Dispute rate", f.disputeRate, "%"], ["Expiry rate", f.expiryRate, "%"],
        ["Time to first offer", hours(l.averageHoursToFirstOffer)],
        ["Time to first response", hours(l.averageHoursToFirstResponse)],
        ["Time to accepted offer", hours(l.averageHoursToAcceptedOffer)],
      ]} />
    </>
  );
}

function Eranders({ d }) {
  const e = d.eranders || {};
  const o = d.offers || {};

  return (
    <>
      <div className={four}>
        <Metric featured label="Registered eranders" value={e.total} />
        <Metric label="Active accounts" value={e.active} />
        <Metric label="Total offers" value={o.total} />
        <Metric label="Offer acceptance" value={o.acceptanceRate} suffix="%" hint="Accepted of answered offers" />
      </div>
      <div className={two}>
        <Panel title="Offers by status">
          <Donut data={d.offersByStatus} nameKey="status" valueKey="total" format={humanize} empty="No offers in this period." />
        </Panel>
        <MetricGroup title="Offer activity" items={[
          ["Eranders who made offers", e.offerMakers], ["Eranders with an accepted offer", e.erandersWithAcceptedOffers],
          ["Accepted offers", o.accepted], ["Answered offers", o.responded], ["Response rate", o.responseRate, "%"],
          ["Avg. offers per erander", o.averageOffersPerOfferMaker], ["Active deposit accounts", e.securityDepositActive],
        ]} />
      </div>
      <Panel title="Top eranders" subtitle="Ranked by completed errands. Missing names fall back to a stable account identifier.">
        <BarCompare layout="vertical" data={d.topEranders} xKey="name" bars={series("completedErrands|Completed errands", "acceptedOffers|Accepted offers")} />
        <div className="mt-4">
          <DataTable rows={d.topEranders} columns={cols("name|Erander", "offers|Offers|n", "acceptedOffers|Accepted|n", "completedErrands|Completed|n")} />
        </div>
      </Panel>
      <Panel title="Erander earnings" subtitle="Successful wallet earnings by currency.">
        <DataTable rows={d.earningsByCurrency} columns={cols("currencyCode|Currency", "transactions|Transactions|n", "successfulEarningsMinor|Earnings|mm")} />
      </Panel>
      <Note tone="info">{d.note}</Note>
    </>
  );
}

function Businesses({ d }) {
  const b = d.businesses || {};

  return (
    <>
      <div className={four}>
        <Metric featured label="Businesses" value={b.total} />
        <Metric label="Active" value={b.active} hint={`${fmt(b.restricted)} suspended or deactivated`} />
        <Metric label="Verified" value={b.verified} />
        <Metric label="Pending verification" value={b.pendingVerification} hint={`${fmt(b.rejectedVerification)} rejected`} />
      </div>
      <MetricGroup title="Errand activity" items={[
        ["Businesses posting errands", b.businessesCreatingErrands], ["Business errands posted", b.errandsCreated], ["Completed", b.errandsCompleted],
      ]} />
      <div className={two}>
        <Panel title="Businesses by country"><BarCompare layout="vertical" data={d.byCountry} xKey="countryCode" bars={series("total|Businesses", "verified|Verified")} /></Panel>
        <Panel title="Businesses by industry"><BarCompare layout="vertical" data={d.byIndustry} xKey="industry" bars={series("businesses|Businesses")} /></Panel>
        <Panel title="Most active businesses" subtitle="By errands posted in the period.">
          <DataTable rows={d.topBusinesses} columns={cols("name|Business", "countryCode|Country", "errands|Errands|n", "completed|Completed|n", "completionRate|Completion|p")} />
        </Panel>
        <Panel title="Subscriptions">
          <DataTable rows={d.bySubscription} columns={cols("tier|Tier|h", "status|Status|h", "businesses|Businesses|n")} />
        </Panel>
      </div>
      <Panel title="Businesses by operating currency">
        <DataTable rows={d.byCurrency} columns={cols("currencyCode|Operating currency", "businesses|Businesses|n")} />
      </Panel>
    </>
  );
}

function Financial({ d }) {
  return (
    <>
      <Note>{d.important}</Note>
      <Panel title="Platform fee revenue" subtitle="Only succeeded platform_fee settlements are counted.">
        <DataTable rows={d.platformRevenueByCurrency} columns={[
          ...cols("currencyCode|Currency", "settlements|Settlements|n"),
          { key: "platformFeeRevenue", label: "Recognised platform fees", render: RENDER.mj },
          { key: "takeRatePercent", label: "Take rate", render: (v) => (v === null || v === undefined ? "—" : `${v}%`) },
        ]} />
      </Panel>
      <Panel title="Confirmed customer payments" subtitle="This is not platform revenue.">
        <DataTable rows={d.paymentsByCurrency} columns={cols("currencyCode|Currency", "confirmedCount|Confirmed|n", "confirmedAmount|Confirmed amount|mj", "failedCount|Failed|n", "reversedCount|Reversed|n", "failureRate|Failure rate|p")} />
      </Panel>
      <div className={two}>
        <Panel title="Refunds" subtitle="Refund requests by status.">
          <DataTable rows={d.refundsByStatus} columns={cols("currencyCode|Currency", "status|Status|h", "count|Refunds|n", "amount|Amount|mj")} />
        </Panel>
        <Panel title="Overpayment cases" subtitle="Customers who paid more than expected.">
          <DataTable rows={d.overpaymentCases} columns={cols("currencyCode|Currency", "status|Status|h", "count|Cases|n", "amount|Overpaid|mj")} />
        </Panel>
        <Panel title="Wallet balances" subtitle="Current snapshot; personal and business wallets are separated.">
          <DataTable rows={d.walletBalances} columns={cols("currencyCode|Currency", "walletType|Wallet type|h", "wallets|Wallets|n", "availableMinor|Available|mm", "pendingMinor|Pending|mm", "reservedMinor|Reserved|mm")} />
        </Panel>
        <Panel title="Withdrawals by status">
          <DataTable rows={d.withdrawalsByStatus} columns={cols("currencyCode|Currency", "status|Status|h", "count|Requests|n", "amountMinor|Amount|mm", "feeMinor|Fees|mm")} />
        </Panel>
      </div>
      <Panel title="Successful wallet ledger movements" subtitle="Ledger movements, not a revenue calculation.">
        <DataTable rows={d.successfulWalletLedger} columns={cols("currencyCode|Currency", "type|Transaction type|h", "count|Count|n", "amountMinor|Amount|mm")} />
      </Panel>
      <div className={two}>
        <Panel title="Security deposit claims">
          <DataTable rows={d.securityClaims} columns={cols("currencyCode|Currency", "status|Status|h", "count|Claims|n", "requestedMinor|Requested|mm", "approvedMinor|Approved|mm")} />
        </Panel>
        <Panel title="Reconciliation issues" subtitle="Ignores the country filter.">
          <DataTable rows={d.reconciliationIssues} columns={cols("severity|Severity|h", "status|Status|h", "count|Issues|n")} />
        </Panel>
      </div>
    </>
  );
}

function TrustSafety({ d }) {
  const byStatus = (list, status) => list?.find((i) => i.status === status)?.count;
  const c = d.chatReportSummary || {};

  return (
    <>
      <div className={four}>
        <Metric featured label="Disputed errands" value={byStatus(d.errandIncidents, "disputed")} />
        <Metric label="Cancelled errands" value={byStatus(d.errandIncidents, "cancelled")} />
        <Metric label="Unresolved chat reports" value={c.unresolved} hint={`${fmt(c.total)} reports in period`} />
        <Metric label="Suspended accounts" value={byStatus(d.accountRestrictions, "suspended")} />
      </div>
      <div className={two}>
        <Panel title="Errand incidents">
          <BarCompare data={d.errandIncidents} xKey="status" formatX={humanize} bars={series("count|Errands")} />
        </Panel>
        <Panel title="Chat safety reports" subtitle={`Allegations are not confirmed violations. Average review time: ${hours(c.averageHoursToReview)}.`}>
          <BarCompare layout="vertical" data={d.chatReports} xKey="reasonCode" formatX={humanize} bars={series("count|Reports")} />
          <div className="mt-4"><DataTable rows={d.chatReports} columns={cols("reasonCode|Report reason|h", "status|Review status|h", "count|Reports|n")} /></div>
        </Panel>
        <Panel title="Business verification outcomes">
          <DataTable rows={d.businessVerifications} columns={cols("status|Status|h", "count|Businesses|n")} />
        </Panel>
        <Panel title="Security deposit claims">
          <DataTable rows={d.securityDepositClaims} columns={cols("status|Status|h", "count|Claims|n", "averageHoursToDecision|Avg. decision time|hr")} />
        </Panel>
        <Panel title="Account restrictions">
          <DataTable rows={[
            ...(d.accountRestrictions || []).map((r) => ({ ...r, kind: "Personal" })),
            ...(d.businessRestrictions || []).map((r) => ({ ...r, kind: "Business" })),
          ]} columns={cols("kind|Account type", "status|Status|h", "count|Accounts|n")} />
        </Panel>
        <Panel title="Security deposit accounts" subtitle="Current snapshot of erander deposit account status.">
          <DataTable rows={d.securityDepositAccounts} columns={cols("status|Status|h", "count|Accounts|n")} />
        </Panel>
      </div>
      <p className="text-xs text-content-subtle">{d.note}</p>
    </>
  );
}

function Retention({ d }) {
  const chart = (d.cohorts || []).slice(-12).map((c) => ({
    cohort: `${humanize(c.role)} ${monthLabel(c.cohortMonth)}`,
    rate30: c.retention30To60Rate,
    rate60: c.retention60To90Rate,
  }));
  const rows = (d.cohorts || []).map((c) => ({ ...c, month: monthLabel(c.cohortMonth) }));
  const rate = (v) => (v === null || v === undefined ? "—" : pct(v));

  return (
    <>
      <Panel title="Retention by cohort" subtitle="Most recent 12 cohorts. Cohorts whose return window has not finished are left blank.">
        <BarCompare layout="vertical" xKey="cohort" data={chart} bars={series("rate30|30–60 day retention", "rate60|60–90 day retention")} />
      </Panel>
      <Panel title="Marketplace activity cohorts" subtitle={d.definition}>
        <DataTable rows={rows} columns={[
          ...cols("month|First activity month", "role|Participant|h", "cohortSize|Cohort size|n", "returnedDays30To60|Returned days 30–60|n"),
          { key: "retention30To60Rate", label: "30–60 day retention", render: rate },
          ...cols("returnedDays60To90|Returned days 60–90|n"),
          { key: "retention60To90Rate", label: "60–90 day retention", render: rate },
        ]} />
      </Panel>
      <p className="text-xs text-content-subtle">Retention is based on recorded marketplace activity, not logins.</p>
    </>
  );
}

function Operations({ d }) {
  const s = d.support || {};
  const a = d.directAssignments || {};

  return (
    <>
      <div className={four}>
        <Metric featured label="Open support backlog" value={s.backlog} hint={`${fmt(s.urgentBacklog)} high or urgent`} />
        <Metric label="Tickets in period" value={s.total} />
        <Metric label="Avg. time to resolve" value={s.averageHoursToResolve === null || s.averageHoursToResolve === undefined ? "—" : hours(s.averageHoursToResolve)} />
        <Metric label="Oldest open ticket" value={s.oldestOpenHours === null || s.oldestOpenHours === undefined ? "—" : hours(s.oldestOpenHours)} />
      </div>
      <Panel title="Support tickets per day" subtitle="Tickets opened and tickets that have since been resolved, by the day they were opened.">
        <Trend data={d.ticketTrend} lines={[["opened", "Opened"], ["resolved", "Resolved"]]} empty="No tickets in this date range." />
      </Panel>
      <div className={two}>
        <Panel title="Tickets by status"><Donut data={d.ticketsByStatus} nameKey="status" valueKey="total" format={humanize} empty="No tickets." /></Panel>
        <Panel title="Tickets by priority"><BarCompare data={d.ticketsByPriority} xKey="priority" formatX={humanize} bars={series("total|Tickets")} /></Panel>
        <Panel title="Tickets by category">
          <DataTable rows={d.ticketsByCategory} columns={cols("category|Category|h", "total|Tickets|n", "open|Still open|n")} />
        </Panel>
        <Panel title="Fund release requests" subtitle="Erander requests to release errand funds.">
          <DataTable rows={d.fundReleases} columns={cols("status|Status|h", "total|Requests|n", "averageHoursToRelease|Avg. time to release|hr", "waitingOver48h|Waiting over 48 h|n")} />
        </Panel>
        <Panel title="Direct assignments" subtitle={`Acceptance rate of answered assignments: ${pct(a.acceptanceRate)}.`}>
          <Donut data={a.byStatus} nameKey="status" valueKey="total" format={humanize} empty="No direct assignments." />
        </Panel>
        <Panel title="Reviews and ratings">
          <DataTable rows={d.reviewsByRole} columns={cols("role|Reviewed as|h", "reviews|Reviews|n", "averageRating|Avg. rating|d", "hidden|Hidden|n")} />
          <div className="mt-4"><BarCompare data={d.ratingDistribution} xKey="rating" bars={series("total|Reviews")} /></div>
        </Panel>
      </div>
      <Note tone="info">{d.note}</Note>
    </>
  );
}

const REPORTS = {
  overview: Overview, users: UsersReport, geography: Geography, errands: Errands, eranders: Eranders,
  businesses: Businesses, financial: Financial, "trust-safety": TrustSafety, retention: Retention, operations: Operations,
};

const NO_COUNTRY = new Set(["users", "operations"]);

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function AdminAnalyticsPage() {
  const { admin } = useAdminAuth();
  const { section } = useParams();
  const [params, setParams] = useSearchParams();

  const permitted = useMemo(() => allowedSections(admin), [admin]);
  const current = ANALYTICS_SECTIONS.find((s) => s.key === section);
  const allowed = Boolean(current && permitted.some((s) => s.key === section));

  const filters = useMemo(
    () => ({ from: params.get("from") || "", to: params.get("to") || "", country: params.get("country") || "" }),
    [params],
  );
  const { from, to, country } = filters;

  const setFilters = useCallback((patch) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries(patch).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
      return next;
    }, { replace: true });
  }, [setParams]);

  const [data, setData] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [auto, setAuto] = useState(false);
  const requestId = useRef(0);

  const countryEnabled = !NO_COUNTRY.has(section);
  const effectiveCountry = countryEnabled ? country : "";

  const load = useCallback(async () => {
    const mine = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const response = await getAdminAnalyticsReport(section, { from, to, country: effectiveCountry });
      if (mine !== requestId.current) return;
      setData((prev) => ({ ...prev, [section]: response?.data ?? response }));
    } catch (err) {
      if (mine !== requestId.current) return;
      setError(err?.response?.data?.message || err?.message || "Unable to load this report. Check your administrator permissions.");
    } finally {
      if (mine === requestId.current) setLoading(false);
    }
  }, [section, from, to, effectiveCountry]);

  useEffect(() => {
    if (!allowed) return undefined;
    load();
    return () => { requestId.current += 1; };
  }, [load, allowed]);

  useEffect(() => {
    if (!auto || !allowed) return undefined;
    const timer = window.setInterval(() => { if (!document.hidden) load(); }, 60_000);
    return () => window.clearInterval(timer);
  }, [auto, allowed, load]);

  if (!permitted.length) {
    return <Note>Your administrator role does not include any analytics reports.</Note>;
  }
  if (!allowed) {
    return <Navigate to={`/admin/analytics/${permitted[0].key}${params.toString() ? `?${params}` : ""}`} replace />;
  }

  const d = data[section];
  const Report = REPORTS[section];
  const exportable = Boolean(d && buildReportRows(d).length);
  const effective = { from, to, country: effectiveCountry };

  const handleExport = (format) => {
    if (format === "csv") exportCSV(section, d, effective);
    else if (format === "json") exportJSON(section, d, effective);
    else if (format === "tsv") exportTSV(section, d, effective);
  };

  return (
    <div className="space-y-4 lg:space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-content-muted">{current.description}</p>
          {d?.generatedAt && (
            <p className="mt-1 text-xs text-content-subtle">Updated {new Date(d.generatedAt).toLocaleTimeString()}</p>
          )}
        </div>

        <div className="analytics-no-print flex flex-wrap items-center gap-2">
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-line bg-white px-3 text-xs font-bold text-content-muted">
            <Checkbox
              checked={auto}
              onChange={(e) => setAuto(e.target.checked)}
            />
            Auto-refresh
          </label>

          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-brand px-4 text-sm font-bold text-white disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {loading ? (
              <LoaderCircle size={15} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <RefreshCw size={15} aria-hidden="true" />
            )}
            {loading ? "Refreshing…" : "Refresh"}
          </button>



          <RecordsExport
            rows={exportable ? [d] : []}
            columns={["report"]}
            section="analytics"
            dataset={section}
            noun="report"
            disabled={!exportable}
          />
        </div>
      </header>

      <AnalyticsToolbar filters={filters} onChange={setFilters} countryEnabled={countryEnabled} />

      {error && <div role="alert" className="rounded-2xl border border-danger-border bg-danger-soft p-4 text-sm text-danger-text">{error}</div>}

      {!d ? (
        <div role="status" className="space-y-4">
          <span className="sr-only">Loading report</span>
          <div className={four}>
            {[0, 1, 2, 3].map((i) => <div key={i} className="h-32 animate-pulse rounded-3xl bg-white motion-reduce:animate-none" />)}
          </div>
          <div className="flex h-72 items-center justify-center rounded-3xl bg-white">
            <RefreshCw className="animate-spin text-brand motion-reduce:animate-none" aria-hidden />
          </div>
        </div>
      ) : (
        <div className={`space-y-4 transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
          <Report d={d} filters={filters} />
        </div>
      )}
    </div>
  );
}