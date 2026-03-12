import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BarChart3, Shield, TrendingDown } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RiskComparisonCharts } from "./RiskComparisonCharts";

interface RiskAnalysisTabProps {
  currentRiskScore: number;
  currentMetrics: any;
}

export function RiskAnalysisTab({
  currentRiskScore,
  currentMetrics,
}: RiskAnalysisTabProps) {
  const [activeTab, setActiveTab] = useState("overview");

  // Calculate default probability from risk score
  const currentDefaultProbability = currentRiskScore
    ? (100 - currentRiskScore) / 100
    : 0.15;

  // Risk-optimized recommendations with estimated default reductions
  const recommendations = [
    {
      type: "Conservative",
      description: "Lower loan amount reduces default risk significantly",
      estimatedDefaultReduction: 0.08,
      approvalOdds: 0.92,
      ltv: Math.max(currentMetrics.ltv - 10, 50),
      dscr: currentMetrics.debtServiceCoverage + 0.2,
      color: "green",
    },
    {
      type: "Mezzanine",
      description: "Mezzanine structure improves equity cushion",
      estimatedDefaultReduction: 0.15,
      approvalOdds: 0.85,
      ltv: Math.max(currentMetrics.ltv - 5, 60),
      dscr: currentMetrics.debtServiceCoverage + 0.15,
      color: "amber",
    },
    {
      type: "Extended Term",
      description: "Extended term reduces monthly payment burden",
      estimatedDefaultReduction: 0.12,
      approvalOdds: 0.88,
      ltv: currentMetrics.ltv,
      dscr: currentMetrics.debtServiceCoverage + 0.25,
      color: "blue",
    },
    {
      type: "Risk-Optimized",
      description: "AI-optimized structure balancing risk and returns",
      estimatedDefaultReduction: 0.2,
      approvalOdds: 0.9,
      ltv: Math.max(currentMetrics.ltv - 7, 55),
      dscr: currentMetrics.debtServiceCoverage + 0.3,
      color: "purple",
    },
  ];

  // Prepare data for charts
  const structureMetrics = recommendations.map((rec) => ({
    type: rec.type,
    currentDefaultProb: currentDefaultProbability,
    newDefaultProb: currentDefaultProbability * (1 - rec.estimatedDefaultReduction),
    approvalOdds: rec.approvalOdds,
    ltv: rec.ltv,
    dscr: rec.dscr,
    riskReduction: rec.estimatedDefaultReduction,
    color: rec.color,
  }));

  return (
    <div className="space-y-4">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="charts">Comparison Charts</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card className="border-l-4 border-l-orange-500">
            <CardHeader>
              <CardTitle className="flex items-center">
                <Shield className="w-5 h-5 mr-2 text-orange-600" />
                Default Probability Analysis
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-orange-50 border border-orange-200 p-4 rounded">
                <p className="text-sm text-orange-900 mb-2">
                  Current Default Probability
                </p>
                <p className="text-3xl font-bold text-orange-700">
                  {(currentDefaultProbability * 100).toFixed(1)}%
                </p>
                <p className="text-xs text-orange-700 mt-2">
                  Based on risk score: {currentRiskScore}/100
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-600 mb-1">Risk Rating</p>
                  <p className="text-lg font-semibold">
                    {currentRiskScore >= 80
                      ? "Low"
                      : currentRiskScore >= 60
                        ? "Medium"
                        : currentRiskScore >= 40
                          ? "High"
                          : "Critical"}
                  </p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-600 mb-1">Approval Odds</p>
                  <p className="text-lg font-semibold">
                    {currentMetrics.approvalOdds}%
                  </p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-600 mb-1">LTV</p>
                  <p className="text-lg font-semibold">
                    {currentMetrics.ltv?.toFixed(1)}%
                  </p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-600 mb-1">DSCR</p>
                  <p className="text-lg font-semibold">
                    {currentMetrics.debtServiceCoverage?.toFixed(2)}x
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <BarChart3 className="w-5 h-5 mr-2 text-blue-600" />
                Risk-Optimized Recommendations
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {recommendations.map((rec, idx) => {
                const newDefaultProb =
                  currentDefaultProbability * (1 - rec.estimatedDefaultReduction);
                const reduction = (rec.estimatedDefaultReduction * 100).toFixed(1);

                const colorClasses = {
                  green: "border-l-green-500 bg-green-50",
                  amber: "border-l-amber-500 bg-amber-50",
                  blue: "border-l-blue-500 bg-blue-50",
                  purple: "border-l-purple-500 bg-purple-50",
                };

                return (
                  <div
                    key={idx}
                    className={`border-l-4 ${colorClasses[rec.color as keyof typeof colorClasses]} p-4 rounded`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-semibold">{rec.type}</p>
                        <p className="text-sm text-gray-600">{rec.description}</p>
                      </div>
                      <Badge variant="outline" className="bg-green-50 text-green-700">
                        {reduction}% Reduction
                      </Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="bg-white p-2 rounded border">
                        <p className="text-xs text-gray-600 mb-1">
                          New Default Probability
                        </p>
                        <p className="text-sm font-semibold text-green-700">
                          {(newDefaultProb * 100).toFixed(1)}%
                        </p>
                      </div>
                      <div className="bg-white p-2 rounded border">
                        <p className="text-xs text-gray-600 mb-1">Approval Odds</p>
                        <p className="text-sm font-semibold text-blue-700">
                          {(rec.approvalOdds * 100).toFixed(0)}%
                        </p>
                      </div>
                      <div className="bg-white p-2 rounded border">
                        <p className="text-xs text-gray-600 mb-1">Risk Reduction</p>
                        <p className="text-sm font-semibold text-purple-700">
                          {reduction}%
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="charts" className="space-y-4">
          <Card className="border-l-4 border-l-blue-500 bg-blue-50">
            <CardHeader>
              <CardTitle className="flex items-center">
                <TrendingDown className="w-5 h-5 mr-2 text-blue-600" />
                Interactive Comparison Charts
              </CardTitle>
              <p className="text-sm text-gray-600 mt-2">
                Visualize how each structure alternative impacts key metrics
              </p>
            </CardHeader>
          </Card>

          <RiskComparisonCharts
            structures={structureMetrics}
            currentMetrics={currentMetrics}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
