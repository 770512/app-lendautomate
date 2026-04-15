import { useState, useMemo } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import {
  Search,
  Download,
  Calendar,
  Filter,
  ChevronDown,
  Archive,
  Trash2,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { format } from "date-fns";
import { PageHelpButton } from "@/components/PageHelpButton";

export function NotificationHistory() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [isRead, setIsRead] = useState<"all" | "read" | "unread">("all");
  const [isArchived, setIsArchived] = useState<"all" | "archived" | "active">("active");
  const [limit, setLimit] = useState(50);
  const [offset, setOffset] = useState(0);

  // Fetch data
  const { data: stats } = trpc.notificationHistory.getStats.useQuery();
  const { data: types } = trpc.notificationHistory.getTypes.useQuery();
  const { data: dateRange } = trpc.notificationHistory.getDateRange.useQuery();

  const searchParams = useMemo(() => ({
    query: searchQuery,
    types: selectedTypes.length > 0 ? selectedTypes : undefined,
    startDate: startDate ? new Date(startDate).getTime() : undefined,
    endDate: endDate ? new Date(endDate).getTime() : undefined,
    isRead: isRead === "all" ? undefined : isRead === "read",
    isArchived: isArchived === "all" ? undefined : isArchived === "archived",
    limit,
    offset,
  }), [searchQuery, selectedTypes, startDate, endDate, isRead, isArchived, limit, offset]);

  const { data: searchResults, isLoading } = trpc.notificationHistory.search.useQuery(searchParams);

  const exportMutation = trpc.notificationHistory.exportCSV.useMutation({
    onSuccess: (data: any) => {
      // Create download link
      const element = document.createElement("a");
      element.setAttribute("href", `data:text/csv;charset=utf-8,${encodeURIComponent(data.csv)}`);
      element.setAttribute("download", data.filename);
      element.style.display = "none";
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
      toast.success("Notifications exported as CSV");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to export notifications");
    },
  });

  const handleExport = () => {
    exportMutation.mutate({
      query: searchQuery,
      types: selectedTypes.length > 0 ? selectedTypes : undefined,
      startDate: startDate ? new Date(startDate).getTime() : undefined,
      endDate: endDate ? new Date(endDate).getTime() : undefined,
      isRead: isRead === "all" ? undefined : isRead === "read",
      isArchived: isArchived === "all" ? undefined : isArchived === "archived",
    });
  };

  const handleClearFilters = () => {
    setSearchQuery("");
    setSelectedTypes([]);
    setStartDate("");
    setEndDate("");
    setIsRead("all");
    setIsArchived("active");
    setOffset(0);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-3xl font-bold">Notification History</h1>
          <PageHelpButton />
        </div>
        <p className="text-muted-foreground mt-2">
          Search and manage your notification archive
        </p>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{stats.total}</div>
              <p className="text-xs text-muted-foreground">Total Notifications</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{stats.unread}</div>
              <p className="text-xs text-muted-foreground">Unread</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{stats.archived}</div>
              <p className="text-xs text-muted-foreground">Archived</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{Object.keys(stats.byType).length}</div>
              <p className="text-xs text-muted-foreground">Types</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Search & Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="w-5 h-5" />
            Search & Filter
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search Input */}
          <div className="relative">
            <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search notifications..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setOffset(0);
              }}
              className="pl-10"
            />
          </div>

          {/* Filters Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Type Filter */}
            <Select
              value={selectedTypes.join(",")}
              onValueChange={(val) => {
                setSelectedTypes(val ? val.split(",") : []);
                setOffset(0);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Types</SelectItem>
                {types?.map(type => (
                  <SelectItem key={type} value={type}>
                    {type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Read Status Filter */}
            <Select
              value={isRead}
              onValueChange={(val) => {
                setIsRead(val as any);
                setOffset(0);
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="read">Read</SelectItem>
                <SelectItem value="unread">Unread</SelectItem>
              </SelectContent>
            </Select>

            {/* Archive Status Filter */}
            <Select
              value={isArchived}
              onValueChange={(val) => {
                setIsArchived(val as any);
                setOffset(0);
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Items</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>

            {/* Limit */}
            <Select
              value={limit.toString()}
              onValueChange={(val) => {
                setLimit(parseInt(val));
                setOffset(0);
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="25">25 per page</SelectItem>
                <SelectItem value="50">50 per page</SelectItem>
                <SelectItem value="100">100 per page</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Date Range */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">Start Date</label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setOffset(0);
                }}
                min={dateRange?.startDateFormatted}
                max={dateRange?.endDateFormatted}
              />
            </div>
            <div>
              <label className="text-sm font-medium">End Date</label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setOffset(0);
                }}
                min={dateRange?.startDateFormatted}
                max={dateRange?.endDateFormatted}
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 pt-4">
            <Button
              variant="outline"
              onClick={handleClearFilters}
              className="flex-1"
            >
              Clear Filters
            </Button>
            <Button
              onClick={handleExport}
              disabled={exportMutation.isPending || !searchResults?.notifications.length}
              className="flex-1"
            >
              <Download className="w-4 h-4 mr-2" />
              Export CSV
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      <Card>
        <CardHeader>
          <CardTitle>
            Results ({searchResults?.total || 0})
          </CardTitle>
          <CardDescription>
            {searchResults?.hasMore && `Showing ${offset + 1}-${offset + limit} of ${searchResults?.total}`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Loading notifications...
            </div>
          ) : searchResults?.notifications.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No notifications found
            </div>
          ) : (
            <div className="space-y-2">
              {searchResults?.notifications.map(notification => (
                <div
                  key={notification.id}
                  className="flex items-start justify-between p-4 border rounded-lg hover:bg-muted/50 transition"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium">{notification.title}</h4>
                      <Badge variant="outline" className="text-xs">
                        {notification.type}
                      </Badge>
                      {!notification.isRead && (
                        <Badge className="text-xs">Unread</Badge>
                      )}
                      {notification.isArchived && (
                        <Badge variant="secondary" className="text-xs">
                          Archived
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {notification.message}
                    </p>
                    <p className="text-xs text-muted-foreground mt-2">
                      {format(new Date(notification.createdAt), "PPp")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {searchResults?.total && searchResults.total > limit && (
            <div className="flex items-center justify-between mt-6 pt-6 border-t">
              <p className="text-sm text-muted-foreground">
                Page {Math.floor(offset / limit) + 1} of {Math.ceil(searchResults.total / limit)}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setOffset(Math.max(0, offset - limit))}
                  disabled={offset === 0}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setOffset(offset + limit)}
                  disabled={!searchResults.hasMore}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
