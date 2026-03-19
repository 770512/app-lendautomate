/**
 * NativeEnvelopes.tsx — Sprint 73
 *
 * Unified hub page for the /native-esign route.
 * Shows 4 stat cards (Total, Draft, Pending, Completed + completionRate),
 * a "New Envelope" CTA, and embeds the full NativeEnvelopesList table below.
 */
import { Link } from "wouter";
import { PenLine, FileText, Clock, CheckCircle2, Plus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import NativeEnvelopesList from "./NativeEnvelopesList";

// ─── Stat card config ─────────────────────────────────────────────────────────
interface StatCard {
  label: string;
  value: number | string;
  icon: React.ElementType;
  color: string;
  bg: string;
}

export default function NativeEnvelopes() {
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
          <h1 className="text-2xl font-semibold tracking-tight">Native E-Sign</h1>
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

      {/* ── Envelope list ──────────────────────────────────────────────────── */}
      <NativeEnvelopesList />
    </div>
  );
}
