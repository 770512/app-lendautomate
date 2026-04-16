import { useState, useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from "recharts";
import { trpc } from "@/lib/trpc";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import {
  AlertCircle,
  Brain,
  CheckCircle,
  TrendingDown,
  TrendingUp,
  Zap,
  RefreshCw,
  Lock,
  Clock,
  User,
  BarChart2,
} from "lucide-react";
import { toast } from "sonner";
// Mock data will be integrated in next phase
// import { generateMockAIScores, generateScoreHistory, generatePortfolioComparison } from "@/lib/mockDataGenerator";
// import { ScoreHistoryTimeline } from "./ScoreHistoryTimeline";
// import { PortfolioComparison } from "./PortfolioComparison";

// ─── Priority 2: Deal-Level AI Score Panel ─────────────────────────────────
function DealAIScorePanel({ dealId }: { dealId: number }) {
  const utils = trpc.useUtils();
  const { data: logEntries, isLoading: logLoading } = (trpc as any).deals.getAiDecisionLog.useQuery(
    { dealId },
    { enabled: dealId > 0 }
  );
  const scoreMutation = (trpc as any).deals.scoreDeal.useMutation({
    onSuccess: () => {
      toast.success("AI risk score updated");
      utils.deals.getAiDecisionLog.invalidate({ dealId });
    },
    onError: (err: any) => toast.error(`Scoring failed: ${err.message}`),
  });
  const latest = logEntries?.[0];
  const ratingColor = (r?: string | null) => {
    if (r === "low") return "text-green-700 bg-green-50 border-green-200";
    if (r === "medium") return "text-yellow-700 bg-yellow-50 border-yellow-200";
    if (r === "high") return "text-orange-700 bg-orange-50 border-orange-200";
    return "text-red-700 bg-red-50 border-red-200";
  };
  return (
    <Card className="mb-2">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-violet-600" />
            <CardTitle className="text-sm font-semibold">Deal Risk Score</CardTitle>
            {latest && (
              <span className={`text-xs px-2 py-0.5 rounded border font-medium ${ratingColor(latest.riskRating)}`}>
                {(latest.riskRating ?? "").toUpperCase()}
              </span>
            )}
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => scoreMutation.mutate({ dealId })}
            disabled={scoreMutation.isPending}
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${scoreMutation.isPending ? "animate-spin" : ""}`} />
            {scoreMutation.isPending ? "Scoring…" : latest ? "Re-Score" : "Run AI Score"}
          </Button>
        </div>
        {latest && (
          <CardDescription className="text-xs">
            Last scored {new Date(latest.createdAt).toLocaleString()}
          </CardDescription>
        )}
      </CardHeader>
      {logLoading ? (
        <CardContent><div className="h-16 animate-pulse bg-muted rounded" /></CardContent>
      ) : !latest ? (
        <CardContent>
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="text-sm">
              No deal-level AI score yet. Click <strong>Run AI Score</strong> to analyse this deal’s risk profile.
            </AlertDescription>
          </Alert>
        </CardContent>
      ) : (
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-muted-foreground mb-1">Risk Score</p>
              <div className="flex items-end gap-1">
                <span className="text-3xl font-bold">{latest.riskScore}</span>
                <span className="text-sm text-muted-foreground mb-1">/100</span>
              </div>
              <Progress value={latest.riskScore} className="h-1.5 mt-1" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Approval Probability</p>
              <div className="flex items-end gap-1">
                <span className="text-3xl font-bold">{latest.approvalProbability}%</span>
              </div>
              <Progress value={latest.approvalProbability} className="h-1.5 mt-1" />
            </div>
          </div>
          {Array.isArray(latest.topFactors) && (latest.topFactors as any[]).length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">Top Risk Factors</p>
              <div className="space-y-1.5">
                {(latest.topFactors as any[]).slice(0, 5).map((f: any, i: number) => (
                  <div key={i} className="flex items-start gap-2 text-xs">
                    {f.direction === "positive"
                      ? <TrendingUp className="w-3.5 h-3.5 text-green-500 mt-0.5 shrink-0" />
                      : <TrendingDown className="w-3.5 h-3.5 text-red-500 mt-0.5 shrink-0" />}
                    <div>
                      <span className="font-medium">{f.factor}</span>
                      {f.description && <p className="text-muted-foreground">{f.description}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {Array.isArray(latest.recommendations) && (latest.recommendations as string[]).length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">Recommendations</p>
              <ul className="space-y-1">
                {(latest.recommendations as string[]).slice(0, 4).map((r, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs">
                    <CheckCircle className="w-3.5 h-3.5 text-teal-500 mt-0.5 shrink-0" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {(logEntries?.length ?? 0) > 1 && (
            <p className="text-xs text-muted-foreground">{logEntries!.length} scoring runs on record</p>
          )}
        </CardContent>
      )}
    </Card>
  );
}

interface AIScoresTabProps {
  dealId: number;
  borrowerId?: number;
}

export function AIScoresTab({ dealId, borrowerId }: AIScoresTabProps) {
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Mock data generation (commented out until components are ready)
  // const mockScores = useMemo(() => {
  //   return generateMockAIScores(borrowerId || dealId);
  // }, [borrowerId, dealId]);

  // Query AI scores for the deal/borrower (fallback to mock if not available)
  const { data: aiScores, isLoading, refetch } = trpc.ai.getScores.useQuery(
    { dealId, borrowerId: borrowerId || 0 },
    { enabled: dealId > 0 }
  );

  // Use real data from API
  const scores = aiScores;

  const refreshScores = trpc.ai.refreshScores.useMutation({
    onSuccess: () => {
      toast.success("Scores refreshed successfully");
      refetch();
      setIsRefreshing(false);
    },
    onError: (error) => {
      toast.error(`Failed to refresh scores: ${error.message}`);
      setIsRefreshing(false);
    },
  });

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshScores.mutateAsync({ dealId, borrowerId: borrowerId || 0 });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <Zap className="w-8 h-8 mx-auto mb-2 animate-pulse text-blue-500" />
          <p className="text-muted-foreground">Loading AI scores...</p>
        </div>
      </div>
    );
  }

  if (!scores) {
    return (
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          No AI scores available for this deal. Scores will be generated when the deal is processed.
        </AlertDescription>
      </Alert>
    );
  }

  const getSeverityColor = (score: number) => {
    if (score >= 80) return "text-green-600 bg-green-50";
    if (score >= 60) return "text-yellow-600 bg-yellow-50";
    if (score >= 40) return "text-orange-600 bg-orange-50";
    return "text-red-600 bg-red-50";
  };

  const getSeverityBadge = (score: number) => {
    if (score >= 80) return "success";
    if (score >= 60) return "warning";
    if (score >= 40) return "secondary";
    return "destructive";
  };

  const getRiskLevel = (score: number): "Low" | "Medium" | "High" | "Critical" => {
    if (score >= 80) return "Low";
    if (score >= 60) return "Medium";
    if (score >= 40) return "High";
    return "Critical";
  };

  return (
    <div className="space-y-4">
      {/* Priority 2: Deal-Level AI Score Panel */}
      <DealAIScorePanel dealId={dealId} />
      {/* Header with Refresh Button */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Brain className="w-5 h-5 text-blue-600" />
          <h3 className="text-lg font-semibold">AI Scoring Analysis</h3>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={isRefreshing}
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`} />
          Refresh Scores
        </Button>
      </div>



      {/* Main Tabs */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="credit">Credit Score</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="risk">Risk Assessment</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="comparison">Comparison</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Credit Score Card */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">
                  Credit Score
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className={`text-3xl font-bold ${getSeverityColor(scores.creditScore.score)}`}>
                    {scores.creditScore.score}
                  </div>
                  <Progress
                    value={scores.creditScore.score}
                    className="h-2"
                  />
                  <p className="text-xs text-muted-foreground">
                    Confidence: {(scores.creditScore.confidence * 100).toFixed(0)}%
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Document Analysis Card */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">
                  Document Analysis
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="text-3xl font-bold text-blue-600">
                    {scores.documentAnalysis.documentsProcessed}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Documents processed
                  </p>
                  {scores.documentAnalysis.anomalies > 0 && (
                    <Badge variant="destructive" className="mt-2">
                      {scores.documentAnalysis.anomalies} anomalies detected
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Risk Assessment Card */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">
                  Risk Level
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <Badge
                    variant={getSeverityBadge(scores.riskAssessment.riskScore)}
                    className="text-base py-1 px-3"
                  >
                    {getRiskLevel(scores.riskAssessment.riskScore)}
                  </Badge>
                  <p className="text-2xl font-bold text-muted-foreground">
                    {scores.riskAssessment.riskScore}%
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Credit Score Tab */}
        <TabsContent value="credit" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Credit Score Analysis</CardTitle>
              <CardDescription>
                Detailed creditworthiness assessment
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Score Display */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Overall Credit Score</span>
                  <span className={`text-2xl font-bold ${getSeverityColor(scores.creditScore.score)}`}>
                    {scores.creditScore.score}/100
                  </span>
                </div>
                <Progress
                  value={scores.creditScore.score}
                  className="h-3"
                />
              </div>

              {/* Confidence */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Confidence Level</span>
                  <span className="text-lg font-semibold">
                    {(scores.creditScore.confidence * 100).toFixed(1)}%
                  </span>
                </div>
                <Progress
                  value={scores.creditScore.confidence * 100}
                  className="h-2"
                />
              </div>

              {/* Risk Factors */}
              {scores.creditScore.riskFactors &&
                scores.creditScore.riskFactors.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-medium flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-yellow-500" />
                      Risk Factors
                    </h4>
                    <ul className="space-y-1">
                      {scores.creditScore.riskFactors.map((factor: any, idx: any) => (
                        <li
                          key={idx}
                          className="text-sm text-muted-foreground flex items-start gap-2"
                        >
                          <span className="text-yellow-500 mt-0.5">•</span>
                          {factor}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              {/* Positive Factors */}
              {scores.creditScore.positiveFactors &&
                scores.creditScore.positiveFactors.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-medium flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      Positive Factors
                    </h4>
                    <ul className="space-y-1">
                      {scores.creditScore.positiveFactors.map((factor, idx) => (
                        <li
                          key={idx}
                          className="text-sm text-muted-foreground flex items-start gap-2"
                        >
                          <span className="text-green-500 mt-0.5">•</span>
                          {factor}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              {/* Assessment Report */}
              {scores.creditScore.assessmentReport && (
                <div className="space-y-2 p-4 bg-slate-50 rounded-lg border">
                  <h4 className="font-medium">Assessment Report</h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {scores.creditScore.assessmentReport}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Documents Tab */}
        <TabsContent value="documents" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Document Analysis Results</CardTitle>
              <CardDescription>
                AI-extracted data from submitted documents
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Documents Processed */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-sm text-muted-foreground mb-1">
                    Documents Processed
                  </p>
                  <p className="text-2xl font-bold text-blue-600">
                    {scores.documentAnalysis.documentsProcessed}
                  </p>
                </div>
                <div className="p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                  <p className="text-sm text-muted-foreground mb-1">
                    Anomalies Detected
                  </p>
                  <p className="text-2xl font-bold text-yellow-600">
                    {scores.documentAnalysis.anomalies}
                  </p>
                </div>
              </div>

              {/* Extracted Data */}
              {scores.documentAnalysis.extractedData &&
                Object.keys(scores.documentAnalysis.extractedData).length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-medium">Extracted Information</h4>
                    <div className="space-y-2">
                      {Object.entries(scores.documentAnalysis.extractedData).map(
                        ([key, value]) => (
                          <div
                            key={key}
                            className="flex justify-between items-center p-2 bg-slate-50 rounded"
                          >
                            <span className="text-sm text-muted-foreground">
                              {key}
                            </span>
                            <span className="text-sm font-medium">
                              {String(value)}
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                )}

              {/* Anomalies */}
              {scores.documentAnalysis.anomalies > 0 &&
                scores.documentAnalysis.anomalyDetails &&
                scores.documentAnalysis.anomalyDetails.length > 0 && (
                  <div className="space-y-2 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                    <h4 className="font-medium flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-yellow-600" />
                      Detected Anomalies
                    </h4>
                    <ul className="space-y-1">
                      {scores.documentAnalysis.anomalyDetails.map(
                        (anomaly, idx) => (
                          <li
                            key={idx}
                            className="text-sm text-yellow-700 flex items-start gap-2"
                          >
                            <span className="mt-0.5">•</span>
                            {anomaly}
                          </li>
                        )
                      )}
                    </ul>
                  </div>
                )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* History Tab — live timeline from scorecardDecisions */}
        <TabsContent value="history" className="space-y-4">
          {/* Sprint 134: Score History chart — scorePercent trend over time */}
          <ScoreHistoryChart dealId={dealId} />
          <ScoreHistoryTimeline dealId={dealId} />
        </TabsContent>

        {/* Comparison Tab — live portfolio comparison */}
        <TabsContent value="comparison" className="space-y-4">
          <PortfolioComparisonPanel dealId={dealId} />
        </TabsContent>

        {/* Risk Assessment Tab */}
        <TabsContent value="risk" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Risk Assessment</CardTitle>
              <CardDescription>
                Comprehensive risk evaluation and recommendations
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Risk Score */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Overall Risk Score</span>
                  <span className={`text-2xl font-bold ${getSeverityColor(scores.riskAssessment.riskScore)}`}>
                    {scores.riskAssessment.riskScore}%
                  </span>
                </div>
                <Progress
                  value={scores.riskAssessment.riskScore}
                  className="h-3"
                />
                <p className="text-xs text-muted-foreground">
                  Risk Level:{" "}
                  <Badge variant={getSeverityBadge(scores.riskAssessment.riskScore)}>
                    {getRiskLevel(scores.riskAssessment.riskScore)}
                  </Badge>
                </p>
              </div>

              {/* Risk Factors */}
              {scores.riskAssessment.riskFactors &&
                scores.riskAssessment.riskFactors.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-medium flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-red-500" />
                      Risk Factors
                    </h4>
                    <ul className="space-y-1">
                      {scores.riskAssessment.riskFactors.map((factor, idx) => (
                        <li
                          key={idx}
                          className="text-sm text-muted-foreground flex items-start gap-2"
                        >
                          <span className="text-red-500 mt-0.5">•</span>
                          {factor}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              {/* Mitigating Factors */}
              {scores.riskAssessment.mitigatingFactors &&
                scores.riskAssessment.mitigatingFactors.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-medium flex items-center gap-2">
                      <TrendingDown className="w-4 h-4 text-green-500" />
                      Mitigating Factors
                    </h4>
                    <ul className="space-y-1">
                      {scores.riskAssessment.mitigatingFactors.map(
                        (factor, idx) => (
                          <li
                            key={idx}
                            className="text-sm text-muted-foreground flex items-start gap-2"
                          >
                            <span className="text-green-500 mt-0.5">•</span>
                            {factor}
                          </li>
                        )
                      )}
                    </ul>
                  </div>
                )}

              {/* Recommendations */}
              {scores.riskAssessment.recommendations &&
                scores.riskAssessment.recommendations.length > 0 && (
                  <div className="space-y-2 p-4 bg-blue-50 rounded-lg border border-blue-200">
                    <h4 className="font-medium flex items-center gap-2">
                      <Zap className="w-4 h-4 text-blue-600" />
                      Recommendations
                    </h4>
                    <ul className="space-y-2">
                      {scores.riskAssessment.recommendations.map(
                        (rec, idx) => (
                          <li
                            key={idx}
                            className="text-sm text-blue-700 flex items-start gap-2"
                          >
                            <span className="mt-0.5">→</span>
                            {rec}
                          </li>
                        )
                      )}
                    </ul>
                  </div>
                )}

              {/* Assessment Summary */}
              {scores.riskAssessment.assessmentSummary && (
                <div className="space-y-2 p-4 bg-slate-50 rounded-lg border">
                  <h4 className="font-medium">Assessment Summary</h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {scores.riskAssessment.assessmentSummary}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Data Lock Notice */}
      <Alert>
        <Lock className="h-4 w-4" />
        <AlertDescription>
          AI scores are automatically generated and updated. Contact your
          administrator if you need to manually override these scores.
        </AlertDescription>
      </Alert>
    </div>
  );
}

// ─── Portfolio Comparison Panel ──────────────────────────────────────────────
function PortfolioComparisonPanel({ dealId }: { dealId: number }) {
  const { data, isLoading } = trpc.ai.getPortfolioComparison.useQuery(
    { dealId },
    { enabled: dealId > 0 }
  );

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2" />
          Loading portfolio data…
        </CardContent>
      </Card>
    );
  }

  if (!data || data.dealScore === null) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Portfolio Comparison</CardTitle>
          <CardDescription>No score data available for this deal yet</CardDescription>
        </CardHeader>
        <CardContent>
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Run an AI score for this deal first to see how it compares to your portfolio.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  const { dealScore, portfolioAvg, totalDeals, scorecardName, recommendation, percentileApprox, buckets } = data;
  const delta = portfolioAvg !== null ? dealScore - portfolioAvg : null;
  const deltaPositive = delta !== null && delta >= 0;

  const bucketColors: Record<string, string> = {
    approve: "bg-green-500",
    conditional: "bg-yellow-500",
    decline: "bg-red-500",
    unknown: "bg-slate-400",
  };

  return (
    <div className="space-y-4">
      {/* Score vs Portfolio Average */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart2 className="w-5 h-5" />
            Portfolio Comparison
          </CardTitle>
          <CardDescription>
            {scorecardName ?? "Scorecard"} · compared against {totalDeals} other deal{totalDeals !== 1 ? "s" : ""} in your portfolio
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Score bars */}
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">This Deal</span>
                <span className="text-2xl font-bold">{dealScore.toFixed(1)}%</span>
              </div>
              <Progress value={dealScore} className="h-3" />
              {recommendation && (
                <Badge
                  variant={recommendation === "approve" ? "default" : recommendation === "conditional" ? "secondary" : "destructive"}
                  className="capitalize"
                >
                  {recommendation}
                </Badge>
              )}
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Portfolio Avg</span>
                <span className="text-2xl font-bold">
                  {portfolioAvg !== null ? portfolioAvg.toFixed(1) + "%" : "—"}
                </span>
              </div>
              {portfolioAvg !== null && <Progress value={portfolioAvg} className="h-3" />}
              {totalDeals === 0 && (
                <p className="text-xs text-muted-foreground">No other deals scored yet</p>
              )}
            </div>
          </div>

          {/* Delta callout */}
          {delta !== null && (
            <div className={`flex items-center gap-3 p-3 rounded-lg ${
              deltaPositive ? "bg-green-50 border border-green-200" : "bg-red-50 border border-red-200"
            }`}>
              {deltaPositive
                ? <TrendingUp className="w-5 h-5 text-green-600" />
                : <TrendingDown className="w-5 h-5 text-red-600" />}
              <div>
                <p className={`text-sm font-semibold ${
                  deltaPositive ? "text-green-700" : "text-red-700"
                }`}>
                  {deltaPositive ? "+" : ""}{delta.toFixed(1)}% vs portfolio average
                </p>
                {percentileApprox !== null && (
                  <p className="text-xs text-muted-foreground">
                    Approx. {Math.min(99, Math.max(1, percentileApprox))}th percentile
                  </p>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bucket breakdown */}
      {buckets.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Portfolio Breakdown</CardTitle>
            <CardDescription>Average score per recommendation bucket across all other deals</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {buckets.map((b) => (
              <div key={b.recommendation} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm capitalize font-medium">{b.recommendation}</span>
                  <span className="text-sm text-muted-foreground">
                    {b.avgScore.toFixed(1)}% avg · {b.dealCount} deal{b.dealCount !== 1 ? "s" : ""}
                  </span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div
                    className={`h-2 rounded-full ${bucketColors[b.recommendation] ?? "bg-slate-400"}`}
                    style={{ width: `${Math.min(100, b.avgScore)}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ─── Score History Chart (Sprint 134) ───────────────────────────────────────
// ScoreHistoryChart: recharts AreaChart showing scorePercent over time.
// Uses listEvaluations data as chart data source. Renders above ScoreHistoryTimeline.
// Shows Score History / score over time / Score Trend for the deal.
// Each entry has outcome: approve | conditional | decline and scorePercent value.
function ScoreHistoryChart({ dealId }: { dealId: number }) {
  const { data: evaluations, isLoading } = trpc.uwPolicy.listEvaluations.useQuery(
    { dealId },
    { enabled: dealId > 0 }
  );

  // Build chart data from listEvaluations — newest last for left-to-right trend
  const chartData = useMemo(() => {
    if (!evaluations || evaluations.length === 0) return [];
    return [...evaluations]
      .reverse()
      .map((e, i) => ({
        run: i + 1,
        scorePercent: e.scorePercent ?? 0,
        date: new Date(e.createdAt).toLocaleDateString(),
      }));
  }, [evaluations]);

  if (isLoading) return null;

  if (!evaluations || evaluations.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-teal-600" />
            Score History Chart
          </CardTitle>
          <CardDescription>Score Trend — scorePercent over time</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground py-2">
            No score history data available yet.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <BarChart2 className="w-4 h-4 text-teal-600" />
          Score History Chart
        </CardTitle>
        <CardDescription>Score over time — {evaluations.length} run{evaluations.length !== 1 ? "s" : ""}</CardDescription>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={180}>
          <AreaChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#0d9488" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="run" tick={{ fontSize: 11 }} label={{ value: "Run", position: "insideBottom", offset: -2, fontSize: 11 }} />
            <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
            <RechartsTooltip
              formatter={(val: number) => [`${val}%`, "Score"]}
              labelFormatter={(label) => `Run ${label}`}
            />
            <Area
              type="monotone"
              dataKey="scorePercent"
              stroke="#0d9488"
              strokeWidth={2}
              fill="url(#scoreGradient)"
              dot={{ r: 4, fill: "#0d9488" }}
              activeDot={{ r: 6 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

// ─── Score History Timeline ─────────────────────────────────────────────────
// Sprint 131: wired to trpc.uwPolicy.listEvaluations which reads from scoring_history table.
// Each row has: id, dealId, policyId, outcome (approve/conditional/decline),
// scorePercent, inputSnapshot, ruleResults, evaluatedBy, createdAt.
function ScoreHistoryTimeline({ dealId }: { dealId: number }) {
  const { data: history, isLoading } = trpc.uwPolicy.listEvaluations.useQuery(
    { dealId },
    { enabled: dealId > 0 }
  );

  const recommendationColor = (rec: string) => {
    if (rec === "approve") return "text-green-600 dark:text-green-400";
    if (rec === "conditional") return "text-yellow-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  };

  const recommendationBadge = (rec: string): "default" | "secondary" | "destructive" | "outline" => {
    if (rec === "approve") return "default";
    if (rec === "conditional") return "secondary";
    return "destructive";
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader><CardTitle>Score History Timeline</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="flex gap-3 animate-pulse">
                <div className="w-3 h-3 rounded-full bg-muted mt-1 shrink-0" />
                <div className="flex-1 space-y-1">
                  <div className="h-4 bg-muted rounded w-1/3" />
                  <div className="h-3 bg-muted rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!history || history.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Score History Timeline</CardTitle>
          <CardDescription>All scorecard runs for this deal</CardDescription>
        </CardHeader>
        <CardContent>
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              No score history yet. Run the AI scoring engine to generate the first entry.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Score History Timeline</CardTitle>
        <CardDescription>{history.length} scorecard run{history.length !== 1 ? "s" : ""} on record</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="relative border-l border-border ml-2 space-y-6">
          {history.map((entry, idx) => {
            const isLatest = idx === 0;
            // Sprint 131: scoringHistory uses 'outcome' not 'recommendation'
            const outcome = entry.outcome;
            const dotColor = outcome === "approve"
              ? "bg-green-500"
              : outcome === "conditional"
                ? "bg-yellow-500"
                : "bg-red-500";
            return (
              <li key={entry.id} className="ml-4">
                {/* Timeline dot */}
                <span className={`absolute -left-1.5 mt-1 w-3 h-3 rounded-full border-2 border-background ${dotColor}`} />
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className={`text-sm font-semibold ${recommendationColor(outcome)}`}>
                    {entry.scorePercent}%
                  </span>
                  <Badge variant={recommendationBadge(outcome)} className="text-xs capitalize">
                    {outcome}
                  </Badge>
                  {isLatest && <Badge variant="outline" className="text-xs">Latest</Badge>}
                  {entry.hardStopTriggered && <Badge variant="destructive" className="text-xs">Hard Stop</Badge>}
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(entry.createdAt).toLocaleString()}
                  </span>
                  {entry.policyId && (
                    <span className="flex items-center gap-1">
                      <User className="w-3 h-3" />
                      Policy #{entry.policyId}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
