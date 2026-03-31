/**
 * PageSkeleton — reusable loading skeleton for full pages
 *
 * Variants:
 *  - "table"   : header + filter bar + table rows (Loans, Deals, Leads, Collections, Tasks…)
 *  - "detail"  : header + stat cards + tab strip + content area (LoanDetail, DealDetail…)
 *  - "cards"   : header + card grid (Funds, Investors, Reports…)
 *  - "form"    : header + form fields (Settings, Integrations…)
 */

import { Skeleton } from "@/components/ui/skeleton";

type SkeletonVariant = "table" | "detail" | "cards" | "form";

interface PageSkeletonProps {
  variant?: SkeletonVariant;
  rows?: number;
}

// ─── Table variant ────────────────────────────────────────────────────────────

function TableSkeleton({ rows = 8 }: { rows: number }) {
  return (
    <div className="flex flex-col gap-4 p-6">
      {/* Page title + action button */}
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-32" />
      </div>
      {/* Filter bar */}
      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-9 w-32" />
      </div>
      {/* Table header */}
      <div className="flex items-center gap-4 px-4 py-2 border-b border-border">
        {[120, 160, 100, 120, 80, 100].map((w, i) => (
          <Skeleton key={i} className="h-4" style={{ width: w }} />
        ))}
      </div>
      {/* Table rows */}
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3 border-b border-border/50">
          {[120, 160, 100, 120, 80, 100].map((w, j) => (
            <Skeleton key={j} className="h-4" style={{ width: w }} />
          ))}
        </div>
      ))}
    </div>
  );
}

// ─── Detail variant ───────────────────────────────────────────────────────────

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Back link + header */}
      <div className="flex items-center gap-3">
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-24" />
        </div>
      </div>
      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-2 p-4 border border-border rounded-lg">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-32" />
          </div>
        ))}
      </div>
      {/* Tab strip */}
      <div className="flex items-center gap-1 border-b border-border pb-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-24 rounded-md" />
        ))}
      </div>
      {/* Content area */}
      <div className="flex flex-col gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 p-4 border border-border rounded-lg">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Cards variant ────────────────────────────────────────────────────────────

function CardsSkeleton() {
  return (
    <div className="flex flex-col gap-4 p-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-3 p-5 border border-border rounded-lg">
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <div className="flex items-center gap-2 pt-2">
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-8 w-20" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Form variant ─────────────────────────────────────────────────────────────

function FormSkeleton() {
  return (
    <div className="flex flex-col gap-6 p-6 max-w-2xl">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-80" />
      </div>
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-10 w-full" />
        </div>
      ))}
      <div className="flex items-center gap-3 pt-2">
        <Skeleton className="h-10 w-24" />
        <Skeleton className="h-10 w-20" />
      </div>
    </div>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function PageSkeleton({ variant = "table", rows = 8 }: PageSkeletonProps) {
  switch (variant) {
    case "detail":
      return <DetailSkeleton />;
    case "cards":
      return <CardsSkeleton />;
    case "form":
      return <FormSkeleton />;
    default:
      return <TableSkeleton rows={rows} />;
  }
}
