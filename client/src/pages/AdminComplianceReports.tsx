/**
 * Admin Compliance Reports Page
 * Display and manage compliance reports for regulatory requirements
 */

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, RefreshCw, FileText } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { CancellationBanner } from "@/components/CancellationBanner";
import { PageHelpButton } from "@/components/PageHelpButton";

export default function AdminComplianceReports() {
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [reportFormat, setReportFormat] = useState<"html" | "json" | "pdf">("html");

  // Get report data
  const reportQuery = (trpc as any).complianceReport.getReportData.useQuery(
    {
      month: selectedMonth,
      year: selectedYear,
    },
    { enabled: !!selectedMonth && !!selectedYear }
  );

  // Generate report mutation
  const generateMutation = (trpc as any).complianceReport.generateReport.useMutation();

  const handleGenerateReport = async () => {
    try {
      const result = await generateMutation.mutateAsync({
        month: selectedMonth,
        year: selectedYear,
        format: reportFormat,
      });

      // In production, would download the file
      console.log("Report generated:", result);
    } catch (error) {
      console.error("Failed to generate report:", error);
    }
  };

  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const years = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);

  if (reportQuery.isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-4" />
          <p>Loading compliance report...</p>
        </div>
      </div>
    );
  }

  const report = reportQuery.data;

  return (
    <div className="container mx-auto py-8 px-4">
      <CancellationBanner addonKey="compliancePack" moduleName="Compliance Pack" />
      <div className="mb-8">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-3xl font-bold mb-2">Compliance Reports</h1>
          <PageHelpButton />
        </div>
        <p className="text-muted-foreground">Generate and view monthly compliance reports for regulatory requirements</p>
      </div>

      {/* Report Generation Controls */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Generate Report</CardTitle>
          <CardDescription>Select month, year, and format to generate compliance report</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Month</label>
              <Select value={selectedMonth.toString()} onValueChange={(v) => setSelectedMonth(parseInt(v))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {months.map((month, index) => (
                    <SelectItem key={month} value={(index + 1).toString()}>
                      {month}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Year</label>
              <Select value={selectedYear.toString()} onValueChange={(v) => setSelectedYear(parseInt(v))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {years.map((year) => (
                    <SelectItem key={year} value={year.toString()}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Format</label>
              <Select value={reportFormat} onValueChange={(v: any) => setReportFormat(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="html">HTML</SelectItem>
                  <SelectItem value="json">JSON</SelectItem>
                  <SelectItem value="pdf">PDF</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end">
              <Button
                onClick={handleGenerateReport}
                disabled={generateMutation.isPending}
                className="w-full"
              >
                <Download className="w-4 h-4 mr-2" />
                {generateMutation.isPending ? "Generating..." : "Generate"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Report Metrics */}
      {report && (
        <>
          {/* Key Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Delivery Rate</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{report.metrics.deliveryRate.toFixed(2)}%</div>
                <p className="text-xs text-muted-foreground mt-1">Target: 95%+</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Bounce Rate</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{report.metrics.bounceRate.toFixed(2)}%</div>
                <p className="text-xs text-muted-foreground mt-1">Target: Less than 0.5%</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Complaint Rate</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{report.metrics.complaintRate.toFixed(3)}%</div>
                <p className="text-xs text-muted-foreground mt-1">Target: Less than 0.1%</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Total Sent</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{report.metrics.totalNotificationsSent.toLocaleString()}</div>
                <p className="text-xs text-muted-foreground mt-1">Notifications</p>
              </CardContent>
            </Card>
          </div>

          {/* Trends */}
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Trends vs Previous Month</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <p className="text-sm font-medium mb-2">Delivery Rate</p>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-bold">
                      {report.trends.comparisonWithPreviousMonth.deliveryRateChange > 0 ? "+" : ""}
                      {report.trends.comparisonWithPreviousMonth.deliveryRateChange.toFixed(2)}%
                    </span>
                    <span className={`text-sm font-medium ${report.trends.deliveryRateTrend === "up" ? "text-green-600" : report.trends.deliveryRateTrend === "down" ? "text-red-600" : "text-yellow-600"}`}>
                      {report.trends.deliveryRateTrend.toUpperCase()}
                    </span>
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium mb-2">Bounce Rate</p>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-bold">
                      {report.trends.comparisonWithPreviousMonth.bounceRateChange > 0 ? "+" : ""}
                      {report.trends.comparisonWithPreviousMonth.bounceRateChange.toFixed(2)}%
                    </span>
                    <span className={`text-sm font-medium ${report.trends.bounceRateTrend === "down" ? "text-green-600" : report.trends.bounceRateTrend === "up" ? "text-red-600" : "text-yellow-600"}`}>
                      {report.trends.bounceRateTrend.toUpperCase()}
                    </span>
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium mb-2">Complaint Rate</p>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-bold">
                      {report.trends.comparisonWithPreviousMonth.complaintRateChange > 0 ? "+" : ""}
                      {report.trends.comparisonWithPreviousMonth.complaintRateChange.toFixed(2)}%
                    </span>
                    <span className={`text-sm font-medium ${report.trends.complaintRateTrend === "stable" ? "text-yellow-600" : "text-gray-600"}`}>
                      {report.trends.complaintRateTrend.toUpperCase()}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Compliance Status */}
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Compliance Status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
                  <span className="font-medium">GDPR Compliant</span>
                  <span className={`text-sm font-bold ${report.compliance.gdprCompliant ? "text-green-600" : "text-red-600"}`}>
                    {report.compliance.gdprCompliant ? "✓ Yes" : "✗ No"}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
                  <span className="font-medium">CCPA Compliant</span>
                  <span className={`text-sm font-bold ${report.compliance.ccpaCompliant ? "text-green-600" : "text-red-600"}`}>
                    {report.compliance.ccpaCompliant ? "✓ Yes" : "✗ No"}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
                  <span className="font-medium">Bounce Management</span>
                  <span className={`text-sm font-bold ${report.compliance.bounceManagementCompliant ? "text-green-600" : "text-red-600"}`}>
                    {report.compliance.bounceManagementCompliant ? "✓ Yes" : "✗ No"}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
                  <span className="font-medium">Audit Trail</span>
                  <span className={`text-sm font-bold ${report.compliance.auditTrailAvailable ? "text-green-600" : "text-red-600"}`}>
                    {report.compliance.auditTrailAvailable ? "✓ Yes" : "✗ No"}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Recommendations */}
          <Card>
            <CardHeader>
              <CardTitle>Recommendations</CardTitle>
              <CardDescription>Action items to improve notification system performance</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {report.recommendations.map((rec: any, index: any) => (
                  <li key={index} className="flex gap-3 p-3 bg-blue-50 rounded border border-blue-200">
                    <FileText className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                    <span className="text-sm">{rec}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
