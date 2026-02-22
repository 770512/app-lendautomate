import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  CheckCircle2, XCircle, AlertTriangle, Zap, ChevronDown, ChevronUp,
  Clock, TrendingUp,
} from "lucide-react";

type RuleResult = {
  field: string;
  label: string;
  value: unknown;
  passed: boolean;
  score: number;
  maxScore: number;
  hardStop: boolean;
};

type Decision = {
  decisionId: number;
  recommendation: "approve" | "conditional" | "decline";
  totalScore: number;
  maxScore: number;
  scorePercent: number;
  hardStopTriggered: boolean;
  hardStopReason: string | null;
  ruleResults: RuleResult[];
  scorecardName: string;
};

type DecisionHistory = {
  decision: {
    id: number;
    recommendation: "approve" | "conditional" | "decline";
    scorePercent: string;
    hardStopTriggered: boolean;
    createdAt: Date;
    ruleResults: string;
    inputSnapshot: string;
  };
  scorecardName: string | null;
};

function RecommendationBadge({ rec }: { rec: "approve" | "conditional" | "decline" }) {
  if (rec === "approve") return (
    <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 border border-emerald-200 rounded-lg">
      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
      <span className="font-semibold text-emerald-700 text-lg">APPROVE</span>
    </div>
  );
  if (rec === "conditional") return (
    <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 border border-amber-200 rounded-lg">
      <AlertTriangle className="h-5 w-5 text-amber-600" />
      <span className="font-semibold text-amber-700 text-lg">CONDITIONAL</span>
    </div>
  );
  return (
    <div className="flex items-center gap-2 px-4 py-2 bg-red-50 border border-red-200 rounded-lg">
      <XCircle className="h-5 w-5 text-red-600" />
      <span className="font-semibold text-red-700 text-lg">DECLINE</span>
    </div>
  );
}

function ScoreBar({ score, max }: { score: number; max: number }) {
  const pct = max > 0 ? (score / max) * 100 : 0;
  const color = pct >= 80 ? "bg-emerald-500" : pct >= 60 ? "bg-amber-500" : "bg-red-500";
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{score.toFixed(0)} / {max.toFixed(0)} pts</span>
        <span className="font-semibold">{pct.toFixed(1)}%</span>
      </div>
      <div className="h-2.5 bg-muted rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function DecisionPanel({ dealId }: { dealId: number }) {
  const [selectedScorecardId, setSelectedScorecardId] = useState<string>("");
  const [manualOverrides, setManualOverrides] = useState({
    creditScore: "", dscr: "",
  });
  const [latestDecision, setLatestDecision] = useState<Decision | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const { data: scorecards = [] } = trpc.creditDecisioning.listScorecards.useQuery();
  const { data: history = [], refetch: refetchHistory } = trpc.creditDecisioning.listDecisions.useQuery(
    { dealId, limit: 10 },
    { enabled: showHistory }
  );

  const runMut = trpc.creditDecisioning.runDecision.useMutation();

  const activeScorecard = (scorecards as Array<{ id: number; name: string; isDefault: boolean; isActive: boolean }>)
    .find((s) => s.isDefault && s.isActive) ?? (scorecards as Array<{ id: number; name: string; isDefault: boolean; isActive: boolean }>)[0];

  const effectiveScorecardId = selectedScorecardId
    ? parseInt(selectedScorecardId)
    : activeScorecard?.id;

  const handleRunDecision = async () => {
    if (!effectiveScorecardId) {
      toast.error("No scorecard available. Create one in Admin → Credit Decisioning.");
      return;
    }
    try {
      const overrides: Record<string, number> = {};
      if (manualOverrides.creditScore) overrides.creditScore = parseFloat(manualOverrides.creditScore);
      if (manualOverrides.dscr) overrides.dscr = parseFloat(manualOverrides.dscr);

      const result = await runMut.mutateAsync({
        scorecardId: effectiveScorecardId,
        dealId,
        input: Object.keys(overrides).length > 0 ? overrides : undefined,
      });
      setLatestDecision(result as Decision);
      if (showHistory) refetchHistory();
      toast.success("Decision completed");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to run decision");
    }
  };

  return (
    <div className="space-y-5">
      {/* Run Decision Card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-500" />
                Credit Decisioning Engine
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Auto-score this deal against your configured scorecard rules
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Scorecard selector */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Scorecard</Label>
              <Select value={selectedScorecardId || String(activeScorecard?.id ?? "")} onValueChange={setSelectedScorecardId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select scorecard..." />
                </SelectTrigger>
                <SelectContent>
                  {(scorecards as Array<{ id: number; name: string; isDefault: boolean; isActive: boolean }>)
                    .filter((s) => s.isActive)
                    .map((s) => (
                      <SelectItem key={s.id} value={String(s.id)}>
                        {s.name}{s.isDefault ? " (Default)" : ""}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Optional overrides */}
          <div className="p-3 bg-muted/30 rounded-lg space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Optional Manual Overrides (leave blank to use deal data)</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Credit Score</Label>
                <Input
                  className="h-8 text-sm"
                  placeholder="e.g. 720"
                  value={manualOverrides.creditScore}
                  onChange={(e) => setManualOverrides((p) => ({ ...p, creditScore: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">DSCR</Label>
                <Input
                  className="h-8 text-sm"
                  placeholder="e.g. 1.35"
                  value={manualOverrides.dscr}
                  onChange={(e) => setManualOverrides((p) => ({ ...p, dscr: e.target.value }))}
                />
              </div>
            </div>
          </div>

          <Button onClick={handleRunDecision} disabled={runMut.isPending || !effectiveScorecardId} className="w-full">
            <Zap className="h-4 w-4 mr-2" />
            {runMut.isPending ? "Running Decision..." : "Run Decision"}
          </Button>

          {scorecards.length === 0 && (
            <p className="text-xs text-muted-foreground text-center">
              No scorecards configured.{" "}
              <a href="/credit-decisioning" className="text-primary underline">Create one in Admin → Credit Decisioning</a>
            </p>
          )}
        </CardContent>
      </Card>

      {/* Latest Decision Result */}
      {latestDecision && (
        <Card className="border-2 border-border">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm text-muted-foreground">Latest Decision — {latestDecision.scorecardName}</CardTitle>
              <RecommendationBadge rec={latestDecision.recommendation} />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Score bar */}
            <ScoreBar score={latestDecision.totalScore} max={latestDecision.maxScore} />

            {/* Hard stop warning */}
            {latestDecision.hardStopTriggered && (
              <div className="flex items-center gap-2 p-2.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{latestDecision.hardStopReason}</span>
              </div>
            )}

            {/* Rule breakdown */}
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Rule Breakdown</p>
              {latestDecision.ruleResults.map((r, i) => (
                <div key={i} className="flex items-center justify-between py-1.5 border-b border-border/40 last:border-0">
                  <div className="flex items-center gap-2">
                    {r.passed
                      ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                      : r.hardStop
                        ? <AlertTriangle className="h-3.5 w-3.5 text-red-500 shrink-0" />
                        : <XCircle className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
                    <span className="text-xs">{r.label}</span>
                    {r.value !== null && r.value !== undefined && (
                      <span className="text-xs text-muted-foreground">({String(r.value)})</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {r.hardStop && !r.passed && (
                      <Badge variant="destructive" className="text-xs py-0">Hard Stop</Badge>
                    )}
                    <span className={`text-xs font-semibold ${r.passed ? "text-emerald-600" : "text-muted-foreground"}`}>
                      {r.score}/{r.maxScore} pts
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Decision History */}
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="text-xs text-muted-foreground"
          onClick={() => setShowHistory(!showHistory)}
        >
          {showHistory ? <ChevronUp className="h-3.5 w-3.5 mr-1" /> : <ChevronDown className="h-3.5 w-3.5 mr-1" />}
          {showHistory ? "Hide" : "Show"} Decision History
        </Button>

        {showHistory && (
          <div className="mt-2 space-y-2">
            {(history as DecisionHistory[]).length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">No previous decisions for this deal.</p>
            ) : (
              (history as DecisionHistory[]).map((h) => {
                const pct = parseFloat(h.decision.scorePercent);
                const rec = h.decision.recommendation;
                return (
                  <div key={h.decision.id} className="flex items-center justify-between p-2.5 bg-muted/30 rounded-lg border border-border/40">
                    <div className="flex items-center gap-3">
                      <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                      <div>
                        <p className="text-xs font-medium">{h.scorecardName ?? "Unknown Scorecard"}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(h.decision.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1">
                        <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-xs font-semibold">{pct.toFixed(1)}%</span>
                      </div>
                      <Badge
                        variant="outline"
                        className={`text-xs ${rec === "approve" ? "border-emerald-300 text-emerald-700" : rec === "conditional" ? "border-amber-300 text-amber-700" : "border-red-300 text-red-700"}`}
                      >
                        {rec.toUpperCase()}
                      </Badge>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
