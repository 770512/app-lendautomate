import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RiskScoreCard } from "./RiskScoreCard";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ScatterChart, Scatter } from "recharts";
import { TrendingUp, TrendingDown, AlertCircle, Filter } from "lucide-react";

export interface DealWithBenchmark {
  dealId: number;
  borrowerName: string;
  loanAmount: number;
  creditScore: number;
  riskScore: number;
  creditPercentile: number;
  riskPercentile: number;
  creditVsAverage: number;
  riskVsAverage: number;
  classification: "outlier_high" | "outlier_low" | "above_average" | "average" | "below_average";
  recommendation: string;
}

interface RiskBenchmarkingDashboardProps {
  deals: DealWithBenchmark[];
  portfolioAvgCredit: number;
  portfolioAvgRisk: number;
  onDealSelect?: (dealId: number) => void;
}

export function RiskBenchmarkingDashboard({
  deals,
  portfolioAvgCredit,
  portfolioAvgRisk,
  onDealSelect,
}: RiskBenchmarkingDashboardProps) {
  const [filterClassification, setFilterClassification] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState<"creditScore" | "riskScore" | "dealId">("creditScore");

  const filteredDeals = useMemo(() => {
    return deals
      .filter((deal) => {
        const matchesSearch =
          deal.borrowerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          deal.dealId.toString().includes(searchTerm);
        const matchesClassification =
          filterClassification === "all" || deal.classification === filterClassification;
        return matchesSearch && matchesClassification;
      })
      .sort((a, b) => {
        if (sortBy === "creditScore") return b.creditScore - a.creditScore;
        if (sortBy === "riskScore") return a.riskScore - b.riskScore;
        return a.dealId - b.dealId;
      });
  }, [deals, searchTerm, filterClassification, sortBy]);

  const outliers = useMemo(() => {
    return deals.filter((d) => d.classification === "outlier_high" || d.classification === "outlier_low");
  }, [deals]);

  const getClassificationStats = () => {
    const stats = {
      outlier_high: deals.filter((d) => d.classification === "outlier_high").length,
      outlier_low: deals.filter((d) => d.classification === "outlier_low").length,
      above_average: deals.filter((d) => d.classification === "above_average").length,
      average: deals.filter((d) => d.classification === "average").length,
      below_average: deals.filter((d) => d.classification === "below_average").length,
    };
    return stats;
  };

  const stats = getClassificationStats();

  const scatterData = deals.map((d) => ({
    creditScore: d.creditScore,
    riskScore: d.riskScore,
    dealId: d.dealId,
    classification: d.classification,
  }));

  const distributionData = [
    { name: "Excellent", value: stats.outlier_high, fill: "#10b981" },
    { name: "High Risk", value: stats.outlier_low, fill: "#ef4444" },
    { name: "Good", value: stats.above_average, fill: "#3b82f6" },
    { name: "Average", value: stats.average, fill: "#6b7280" },
    { name: "Fair", value: stats.below_average, fill: "#f97316" },
  ];

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">Excellent</p>
              <p className="text-3xl font-bold text-green-600">{stats.outlier_high}</p>
              <p className="text-xs text-muted-foreground mt-1">{((stats.outlier_high / deals.length) * 100).toFixed(1)}%</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">Good</p>
              <p className="text-3xl font-bold text-blue-600">{stats.above_average}</p>
              <p className="text-xs text-muted-foreground mt-1">{((stats.above_average / deals.length) * 100).toFixed(1)}%</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">Average</p>
              <p className="text-3xl font-bold text-gray-600">{stats.average}</p>
              <p className="text-xs text-muted-foreground mt-1">{((stats.average / deals.length) * 100).toFixed(1)}%</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">Fair</p>
              <p className="text-3xl font-bold text-orange-600">{stats.below_average}</p>
              <p className="text-xs text-muted-foreground mt-1">{((stats.below_average / deals.length) * 100).toFixed(1)}%</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-red-200 bg-red-50">
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-sm text-red-700 font-medium">High Risk</p>
              <p className="text-3xl font-bold text-red-600">{stats.outlier_low}</p>
              <p className="text-xs text-red-600 mt-1">{((stats.outlier_low / deals.length) * 100).toFixed(1)}%</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Distribution Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Risk Classification Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={distributionData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill="#8884d8" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Scatter Plot */}
        <Card>
          <CardHeader>
            <CardTitle>Credit vs Risk Score Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="creditScore" name="Credit Score" />
                <YAxis dataKey="riskScore" name="Risk Score" />
                <Tooltip cursor={{ strokeDasharray: "3 3" }} />
                <Scatter name="Deals" data={scatterData} fill="#8884d8" />
              </ScatterChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Outliers Alert */}
      {outliers.length > 0 && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-yellow-900">
              <AlertCircle className="w-5 h-5" />
              Outliers Detected ({outliers.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {outliers.map((deal) => (
                <div key={deal.dealId} className="flex items-center justify-between p-2 bg-white rounded border border-yellow-200">
                  <div>
                    <p className="font-medium">Deal #{deal.dealId} - {deal.borrowerName}</p>
                    <p className="text-sm text-muted-foreground">{deal.recommendation}</p>
                  </div>
                  {onDealSelect && (
                    <Button variant="outline" size="sm" onClick={() => onDealSelect(deal.dealId)}>
                      Review
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="w-5 h-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="search">Search</Label>
              <Input
                id="search"
                placeholder="Borrower name or deal ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="mt-2"
              />
            </div>

            <div>
              <Label htmlFor="classification">Classification</Label>
              <Select value={filterClassification} onValueChange={setFilterClassification}>
                <SelectTrigger id="classification" className="mt-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Classifications</SelectItem>
                  <SelectItem value="outlier_high">Excellent</SelectItem>
                  <SelectItem value="above_average">Good</SelectItem>
                  <SelectItem value="average">Average</SelectItem>
                  <SelectItem value="below_average">Fair</SelectItem>
                  <SelectItem value="outlier_low">High Risk</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="sort">Sort By</Label>
              <Select value={sortBy} onValueChange={(v: any) => setSortBy(v)}>
                <SelectTrigger id="sort" className="mt-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="creditScore">Credit Score (High to Low)</SelectItem>
                  <SelectItem value="riskScore">Risk Score (Low to High)</SelectItem>
                  <SelectItem value="dealId">Deal ID</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Deals Table */}
      <Card>
        <CardHeader>
          <CardTitle>Deals ({filteredDeals.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Deal ID</TableHead>
                  <TableHead>Borrower</TableHead>
                  <TableHead>Loan Amount</TableHead>
                  <TableHead>Credit Score</TableHead>
                  <TableHead>Risk Score</TableHead>
                  <TableHead>Classification</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDeals.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      No deals found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredDeals.map((deal) => (
                    <TableRow key={deal.dealId}>
                      <TableCell className="font-medium">#{deal.dealId}</TableCell>
                      <TableCell>{deal.borrowerName}</TableCell>
                      <TableCell>${(deal.loanAmount / 1000).toFixed(0)}K</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <span className="font-medium">{deal.creditScore}</span>
                          {deal.creditVsAverage > 0 ? (
                            <TrendingUp className="w-4 h-4 text-green-600" />
                          ) : (
                            <TrendingDown className="w-4 h-4 text-red-600" />
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <span className="font-medium">{deal.riskScore}</span>
                          {deal.riskVsAverage < 0 ? (
                            <TrendingUp className="w-4 h-4 text-green-600" />
                          ) : (
                            <TrendingDown className="w-4 h-4 text-red-600" />
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={
                          deal.classification === "outlier_high"
                            ? "default"
                            : deal.classification === "outlier_low"
                            ? "destructive"
                            : "secondary"
                        }>
                          {deal.classification}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {onDealSelect && (
                          <Button variant="outline" size="sm" onClick={() => onDealSelect(deal.dealId)}>
                            View
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
