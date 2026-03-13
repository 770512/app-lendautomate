/**
 * Page-specific Suspense skeleton fallbacks.
 *
 * Each skeleton mirrors the rough layout of its target page so the user sees
 * a meaningful placeholder instead of a generic spinner while the JS chunk loads.
 *
 * Usage in App.tsx:
 *   <Route path="/loans" component={() =>
 *     <ProtectedRoute component={Loans} skeleton={<TableSkeleton />} />
 *   } />
 */

import { Skeleton } from "@/components/ui/skeleton";

// ─── Shared inner layout wrapper ──────────────────────────────────────────────

function SkeletonShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 p-6 w-full animate-pulse">
      {children}
    </div>
  );
}

// ─── 1. Table Skeleton ────────────────────────────────────────────────────────
// Used by: Loans, Leads, Deals, Collections, DelinquentLoans, MaturingSoon,
//          Investors, Funds, Brokers, CommissionLedger, ESignQueue, etc.

export function TableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <SkeletonShell>
      {/* Page title + action button */}
      <div className="flex items-center justify-between">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-9 w-28 rounded-md" />
      </div>
      {/* Filter bar */}
      <div className="flex gap-2">
        <Skeleton className="h-9 w-52 rounded-md" />
        <Skeleton className="h-9 w-32 rounded-md" />
        <Skeleton className="h-9 w-32 rounded-md" />
      </div>
      {/* Table header */}
      <div className="flex gap-4 border-b pb-2">
        {[20, 15, 15, 12, 12, 10, 10].map((w, i) => (
          <Skeleton key={i} className={`h-4 w-[${w}%]`} />
        ))}
      </div>
      {/* Table rows */}
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-4 py-2 border-b border-muted/40">
          {[20, 15, 15, 12, 12, 10, 10].map((w, j) => (
            <Skeleton key={j} className={`h-4 w-[${w}%]`} />
          ))}
        </div>
      ))}
      {/* Pagination */}
      <div className="flex items-center justify-between pt-2">
        <Skeleton className="h-4 w-32" />
        <div className="flex gap-1">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-8 w-8 rounded-md" />
          ))}
        </div>
      </div>
    </SkeletonShell>
  );
}

// ─── 2. Card Grid Skeleton ────────────────────────────────────────────────────
// Used by: Dashboard, Reports, PerformanceAnalytics, Funds overview, etc.

export function CardGridSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <SkeletonShell>
      {/* Page title */}
      <div className="flex items-center justify-between">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-9 w-24 rounded-md" />
      </div>
      {/* KPI row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-lg border p-4 space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>
      {/* Card grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: cards }).map((_, i) => (
          <div key={i} className="rounded-lg border p-4 space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <div className="flex gap-2 pt-1">
              <Skeleton className="h-8 w-20 rounded-md" />
              <Skeleton className="h-8 w-20 rounded-md" />
            </div>
          </div>
        ))}
      </div>
    </SkeletonShell>
  );
}

// ─── 3. Detail Skeleton ───────────────────────────────────────────────────────
// Used by: LoanDetail, DealDetail, LeadDetail, FundDetail, BrokerDetail, etc.

export function DetailSkeleton() {
  return (
    <SkeletonShell>
      {/* Back button + title */}
      <div className="flex items-center gap-3">
        <Skeleton className="h-8 w-8 rounded-md" />
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-6 w-20 rounded-full ml-2" />
      </div>
      {/* Tab bar */}
      <div className="flex gap-2 border-b pb-0">
        {[80, 100, 90, 110, 80].map((w, i) => (
          <Skeleton key={i} className={`h-9 w-[${w}px] rounded-t-md`} />
        ))}
      </div>
      {/* Two-column detail layout */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
        {/* Main content (2/3) */}
        <div className="md:col-span-2 space-y-4">
          <div className="rounded-lg border p-4 space-y-3">
            <Skeleton className="h-5 w-36" />
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="space-y-1">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-5 w-32" />
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-lg border p-4 space-y-3">
            <Skeleton className="h-5 w-28" />
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex gap-3 border-l-2 border-muted pl-3 py-1">
                <Skeleton className="h-4 w-4 rounded-full mt-0.5 shrink-0" />
                <div className="flex-1 space-y-1">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-3 w-40" />
                </div>
              </div>
            ))}
          </div>
        </div>
        {/* Sidebar (1/3) */}
        <div className="space-y-4">
          <div className="rounded-lg border p-4 space-y-3">
            <Skeleton className="h-5 w-24" />
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="space-y-1">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-28" />
              </div>
            ))}
          </div>
          <div className="rounded-lg border p-4 space-y-2">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-9 w-full rounded-md" />
            <Skeleton className="h-9 w-full rounded-md" />
          </div>
        </div>
      </div>
    </SkeletonShell>
  );
}

// ─── 4. Form Skeleton ─────────────────────────────────────────────────────────
// Used by: DealCreate, OnboardingChecklist, WorkflowBuilder, Automation, etc.

export function FormSkeleton({ fields = 6 }: { fields?: number }) {
  return (
    <SkeletonShell>
      {/* Title */}
      <Skeleton className="h-7 w-56" />
      <Skeleton className="h-4 w-80" />
      {/* Form fields */}
      <div className="rounded-lg border p-6 space-y-5 max-w-2xl">
        {Array.from({ length: fields }).map((_, i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-10 w-full rounded-md" />
          </div>
        ))}
        {/* Submit button */}
        <div className="flex gap-2 pt-2">
          <Skeleton className="h-10 w-28 rounded-md" />
          <Skeleton className="h-10 w-20 rounded-md" />
        </div>
      </div>
    </SkeletonShell>
  );
}

// ─── 5. Analytics Skeleton ────────────────────────────────────────────────────
// Used by: Reports, PerformanceAnalytics, LLMMonitoring, HelpAnalytics, etc.

export function AnalyticsSkeleton() {
  return (
    <SkeletonShell>
      <div className="flex items-center justify-between">
        <Skeleton className="h-7 w-52" />
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28 rounded-md" />
          <Skeleton className="h-9 w-28 rounded-md" />
        </div>
      </div>
      {/* KPI row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-lg border p-4 space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-20" />
          </div>
        ))}
      </div>
      {/* Chart placeholders */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[280, 240].map((h, i) => (
          <div key={i} className="rounded-lg border p-4 space-y-3">
            <Skeleton className="h-5 w-36" />
            <Skeleton className={`h-[${h}px] w-full rounded-md`} />
          </div>
        ))}
      </div>
      {/* Wide chart */}
      <div className="rounded-lg border p-4 space-y-3">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-48 w-full rounded-md" />
      </div>
    </SkeletonShell>
  );
}
