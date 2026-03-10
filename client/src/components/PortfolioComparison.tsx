import { useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ScatterChart,
  Scatter,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  ArrowUp,
  ArrowDown,
  TrendingUp,
  TrendingDown,
  Zap,
} from "lucide-react";

export interface PortfolioComparisonData {
  borrowerScore: number;
  portfolioAverage: number;
  portfolioMedian: number;
  percentile: number;
  comparison: "above" | "below" | "average";
  trend: "improving" | "declining" | "stable";
}

interface PortfolioComparisonProps {
  creditScore: number;
  riskScore: number;
  documentScore: number;
  comparison: PortfolioComparisonData;
}

export function PortfolioComparison({
  creditScore,
  riskScore,
  documentScore,
  comparison,
}: PortfolioComparisonProps) {
  // Prepare comparison data for charts
  const comparisonChartData = useMemo(
    () => [
      {
        name: "Borrower",
        score: creditScore,
        fill: "#3b82f6",
      },
      {
        name: "Portfolio Avg",
        score: comparison.portfolioAverage,
        fill: "#9ca3af",
      },
      {
        name: "Portfolio Median",
        score: comparison.portfolioMedian,
        fill: "#d1d5db",
      },
    ],
    [creditScore, comparison]
  );

  // Prepare percentile distribution data
  const percentileData = useMemo(
    () => [
      { range: "0-20", count: 12, borrower: false },
      { range: "20-40", count: 28, borrower: false },
      { range: "40-60", count: 35, borrower: comparison.percentile >= 40 && comparison.percentile < 60 },
      { range: "60-80", count: 42, borrower: comparison.percentile >= 60 && comparison.percentile < 80 },
      { range: "80-100", count: 33, borrower: comparison.percentile >= 80 },
    ],
    [comparison.percentile]
  );

  // Calculate position relative to portfolio
  const differenceFromAverage = creditScore - comparison.portfolioAverage;
  const differenceFromMedian = creditScore - comparison.portfolioMedian;

  const getComparisonBadge = () => {
    if (comparison.comparison === "above") {
      return (
        <Badge className="bg-green-600 flex items-center gap-1">
          <ArrowUp className="w-3 h-3" />
          Above Average
        </Badge>
      );
    } else if (comparison.comparison === "below") {
      return (
        <Badge variant="destructive" className="flex items-center gap-1">
          <ArrowDown className="w-3 h-3" />
          Below Average
        </Badge>
      );
    } else {
      return (
        <Badge variant="secondary">
          Average
        </Badge>
      );
    }
  };

  const getTrendBadge = () => {
    if (comparison.trend === "improving") {
      return (
        <Badge className="bg-green-600 flex items-center gap-1">
          <TrendingUp className="w-3 h-3" />
          Improving
        </Badge>
      );
    } else if (comparison.trend === "declining") {
      return (
        <Badge variant="destructive" className="flex items-center gap-1">
          <TrendingDown className="w-3 h-3" />
          Declining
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
      {/* Comparison Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">
              Comparison to Portfolio
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Your Score</span>
                <span className="font-semibold text-lg">{creditScore}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Portfolio Average</span>
                <span className="font-semibold text-lg">
                  {comparison.portfolioAverage}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Difference</span>
                <span
                  className={`font-semibold text-lg ${
                    differenceFromAverage > 0
                      ? "text-green-600"
                      : differenceFromAverage < 0
                        ? "text-red-600"
                        : "text-gray-600"
                  }`}
                >
                  {differenceFromAverage > 0 ? "+" : ""}
                  {differenceFromAverage}
                </span>
              </div>
            </div>
            <div className="pt-2 border-t">
              {getComparisonBadge()}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">
              Percentile Ranking
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Your Percentile</span>
                <span className="font-semibold text-lg">
                  {comparison.percentile}%
                </span>
              </div>
              <Progress value={comparison.percentile} className="h-2" />
              <p className="text-xs text-muted-foreground">
                Better than {comparison.percentile}% of portfolio
              </p>
            </div>
            <div className="pt-2 border-t">
              {getTrendBadge()}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Score Comparison Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Score Comparison</CardTitle>
          <CardDescription>
            Your credit score vs. portfolio statistics
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={comparisonChartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" style={{ fontSize: "12px" }} />
              <YAxis domain={[0, 100]} style={{ fontSize: "12px" }} />
              <Tooltip
                formatter={(value: any) => Math.round(value)}
                contentStyle={{
                  backgroundColor: "rgba(0, 0, 0, 0.8)",
                  border: "1px solid rgba(255, 255, 255, 0.2)",
                  borderRadius: "8px",
                  padding: "12px",
                }}
              />
              <Bar dataKey="score" fill="#3b82f6" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Percentile Distribution */}
      <Card>
        <CardHeader>
          <CardTitle>Portfolio Distribution</CardTitle>
          <CardDescription>
            Where your score falls in the portfolio distribution
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {percentileData.map((item, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{item.range}</span>
                  <span className="text-sm text-muted-foreground">
                    {item.count} borrowers
                  </span>
                </div>
                <div className="relative">
                  <Progress value={(item.count / 42) * 100} className="h-2" />
                  {item.borrower && (
                    <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1 flex flex-col items-center">
                      <div className="w-0 h-0 border-l-2 border-r-2 border-t-2 border-l-transparent border-r-transparent border-t-blue-600"></div>
                      <span className="text-xs font-semibold text-blue-600 mt-1">
                        You
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Detailed Metrics */}
      <Card>
        <CardHeader>
          <CardTitle>Detailed Comparison</CardTitle>
          <CardDescription>
            Multi-metric comparison across credit, risk, and document scores
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Credit Score */}
            <div className="space-y-2 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <div className="flex items-center justify-between">
                <h4 className="font-medium text-blue-900">Credit Score</h4>
                <span className="text-lg font-bold text-blue-600">
                  {creditScore}
                </span>
              </div>
              <Progress value={creditScore} className="h-2" />
              <div className="flex items-center justify-between text-xs text-blue-700">
                <span>Portfolio Avg: {comparison.portfolioAverage}</span>
                <span>
                  {differenceFromAverage > 0 ? "+" : ""}
                  {differenceFromAverage} pts
                </span>
              </div>
            </div>

            {/* Risk Score */}
            <div className="space-y-2 p-4 bg-red-50 rounded-lg border border-red-200">
              <div className="flex items-center justify-between">
                <h4 className="font-medium text-red-900">Risk Score</h4>
                <span className="text-lg font-bold text-red-600">
                  {riskScore}
                </span>
              </div>
              <Progress value={riskScore} className="h-2" />
              <p className="text-xs text-red-700">
                Lower is better • Portfolio range: 30-70
              </p>
            </div>

            {/* Document Score */}
            <div className="space-y-2 p-4 bg-green-50 rounded-lg border border-green-200">
              <div className="flex items-center justify-between">
                <h4 className="font-medium text-green-900">Document Score</h4>
                <span className="text-lg font-bold text-green-600">
                  {documentScore}
                </span>
              </div>
              <Progress value={documentScore} className="h-2" />
              <p className="text-xs text-green-700">
                Verification completeness • Portfolio avg: 65
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Insights */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-yellow-500" />
            Key Insights
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            <li className="text-sm text-muted-foreground flex items-start gap-2">
              <span className="text-yellow-500 mt-0.5">•</span>
              {comparison.comparison === "above"
                ? `Your credit score of ${creditScore} is above the portfolio average of ${comparison.portfolioAverage}, indicating stronger creditworthiness.`
                : comparison.comparison === "below"
                  ? `Your credit score of ${creditScore} is below the portfolio average of ${comparison.portfolioAverage}. Consider additional documentation.`
                  : `Your credit score of ${creditScore} is aligned with the portfolio average of ${comparison.portfolioAverage}.`}
            </li>
            <li className="text-sm text-muted-foreground flex items-start gap-2">
              <span className="text-yellow-500 mt-0.5">•</span>
              You rank in the {comparison.percentile}th percentile, meaning your
              score is better than {comparison.percentile}% of the portfolio.
            </li>
            <li className="text-sm text-muted-foreground flex items-start gap-2">
              <span className="text-yellow-500 mt-0.5">•</span>
              Your score is {comparison.trend === "improving" ? "improving" : comparison.trend === "declining" ? "declining" : "stable"} compared
              to historical trends.
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
