import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { HardHat, ExternalLink, Loader2 } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  draft:        "bg-slate-100 text-slate-700",
  submitted:    "bg-blue-100 text-blue-700",
  under_review: "bg-purple-100 text-purple-700",
  approved:     "bg-green-100 text-green-700",
  disbursed:    "bg-emerald-100 text-emerald-700",
  rejected:     "bg-red-100 text-red-600",
};

function fmt(val: number | string | null | undefined) {
  const n = typeof val === "string" ? parseFloat(val) : (val ?? 0);
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

export default function DrawSummaryCard({ loanId }: { loanId: number }) {
  const [, navigate] = useLocation();
  const { data, isLoading } = trpc.draws.list.useQuery({ loanId });

  if (isLoading) {
    return (
      <Card className="mt-4">
        <CardContent className="py-6 flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!data) return null;

  const { stats, draws } = data;
  const pct = stats.totalBudget > 0 ? Math.min(100, (stats.totalDisbursed / stats.totalBudget) * 100) : 0;
  const pendingPct = stats.totalBudget > 0 ? Math.min(100 - pct, (stats.totalApproved / stats.totalBudget) * 100) : 0;
  const recent = draws.slice(0, 3);

  return (
    <Card className="mt-4">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <HardHat className="w-4 h-4 text-primary" /> Construction Draws
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs gap-1"
            onClick={() => navigate(`/loans/${loanId}?tab=draws`)}
          >
            Manage Draws <ExternalLink className="w-3 h-3" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Budget bar */}
        <div>
          <div className="flex justify-between text-xs text-muted-foreground mb-1">
            <span>Disbursed: <span className="font-medium text-foreground">{fmt(stats.totalDisbursed)}</span></span>
            <span>Budget: <span className="font-medium text-foreground">{fmt(stats.totalBudget)}</span></span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden flex">
            <div className="bg-emerald-500 h-full transition-all" style={{ width: `${pct}%` }} />
            <div className="bg-amber-400 h-full transition-all" style={{ width: `${pendingPct}%` }} />
          </div>
          <div className="flex justify-between text-xs mt-1">
            <span className="text-muted-foreground">{stats.drawCount} draw{stats.drawCount !== 1 ? "s" : ""}{stats.maxDraws ? ` / ${stats.maxDraws} max` : ""}</span>
            <span className="text-muted-foreground">Remaining: <span className="font-medium text-foreground">{fmt(stats.holdbackBalance)}</span></span>
          </div>
        </div>

        {/* Recent draws */}
        {recent.length > 0 ? (
          <div className="space-y-2">
            {recent.map((d) => (
              <div key={d.id} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Draw #{d.drawNumber}</span>
                <span className="font-medium">{fmt(d.requestedAmount)}</span>
                <Badge className={`${STATUS_COLORS[d.status] ?? "bg-slate-100 text-slate-700"} border-0 text-xs capitalize`}>
                  {d.status.replace("_", " ")}
                </Badge>
              </div>
            ))}
            {draws.length > 3 && (
              <p className="text-xs text-muted-foreground text-center">+{draws.length - 3} more draws</p>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground text-center py-2">No draws requested yet.</p>
        )}
      </CardContent>
    </Card>
  );
}
