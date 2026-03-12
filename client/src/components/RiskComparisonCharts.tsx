import React from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface StructureMetrics {
  type: string;
  currentDefaultProb: number;
  newDefaultProb: number;
  approvalOdds: number;
  ltv: number;
  dscr: number;
  riskReduction: number;
  color: string;
}

interface RiskComparisonChartsProps {
  structures: StructureMetrics[];
  currentMetrics: {
    ltv: number;
    approvalOdds: number;
    debtServiceCoverage: number;
  };
}

const COLORS = {
  green: "#22c55e",
  amber: "#f59e0b",
  blue: "#3b82f6",
  purple: "#a855f7",
  orange: "#f97316",
  red: "#ef4444",
};

export function RiskComparisonCharts({
  structures,
  currentMetrics,
}: RiskComparisonChartsProps) {
  // Prepare data for Default Probability Comparison Chart
  const defaultProbData = structures.map((s) => ({
    name: s.type,
    current: parseFloat((s.currentDefaultProb * 100).toFixed(1)),
    optimized: parseFloat((s.newDefaultProb * 100).toFixed(1)),
    reduction: parseFloat(((s.currentDefaultProb - s.newDefaultProb) * 100).toFixed(1)),
  }));

  // Prepare data for Approval Odds and LTV Comparison
  const metricsData = structures.map((s) => ({
    name: s.type,
    approvalOdds: parseFloat((s.approvalOdds * 100).toFixed(0)),
    ltv: parseFloat(s.ltv.toFixed(1)),
  }));

  // Prepare data for Radar Chart (Multi-metric comparison)
  const radarData = structures.map((s) => ({
    name: s.type,
    "Default Risk": 100 - parseFloat((s.newDefaultProb * 100).toFixed(1)), // Inverted: higher is better
    "Approval Odds": parseFloat((s.approvalOdds * 100).toFixed(0)),
    "DSCR Health": Math.min(parseFloat((s.dscr * 100).toFixed(0)), 100), // Cap at 100
    "LTV Efficiency": Math.max(100 - parseFloat(s.ltv.toFixed(1)), 0), // Lower LTV is better
  }));

  // Custom tooltip for default probability chart
  const DefaultProbTooltip = (props: any) => {
    if (props.active && props.payload && props.payload.length) {
      return (
        <div className="bg-white p-3 border border-gray-300 rounded shadow-lg">
          <p className="font-semibold text-gray-800">{props.payload[0].payload.name}</p>
          <p className="text-sm text-orange-600">
            Current: {props.payload[0].payload.current}%
          </p>
          <p className="text-sm text-green-600">
            Optimized: {props.payload[0].payload.optimized}%
          </p>
          <p className="text-sm text-blue-600">
            Reduction: {props.payload[0].payload.reduction}%
          </p>
        </div>
      );
    }
    return null;
  };

  // Custom tooltip for metrics chart
  const MetricsTooltip = (props: any) => {
    if (props.active && props.payload && props.payload.length) {
      return (
        <div className="bg-white p-3 border border-gray-300 rounded shadow-lg">
          <p className="font-semibold text-gray-800">{props.payload[0].payload.name}</p>
          {props.payload.map((entry: any, index: number) => (
            <p key={index} style={{ color: entry.color }} className="text-sm">
              {entry.name}: {entry.value}
              {entry.name === "LTV" ? "%" : "%"}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  // Custom tooltip for radar chart
  const RadarTooltip = (props: any) => {
    if (props.active && props.payload && props.payload.length) {
      return (
        <div className="bg-white p-3 border border-gray-300 rounded shadow-lg">
          <p className="font-semibold text-gray-800">{props.payload[0].payload.name}</p>
          {props.payload.map((entry: any, index: number) => (
            <p key={index} style={{ color: entry.color }} className="text-sm">
              {entry.name}: {entry.value}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Default Probability Comparison */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Default Probability Comparison</CardTitle>
          <p className="text-sm text-gray-600 mt-2">
            Current vs. Optimized default probability for each structure type
          </p>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={defaultProbData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis label={{ value: "Default Probability (%)", angle: -90, position: "insideLeft" }} />
              <Tooltip content={<DefaultProbTooltip />} />
              <Legend />
              <Bar dataKey="current" fill={COLORS.red} name="Current Default Prob" radius={[8, 8, 0, 0]} />
              <Bar dataKey="optimized" fill={COLORS.green} name="Optimized Default Prob" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Approval Odds and LTV Comparison */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Approval Odds vs. LTV</CardTitle>
          <p className="text-sm text-gray-600 mt-2">
            Trade-off between approval likelihood and loan-to-value ratio
          </p>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={metricsData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis yAxisId="left" label={{ value: "Approval Odds (%)", angle: -90, position: "insideLeft" }} />
              <YAxis yAxisId="right" orientation="right" label={{ value: "LTV (%)", angle: 90, position: "insideRight" }} />
              <Tooltip content={<MetricsTooltip />} />
              <Legend />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="approvalOdds"
                stroke={COLORS.blue}
                name="Approval Odds"
                strokeWidth={2}
                dot={{ fill: COLORS.blue, r: 5 }}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="ltv"
                stroke={COLORS.orange}
                name="LTV"
                strokeWidth={2}
                dot={{ fill: COLORS.orange, r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Multi-Metric Radar Comparison */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Multi-Metric Comparison</CardTitle>
          <p className="text-sm text-gray-600 mt-2">
            Comprehensive view of all key metrics across structure alternatives
          </p>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={400}>
            <RadarChart data={radarData}>
              <PolarGrid />
              <PolarAngleAxis dataKey="name" />
              <PolarRadiusAxis angle={90} domain={[0, 100]} />
              <Radar name="Default Risk" dataKey="Default Risk" stroke={COLORS.green} fill={COLORS.green} fillOpacity={0.25} />
              <Radar name="Approval Odds" dataKey="Approval Odds" stroke={COLORS.blue} fill={COLORS.blue} fillOpacity={0.25} />
              <Radar name="DSCR Health" dataKey="DSCR Health" stroke={COLORS.purple} fill={COLORS.purple} fillOpacity={0.25} />
              <Radar name="LTV Efficiency" dataKey="LTV Efficiency" stroke={COLORS.amber} fill={COLORS.amber} fillOpacity={0.25} />
              <Tooltip content={<RadarTooltip />} />
              <Legend />
            </RadarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Summary Insights */}
      <Card className="bg-gradient-to-r from-blue-50 to-purple-50">
        <CardHeader>
          <CardTitle className="text-lg">Key Insights</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-lg border border-blue-200">
              <p className="text-sm text-gray-600 mb-2">Best for Default Risk Reduction</p>
              <p className="text-lg font-semibold text-blue-700">
                {structures.reduce((best, current) => 
                  (current.currentDefaultProb - current.newDefaultProb) > 
                  (best.currentDefaultProb - best.newDefaultProb) ? current : best
                ).type}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Reduces default by{" "}
                {(
                  (structures.reduce((best, current) => 
                    (current.currentDefaultProb - current.newDefaultProb) > 
                    (best.currentDefaultProb - best.newDefaultProb) ? current : best
                  ).currentDefaultProb -
                    structures.reduce((best, current) => 
                      (current.currentDefaultProb - current.newDefaultProb) > 
                      (best.currentDefaultProb - best.newDefaultProb) ? current : best
                    ).newDefaultProb) *
                  100
                ).toFixed(1)}
                %
              </p>
            </div>

            <div className="bg-white p-4 rounded-lg border border-green-200">
              <p className="text-sm text-gray-600 mb-2">Highest Approval Odds</p>
              <p className="text-lg font-semibold text-green-700">
                {structures.reduce((best, current) => 
                  current.approvalOdds > best.approvalOdds ? current : best
                ).type}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {(
                  structures.reduce((best, current) => 
                    current.approvalOdds > best.approvalOdds ? current : best
                  ).approvalOdds * 100
                ).toFixed(0)}
                % approval probability
              </p>
            </div>

            <div className="bg-white p-4 rounded-lg border border-purple-200">
              <p className="text-sm text-gray-600 mb-2">Lowest LTV</p>
              <p className="text-lg font-semibold text-purple-700">
                {structures.reduce((best, current) => 
                  current.ltv < best.ltv ? current : best
                ).type}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {structures.reduce((best, current) => 
                  current.ltv < best.ltv ? current : best
                ).ltv.toFixed(1)}
                % LTV ratio
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
