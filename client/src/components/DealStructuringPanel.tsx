import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, TrendingUp, AlertCircle, CheckCircle2, Plus, Trash2, Calculator } from "lucide-react";
import { Streamdown } from "streamdown";
import { RiskAnalysisTab } from "./RiskAnalysisTab";

interface DealStructuringPanelProps {
  dealId: number;
  onApplyStructure?: (structure: any) => void;
}

// Sprint 215: scenario type for comparison grid
interface PricingScenario {
  id: number;
  label: string;
  loanAmount: string;
  annualRate: string;
  termMonths: string;
  paymentType: "interest_only" | "amortizing" | "balloon";
  originationFeePercent: string;
  propertyValue: string;
}

// Sprint 213: default scenario values
function defaultScenario(id: number, label: string): PricingScenario {
  return {
    id,
    label,
    loanAmount: "500000",
    annualRate: "10",
    termMonths: "12",
    paymentType: "interest_only",
    originationFeePercent: "1",
    propertyValue: "650000",
  };
}

// Sprint 214: single scenario result card
function ScenarioResultCard({
  scenario,
  onRemove,
  showRemove,
}: {
  scenario: PricingScenario;
  onRemove: () => void;
  showRemove: boolean;
}) {
  const { data, isFetching } = trpc.dealStructuring.pricingCalculator.useQuery(
    {
      loanAmount: parseFloat(scenario.loanAmount) || 0,
      annualRate: parseFloat(scenario.annualRate) || 0,
      termMonths: parseInt(scenario.termMonths) || 1,
      paymentType: scenario.paymentType,
      originationFeePercent: parseFloat(scenario.originationFeePercent) || 0,
      propertyValue: parseFloat(scenario.propertyValue) || undefined,
    },
    {
      enabled:
        parseFloat(scenario.loanAmount) > 0 &&
        parseFloat(scenario.annualRate) >= 0 &&
        parseInt(scenario.termMonths) > 0,
    }
  );

  // Sprint 214: output metrics display
  const fmt = (n: number) =>
    n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="border rounded-lg p-4 space-y-4 bg-card">
      {/* Scenario header */}
      <div className="flex items-center justify-between">
        <span className="font-semibold text-sm">{scenario.label}</span>
        {showRemove && (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-muted-foreground"
            onClick={onRemove}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>

      {/* Sprint 214: calculated output metrics */}
      {isFetching ? (
        <div className="flex items-center gap-2 text-muted-foreground text-xs py-4">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Calculating…
        </div>
      ) : data ? (
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-muted/40 rounded p-2">
            <p className="text-xs text-muted-foreground mb-0.5">Monthly Payment</p>
            <p className="font-semibold text-sm">${fmt(data.monthlyPayment)}</p>
          </div>
          <div className="bg-muted/40 rounded p-2">
            <p className="text-xs text-muted-foreground mb-0.5">Total Interest</p>
            <p className="font-semibold text-sm">${fmt(data.totalInterest)}</p>
          </div>
          <div className="bg-muted/40 rounded p-2">
            <p className="text-xs text-muted-foreground mb-0.5">Total Cost</p>
            <p className="font-semibold text-sm">${fmt(data.totalCost)}</p>
          </div>
          <div className="bg-muted/40 rounded p-2">
            <p className="text-xs text-muted-foreground mb-0.5">Lender Yield</p>
            <p className="font-semibold text-sm">{data.lenderYield.toFixed(2)}%</p>
          </div>
          <div className="bg-muted/40 rounded p-2">
            <p className="text-xs text-muted-foreground mb-0.5">LTV</p>
            <p className="font-semibold text-sm">
              {data.ltv !== null ? `${data.ltv.toFixed(2)}%` : "—"}
            </p>
          </div>
          <div className="bg-muted/40 rounded p-2">
            <p className="text-xs text-muted-foreground mb-0.5">Origination Fee</p>
            <p className="font-semibold text-sm">${fmt(data.originationFeeAmount)}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function DealStructuringPanel({
  dealId,
  onApplyStructure,
}: DealStructuringPanelProps) {
  const [selectedTab, setSelectedTab] = useState("alternatives");

  // Sprint 215: scenarios state — up to 3 scenarios for comparison
  const [scenarios, setScenarios] = useState<PricingScenario[]>([
    defaultScenario(1, "Scenario A"),
  ]);
  const [nextId, setNextId] = useState(2);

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

  // Sprint 215: add scenario (max 3)
  const addScenario = () => {
    if (scenarios.length >= 3) return;
    const labels = ["Scenario A", "Scenario B", "Scenario C"];
    const label = labels[scenarios.length] ?? `Scenario ${nextId}`;
    setScenarios((prev) => [...prev, defaultScenario(nextId, label)]);
    setNextId((n) => n + 1);
  };

  const removeScenario = (id: number) => {
    setScenarios((prev) => prev.filter((s) => s.id !== id));
  };

  const updateScenario = (id: number, field: keyof PricingScenario, value: string) => {
    setScenarios((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [field]: value } : s))
    );
  };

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
        {/* Sprint 212: added Pricing Calculator tab */}
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="alternatives">Alternatives</TabsTrigger>
          <TabsTrigger value="analysis">Analysis</TabsTrigger>
          <TabsTrigger value="recommendation">Recommendation</TabsTrigger>
          <TabsTrigger value="risk">Risk Analysis</TabsTrigger>
          <TabsTrigger value="pricing" className="flex items-center gap-1">
            <Calculator className="w-3.5 h-3.5" />
            Pricing Calculator
          </TabsTrigger>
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

        {/* Sprint 212: Pricing Calculator Tab */}
        <TabsContent value="pricing" className="space-y-4">
          {/* Sprint 213: input fields for each scenario */}
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Deal Pricing Calculator</h3>
            {/* Sprint 215: Add Scenario button — max 3 scenarios */}
            {scenarios.length < 3 && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1"
                onClick={addScenario}
              >
                <Plus className="w-3.5 h-3.5" />
                Add Scenario
              </Button>
            )}
          </div>

          {/* Sprint 215: comparison grid — scenarios side-by-side */}
          <div
            className={`grid gap-4 ${
              scenarios.length === 1
                ? "grid-cols-1"
                : scenarios.length === 2
                ? "grid-cols-2"
                : "grid-cols-3"
            }`}
          >
            {scenarios.map((scenario) => (
              <div key={scenario.id} className="space-y-3">
                {/* Sprint 213: input fields */}
                <div className="border rounded-lg p-4 space-y-3 bg-muted/20">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      {scenario.label} — Inputs
                    </span>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <Label className="text-xs">Loan Amount ($)</Label>
                      <Input
                        type="number"
                        className="h-8 text-sm mt-0.5"
                        value={scenario.loanAmount}
                        onChange={(e) =>
                          updateScenario(scenario.id, "loanAmount", e.target.value)
                        }
                        placeholder="e.g. 500000"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Annual Rate (%)</Label>
                      <Input
                        type="number"
                        className="h-8 text-sm mt-0.5"
                        value={scenario.annualRate}
                        onChange={(e) =>
                          updateScenario(scenario.id, "annualRate", e.target.value)
                        }
                        placeholder="e.g. 10"
                        step="0.25"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Term (months)</Label>
                      <Input
                        type="number"
                        className="h-8 text-sm mt-0.5"
                        value={scenario.termMonths}
                        onChange={(e) =>
                          updateScenario(scenario.id, "termMonths", e.target.value)
                        }
                        placeholder="e.g. 12"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Payment Type</Label>
                      <Select
                        value={scenario.paymentType}
                        onValueChange={(v) =>
                          updateScenario(
                            scenario.id,
                            "paymentType",
                            v as PricingScenario["paymentType"]
                          )
                        }
                      >
                        <SelectTrigger className="h-8 text-sm mt-0.5">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="interest_only">Interest Only</SelectItem>
                          <SelectItem value="amortizing">Amortizing</SelectItem>
                          <SelectItem value="balloon">Balloon</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs">Origination Fee (%)</Label>
                      <Input
                        type="number"
                        className="h-8 text-sm mt-0.5"
                        value={scenario.originationFeePercent}
                        onChange={(e) =>
                          updateScenario(
                            scenario.id,
                            "originationFeePercent",
                            e.target.value
                          )
                        }
                        placeholder="e.g. 1"
                        step="0.25"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Property Value ($)</Label>
                      <Input
                        type="number"
                        className="h-8 text-sm mt-0.5"
                        value={scenario.propertyValue}
                        onChange={(e) =>
                          updateScenario(
                            scenario.id,
                            "propertyValue",
                            e.target.value
                          )
                        }
                        placeholder="e.g. 650000"
                      />
                    </div>
                  </div>
                </div>

                {/* Sprint 214: output metrics */}
                <ScenarioResultCard
                  scenario={scenario}
                  onRemove={() => removeScenario(scenario.id)}
                  showRemove={scenarios.length > 1}
                />
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
