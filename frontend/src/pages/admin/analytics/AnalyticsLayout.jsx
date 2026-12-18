// Presentational building blocks for the analytics reports.
// Navigation lives in AdminLayout (analytics mode); this file only holds
// metrics, panels, charts, tables and the filter toolbar.
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Inbox, TrendingDown, TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Country } from "country-state-city";
import Select from "@/components/Select";
import { shortDate } from "./analyticsFormat";
import DateRangePicker from "@/components/DateRangePicker";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";

/* Chart colours come from CSS variables so they follow the active theme. */
export const CHART = [
  "var(--erander-chart-1)",
  "var(--erander-chart-2)",
  "var(--erander-chart-3)",
  "var(--erander-chart-4)",
  "var(--erander-chart-5)",
  "var(--erander-chart-6)",
];
const GRID = "var(--erander-chart-grid)";
const TICK = { fontSize: 11, fill: "var(--erander-text-muted)" };
const tooltipStyle = {
  borderRadius: 12,
  border: "1px solid var(--erander-chart-tooltip-border)",
  background: "var(--erander-chart-tooltip-bg)",
  color: "var(--erander-text)",
  boxShadow: "var(--shadow-erander-pop)",
  fontSize: 12,
};

/* -------------------------------------------------------------------------- */
/* Cards                                                                      */
/* -------------------------------------------------------------------------- */

export function Delta({ change, inverse = false }) {
  if (!change) return null;
  const { changePct } = change;

  if (changePct === null || changePct === undefined) {
    return <span className="text-[11px] font-semibold text-content-subtle">New vs. previous period</span>;
  }

  const up = changePct > 0;
  const flat = changePct === 0;
  const good = flat ? null : inverse ? !up : up;
  const Icon = up ? TrendingUp : TrendingDown;
  const tone = flat ? "text-content-muted" : good ? "text-success-dark" : "text-danger-text";

  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-bold ${tone}`}>
      {!flat && <Icon size={12} aria-hidden="true" />}
      {up ? "+" : ""}
      {changePct}%<span className="font-medium text-content-subtle"> vs previous ({change.previous.toLocaleString()})</span>
    </span>
  );
}

export function Metric({ label, value, hint, icon: Icon = TrendingUp, suffix = "", featured = false, delta, inverseDelta }) {
  const numeric = value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
  const shown = numeric ? new Intl.NumberFormat().format(Number(value)) : value ?? "—";

  return (
    <div className={`min-w-0 rounded-3xl border p-4 sm:p-5 ${featured ? "border-transparent bg-brand text-white" : "border-line bg-white text-content"}`}>
      <div className="flex items-center gap-2">
        <Icon size={16} className={`shrink-0 ${featured ? "opacity-80" : "text-brand"}`} aria-hidden />
        <p className={`text-xs font-semibold sm:text-sm ${featured ? "text-white/80" : "text-content-muted"}`}>{label}</p>
      </div>
      <p className="mt-4 break-words text-3xl font-extrabold tabular-nums tracking-tight sm:text-4xl">
        {shown}
        {shown !== "—" && suffix}
      </p>
      {hint && <p className={`mt-1 text-xs ${featured ? "text-white/70" : "text-content-subtle"}`}>{hint}</p>}
      {delta && (
        <div className={`mt-1 ${featured ? "[&_*]:!text-white/85" : ""}`}>
          <Delta change={delta} inverse={inverseDelta} />
        </div>
      )}
    </div>
  );
}

export function Panel({ title, subtitle, children, actions }) {
  return (
    <section className="min-w-0 rounded-3xl border border-line bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold tracking-tight text-content">{title}</h2>
          {subtitle && <p className="mt-1 max-w-prose text-sm text-content-muted">{subtitle}</p>}
        </div>
        {actions}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function MetricGroup({ title, items }) {
  return (
    <Panel title={title}>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 xl:grid-cols-4">
        {items.map(([label, value, suffix = ""]) => (
          <div key={label} className="flex flex-col-reverse justify-end gap-1">
            <dt className="text-xs text-content-muted">{label}</dt>
            <dd className="text-2xl font-extrabold tabular-nums text-content">
              {value === null || value === undefined
                ? "—"
                : typeof value === "string"
                  ? value
                  : `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })}${suffix}`}
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

export function Note({ children, tone = "warning" }) {
  if (!children) return null;
  const tones = {
    warning: "border-warning-border bg-warning-soft text-warning-text",
    info: "border-info-border bg-info-soft text-info-text",
  };
  return <p className={`rounded-2xl border p-4 text-sm ${tones[tone]}`}>{children}</p>;
}

export function Empty({ children = "No records for this selection. Try a wider date range." }) {
  return (
    <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 rounded-2xl bg-surface-muted px-6 text-center text-sm text-content-muted">
      <Inbox size={22} aria-hidden />
      {children}
    </div>
  );
}

export function ChartFrame({ children, height = "h-72" }) {
  return <div className={`${height} w-full`}>{children}</div>;
}

/* -------------------------------------------------------------------------- */
/* Charts                                                                     */
/* -------------------------------------------------------------------------- */

export function Trend({ data, xKey = "date", lines, empty, formatX = shortDate }) {
  if (!data?.length) return <ChartFrame><Empty>{empty}</Empty></ChartFrame>;
  const axis = { tickLine: false, axisLine: false, tick: TICK };

  return (
    <ChartFrame>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey={xKey} minTickGap={24} tickFormatter={formatX} {...axis} />
          <YAxis allowDecimals={false} {...axis} />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={formatX} />
          {lines.length > 1 && <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />}
          {lines.map(([key, name], i) => (
            <Area
              key={key}
              type="monotone"
              dataKey={key}
              name={name}
              stroke={CHART[i % CHART.length]}
              strokeWidth={2.5}
              fill={CHART[i % CHART.length]}
              fillOpacity={0.12}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function BarCompare({ data, xKey, bars, layout = "horizontal", formatX, empty }) {
  if (!data?.length) return <Empty>{empty}</Empty>;
  const vertical = layout === "vertical";
  const axis = { tickLine: false, axisLine: false, tick: TICK };

  return (
    <ChartFrame>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout={layout} margin={{ top: 8, right: 8, left: vertical ? 0 : -20, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={vertical} horizontal={!vertical} />
          {vertical ? (
            <>
              <XAxis type="number" allowDecimals={false} {...axis} />
              <YAxis type="category" dataKey={xKey} width={110} tickFormatter={formatX} {...axis} />
            </>
          ) : (
            <>
              <XAxis dataKey={xKey} minTickGap={16} tickFormatter={formatX} {...axis} />
              <YAxis allowDecimals={false} {...axis} />
            </>
          )}
          <Tooltip cursor={{ fill: GRID }} contentStyle={tooltipStyle} labelFormatter={formatX} />
          {bars.length > 1 && <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />}
          {bars.map((bar, i) => (
            <Bar
              key={bar.key}
              dataKey={bar.key}
              name={bar.name}
              fill={CHART[i % CHART.length]}
              maxBarSize={28}
              radius={vertical ? [0, 8, 8, 0] : [8, 8, 0, 0]}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function Donut({ data, nameKey, valueKey, format = (v) => v, empty }) {
  const rows = (data || []).filter((d) => Number(d[valueKey]) > 0);
  if (!rows.length) return <Empty>{empty}</Empty>;
  const total = rows.reduce((sum, d) => sum + Number(d[valueKey]), 0);

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="h-48 w-48 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey={valueKey} nameKey={nameKey} innerRadius="62%" outerRadius="92%" paddingAngle={2} stroke="none">
              {rows.map((row, i) => <Cell key={row[nameKey]} fill={CHART[i % CHART.length]} />)}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [Number(v).toLocaleString(), format(n)]} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="w-full min-w-0 space-y-2 text-sm">
        {rows.map((row, i) => (
          <li key={row[nameKey]} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CHART[i % CHART.length] }} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-content-muted">{format(row[nameKey])}</span>
            <span className="font-bold tabular-nums text-content">{Number(row[valueKey]).toLocaleString()}</span>
            <span className="w-12 text-right text-xs tabular-nums text-content-subtle">{((Number(row[valueKey]) / total) * 100).toFixed(0)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Table                                                                      */
/* -------------------------------------------------------------------------- */

export function DataTable({ columns, rows, initialSort }) {
  const [sort, setSort] = useState(initialSort || null);

  const sorted = useMemo(() => {
    if (!sort || !rows) return rows;
    const { key, dir } = sort;
    return [...rows].sort((a, b) => {
      const x = a[key];
      const y = b[key];
      if (x === y) return 0;
      if (x === null || x === undefined) return 1;
      if (y === null || y === undefined) return -1;
      const nx = Number(x);
      const ny = Number(y);
      const result = Number.isFinite(nx) && Number.isFinite(ny) ? nx - ny : String(x).localeCompare(String(y));
      return dir === "asc" ? result : -result;
    });
  }, [rows, sort]);

  if (!rows?.length) return <Empty />;

  const toggle = (key) =>
    setSort((s) => (s?.key === key ? (s.dir === "desc" ? { key, dir: "asc" } : null) : { key, dir: "desc" }));

  return (
    <div className="max-h-[28rem] overflow-auto rounded-2xl">
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead className="sticky top-0 bg-white">
          <tr className="text-xs text-content-muted">
            {columns.map((c) => {
              const active = sort?.key === c.key;
              const SortIcon = active ? (sort.dir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
              return (
                <th key={c.key} scope="col" aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} className="px-3 py-3 font-semibold">
                  <button type="button" onClick={() => toggle(c.key)} className={`inline-flex items-center gap-1 rounded-md ${focus} ${active ? "text-content" : ""}`}>
                    {c.label}
                    <SortIcon size={12} className={active ? "" : "opacity-40"} aria-hidden="true" />
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {sorted.map((row, i) => (
            <tr key={row.id || i} className="odd:bg-surface-muted">
              {columns.map((c, j) => (
                <td key={c.key} className={`px-3 py-3 text-content ${j === 0 ? "font-bold" : ""}`}>
                  {c.render ? c.render(row[c.key], row) : row[c.key] ?? "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Filters                                                                    */
/* -------------------------------------------------------------------------- */

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return iso(d);
};

const PRESETS = [
  ["All time", () => ["", ""]],
  ["Today", () => [daysAgo(0), daysAgo(0)]],
  ["7 days", () => [daysAgo(6), daysAgo(0)]],
  ["30 days", () => [daysAgo(29), daysAgo(0)]],
  ["90 days", () => [daysAgo(89), daysAgo(0)]],
  ["This year", () => [`${new Date().getFullYear()}-01-01`, daysAgo(0)]],
];

/* One stable icon component per country so Select never remounts it. */
const flagIcons = new Map();
function flagIcon(code, emoji) {
  if (!flagIcons.has(code)) {
    const Flag = ({ size = 16 }) => (
      <span aria-hidden="true" className="leading-none" style={{ fontSize: Math.round(size * 1.25) }}>
        {emoji}
      </span>
    );
    Flag.displayName = `Flag(${code})`;
    flagIcons.set(code, Flag);
  }
  return flagIcons.get(code);
}

let countryCache;
const countryOptions = () =>
  (countryCache ||= Country.getAllCountries()
    .map((c) => ({ value: c.isoCode, label: c.name, description: c.isoCode, icon: flagIcon(c.isoCode, c.flag) }))
    .sort((a, b) => a.label.localeCompare(b.label)));

function FilterField({ label, children, className = "" }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-content-subtle">{label}</span>
      {children}
    </div>
  );
}

export function AnalyticsToolbar({ filters, onChange, countryEnabled = true }) {
  const { from = "", to = "", country = "" } = filters;

  return (
    <div className="analytics-no-print space-y-4 rounded-3xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Date presets" className="flex flex-wrap gap-1 rounded-2xl bg-surface-muted p-1">
          {PRESETS.map(([label, range]) => {
            const [start, end] = range();
            const active = from === start && to === end;
            return (
              <button
                key={label}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ from: start, to: end })}
                className={`h-9 rounded-xl px-3 text-sm font-bold transition-colors ${focus} ${
                  active ? "theme-switch-active" : "text-content-muted hover:text-content"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {(from || to || country) && (
          <button type="button" onClick={() => onChange({ from: "", to: "", country: "" })} className={`h-9 rounded-xl px-3 text-sm font-bold text-brand ${focus}`}>
            Clear filters
          </button>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <FilterField label="Date range">
          <DateRangePicker from={from} to={to} onChange={onChange} />
        </FilterField>
        <FilterField label="Country">
          <div title={countryEnabled ? undefined : "This report is not split by country"}>
            <Select
              options={countryOptions()}
              value={country}
              onChange={(next) => onChange({ country: next || "" })}
              placeholder="All countries"
              searchPlaceholder="Search countries"
              emptyMessage="No matching country"
              disabled={!countryEnabled}
              maxHeight={360}
            />
          </div>
        </FilterField>
      </div>
    </div>
  );
}