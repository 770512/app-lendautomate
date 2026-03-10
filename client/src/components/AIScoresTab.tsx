import { useState } from "react";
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
} from "lucide-react";
import { toast } from "sonner";

interface AIScoresTabProps {
  dealId: number;
  borrowerId?: number;
}

export function AIScoresTab({ dealId, borrowerId }: AIScoresTabProps) {
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Query AI scores for the deal/borrower
  const { data: aiScores, isLoading, refetch } = trpc.ai.getScores.useQuery(
    { dealId, borrowerId: borrowerId || 0 },
    { enabled: dealId > 0 }
  );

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

  if (!aiScores) {
    return (
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          No AI scores available for this deal. Scores will be generated when
          the deal is processed.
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
    <div className="space-y-6">
      {/* Header with Refresh Button */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Brain className="w-5 h-5 text-blue-500" />
            AI Scoring Analysis
          </h3>
          <p className="text-sm text-muted-foreground">
            Last updated:{" "}
            {aiScores.lastUpdated
              ? new Date(aiScores.lastUpdated).toLocaleString()
              : "Never"}
          </p>
        </div>
        <Button
          onClick={handleRefresh}
          disabled={isRefreshing}
          variant="outline"
          size="sm"
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`} />
          {isRefreshing ? "Refreshing..." : "Refresh Scores"}
        </Button>
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="credit">Credit Score</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="risk">Risk Assessment</TabsTrigger>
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
                  <div className={`text-3xl font-bold ${getSeverityColor(aiScores.creditScore.score)}`}>
                    {aiScores.creditScore.score}
                  </div>
                  <Progress
                    value={aiScores.creditScore.score}
                    className="h-2"
                  />
                  <p className="text-xs text-muted-foreground">
                    Confidence: {(aiScores.creditScore.confidence * 100).toFixed(0)}%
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
                    {aiScores.documentAnalysis.documentsProcessed}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Documents processed
                  </p>
                  {aiScores.documentAnalysis.anomalies > 0 && (
                    <Badge variant="destructive" className="mt-2">
                      {aiScores.documentAnalysis.anomalies} anomalies detected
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
                    variant={getSeverityBadge(aiScores.riskAssessment.riskScore)}
                    className="text-base py-1 px-3"
                  >
                    {getRiskLevel(aiScores.riskAssessment.riskScore)}
                  </Badge>
                  <p className="text-2xl font-bold text-muted-foreground">
                    {aiScores.riskAssessment.riskScore}%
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
                  <span className={`text-2xl font-bold ${getSeverityColor(aiScores.creditScore.score)}`}>
                    {aiScores.creditScore.score}/100
                  </span>
                </div>
                <Progress
                  value={aiScores.creditScore.score}
                  className="h-3"
                />
              </div>

              {/* Confidence */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Confidence Level</span>
                  <span className="text-lg font-semibold">
                    {(aiScores.creditScore.confidence * 100).toFixed(1)}%
                  </span>
                </div>
                <Progress
                  value={aiScores.creditScore.confidence * 100}
                  className="h-2"
                />
              </div>

              {/* Risk Factors */}
              {aiScores.creditScore.riskFactors &&
                aiScores.creditScore.riskFactors.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-medium flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-yellow-500" />
                      Risk Factors
                    </h4>
                    <ul className="space-y-1">
                      {aiScores.creditScore.riskFactors.map((factor, idx) => (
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
              {aiScores.creditScore.positiveFactors &&
                aiScores.creditScore.positiveFactors.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-medium flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      Positive Factors
                    </h4>
                    <ul className="space-y-1">
                      {aiScores.creditScore.positiveFactors.map((factor, idx) => (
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
              {aiScores.creditScore.assessmentReport && (
                <div className="space-y-2 p-4 bg-slate-50 rounded-lg border">
                  <h4 className="font-medium">Assessment Report</h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {aiScores.creditScore.assessmentReport}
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
                    {aiScores.documentAnalysis.documentsProcessed}
                  </p>
                </div>
                <div className="p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                  <p className="text-sm text-muted-foreground mb-1">
                    Anomalies Detected
                  </p>
                  <p className="text-2xl font-bold text-yellow-600">
                    {aiScores.documentAnalysis.anomalies}
                  </p>
                </div>
              </div>

              {/* Extracted Data */}
              {aiScores.documentAnalysis.extractedData &&
                Object.keys(aiScores.documentAnalysis.extractedData).length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-medium">Extracted Information</h4>
                    <div className="space-y-2">
                      {Object.entries(aiScores.documentAnalysis.extractedData).map(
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
              {aiScores.documentAnalysis.anomalies > 0 &&
                aiScores.documentAnalysis.anomalyDetails &&
                aiScores.documentAnalysis.anomalyDetails.length > 0 && (
                  <div className="space-y-2 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                    <h4 className="font-medium flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-yellow-600" />
                      Detected Anomalies
                    </h4>
                    <ul className="space-y-1">
                      {aiScores.documentAnalysis.anomalyDetails.map(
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
                  <span className={`text-2xl font-bold ${getSeverityColor(aiScores.riskAssessment.riskScore)}`}>
                    {aiScores.riskAssessment.riskScore}%
                  </span>
                </div>
                <Progress
                  value={aiScores.riskAssessment.riskScore}
                  className="h-3"
                />
                <p className="text-xs text-muted-foreground">
                  Risk Level:{" "}
                  <Badge variant={getSeverityBadge(aiScores.riskAssessment.riskScore)}>
                    {getRiskLevel(aiScores.riskAssessment.riskScore)}
                  </Badge>
                </p>
              </div>

              {/* Risk Factors */}
              {aiScores.riskAssessment.riskFactors &&
                aiScores.riskAssessment.riskFactors.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-medium flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-red-500" />
                      Risk Factors
                    </h4>
                    <ul className="space-y-1">
                      {aiScores.riskAssessment.riskFactors.map((factor, idx) => (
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
              {aiScores.riskAssessment.mitigatingFactors &&
                aiScores.riskAssessment.mitigatingFactors.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-medium flex items-center gap-2">
                      <TrendingDown className="w-4 h-4 text-green-500" />
                      Mitigating Factors
                    </h4>
                    <ul className="space-y-1">
                      {aiScores.riskAssessment.mitigatingFactors.map(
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
              {aiScores.riskAssessment.recommendations &&
                aiScores.riskAssessment.recommendations.length > 0 && (
                  <div className="space-y-2 p-4 bg-blue-50 rounded-lg border border-blue-200">
                    <h4 className="font-medium flex items-center gap-2">
                      <Zap className="w-4 h-4 text-blue-600" />
                      Recommendations
                    </h4>
                    <ul className="space-y-2">
                      {aiScores.riskAssessment.recommendations.map(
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
              {aiScores.riskAssessment.assessmentSummary && (
                <div className="space-y-2 p-4 bg-slate-50 rounded-lg border">
                  <h4 className="font-medium">Assessment Summary</h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {aiScores.riskAssessment.assessmentSummary}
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
