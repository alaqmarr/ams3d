import React, { Suspense } from "react";
import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { getDb, getSqliteHealth } from "@/db";
import {
  analyticsEvents,
  categories,
  customInquiries,
  filamentColors,
  orders,
  productMicrosites,
  products,
  serviceablePincodes,
} from "@/db/schema";
import { getRedisHealth } from "@/lib/redis";
import { getSiteConfig } from "@/lib/settings";
import { getMaskedR2Status } from "@/lib/storage";
import { formatMoney } from "@/lib/format";
import { Badge } from "@/components/ui/Primitives";
import { Button } from "@/components/ui/Button";
import { KpiCardsSkeleton, TableRowsSkeleton } from "@/components/ui/Skeletons";

export const dynamic = "force-dynamic";

async function OverviewDashboardData() {
  const db = getDb();
  const [config, redisHealth, r2Status] = await Promise.all([
    getSiteConfig(),
    getRedisHealth(),
    getMaskedR2Status(),
  ]);
  const sqliteHealth = getSqliteHealth();

  const totalProducts =
    db.select({ c: sql<number>`count(*)` }).from(products).get()?.c || 0;
  const totalColors =
    db.select({ c: sql<number>`count(*)` }).from(filamentColors).get()?.c || 0;
  const totalCategories =
    db.select({ c: sql<number>`count(*)` }).from(categories).get()?.c || 0;
  const totalPincodes =
    db.select({ c: sql<number>`count(*)` }).from(serviceablePincodes).get()?.c || 0;
  const totalOrders =
    db.select({ c: sql<number>`count(*)` }).from(orders).get()?.c || 0;
  const activePrints =
    db
      .select({ c: sql<number>`count(*)` })
      .from(orders)
      .where(
        sql`${orders.status} IN ('new', 'design_review', 'printing', 'quality_check')`
      )
      .get()?.c || 0;
  const revenuePaise =
    db
      .select({ s: sql<number>`coalesce(sum(${orders.totalPaise}), 0)` })
      .from(orders)
      .where(sql`${orders.status} != 'cancelled'`)
      .get()?.s || 0;
  const newInquiries =
    db
      .select({ c: sql<number>`count(*)` })
      .from(customInquiries)
      .where(eq(customInquiries.status, "new"))
      .get()?.c || 0;

  const views7d =
    db
      .select({ c: sql<number>`count(*)` })
      .from(analyticsEvents)
      .where(
        sql`${analyticsEvents.eventType} = 'page_view' AND ${analyticsEvents.createdAt} >= (unixepoch() - 604800)`
      )
      .get()?.c || 0;
  const visitors7d =
    db
      .select({ c: sql<number>`count(distinct ${analyticsEvents.visitorHash})` })
      .from(analyticsEvents)
      .where(
        sql`${analyticsEvents.eventType} = 'page_view' AND ${analyticsEvents.createdAt} >= (unixepoch() - 604800)`
      )
      .get()?.c || 0;
  const whatsapp7d =
    db
      .select({ c: sql<number>`count(*)` })
      .from(analyticsEvents)
      .where(
        sql`${analyticsEvents.eventType} = 'whatsapp_click' AND ${analyticsEvents.createdAt} >= (unixepoch() - 604800)`
      )
      .get()?.c || 0;
  const activeDomainsCount =
    db
      .select({ c: sql<number>`count(*)` })
      .from(productMicrosites)
      .where(eq(productMicrosites.active, true))
      .get()?.c || 0;

  const recentOrders = db
    .select()
    .from(orders)
    .orderBy(desc(orders.createdAt))
    .limit(6)
    .all();

  const redisPct = Math.min(
    100,
    Math.round((redisHealth.usedMemoryBytes / redisHealth.maxMemoryBytes) * 100)
  );

  return (
    <>
      {/* KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="text-xs text-[var(--ink-muted)]">Gross order value</div>
          <div className="mt-1 font-display font-bold text-2xl tabular-nums text-[var(--ink)]">
            {formatMoney(revenuePaise, config.brand.currencySymbol)}
          </div>
          <div className="mt-1 text-xs text-[var(--ink-muted)] tabular-nums">
            Across {totalOrders} total orders
          </div>
        </div>

        <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="text-xs text-[var(--ink-muted)]">Active print orders</div>
          <div className="mt-1 font-display font-bold text-2xl tabular-nums text-[var(--accent)]">
            {activePrints}
          </div>
          <div className="mt-1 text-xs text-[var(--ink-muted)]">
            Orders waiting to be printed
          </div>
        </div>

        <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="text-xs text-[var(--ink-muted)]">Catalog &amp; filaments</div>
          <div className="mt-1 font-display font-bold text-2xl tabular-nums text-[var(--ink)]">
            {totalProducts} items
          </div>
          <div className="mt-1 text-xs text-[var(--ink-muted)] tabular-nums">
            {totalCategories} categories · {totalColors} colors
          </div>
        </div>

        <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="text-xs text-[var(--ink-muted)]">Quotes &amp; delivery rules</div>
          <div className="mt-1 font-display font-bold text-2xl tabular-nums text-[var(--ink)]">
            {newInquiries} new
          </div>
          <div className="mt-1 text-xs text-[var(--ink-muted)] tabular-nums">
            {totalPincodes} active PIN rules
          </div>
        </div>
      </div>

      {/* 7-Day Traffic & Hero Domains Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link
          href="/admin/analytics"
          className="card-interactive rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-5 flex items-center justify-between gap-4"
        >
          <div>
            <div className="text-xs text-[var(--ink-muted)]">Traffic last 7 days</div>
            <div className="mt-1 font-display font-bold text-2xl tabular-nums text-[var(--ink)]">
              {views7d.toLocaleString("en-IN")} views
            </div>
            <div className="mt-1 text-xs text-[var(--ink-muted)] font-mono">
              {visitors7d} visitors · {whatsapp7d} WhatsApp clicks
            </div>
          </div>
          <span className="text-xs font-semibold text-[var(--accent)] shrink-0">
            Open Analytics &rarr;
          </span>
        </Link>

        <Link
          href="/admin/microsites"
          className="card-interactive rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-5 flex items-center justify-between gap-4"
        >
          <div>
            <div className="text-xs text-[var(--ink-muted)]">Hero product domains</div>
            <div className="mt-1 font-display font-bold text-2xl tabular-nums text-[var(--ink)]">
              {activeDomainsCount} active
            </div>
            <div className="mt-1 text-xs text-[var(--ink-muted)]">
              Check live DNS, SSL certificates, and subdomain promos
            </div>
          </div>
          <span className="text-xs font-semibold text-[var(--accent)] shrink-0">
            Manage Domains &rarr;
          </span>
        </Link>
      </div>

      {/* System Infrastructure Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[var(--ink)]">
              SQLite WAL Engine
            </span>
            <Badge tone={sqliteHealth.journalMode === "WAL" ? "ok" : "warn"}>
              {sqliteHealth.journalMode}
            </Badge>
          </div>
          <div className="text-xs text-[var(--ink-muted)] font-mono tabular-nums">
            DB {(sqliteHealth.dbSizeBytes / 1024).toFixed(1)} KB · WAL{" "}
            {(sqliteHealth.walSizeBytes / 1024).toFixed(1)} KB
          </div>
        </div>

        <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[var(--ink)]">
              Redis Cache (50MB cap)
            </span>
            <Badge tone={redisHealth.mode === "redis" ? "ok" : "info"}>
              {redisHealth.mode === "redis" ? "Connected" : "Memory fallback"}
            </Badge>
          </div>
          <div className="w-full h-2 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
            <div
              className="h-full bg-[var(--accent)]"
              style={{ width: `${Math.max(4, redisPct)}%` }}
            />
          </div>
          <div className="text-xs text-[var(--ink-muted)] font-mono tabular-nums">
            {redisHealth.usedMemoryHuman} / {redisHealth.maxMemoryHuman} ({redisHealth.keyCount} keys)
          </div>
        </div>

        <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[var(--ink)]">
              Object Storage
            </span>
            <Badge tone={r2Status.configured ? "ok" : "neutral"}>
              {r2Status.configured ? "Cloudflare R2" : "Local fallback"}
            </Badge>
          </div>
          <div className="text-xs text-[var(--ink-muted)] truncate">
            {r2Status.configured
              ? `Bucket: ${r2Status.bucketName}`
              : "Configure R2 keys in Settings → Integrations"}
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
            Recent orders
          </h2>
          <Link
            href="/admin/orders"
            className="text-sm font-medium text-[var(--accent)] hover:underline"
          >
            View all orders
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--ink-muted)]">
            No orders placed yet. Orders with custom specifications and map pins will appear here.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {recentOrders.map((order) => (
              <Link
                key={order.id}
                href={`/admin/orders/${order.id}`}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--bg)] transition-colors duration-150"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono font-semibold text-sm text-[var(--ink)]">
                      {order.orderNumber}
                    </span>
                    <Badge tone="accent">{order.status.replace(/_/g, " ")}</Badge>
                  </div>
                  <div className="text-xs text-[var(--ink-muted)] mt-0.5 truncate">
                    {order.customerName} · {order.city} ({order.pincode})
                  </div>
                </div>
                <div className="text-right font-mono font-semibold text-sm tabular-nums text-[var(--ink)]">
                  {formatMoney(order.totalPaise, config.brand.currencySymbol)}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export default function AdminOverviewPage() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
            Studio operations overview
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            Press <kbd className="font-mono text-xs px-1.5 py-0.5 border border-[var(--border)] rounded bg-[var(--surface)]">Ctrl+K</kbd> anytime to jump between admin screens.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link href="/admin/analytics">
            <Button variant="secondary" size="sm">
              Site analytics
            </Button>
          </Link>
          <Link href="/admin/microsites">
            <Button variant="secondary" size="sm">
              Hero domains
            </Button>
          </Link>
          <Link href="/admin/products/new">
            <Button variant="accent" size="sm">
              New 3D product
            </Button>
          </Link>
          <Link href="/admin/settings">
            <Button variant="secondary" size="sm">
              Brand &amp; R2 settings
            </Button>
          </Link>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="space-y-6">
            <KpiCardsSkeleton count={4} />
            <TableRowsSkeleton rows={5} />
          </div>
        }
      >
        <OverviewDashboardData />
      </Suspense>
    </div>
  );
}
