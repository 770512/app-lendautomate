import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertCircle, Download, Filter, Search, TrendingDown, TrendingUp } from "lucide-react";
import { toast } from "sonner";

interface AuditEntry {
  id: number;
  dealId: number;
  borrowerName: string;
  scoreType: "credit" | "risk" | "document";
  oldValue: number;
  newValue: number;
  reason: string;
  changedBy: string;
  changedAt: string;
  suspicious: boolean;
}

export default function AdminAuditTrail() {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState<"all" | "credit" | "risk" | "document">("all");
  const [filterSuspicious, setFilterSuspicious] = useState<"all" | "yes" | "no">("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Mock audit data
  const auditEntries: AuditEntry[] = [
    {
      id: 1,
      dealId: 101,
      borrowerName: "John Smith",
      scoreType: "credit",
      oldValue: 720,
      newValue: 745,
      reason: "Updated with latest credit report",
      changedBy: "admin@example.com",
      changedAt: "2026-03-10T10:30:00Z",
      suspicious: false,
    },
    {
      id: 2,
      dealId: 102,
      borrowerName: "Jane Doe",
      scoreType: "risk",
      oldValue: 65,
      newValue: 42,
      reason: "Manual override - additional collateral provided",
      changedBy: "underwriter@example.com",
      changedAt: "2026-03-10T09:15:00Z",
      suspicious: false,
    },
    {
      id: 3,
      dealId: 103,
      borrowerName: "Bob Johnson",
      scoreType: "document",
      oldValue: 85,
      newValue: 92,
      reason: "Additional documents reviewed",
      changedBy: "analyst@example.com",
      changedAt: "2026-03-10T08:45:00Z",
      suspicious: false,
    },
    {
      id: 4,
      dealId: 104,
      borrowerName: "Alice Williams",
      scoreType: "credit",
      oldValue: 650,
      newValue: 800,
      reason: "System error - reverted",
      changedBy: "admin@example.com",
      changedAt: "2026-03-09T16:20:00Z",
      suspicious: true,
    },
  ];

  const filteredEntries = auditEntries.filter((entry) => {
    const matchesSearch =
      entry.borrowerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      entry.dealId.toString().includes(searchTerm) ||
      entry.changedBy.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesType = filterType === "all" || entry.scoreType === filterType;

    const matchesSuspicious =
      filterSuspicious === "all" ||
      (filterSuspicious === "yes" && entry.suspicious) ||
      (filterSuspicious === "no" && !entry.suspicious);

    return matchesSearch && matchesType && matchesSuspicious;
  });

  const handleExportCSV = () => {
    const csv = [
      ["Deal ID", "Borrower", "Score Type", "Old Value", "New Value", "Reason", "Changed By", "Changed At", "Suspicious"],
      ...filteredEntries.map((e) => [
        e.dealId,
        e.borrowerName,
        e.scoreType,
        e.oldValue,
        e.newValue,
        e.reason,
        e.changedBy,
        new Date(e.changedAt).toLocaleString(),
        e.suspicious ? "Yes" : "No",
      ]),
    ]
      .map((row) => row.map((cell) => `"${cell}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-trail-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Audit trail exported successfully");
  };

  const getScoreTypeColor = (type: string) => {
    if (type === "credit") return "bg-blue-100 text-blue-800";
    if (type === "risk") return "bg-red-100 text-red-800";
    return "bg-purple-100 text-purple-800";
  };

  const getScoreChangeIcon = (oldValue: number, newValue: number) => {
    if (newValue > oldValue) return <TrendingUp className="w-4 h-4 text-green-600" />;
    if (newValue < oldValue) return <TrendingDown className="w-4 h-4 text-red-600" />;
    return null;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Score Audit Trail</h1>
        <p className="text-muted-foreground mt-2">
          View and track all score changes for compliance and dispute resolution
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="w-5 h-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <Label htmlFor="search">Search</Label>
              <div className="relative mt-2">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="search"
                  placeholder="Borrower, deal ID, or user..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="score-type">Score Type</Label>
              <Select value={filterType} onValueChange={(v: any) => setFilterType(v)}>
                <SelectTrigger id="score-type" className="mt-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="credit">Credit Score</SelectItem>
                  <SelectItem value="risk">Risk Score</SelectItem>
                  <SelectItem value="document">Document Score</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="suspicious">Suspicious Activity</Label>
              <Select value={filterSuspicious} onValueChange={(v: any) => setFilterSuspicious(v)}>
                <SelectTrigger id="suspicious" className="mt-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="yes">Suspicious Only</SelectItem>
                  <SelectItem value="no">Normal Only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end">
              <Button onClick={handleExportCSV} className="w-full">
                <Download className="w-4 h-4 mr-2" />
                Export CSV
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Audit Log ({filteredEntries.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Deal ID</TableHead>
                  <TableHead>Borrower</TableHead>
                  <TableHead>Score Type</TableHead>
                  <TableHead>Change</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Changed By</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEntries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      No audit entries found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredEntries.map((entry) => (
                    <TableRow key={entry.id} className={entry.suspicious ? "bg-red-50" : ""}>
                      <TableCell className="font-medium">#{entry.dealId}</TableCell>
                      <TableCell>{entry.borrowerName}</TableCell>
                      <TableCell>
                        <Badge className={getScoreTypeColor(entry.scoreType)}>
                          {entry.scoreType}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {getScoreChangeIcon(entry.oldValue, entry.newValue)}
                          <span className="text-sm">
                            {entry.oldValue} → {entry.newValue}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{entry.reason}</TableCell>
                      <TableCell className="text-sm">{entry.changedBy}</TableCell>
                      <TableCell className="text-sm">
                        {new Date(entry.changedAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        {entry.suspicious ? (
                          <Badge variant="destructive" className="flex items-center gap-1 w-fit">
                            <AlertCircle className="w-3 h-3" />
                            Suspicious
                          </Badge>
                        ) : (
                          <Badge variant="outline">Normal</Badge>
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

      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="pt-6">
          <div className="flex gap-3">
            <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-blue-900">Audit Trail Information</p>
              <p className="text-sm text-blue-800 mt-1">
                All score changes are logged for compliance and audit purposes. Suspicious activities are flagged for review. Export audit trails for external compliance reports and dispute resolution.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
