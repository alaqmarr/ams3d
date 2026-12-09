"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Fields";
import { Badge } from "@/components/ui/Primitives";
import { IconRefresh } from "@/components/ui/Icons";
import { formatMoney } from "@/lib/format";

interface MetricDelta {
  current: number;
  previous: number;
  deltaPct: number;
}

interface SeriesPoint {
  bucket: string;
  label: string;
  pageViews: number;
  visitors: number;
  orders: number;
  revenuePaise: number;
  whatsappClicks: number;
}

interface FunnelStep {
  key: string;
  label: string;
  count: number;
  pctOfTop: number;
}

interface DomainRow {
  key: string;
  label: string;
  subdomain: string;
  host: string;
  pageViews: number;
  visitors: number;
  whatsappClicks: number;
  orders: number;
  revenuePaise: number;
  conversionRate: number;
}

interface PageRow {
  path: string;
  pageViews: number;
  visitors: number;
}

interface ProductRow {
  productId: string;
  name: string;
  slug: string;
  views: number;
  addToCarts: number;
  whatsapp: number;
  orders: number;
  revenuePaise: number;
  convPct: number;
}

interface SourceRow {
  source: string;
  medium: string;
  campaign: string;
  visits: number;
  visitors: number;
  orders: number;
  revenuePaise: number;
}

interface BreakdownItem {
  label: string;
  count: number;
}

interface RecentEvent {
  eventType: string;
  host: string;
  path: string;
  deviceType: string;
  browser: string;
  createdAt: string;
}

interface AnalyticsData {
  range: string;
  micrositeId: string;
  activeVisitors: number;
  kpis: {
    pageViews: MetricDelta;
    uniqueVisitors: MetricDelta;
    productViews: MetricDelta;
    addToCarts: MetricDelta;
    whatsappClicks: MetricDelta;
    orders: MetricDelta;
    revenuePaise: MetricDelta;
    conversionRate: number;
    avgOrderPaise: number;
    avgEngagementMs: number;
  };
  series: SeriesPoint[];
  funnel: FunnelStep[];
  domains: DomainRow[];
  topPages: PageRow[];
  topProducts: ProductRow[];
  sources: SourceRow[];
  devices: BreakdownItem[];
  browsers: BreakdownItem[];
  recentEvents: RecentEvent[];
}

interface MicrositeOption {
  id: string;
  title: string;
  subdomain: string;
}

function DeltaPill({ pct, show }: { pct: number; show: boolean }) {
  if (!show) return null;
  const up = pct >= 0;
  return (
    <span
      className={`text-[11px] font-mono px-1.5 py-0.5 rounded ${
        up
          ? "bg-[var(--ok-soft)] text-[var(--ok)]"
          : "bg-[var(--danger-soft)] text-[var(--danger)]"
      }`}
    >
      {up ? "+" : ""}
      {pct}%
    </span>
  );
}

export default function AdminAnalyticsPage() {
  const [range, setRange] = useState("7d");
  const [scope, setScope] = useState("");
  const [chartMode, setChartMode] = useState<"traffic" | "sales" | "whatsapp">("traffic");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [microsites, setMicrosites] = useState<MicrositeOption[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ range });
      if (scope) qs.set("micrositeId", scope);
      const [aRes, mRes] = await Promise.all([
        fetch(`/api/admin/analytics?${qs.toString()}`),
        fetch("/api/admin/microsites"),
      ]);
      if (aRes.ok) {
        setData(await aRes.json());
      }
      if (mRes.ok) {
        const md = await mRes.json();
        setMicrosites(md.microsites || []);
      }
    } finally {
      setLoading(false);
    }
  }, [range, scope]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => void loadData(), 30000);
    return () => clearInterval(id);
  }, [autoRefresh, loadData]);

  const exportCsvUrl = `/api/admin/analytics?range=${encodeURIComponent(
    range
  )}&micrositeId=${encodeURIComponent(scope)}&format=csv`;

  const kpis = data?.kpis;
  const series = data?.series || [];
  const getPrimaryVal = (s: SeriesPoint) =>
    chartMode === "traffic"
      ? s.pageViews
      : chartMode === "sales"
      ? Math.round(s.revenuePaise / 100)
      : s.whatsappClicks;
  const maxChartVal = Math.max(1, ...series.map(getPrimaryVal));
  const chartStroke =
    chartMode === "sales"
      ? "#EA5B0C"
      : chartMode === "whatsapp"
      ? "#147A42"
      : "#161513";
  const hoveredPoint =
    hoverIdx !== null && series[hoverIdx] ? series[hoverIdx] : null;

  const formatDuration = (ms: number) => {
    if (!ms || ms < 1000) return "0s";
    const secs = Math.round(ms / 1000);
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
              Inbuilt Analytics
            </h1>
            <span className="inline-flex items-center gap-1.5 text-xs font-mono px-2.5 py-1 rounded-full bg-[var(--ok-soft)] text-[var(--ok)] border border-[var(--ok)]/25">
              <span className="w-2 h-2 rounded-full bg-[var(--ok)] animate-pulse" />
              {data?.activeVisitors ?? 0} active now
            </span>
          </div>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            First-party traffic, conversion funnel, hero subdomain performance, and sales attribution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-1">
            {(["24h", "7d", "30d", "90d", "all"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`px-2.5 py-1 text-xs font-mono rounded-[var(--radius-sm)] cursor-pointer transition-colors ${
                  range === r
                    ? "bg-[var(--surface-dark)] text-white"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {r.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="w-48">
            <Select
              aria-label="Filter site scope"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
            >
              <option value="">All Sites &amp; Subdomains</option>
              <option value="main">Main Store Only</option>
              {microsites.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.subdomain} · {m.title || m.subdomain}
                </option>
              ))}
            </Select>
          </div>

          <Button
            variant={autoRefresh ? "primary" : "secondary"}
            size="sm"
            onClick={() => setAutoRefresh((v) => !v)}
          >
            {autoRefresh ? "Live 30s" : "Auto Off"}
          </Button>

          <Button variant="secondary" size="sm" onClick={() => void loadData()}>
            <IconRefresh size={14} />
          </Button>

          <a href={exportCsvUrl}>
            <Button variant="secondary" size="sm">
              Export CSV
            </Button>
          </a>
        </div>
      </div>

      {loading && !data ? (
        <div className="p-8 text-center text-sm text-[var(--ink-muted)] border border-[var(--border)] rounded-[var(--radius-lg)] bg-[var(--surface)]">
          Loading analytics...
        </div>
      ) : kpis ? (
        <>
          {/* 8 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--ink-muted)]">Page Views</span>
                <DeltaPill pct={kpis.pageViews.deltaPct} show={range !== "all"} />
              </div>
              <div className="mt-1 font-display font-bold text-2xl tabular-nums">
                {kpis.pageViews.current.toLocaleString("en-IN")}
              </div>
              <div className="mt-1 text-[11px] text-[var(--ink-muted)] font-mono">
                Avg time: {formatDuration(kpis.avgEngagementMs)}
              </div>
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--ink-muted)]">Unique Visitors</span>
                <DeltaPill pct={kpis.uniqueVisitors.deltaPct} show={range !== "all"} />
              </div>
              <div className="mt-1 font-display font-bold text-2xl tabular-nums">
                {kpis.uniqueVisitors.current.toLocaleString("en-IN")}
              </div>
              <div className="mt-1 text-[11px] text-[var(--ink-muted)] font-mono">
                Product views: {kpis.productViews.current}
              </div>
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--ink-muted)]">Cart + WhatsApp</span>
                <DeltaPill pct={kpis.whatsappClicks.deltaPct} show={range !== "all"} />
              </div>
              <div className="mt-1 font-display font-bold text-2xl tabular-nums text-[var(--wa)]">
                {(kpis.addToCarts.current + kpis.whatsappClicks.current).toLocaleString("en-IN")}
              </div>
              <div className="mt-1 text-[11px] text-[var(--ink-muted)] font-mono">
                {kpis.addToCarts.current} cart · {kpis.whatsappClicks.current} WhatsApp
              </div>
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--ink-muted)]">Orders &amp; Revenue</span>
                <DeltaPill pct={kpis.revenuePaise.deltaPct} show={range !== "all"} />
              </div>
              <div className="mt-1 font-display font-bold text-2xl tabular-nums text-[var(--accent)]">
                {formatMoney(kpis.revenuePaise.current)}
              </div>
              <div className="mt-1 text-[11px] text-[var(--ink-muted)] font-mono">
                {kpis.orders.current} orders · {kpis.conversionRate}% conv · AOV{" "}
                {formatMoney(kpis.avgOrderPaise)}
              </div>
            </div>
          </div>

          {/* Chart + Conversion Funnel */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
                    {chartMode === "traffic"
                      ? "Traffic Trend"
                      : chartMode === "sales"
                      ? "Revenue & Orders Trend"
                      : "WhatsApp Clicks Trend"}
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {hoveredPoint
                      ? `${hoveredPoint.bucket}: ${hoveredPoint.pageViews} views · ${hoveredPoint.visitors} visitors · ${hoveredPoint.whatsappClicks} WhatsApp · ${hoveredPoint.orders} orders (${formatMoney(hoveredPoint.revenuePaise)})`
                      : `${series.length} ${range === "24h" ? "hourly" : "daily"} buckets (hover a point for breakdown)`}
                  </p>
                </div>
                <div className="inline-flex rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setChartMode("traffic")}
                    className={`px-3 py-1 rounded cursor-pointer ${
                      chartMode === "traffic"
                        ? "bg-[var(--surface-dark)] text-white"
                        : "text-[var(--ink-muted)]"
                    }`}
                  >
                    Views
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode("sales")}
                    className={`px-3 py-1 rounded cursor-pointer ${
                      chartMode === "sales"
                        ? "bg-[var(--surface-dark)] text-white"
                        : "text-[var(--ink-muted)]"
                    }`}
                  >
                    Revenue
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode("whatsapp")}
                    className={`px-3 py-1 rounded cursor-pointer ${
                      chartMode === "whatsapp"
                        ? "bg-[var(--surface-dark)] text-white"
                        : "text-[var(--ink-muted)]"
                    }`}
                  >
                    WhatsApp
                  </button>
                </div>
              </div>

              {series.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-sm text-[var(--ink-muted)]">
                  No events recorded in this period yet. Browse the storefront or a hero domain to see live numbers.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative h-56 w-full">
                    <svg
                      viewBox="0 0 640 200"
                      preserveAspectRatio="none"
                      className="w-full h-full overflow-visible"
                      role="img"
                      aria-label="Analytics trend chart"
                    >
                      <defs>
                        <linearGradient id="amsChartGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={chartStroke} stopOpacity="0.24" />
                          <stop offset="100%" stopColor={chartStroke} stopOpacity="0.01" />
                        </linearGradient>
                      </defs>

                      {[0.25, 0.5, 0.75, 1].map((t) => {
                        const y = 180 - t * 156;
                        return (
                          <g key={t}>
                            <line
                              x1="0"
                              y1={y}
                              x2="640"
                              y2={y}
                              stroke="#DCD6CA"
                              strokeDasharray="4 4"
                              strokeWidth="1"
                            />
                            <text
                              x="4"
                              y={y - 4}
                              fill="#5C5850"
                              fontSize="10"
                              fontFamily="monospace"
                            >
                              {chartMode === "sales"
                                ? `₹${Math.round(maxChartVal * t)}`
                                : Math.round(maxChartVal * t)}
                            </text>
                          </g>
                        );
                      })}

                      {(() => {
                        const pts = series.map((pt, i) => {
                          const x =
                            series.length === 1
                              ? 320
                              : Math.round((i / (series.length - 1)) * 620) + 10;
                          const val = getPrimaryVal(pt);
                          const y = 180 - Math.round((val / maxChartVal) * 156);
                          return { x, y, pt };
                        });
                        const lineD = pts
                          .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
                          .join(" ");
                        const areaD =
                          pts.length === 1
                            ? `M ${pts[0].x - 20} 180 L ${pts[0].x - 20} ${pts[0].y} L ${pts[0].x + 20} ${pts[0].y} L ${pts[0].x + 20} 180 Z`
                            : `${lineD} L ${pts[pts.length - 1].x} 180 L ${pts[0].x} 180 Z`;
                        return (
                          <>
                            <path d={areaD} fill="url(#amsChartGrad)" />
                            {pts.length > 1 && (
                              <path
                                d={lineD}
                                fill="none"
                                stroke={chartStroke}
                                strokeWidth="2.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            )}
                            {pts.map((p, i) => (
                              <circle
                                key={p.pt.bucket}
                                cx={p.x}
                                cy={p.y}
                                r={hoverIdx === i ? 5.5 : 3.5}
                                fill={hoverIdx === i ? chartStroke : "#FFFFFF"}
                                stroke={chartStroke}
                                strokeWidth="2"
                              />
                            ))}
                          </>
                        );
                      })()}
                    </svg>

                    {/* Transparent interactive hover columns */}
                    <div className="absolute inset-0 flex">
                      {series.map((pt, i) => (
                        <button
                          key={pt.bucket}
                          type="button"
                          aria-label={`${pt.bucket}: ${pt.pageViews} views`}
                          onMouseEnter={() => setHoverIdx(i)}
                          onMouseLeave={() => setHoverIdx(null)}
                          onFocus={() => setHoverIdx(i)}
                          className="flex-1 h-full bg-transparent cursor-crosshair focus:outline-none"
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] font-mono text-[var(--ink-muted)] px-1">
                    <span>{series[0]?.label}</span>
                    {series.length > 2 && (
                      <span>{series[Math.floor(series.length / 2)]?.label}</span>
                    )}
                    <span>{series[series.length - 1]?.label}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Conversion Funnel */}
            <div className="lg:col-span-4 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
              <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
                Conversion Funnel
              </h2>
              <div className="space-y-3">
                {(data?.funnel || []).map((step) => (
                  <div key={step.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--ink)]">{step.label}</span>
                      <span className="font-mono text-[var(--ink-muted)] tabular-nums">
                        {step.count} ({step.pctOfTop}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--accent)]"
                        style={{ width: `${Math.min(100, Math.max(step.count > 0 ? 4 : 0, step.pctOfTop))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Domains Comparison Table */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
              <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
                Main Store &amp; Hero Subdomains Performance
              </h2>
              <span className="text-xs text-[var(--ink-muted)]">
                Compare where visitors and orders come from
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[var(--bg)] text-xs text-[var(--ink-muted)] border-b border-[var(--border)]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Site / Subdomain</th>
                    <th className="px-4 py-3 font-medium">Views</th>
                    <th className="px-4 py-3 font-medium">Visitors</th>
                    <th className="px-4 py-3 font-medium">WhatsApp</th>
                    <th className="px-4 py-3 font-medium">Orders</th>
                    <th className="px-4 py-3 font-medium">Revenue</th>
                    <th className="px-4 py-3 font-medium">Conv.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {(data?.domains || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-xs text-[var(--ink-muted)]">
                        No traffic data recorded yet.
                      </td>
                    </tr>
                  ) : (
                    (data?.domains || []).map((d) => (
                      <tr key={d.key} className="hover:bg-[var(--bg)]/60">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[var(--ink)]">{d.label}</div>
                          <div className="text-xs font-mono text-[var(--ink-muted)]">{d.host}</div>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">{d.pageViews}</td>
                        <td className="px-4 py-3 font-mono tabular-nums">{d.visitors}</td>
                        <td className="px-4 py-3 font-mono tabular-nums text-[var(--wa)]">{d.whatsappClicks}</td>
                        <td className="px-4 py-3 font-mono tabular-nums">{d.orders}</td>
                        <td className="px-4 py-3 font-mono font-semibold tabular-nums">
                          {formatMoney(d.revenuePaise)}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">{d.conversionRate}%</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Top Products + Sources */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border)]">
                <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
                  Top Products
                </h2>
              </div>
              <div className="divide-y divide-[var(--border)]">
                {(data?.topProducts || []).length === 0 ? (
                  <div className="p-6 text-xs text-center text-[var(--ink-muted)]">
                    No product views recorded yet.
                  </div>
                ) : (
                  (data?.topProducts || []).map((p) => (
                    <div key={p.productId} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-medium text-sm text-[var(--ink)] truncate">{p.name}</div>
                        <div className="text-xs font-mono text-[var(--ink-muted)]">
                          {p.views} views · {p.addToCarts} cart · {p.orders} orders
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono text-sm font-semibold tabular-nums">
                          {formatMoney(p.revenuePaise)}
                        </div>
                        <div className="text-[11px] font-mono text-[var(--ink-muted)]">
                          {p.convPct}% conv
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border)]">
                <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
                  Traffic Sources &amp; Campaigns
                </h2>
              </div>
              <div className="divide-y divide-[var(--border)]">
                {(data?.sources || []).length === 0 ? (
                  <div className="p-6 text-xs text-center text-[var(--ink-muted)]">
                    No referral or UTM data yet.
                  </div>
                ) : (
                  (data?.sources || []).map((s, idx) => (
                    <div key={idx} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-medium text-sm text-[var(--ink)] truncate">
                          {s.source}
                          {s.medium ? ` / ${s.medium}` : ""}
                        </div>
                        {s.campaign && (
                          <div className="text-xs font-mono text-[var(--accent)] truncate">
                            Campaign: {s.campaign}
                          </div>
                        )}
                      </div>
                      <div className="text-right font-mono text-xs shrink-0 tabular-nums">
                        <div className="font-semibold text-[var(--ink)]">
                          {s.visits} visits · {s.visitors} visitors
                        </div>
                        <div className="text-[var(--ink-muted)]">
                          {s.orders} orders ({formatMoney(s.revenuePaise)})
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Pages + Devices/Browsers + Live Feed */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
              <h2 className="font-display font-semibold text-base text-[var(--ink)]">
                Top Pages
              </h2>
              <div className="space-y-2 text-xs">
                {(data?.topPages || []).map((pg) => (
                  <div key={pg.path} className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[var(--ink)] truncate">{pg.path}</span>
                    <span className="font-mono text-[var(--ink-muted)] shrink-0 tabular-nums">
                      {pg.pageViews} ({pg.visitors}u)
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
              <div>
                <h2 className="font-display font-semibold text-base text-[var(--ink)] mb-2">
                  Devices &amp; Browsers
                </h2>
                <div className="flex flex-wrap gap-2">
                  {(data?.devices || []).map((d) => (
                    <Badge key={d.label} tone="neutral">
                      {d.label}: {d.count}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border)]">
                {(data?.browsers || []).map((b) => (
                  <Badge key={b.label} tone="info">
                    {b.label}: {b.count}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
              <h2 className="font-display font-semibold text-base text-[var(--ink)]">
                Recent Live Activity
              </h2>
              <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
                {(data?.recentEvents || []).length === 0 ? (
                  <span className="text-[var(--ink-muted)]">Waiting for activity...</span>
                ) : (
                  (data?.recentEvents || []).map((ev, i) => (
                    <div key={i} className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--border)]/60">
                      <div className="min-w-0 truncate">
                        <span className="font-mono font-semibold text-[var(--accent)]">
                          {ev.eventType}
                        </span>{" "}
                        <span className="font-mono text-[var(--ink)]">{ev.path}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[var(--ink-muted)] shrink-0">
                        {ev.deviceType}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
