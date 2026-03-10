import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, TrendingDown, TrendingUp, Info } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export interface RiskScoreData {
  creditScore: number;
  riskScore: number;
  creditPercentile: number;
  riskPercentile: number;
  creditVsAverage: number;
  riskVsAverage: number;
  classification: "outlier_high" | "outlier_low" | "above_average" | "average" | "below_average";
  recommendation: string;
}

interface RiskScoreCardProps {
  data: RiskScoreData;
  compact?: boolean;
}

export function RiskScoreCard({ data, compact = false }: RiskScoreCardProps) {
  const getClassificationColor = (classification: string) => {
    if (classification === "outlier_high") return "bg-green-100 text-green-800 border-green-300";
    if (classification === "outlier_low") return "bg-red-100 text-red-800 border-red-300";
    if (classification === "above_average") return "bg-blue-100 text-blue-800 border-blue-300";
    if (classification === "below_average") return "bg-orange-100 text-orange-800 border-orange-300";
    return "bg-gray-100 text-gray-800 border-gray-300";
  };

  const getClassificationLabel = (classification: string) => {
    if (classification === "outlier_high") return "Excellent";
    if (classification === "outlier_low") return "High Risk";
    if (classification === "above_average") return "Good";
    if (classification === "below_average") return "Fair";
    return "Average";
  };

  const getPercentileColor = (percentile: number) => {
    if (percentile >= 80) return "text-green-600";
    if (percentile >= 60) return "text-blue-600";
    if (percentile >= 40) return "text-yellow-600";
    return "text-red-600";
  };

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge className={`${getClassificationColor(data.classification)} border cursor-help`}>
                {getClassificationLabel(data.classification)}
              </Badge>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              <p className="text-sm">{data.recommendation}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <div className="flex items-center gap-1 text-xs">
          <span className="font-medium">Credit:</span>
          <span className={getPercentileColor(data.creditPercentile)}>
            {data.creditPercentile}th
          </span>
        </div>

        <div className="flex items-center gap-1 text-xs">
          <span className="font-medium">Risk:</span>
          <span className={getPercentileColor(100 - data.riskPercentile)}>
            {100 - data.riskPercentile}th
          </span>
        </div>
      </div>
    );
  }

  return (
    <Card className={`border-2 ${getClassificationColor(data.classification)}`}>
      <CardContent className="pt-6">
        <div className="space-y-4">
          {/* Header with Classification */}
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Risk Classification</p>
              <Badge className={`${getClassificationColor(data.classification)} border mt-2`}>
                {getClassificationLabel(data.classification)}
              </Badge>
            </div>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info className="w-5 h-5 text-muted-foreground cursor-help" />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  <p className="text-sm">{data.recommendation}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>

          {/* Scores Grid */}
          <div className="grid grid-cols-2 gap-4">
            {/* Credit Score */}
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">Credit Score</p>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold">{data.creditScore}</span>
                <span className={`text-xs font-medium ${getPercentileColor(data.creditPercentile)}`}>
                  {data.creditPercentile}th percentile
                </span>
              </div>
              <div className="flex items-center gap-1 text-xs">
                {data.creditVsAverage > 0 ? (
                  <TrendingUp className="w-3 h-3 text-green-600" />
                ) : (
                  <TrendingDown className="w-3 h-3 text-red-600" />
                )}
                <span className={data.creditVsAverage > 0 ? "text-green-600" : "text-red-600"}>
                  {data.creditVsAverage > 0 ? "+" : ""}{data.creditVsAverage.toFixed(1)} vs avg
                </span>
              </div>
            </div>

            {/* Risk Score */}
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">Risk Score</p>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold">{data.riskScore}</span>
                <span className={`text-xs font-medium ${getPercentileColor(100 - data.riskPercentile)}`}>
                  {100 - data.riskPercentile}th percentile
                </span>
              </div>
              <div className="flex items-center gap-1 text-xs">
                {data.riskVsAverage < 0 ? (
                  <TrendingUp className="w-3 h-3 text-green-600" />
                ) : (
                  <TrendingDown className="w-3 h-3 text-red-600" />
                )}
                <span className={data.riskVsAverage < 0 ? "text-green-600" : "text-red-600"}>
                  {data.riskVsAverage > 0 ? "+" : ""}{data.riskVsAverage.toFixed(1)} vs avg
                </span>
              </div>
            </div>
          </div>

          {/* Recommendation */}
          <div className="bg-muted p-3 rounded-lg border border-muted-foreground/20">
            <div className="flex gap-2">
              <AlertCircle className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
              <p className="text-sm text-muted-foreground">{data.recommendation}</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
