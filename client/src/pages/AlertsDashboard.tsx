import { useState, useMemo } from "react";
import { Bell, Filter, Download, Trash2, CheckCircle, AlertTriangle } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface Alert {
  id: number;
  type: string;
  severity: "low" | "medium" | "high" | "critical";
  title: string;
  message: string;
  resolved: boolean;
  timestamp: Date;
  resolvedAt?: Date;
  resolvedBy?: number;
  resolutionNotes?: string;
}

export function AlertsDashboard() {
  const { toast } = useToast();
  const [selectedAlerts, setSelectedAlerts] = useState<Set<number>>(new Set());
  const [filterResolved, setFilterResolved] = useState<"all" | "unresolved" | "resolved">("unresolved");
  const [filterSeverity, setFilterSeverity] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  // Fetch alerts with filtering
  const { data: alertsData, isLoading, refetch } = trpc.alerts.list.useQuery(
    {
      resolved: filterResolved === "all" ? undefined : filterResolved === "resolved",
      severities: filterSeverity === "all" ? undefined : [filterSeverity as any],
      types: filterType === "all" ? undefined : [filterType],
      limit: pageSize,
      offset: (page - 1) * pageSize,
    },
    { refetchInterval: 30_000 }
  );

  // Resolve alert mutation
  const resolveAlertMutation = trpc.alerts.resolve.useMutation({
    onSuccess: () => {
      toast({ title: "Alert resolved", description: "The alert has been marked as resolved." });
      refetch();
      setSelectedAlerts(new Set());
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  // Delete alert mutation
  const deleteAlertMutation = trpc.alerts.delete.useMutation({
    onSuccess: () => {
      toast({ title: "Alert deleted", description: "The alert has been deleted." });
      refetch();
      setSelectedAlerts(new Set());
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  // Filter alerts by search query
  const filteredAlerts = useMemo(() => {
    if (!alertsData?.alerts) return [];
    if (!searchQuery) return alertsData.alerts;

    const query = searchQuery.toLowerCase();
    return alertsData.alerts.filter(
      (alert) =>
        alert.title.toLowerCase().includes(query) ||
        alert.message.toLowerCase().includes(query) ||
        alert.type.toLowerCase().includes(query)
    );
  }, [alertsData?.alerts, searchQuery]);

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedAlerts(new Set(filteredAlerts.map((a) => a.id)));
    } else {
      setSelectedAlerts(new Set());
    }
  };

  const handleSelectAlert = (id: number, checked: boolean) => {
    const newSelected = new Set(selectedAlerts);
    if (checked) {
      newSelected.add(id);
    } else {
      newSelected.delete(id);
    }
    setSelectedAlerts(newSelected);
  };

  const handleBulkResolve = () => {
    if (selectedAlerts.size === 0) return;
    
    selectedAlerts.forEach((alertId) => {
      resolveAlertMutation.mutate({
        alertId,
        resolutionNotes: "Bulk resolved",
      });
    });
  };

  const handleBulkDelete = () => {
    if (selectedAlerts.size === 0) return;
    
    if (!confirm(`Delete ${selectedAlerts.size} alert(s)?`)) return;

    selectedAlerts.forEach((alertId) => {
      deleteAlertMutation.mutate({ alertId });
    });
  };

  const handleExportCSV = () => {
    if (!filteredAlerts.length) {
      toast({ title: "No data", description: "No alerts to export." });
      return;
    }

    const headers = ["ID", "Type", "Severity", "Title", "Message", "Status", "Timestamp", "Resolved At"];
    const rows = filteredAlerts.map((alert) => [
      alert.id,
      alert.type,
      alert.severity,
      alert.title,
      alert.message,
      alert.resolved ? "Resolved" : "Unresolved",
      new Date(alert.timestamp).toISOString(),
      alert.resolvedAt ? new Date(alert.resolvedAt).toISOString() : "N/A",
    ]);

    const csv = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `alerts-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    toast({ title: "Exported", description: `${filteredAlerts.length} alerts exported to CSV.` });
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical":
        return "bg-red-100 text-red-800";
      case "high":
        return "bg-orange-100 text-orange-800";
      case "medium":
        return "bg-yellow-100 text-yellow-800";
      case "low":
        return "bg-blue-100 text-blue-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const totalPages = Math.ceil((alertsData?.total || 0) / pageSize);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Bell className="h-8 w-8 text-blue-600" />
          <div>
            <h1 className="text-3xl font-bold">Alerts Management</h1>
            <p className="text-gray-600">View and manage all system alerts</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-4">
        <div className="flex items-center gap-2 mb-4">
          <Filter className="h-5 w-5 text-gray-600" />
          <h2 className="font-semibold">Filters</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Search */}
          <div>
            <label className="block text-sm font-medium mb-2">Search</label>
            <Input
              placeholder="Search alerts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Status Filter */}
          <div>
            <label className="block text-sm font-medium mb-2">Status</label>
            <Select value={filterResolved} onValueChange={(v) => setFilterResolved(v as any)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="unresolved">Unresolved</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Severity Filter */}
          <div>
            <label className="block text-sm font-medium mb-2">Severity</label>
            <Select value={filterSeverity} onValueChange={setFilterSeverity}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Type Filter */}
          <div>
            <label className="block text-sm font-medium mb-2">Type</label>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="error_rate">Error Rate</SelectItem>
                <SelectItem value="response_time">Response Time</SelectItem>
                <SelectItem value="sync_failed">Sync Failed</SelectItem>
                <SelectItem value="rate_limit">Rate Limit</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Bulk Actions */}
      {selectedAlerts.size > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-center justify-between">
          <span className="text-sm font-medium text-blue-900">
            {selectedAlerts.size} alert(s) selected
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleBulkResolve}
              disabled={resolveAlertMutation.isPending}
            >
              <CheckCircle className="h-4 w-4 mr-2" />
              Resolve
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleBulkDelete}
              disabled={deleteAlertMutation.isPending}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </Button>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex gap-2">
        <Button onClick={handleExportCSV} variant="outline">
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </div>

      {/* Alerts Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left">
                  <Checkbox
                    checked={selectedAlerts.size === filteredAlerts.length && filteredAlerts.length > 0}
                    onCheckedChange={handleSelectAll}
                  />
                </th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Type</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Severity</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Title</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Message</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Status</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    Loading alerts...
                  </td>
                </tr>
              ) : filteredAlerts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    No alerts found
                  </td>
                </tr>
              ) : (
                filteredAlerts.map((alert) => (
                  <tr key={alert.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <Checkbox
                        checked={selectedAlerts.has(alert.id)}
                        onCheckedChange={(checked) => handleSelectAlert(alert.id, checked as boolean)}
                      />
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-gray-900">{alert.type}</td>
                    <td className="px-4 py-3 text-sm">
                      <Badge className={getSeverityColor(alert.severity)}>
                        {alert.severity.charAt(0).toUpperCase() + alert.severity.slice(1)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900 font-medium">{alert.title}</td>
                    <td className="px-4 py-3 text-sm text-gray-600 max-w-xs truncate">{alert.message}</td>
                    <td className="px-4 py-3 text-sm">
                      {alert.resolved ? (
                        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                          Resolved
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">
                          Unresolved
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {new Date(alert.timestamp).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-gray-50 border-t border-gray-200 px-4 py-3 flex items-center justify-between">
            <span className="text-sm text-gray-600">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
