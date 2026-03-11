import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, TrendingUp, AlertCircle, CheckCircle2 } from "lucide-react";
import { Streamdown } from "streamdown";
import { RiskAnalysisTab } from "./RiskAnalysisTab";

interface DealStructuringPanelProps {
  dealId: number;
  onApplyStructure?: (structure: any) => void;
}

export function DealStructuringPanel({
  dealId,
  onApplyStructure,
}: DealStructuringPanelProps) {
  const [selectedTab, setSelectedTab] = useState("alternatives");

  // Fetch current structure analysis
  const { data: analysisData, isLoading: analysisLoading } =
    trpc.dealStructuring.analyzeCurrentStructure.useQuery({ dealId });

  // Fetch alternative structures
  const { data: alternativesData, isLoading: alternativesLoading } =
    trpc.dealStructuring.generateAlternativeStructures.useQuery({ dealId });

  // Fetch recommendation
  const { data: recommendationData, isLoading: recommendationLoading } =
    trpc.dealStructuring.getStructuringRecommendation.useQuery({ dealId });

  const isLoading =
    analysisLoading || alternativesLoading || recommendationLoading;

  if (isLoading) {
    return (
      <Card>
        <CardContent className="pt-6 flex items-center justify-center min-h-64">
          <Loader2 className="w-6 h-6 animate-spin mr-2" />
          <span>Analyzing deal structure...</span>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="alternatives">Alternatives</TabsTrigger>
          <TabsTrigger value="analysis">Analysis</TabsTrigger>
          <TabsTrigger value="recommendation">Recommendation</TabsTrigger>
          <TabsTrigger value="risk">Risk Analysis</TabsTrigger>
        </TabsList>

        {/* Alternatives Tab */}
        <TabsContent value="alternatives" className="space-y-4">
          {alternativesData?.alternatives && (
            <div className="space-y-4">
              {alternativesData.alternatives.map((alt, idx) => (
                <Card key={idx} className="border-l-4 border-l-blue-500">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-lg">{alt.name}</CardTitle>
                        <p className="text-sm text-gray-600 mt-1">
                          {alt.description}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className="bg-green-50 text-green-700 border-green-200"
                      >
                        {Math.round(alt.approvalProbability * 100)}% Approval
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Metrics Comparison */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-gray-50 p-3 rounded">
                        <p className="text-xs text-gray-600 mb-1">
                          Loan Amount
                        </p>
                        <p className="text-lg font-semibold">
                          ${alt.loanAmount.toLocaleString()}
                        </p>
                      </div>
                      <div className="bg-gray-50 p-3 rounded">
                        <p className="text-xs text-gray-600 mb-1">
                          Interest Rate
                        </p>
                        <p className="text-lg font-semibold">
                          {alt.interestRate}%
                        </p>
                      </div>
                      <div className="bg-gray-50 p-3 rounded">
                        <p className="text-xs text-gray-600 mb-1">
                          Monthly Payment
                        </p>
                        <p className="text-lg font-semibold">
                          ${alt.metrics.monthlyPayment.toLocaleString()}
                        </p>
                      </div>
                      <div className="bg-gray-50 p-3 rounded">
                        <p className="text-xs text-gray-600 mb-1">LTV</p>
                        <p className="text-lg font-semibold">
                          {alt.metrics.ltv.toFixed(2)}%
                        </p>
                      </div>
                    </div>

                    {/* Mezzanine Info */}
                    {alt.mezzanineAmount && (
                      <div className="bg-amber-50 border border-amber-200 p-3 rounded">
                        <p className="text-sm font-semibold text-amber-900 mb-2">
                          Mezzanine Financing
                        </p>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          <div>
                            <p className="text-amber-700">Amount</p>
                            <p className="font-semibold">
                              ${alt.mezzanineAmount.toLocaleString()}
                            </p>
                          </div>
                          <div>
                            <p className="text-amber-700">Rate</p>
                            <p className="font-semibold">
                              {alt.mezzanineRate}%
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Pros and Cons */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm font-semibold text-green-700 mb-2 flex items-center">
                          <CheckCircle2 className="w-4 h-4 mr-1" /> Pros
                        </p>
                        <ul className="space-y-1">
                          {alt.pros.map((pro, i) => (
                            <li key={i} className="text-sm text-gray-700">
                              • {pro}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-red-700 mb-2 flex items-center">
                          <AlertCircle className="w-4 h-4 mr-1" /> Cons
                        </p>
                        <ul className="space-y-1">
                          {alt.cons.map((con, i) => (
                            <li key={i} className="text-sm text-gray-700">
                              • {con}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Rationale */}
                    <div className="bg-blue-50 border border-blue-200 p-3 rounded">
                      <p className="text-sm font-semibold text-blue-900 mb-1">
                        Rationale
                      </p>
                      <p className="text-sm text-blue-800">{alt.rationale}</p>
                    </div>

                    {/* Action Button */}
                    <Button
                      onClick={() => onApplyStructure?.(alt)}
                      className="w-full"
                    >
                      Apply This Structure
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Analysis Tab */}
        <TabsContent value="analysis" className="space-y-4">
          {analysisData && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Current Structure Metrics</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <div className="bg-gray-50 p-4 rounded">
                      <p className="text-xs text-gray-600 mb-1">
                        Loan Amount
                      </p>
                      <p className="text-lg font-semibold">
                        $
                        {analysisData.currentMetrics.loanAmount.toLocaleString()}
                      </p>
                    </div>
                    <div className="bg-gray-50 p-4 rounded">
                      <p className="text-xs text-gray-600 mb-1">
                        Interest Rate
                      </p>
                      <p className="text-lg font-semibold">
                        {analysisData.currentMetrics.interestRate}%
                      </p>
                    </div>
                    <div className="bg-gray-50 p-4 rounded">
                      <p className="text-xs text-gray-600 mb-1">Term</p>
                      <p className="text-lg font-semibold">
                        {analysisData.currentMetrics.termMonths} months
                      </p>
                    </div>
                    <div className="bg-gray-50 p-4 rounded">
                      <p className="text-xs text-gray-600 mb-1">
                        Monthly Payment
                      </p>
                      <p className="text-lg font-semibold">
                        $
                        {analysisData.currentMetrics.monthlyPayment.toLocaleString()}
                      </p>
                    </div>
                    <div className="bg-gray-50 p-4 rounded">
                      <p className="text-xs text-gray-600 mb-1">LTV</p>
                      <p className="text-lg font-semibold">
                        {analysisData.currentMetrics.ltv.toFixed(2)}%
                      </p>
                    </div>
                    <div className="bg-gray-50 p-4 rounded">
                      <p className="text-xs text-gray-600 mb-1">
                        Approval Odds
                      </p>
                      <p className="text-lg font-semibold">
                        {analysisData.currentMetrics.approvalOdds}%
                      </p>
                    </div>
                    <div className="bg-gray-50 p-4 rounded">
                      <p className="text-xs text-gray-600 mb-1">Risk Score</p>
                      <p className="text-lg font-semibold">
                        {analysisData.currentMetrics.riskScore}/100
                      </p>
                    </div>
                    <div className="bg-gray-50 p-4 rounded">
                      <p className="text-xs text-gray-600 mb-1">
                        Debt Service Coverage
                      </p>
                      <p className="text-lg font-semibold">
                        {analysisData.currentMetrics.debtServiceCoverage.toFixed(
                          2
                        )}
                        x
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>AI Analysis</CardTitle>
                </CardHeader>
                <CardContent>
                  <Streamdown>{analysisData.analysis}</Streamdown>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* Recommendation Tab */}
        <TabsContent value="recommendation" className="space-y-4">
          {recommendationData && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <TrendingUp className="w-5 h-5 mr-2 text-blue-600" />
                  AI Recommendation
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Streamdown>{recommendationData.recommendation}</Streamdown>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Risk Analysis Tab */}
        <TabsContent value="risk" className="space-y-4">
          {analysisData && (
            <RiskAnalysisTab
              currentRiskScore={analysisData.currentMetrics.riskScore}
              currentMetrics={analysisData.currentMetrics}
            />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
