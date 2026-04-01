/**
 * Email Analytics Dashboard
 * Displays email campaign metrics, bounce rates, open rates, and delivery trends
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Mail, TrendingUp, AlertCircle, CheckCircle, Eye, Click, Download } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { PageHelpButton } from "@/components/PageHelpButton";

export default function EmailAnalytics() {
  const helpTemplate = useHelpTemplate('analytics');
  const [campaignType, setCampaignType] = useState<"digest" | "notification" | "reminder" | "alert" | "marketing" | undefined>();
  const [selectedCampaignId, setSelectedCampaignId] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [dateRangePreset, setDateRangePreset] = useState<"7d" | "30d" | "90d" | "custom" | "all">("30d");
  const [isExporting, setIsExporting] = useState(false);

  // Export CSV mutation
  const exportCSVMutation = trpc.emailAnalytics.exportCampaignsAsCSV.useQuery(
    {
      campaignType,
      startDate: rangeStart || undefined,
      endDate: rangeEnd || undefined,
    },
    { enabled: false }
  );

  // Calculate date range based on preset
  const getDateRange = () => {
    const today = new Date();
    let start: Date | null = null;
    let end: Date | null = null;

    switch (dateRangePreset) {
      case "7d":
        start = new Date(today);
        start.setDate(start.getDate() - 7);
        end = today;
        break;
      case "30d":
        start = new Date(today);
        start.setDate(start.getDate() - 30);
        end = today;
        break;
      case "90d":
        start = new Date(today);
        start.setDate(start.getDate() - 90);
        end = today;
        break;
      case "custom":
        start = startDate;
        end = endDate;
        break;
      case "all":
        start = null;
        end = null;
        break;
    }
    return { start, end };
  };

  const { start: rangeStart, end: rangeEnd } = getDateRange();

  // Handle CSV export
  const handleExportCSV = async () => {
    setIsExporting(true);
    try {
      const csvContent = await trpc.emailAnalytics.exportCampaignsAsCSV.query({
        campaignType,
        startDate: rangeStart || undefined,
        endDate: rangeEnd || undefined,
      });

      if (csvContent) {
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        const filename = `email-campaigns-${new Date().toISOString().split("T")[0]}.csv`;
        link.setAttribute("href", url);
        link.setAttribute("download", filename);
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (error) {
      console.error("Failed to export CSV:", error);
    } finally {
      setIsExporting(false);
    }
  };

  // Fetch summary statistics
  const { data: summaryStats, isLoading: summaryLoading } = trpc.emailAnalytics.getSummaryStats.useQuery({
    startDate: rangeStart || undefined,
    endDate: rangeEnd || undefined,
  });

  // Fetch campaigns list
  const { data: campaigns, isLoading: campaignsLoading } = trpc.emailAnalytics.listCampaigns.useQuery({
    campaignType,
    startDate: rangeStart || undefined,
    endDate: rangeEnd || undefined,
    limit: 20,
    offset: page * 20,
  });

  // Fetch delivery trends
  const { data: trends, isLoading: trendsLoading } = trpc.emailAnalytics.getDeliveryTrends.useQuery({
    campaignId: selectedCampaignId || undefined,
    days: 30,
    startDate: rangeStart || undefined,
    endDate: rangeEnd || undefined,
  });

  // Fetch campaign metrics if selected
  const { data: campaignMetrics } = trpc.emailAnalytics.getCampaignMetrics.useQuery(
    { campaignId: selectedCampaignId! },
    { enabled: !!selectedCampaignId }
  );

  // Fetch bounce details if campaign selected
  const { data: bounceDetails } = trpc.emailAnalytics.getBounceDetails.useQuery(
    { campaignId: selectedCampaignId!, limit: 10 },
    { enabled: !!selectedCampaignId }
  );

  // Fetch open details if campaign selected
  const { data: openDetails } = trpc.emailAnalytics.getOpenDetails.useQuery(
    { campaignId: selectedCampaignId!, limit: 10 },
    { enabled: !!selectedCampaignId }
  );

  // Prepare pie chart data for campaign types
  const campaignTypeData = useMemo(() => {
    if (!summaryStats) return [];
    return [
      { name: "Digest", value: summaryStats.campaignsByType.digest },
      { name: "Notification", value: summaryStats.campaignsByType.notification },
      { name: "Reminder", value: summaryStats.campaignsByType.reminder },
      { name: "Alert", value: summaryStats.campaignsByType.alert },
      { name: "Marketing", value: summaryStats.campaignsByType.marketing },
    ].filter(item => item.value > 0);
  }, [summaryStats]);

  const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"];

  if (summaryLoading || campaignsLoading) {
    return <div className="p-8 text-center">Loading email analytics...</div>;
  }

  return (
    <div className="space-y-8 p-8">{/* Header */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-3xl font-bold">Email Analytics Dashboard</h1>
          <PageHelpButton />
        </div>
        <p className="text-gray-600 mt-2">Track email campaign performance, delivery metrics, and engagement</p>
      </div>

      {/* Date Range Filter */}
      <Card>
        <CardHeader>
          <CardTitle>Filter by Date Range</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 items-end">
            <div className="flex gap-2">
              <Button
                variant={dateRangePreset === "7d" ? "default" : "outline"}
                onClick={() => {
                  setDateRangePreset("7d");
                  setPage(0);
                }}
              >
                Last 7 Days
              </Button>
              <Button
                variant={dateRangePreset === "30d" ? "default" : "outline"}
                onClick={() => {
                  setDateRangePreset("30d");
                  setPage(0);
                }}
              >
                Last 30 Days
              </Button>
              <Button
                variant={dateRangePreset === "90d" ? "default" : "outline"}
                onClick={() => {
                  setDateRangePreset("90d");
                  setPage(0);
                }}
              >
                Last 90 Days
              </Button>
              <Button
                variant={dateRangePreset === "all" ? "default" : "outline"}
                onClick={() => {
                  setDateRangePreset("all");
                  setPage(0);
                }}
              >
                All Time
              </Button>
            </div>

            {dateRangePreset === "custom" && (
              <div className="flex gap-2">
                <div>
                  <label className="text-sm font-medium">Start Date</label>
                  <input
                    type="date"
                    value={startDate ? startDate.toISOString().split("T")[0] : ""}
                    onChange={(e) => {
                      if (e.target.value) {
                        setStartDate(new Date(e.target.value));
                        setPage(0);
                      }
                    }}
                    className="px-3 py-2 border rounded"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">End Date</label>
                  <input
                    type="date"
                    value={endDate ? endDate.toISOString().split("T")[0] : ""}
                    onChange={(e) => {
                      if (e.target.value) {
                        setEndDate(new Date(e.target.value));
                        setPage(0);
                      }
                    }}
                    className="px-3 py-2 border rounded"
                  />
                </div>
              </div>
            )}

            {dateRangePreset !== "custom" && (
              <Button
                variant="outline"
                onClick={() => {
                  setDateRangePreset("custom");
                  setPage(0);
                }}
              >
                Custom Range
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Sent</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summaryStats?.totalSent || 0}</div>
            <p className="text-xs text-gray-500 mt-1">{summaryStats?.totalCampaigns || 0} campaigns</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Bounce Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{summaryStats?.overallBounceRate || "0"}%</div>
            <p className="text-xs text-gray-500 mt-1">{summaryStats?.totalBounced || 0} bounced</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Open Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{summaryStats?.overallOpenRate || "0"}%</div>
            <p className="text-xs text-gray-500 mt-1">{summaryStats?.totalOpened || 0} opened</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Click Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{summaryStats?.overallClickRate || "0"}%</div>
            <p className="text-xs text-gray-500 mt-1">{summaryStats?.totalClicked || 0} clicked</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Delivery Trend Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Delivery Trends</CardTitle>
            <CardDescription>Email delivery events over selected period</CardDescription>
          </CardHeader>
          <CardContent>
            {trends && trends.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={trends}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="sent" stroke="#3b82f6" />
                  <Line type="monotone" dataKey="delivered" stroke="#10b981" />
                  <Line type="monotone" dataKey="opened" stroke="#f59e0b" />
                  <Line type="monotone" dataKey="bounced" stroke="#ef4444" />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-gray-500">
                No trend data available
              </div>
            )}
          </CardContent>
        </Card>

        {/* Campaign Type Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Campaigns by Type</CardTitle>
            <CardDescription>Distribution of email campaigns</CardDescription>
          </CardHeader>
          <CardContent>
            {campaignTypeData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={campaignTypeData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, value }) => `${name}: ${value}`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {campaignTypeData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-gray-500">
                No campaign data available
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Campaigns Table */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>Email Campaigns</CardTitle>
              <CardDescription>View all campaigns and their performance metrics</CardDescription>
            </div>
            <div className="flex gap-2 items-end">
              <Select value={campaignType || ""} onValueChange={(val) => {
                setCampaignType(val as any);
                setPage(0);
              }}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Types</SelectItem>
                  <SelectItem value="digest">Digest</SelectItem>
                  <SelectItem value="notification">Notification</SelectItem>
                  <SelectItem value="reminder">Reminder</SelectItem>
                  <SelectItem value="alert">Alert</SelectItem>
                  <SelectItem value="marketing">Marketing</SelectItem>
                </SelectContent>
              </Select>
              <Button
                onClick={handleExportCSV}
                disabled={isExporting}
                className="gap-2"
              >
                <Download className="w-4 h-4" />
                {isExporting ? "Exporting..." : "Export CSV"}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b">
                <tr>
                  <th className="text-left py-3 px-4">Subject</th>
                  <th className="text-center py-3 px-4">Type</th>
                  <th className="text-center py-3 px-4">Sent</th>
                  <th className="text-center py-3 px-4">Delivered</th>
                  <th className="text-center py-3 px-4">Bounce Rate</th>
                  <th className="text-center py-3 px-4">Open Rate</th>
                  <th className="text-center py-3 px-4">Click Rate</th>
                  <th className="text-center py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody>
                {campaigns?.map((campaign) => (
                  <tr key={campaign.id} className="border-b hover:bg-gray-50">
                    <td className="py-3 px-4 font-medium">{campaign.subject}</td>
                    <td className="text-center py-3 px-4">
                      <span className="inline-block px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">
                        {campaign.campaignType}
                      </span>
                    </td>
                    <td className="text-center py-3 px-4">{campaign.sentCount}</td>
                    <td className="text-center py-3 px-4">{campaign.deliveredCount}</td>
                    <td className="text-center py-3 px-4">
                      <span className={campaign.bounceCount > 0 ? "text-red-600 font-semibold" : ""}>
                        {campaign.bounceRate}%
                      </span>
                    </td>
                    <td className="text-center py-3 px-4">
                      <span className="text-blue-600 font-semibold">{campaign.openRate}%</span>
                    </td>
                    <td className="text-center py-3 px-4">
                      <span className="text-green-600 font-semibold">{campaign.clickRate}%</span>
                    </td>
                    <td className="text-center py-3 px-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedCampaignId(campaign.id)}
                      >
                        View Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex justify-between items-center mt-4">
            <p className="text-sm text-gray-600">
              Showing {page * 20 + 1} to {Math.min((page + 1) * 20, (campaigns?.length || 0) + page * 20)}
            </p>
            <div className="space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(Math.max(0, page - 1))}
                disabled={page === 0}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page + 1)}
                disabled={!campaigns || campaigns.length < 20}
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Campaign Details */}
      {selectedCampaignId && campaignMetrics && (
        <Card>
          <CardHeader>
            <CardTitle>Campaign Details: {campaignMetrics.subject}</CardTitle>
            <CardDescription>Detailed metrics and event history</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="metrics" className="w-full">
              <TabsList>
                <TabsTrigger value="metrics">Metrics</TabsTrigger>
                <TabsTrigger value="bounces">Bounces ({bounceDetails?.length || 0})</TabsTrigger>
                <TabsTrigger value="opens">Opens ({openDetails?.length || 0})</TabsTrigger>
              </TabsList>

              <TabsContent value="metrics" className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="p-4 bg-blue-50 rounded">
                    <p className="text-sm text-gray-600">Sent</p>
                    <p className="text-2xl font-bold">{campaignMetrics.sentCount}</p>
                  </div>
                  <div className="p-4 bg-green-50 rounded">
                    <p className="text-sm text-gray-600">Delivered</p>
                    <p className="text-2xl font-bold">{campaignMetrics.deliveredCount}</p>
                  </div>
                  <div className="p-4 bg-red-50 rounded">
                    <p className="text-sm text-gray-600">Bounced</p>
                    <p className="text-2xl font-bold text-red-600">{campaignMetrics.bounceCount}</p>
                  </div>
                  <div className="p-4 bg-yellow-50 rounded">
                    <p className="text-sm text-gray-600">Opened</p>
                    <p className="text-2xl font-bold text-yellow-600">{campaignMetrics.openCount}</p>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="bounces">
                {bounceDetails && bounceDetails.length > 0 ? (
                  <div className="space-y-2">
                    {bounceDetails.map((bounce) => (
                      <div key={bounce.id} className="p-3 border rounded flex justify-between items-center">
                        <div>
                          <p className="font-medium">{bounce.recipientEmail}</p>
                          <p className="text-sm text-gray-500">
                            {new Date(bounce.timestamp).toLocaleString()}
                          </p>
                        </div>
                        {bounce.metadata?.reason && (
                          <span className="text-sm text-red-600">{bounce.metadata.reason}</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500">No bounce events recorded</p>
                )}
              </TabsContent>

              <TabsContent value="opens">
                {openDetails && openDetails.length > 0 ? (
                  <div className="space-y-2">
                    {openDetails.map((open) => (
                      <div key={open.id} className="p-3 border rounded">
                        <p className="font-medium">{open.recipientEmail}</p>
                        <p className="text-sm text-gray-500">
                          {new Date(open.timestamp).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500">No open events recorded</p>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
