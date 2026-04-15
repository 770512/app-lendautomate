import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, DollarSign, TrendingUp, AlertCircle, Clock } from "lucide-react";

interface MetricsWidgetProps {
  compact?: boolean;
  showTrends?: boolean;
}

export function MetricsWidget({ compact = false, showTrends = true }: MetricsWidgetProps) {
  const { user } = useAuth();
  // Mock stats for now - replace with actual tRPC call when backend is ready
  const stats = {
    totalLoans: 1250,
    activeDeals: 48,
    delinquentLoans: 12,
    pendingReminders: 34,
    aum: 125000000,
    monthlyFees: 45000
  };
  const isLoading = false;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-32">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!stats) {
    return null;
  }

  // Filter metrics based on user role
  const getVisibleMetrics = () => {
    const allMetrics = [
      {
        label: "Total AUM",
        value: `$${(stats.totalAUM / 1000000).toFixed(1)}M`,
        icon: DollarSign,
        color: "text-green-600",
        bgColor: "bg-green-50",
        visible: ["admin", "manager", "fund_manager"].includes(user?.role || ""),
      },
      {
        label: "Active Deals",
        value: stats.activeDeals || 0,
        icon: TrendingUp,
        color: "text-blue-600",
        bgColor: "bg-blue-50",
        visible: ["admin", "manager", "loan_officer"].includes(user?.role || ""),
      },
      {
        label: "Delinquent Loans",
        value: stats.delinquentLoans || 0,
        icon: AlertCircle,
        color: "text-red-600",
        bgColor: "bg-red-50",
        visible: ["admin", "manager", "collections"].includes(user?.role || ""),
      },
      {
        label: "Pending Reminders",
        value: stats.pendingReminders || 0,
        icon: Clock,
        color: "text-orange-600",
        bgColor: "bg-orange-50",
        visible: ["admin", "manager", "loan_officer"].includes(user?.role || ""),
      },
    ];

    return allMetrics.filter((m) => m.visible);
  };

  const visibleMetrics = getVisibleMetrics();

  if (compact) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {visibleMetrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Card key={metric.label} className="border-0 shadow-sm">
              <CardContent className="pt-4">
                <div className={`${metric.bgColor} rounded-lg p-3 mb-2`}>
                  <Icon className={`w-5 h-5 ${metric.color}`} />
                </div>
                <p className="text-xs text-muted-foreground">{metric.label}</p>
                <p className="text-lg font-bold text-foreground">{metric.value}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {visibleMetrics.map((metric) => {
        const Icon = metric.icon;
        return (
          <Card key={metric.label} className="border-0 shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
                {metric.label}
                <div className={`${metric.bgColor} rounded-lg p-2`}>
                  <Icon className={`w-4 h-4 ${metric.color}`} />
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{metric.value}</div>
              {showTrends && (
                <p className="text-xs text-muted-foreground mt-1">
                  {metric.label === "Total AUM" && `${stats.fundCount || 0} active funds`}
                  {metric.label === "Active Deals" && `${stats.pipelineValue ? `$${(stats.pipelineValue / 1000000).toFixed(1)}M pipeline` : "No pipeline"}`}
                  {metric.label === "Delinquent Loans" && `${stats.delinquentLoans ? `${((stats.delinquentLoans / (stats.activeLoanCount || 1)) * 100).toFixed(1)}% of portfolio` : "0% of portfolio"}`}
                  {metric.label === "Pending Reminders" && `${stats.completedReminderCount || 0} completed today`}
                </p>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

export default MetricsWidget;
