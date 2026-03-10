import { useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown } from "lucide-react";

export interface ScoreHistoryEntry {
  timestamp: Date;
  creditScore: number;
  riskScore: number;
  documentScore: number;
  stage: string;
}

interface ScoreHistoryTimelineProps {
  history: ScoreHistoryEntry[];
}

export function ScoreHistoryTimeline({ history }: ScoreHistoryTimelineProps) {
  const chartData = useMemo(() => {
    return history.map((entry) => ({
      date: new Date(entry.timestamp).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      creditScore: entry.creditScore,
      riskScore: 100 - entry.riskScore, // Invert risk score for better visualization
      documentScore: entry.documentScore,
      stage: entry.stage,
      timestamp: entry.timestamp,
    }));
  }, [history]);

  // Calculate trends
  const creditTrend = useMemo(() => {
    if (history.length < 2) return null;
    const first = history[0].creditScore;
    const last = history[history.length - 1].creditScore;
    return last - first;
  }, [history]);

  const riskTrend = useMemo(() => {
    if (history.length < 2) return null;
    const first = history[0].riskScore;
    const last = history[history.length - 1].riskScore;
    return first - last; // Lower risk is better, so we invert
  }, [history]);

  const documentTrend = useMemo(() => {
    if (history.length < 2) return null;
    const first = history[0].documentScore;
    const last = history[history.length - 1].documentScore;
    return last - first;
  }, [history]);

  const getTrendBadge = (trend: number | null) => {
    if (trend === null) return null;
    if (trend > 0) {
      return (
        <Badge variant="default" className="bg-green-600 flex items-center gap-1">
          <TrendingUp className="w-3 h-3" />
          +{Math.round(trend)}
        </Badge>
      );
    } else if (trend < 0) {
      return (
        <Badge variant="destructive" className="flex items-center gap-1">
          <TrendingDown className="w-3 h-3" />
          {Math.round(trend)}
        </Badge>
      );
    } else {
      return (
        <Badge variant="secondary">
          Stable
        </Badge>
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Trend Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Credit Score Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-2xl font-bold">
                  {history[history.length - 1]?.creditScore || 0}
                </span>
                {getTrendBadge(creditTrend)}
              </div>
              <p className="text-xs text-muted-foreground">
                {history.length} data points
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Risk Score Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-2xl font-bold">
                  {history[history.length - 1]?.riskScore || 0}
                </span>
                {getTrendBadge(riskTrend)}
              </div>
              <p className="text-xs text-muted-foreground">
                Lower is better
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Document Score Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-2xl font-bold">
                  {history[history.length - 1]?.documentScore || 0}
                </span>
                {getTrendBadge(documentTrend)}
              </div>
              <p className="text-xs text-muted-foreground">
                {history.length} data points
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Timeline Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Score History Timeline</CardTitle>
          <CardDescription>
            Track how AI scores change as the deal progresses through stages
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                style={{ fontSize: "12px" }}
              />
              <YAxis
                domain={[0, 100]}
                style={{ fontSize: "12px" }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "rgba(0, 0, 0, 0.8)",
                  border: "1px solid rgba(255, 255, 255, 0.2)",
                  borderRadius: "8px",
                  padding: "12px",
                }}
                formatter={(value: any) => Math.round(value)}
                labelFormatter={(label) => `Date: ${label}`}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="creditScore"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={{ fill: "#3b82f6", r: 4 }}
                activeDot={{ r: 6 }}
                name="Credit Score"
              />
              <Line
                type="monotone"
                dataKey="riskScore"
                stroke="#ef4444"
                strokeWidth={2}
                dot={{ fill: "#ef4444", r: 4 }}
                activeDot={{ r: 6 }}
                name="Risk Score (Inverted)"
              />
              <Line
                type="monotone"
                dataKey="documentScore"
                stroke="#10b981"
                strokeWidth={2}
                dot={{ fill: "#10b981", r: 4 }}
                activeDot={{ r: 6 }}
                name="Document Score"
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Stage Timeline */}
      <Card>
        <CardHeader>
          <CardTitle>Deal Stage Timeline</CardTitle>
          <CardDescription>
            Score changes at each deal stage
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {history.map((entry, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border"
              >
                <div className="flex items-center gap-3 flex-1">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                    <span className="text-xs font-semibold text-blue-700">
                      {idx + 1}
                    </span>
                  </div>
                  <div>
                    <p className="font-medium text-sm capitalize">
                      {entry.stage.replace(/_/g, " ")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(entry.timestamp).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <div className="text-right">
                    <p className="font-semibold text-blue-600">
                      {entry.creditScore}
                    </p>
                    <p className="text-xs text-muted-foreground">Credit</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-red-600">
                      {entry.riskScore}
                    </p>
                    <p className="text-xs text-muted-foreground">Risk</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-green-600">
                      {entry.documentScore}
                    </p>
                    <p className="text-xs text-muted-foreground">Docs</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
