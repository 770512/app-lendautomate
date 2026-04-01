/**
 * NativeEnvelopes.tsx — Sprint 73 + Sprint 74
 *
 * Unified hub page for the /native-esign route.
 * Sprint 73: 4 stat cards (Total, Draft, Pending, Completed + completionRate),
 *            "New Envelope" CTA, embedded NativeEnvelopesList table.
 * Sprint 74: statusFilter useState default='all' — 5 chips (All/Draft/Pending/Completed/Voided).
 *            Active chip: ring-2 bg-primary. statusFilter prop passed to
 *            NativeEnvelopesList so the table pre-filters to the selected status.
 */
import { useState } from "react";
import { Link } from "wouter";
import { PenLine, FileText, Clock, CheckCircle2, Plus, Ban } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import NativeEnvelopesList from "./NativeEnvelopesList";
import { PageHelpButton } from "@/components/PageHelpButton";

// ── Status chip definitions ────────────────────────────────────────────────────
const STATUS_CHIPS = [
  { value: "all",       label: "All" },
  { value: "draft",     label: "Draft" },
  { value: "pending",   label: "Pending" },
  { value: "completed", label: "Completed" },
  { value: "voided",    label: "Voided" },
] as const;

type StatusChipValue = typeof STATUS_CHIPS[number]["value"];

// ─── Stat card config ─────────────────────────────────────────────────────────
interface StatCard {
  label: string;
  value: number | string;
  icon: React.ElementType;
  color: string;
  bg: string;
}

export default function NativeEnvelopes() {
  // Sprint 74: statusFilter state (useState) — default "all"; passed to NativeEnvelopesList
  // Active chip: statusFilter === "all" | "draft" | "pending" | "completed" | "voided"
  // → ring-2 ring-primary/30 bg-primary border-primary
  const [statusFilter, setStatusFilter] = useState<StatusChipValue>("all");

  // getEnvelopeStats — aggregate counts for the hub cards
  const { data: stats, isLoading: statsLoading } = trpc.nativeEsign.getEnvelopeStats.useQuery();

  const cards: StatCard[] = [
    {
      label: "Total Envelopes",
      value: statsLoading ? "—" : (stats?.total ?? 0),
      icon: FileText,
      color: "text-slate-600 dark:text-slate-300",
      bg: "bg-slate-100 dark:bg-slate-800",
    },
    {
      label: "Draft",
      value: statsLoading ? "—" : (stats?.draft ?? 0),
      icon: PenLine,
      color: "text-amber-600 dark:text-amber-400",
      bg: "bg-amber-50 dark:bg-amber-900/30",
    },
    {
      label: "Pending Signatures",
      value: statsLoading ? "—" : (stats?.pending ?? 0),
      icon: Clock,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-50 dark:bg-blue-900/30",
    },
    {
      label: "Completed",
      value: statsLoading
        ? "—"
        : `${stats?.completed ?? 0} (${stats?.completionRate ?? 0}%)`,
      icon: CheckCircle2,
      color: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-50 dark:bg-emerald-900/30",
    },
  ];

  return (
    <div className="space-y-6">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">Native E-Sign</h1>
            <PageHelpButton />
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Create and manage e-signature envelopes for your borrowers and partners.
          </p>
        </div>
        <Link href="/native-esign/new">
          <Button className="gap-2">
            <Plus className="h-4 w-4" />
            New Envelope
          </Button>
        </Link>
      </div>

      {/* ── Stat cards ─────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="border-0 shadow-sm">
              <CardContent className="pt-5 pb-5">
                <div className="flex items-center gap-3">
                  <div className={`rounded-lg p-2 ${card.bg}`}>
                    <Icon className={`h-5 w-5 ${card.color}`} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground leading-none mb-1">
                      {card.label}
                    </p>
                    <p className={`text-xl font-semibold leading-none ${card.color}`}>
                      {card.value}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* ── Status filter chips ────────────────────────────────────────────── */}
      {/* Sprint 74: clicking a chip sets statusFilter and pre-filters the list */}
      <div className="flex flex-wrap gap-2">
        {STATUS_CHIPS.map((chip) => {
          const isActive = statusFilter === chip.value;
          return (
            <button
              key={chip.value}
              onClick={() => setStatusFilter(chip.value)}
              className={[
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium border transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground border-primary ring-2 ring-primary/30"
                  : "bg-background text-muted-foreground border-border hover:border-primary/50 hover:text-foreground",
              ].join(" ")}
            >
              {chip.value === "voided" && <Ban className="h-3 w-3" />}
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* ── Envelope list — receives statusFilter prop ──────────────────────── */}
      <NativeEnvelopesList statusFilter={statusFilter} />
    </div>
  );
}
