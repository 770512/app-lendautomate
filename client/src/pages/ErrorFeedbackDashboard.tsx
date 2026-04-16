import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AlertCircle, CheckCircle2, Clock, AlertTriangle, Download } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { useLocalAuth } from '@/contexts/AuthContext';

interface ErrorFeedback {
  id: string;
  errorType: string;
  errorMessage: string;
  affectedPage: string;
  feedback: string;
  email?: string;
  isBlocking: boolean;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'new' | 'in-progress' | 'resolved';
  createdAt: string;
  resolvedAt?: string;
}

export function ErrorFeedbackDashboard() {
  const { localUser: user } = useLocalAuth();
  const [feedbackList, setFeedbackList] = useState<ErrorFeedback[]>([]);
  const [filteredFeedback, setFilteredFeedback] = useState<ErrorFeedback[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'new' | 'in-progress' | 'resolved'>('all');
  const [filterBlocking, setFilterBlocking] = useState<'all' | 'blocking' | 'non-blocking'>('all');
  const [isLoading, setIsLoading] = useState(true);

  // Fetch feedback data
  useEffect(() => {
    const loadFeedback = async () => {
      try {
        setIsLoading(true);
        const response = await trpc.errors.getRecent.query({
          limit: 100,
        });
        setFeedbackList(response.feedback);
      } catch (error) {
        console.error('Failed to load feedback:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadFeedback();
  }, []);

  // Apply filters
  useEffect(() => {
    let filtered = feedbackList;

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(
        (item) =>
          item.errorType.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.errorMessage.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.affectedPage.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.feedback.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Status filter
    if (filterStatus !== 'all') {
      filtered = filtered.filter((item) => item.status === filterStatus);
    }

    // Blocking filter
    if (filterBlocking === 'blocking') {
      filtered = filtered.filter((item) => item.isBlocking);
    } else if (filterBlocking === 'non-blocking') {
      filtered = filtered.filter((item) => !item.isBlocking);
    }

    setFilteredFeedback(filtered);
  }, [feedbackList, searchTerm, filterStatus, filterBlocking]);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'destructive';
      case 'high':
        return 'default';
      case 'medium':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'resolved':
        return <CheckCircle2 className="w-4 h-4 text-green-600" />;
      case 'in-progress':
        return <Clock className="w-4 h-4 text-blue-600" />;
      default:
        return <AlertCircle className="w-4 h-4 text-orange-600" />;
    }
  };

  const blockingCount = feedbackList.filter((f) => f.isBlocking).length;
  const criticalCount = feedbackList.filter((f) => f.severity === 'critical').length;
  const unresolvedCount = feedbackList.filter((f) => f.status !== 'resolved').length;

  const handleExportCSV = () => {
    const headers = ['ID', 'Error Type', 'Severity', 'Page', 'Blocking', 'Status', 'Created', 'Feedback'];
    const rows = filteredFeedback.map((item) => [
      item.id,
      item.errorType,
      item.severity,
      item.affectedPage,
      item.isBlocking ? 'Yes' : 'No',
      item.status,
      new Date(item.createdAt).toLocaleString(),
      `"${item.feedback.replace(/"/g, '""')}"`,
    ]);

    const csv = [headers, ...rows].map((row) => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `error-feedback-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  if (!user || user.role !== 'super_admin') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="w-full max-w-md border-destructive">
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Only super admins can access the Error Feedback Dashboard.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Error Feedback Dashboard</h1>
        <p className="text-muted-foreground mt-2">
          Monitor user-reported errors and feedback to prioritize fixes
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Total Feedback</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{feedbackList.length}</div>
            <p className="text-xs text-muted-foreground mt-1">All reported issues</p>
          </CardContent>
        </Card>

        <Card className="border-orange-200 bg-orange-50 dark:bg-orange-950 dark:border-orange-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-orange-600" />
              Blocking Issues
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{blockingCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Users blocked from using app</p>
          </CardContent>
        </Card>

        <Card className="border-red-200 bg-red-50 dark:bg-red-950 dark:border-red-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600" />
              Critical Errors
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{criticalCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Highest severity issues</p>
          </CardContent>
        </Card>

        <Card className="border-blue-200 bg-blue-50 dark:bg-blue-950 dark:border-blue-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Unresolved</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{unresolvedCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Pending resolution</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Search by error type, message, page, or feedback..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Select value={filterStatus} onValueChange={(value: any) => setFilterStatus(value)}>
              <SelectTrigger className="w-full md:w-48">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="new">New</SelectItem>
                <SelectItem value="in-progress">In Progress</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterBlocking} onValueChange={(value: any) => setFilterBlocking(value)}>
              <SelectTrigger className="w-full md:w-48">
                <SelectValue placeholder="Filter by blocking" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Issues</SelectItem>
                <SelectItem value="blocking">Blocking Only</SelectItem>
                <SelectItem value="non-blocking">Non-Blocking Only</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={handleExportCSV} variant="outline" className="gap-2">
              <Download className="w-4 h-4" />
              Export CSV
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Feedback Table */}
      <Card>
        <CardHeader>
          <CardTitle>Feedback List</CardTitle>
          <CardDescription>
            Showing {filteredFeedback.length} of {feedbackList.length} feedback items
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <p className="text-muted-foreground">Loading feedback...</p>
            </div>
          ) : filteredFeedback.length === 0 ? (
            <div className="flex items-center justify-center py-8">
              <p className="text-muted-foreground">No feedback found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Status</TableHead>
                    <TableHead>Error Type</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Page</TableHead>
                    <TableHead>Feedback</TableHead>
                    <TableHead>Blocking</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredFeedback.map((item) => (
                    <TableRow key={item.id} className="hover:bg-muted/50">
                      <TableCell className="w-8">
                        {getStatusIcon(item.status)}
                      </TableCell>
                      <TableCell className="font-medium">{item.errorType}</TableCell>
                      <TableCell>
                        <Badge variant={getSeverityColor(item.severity)}>
                          {item.severity}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">{item.affectedPage}</TableCell>
                      <TableCell className="max-w-xs truncate text-sm">
                        {item.feedback}
                      </TableCell>
                      <TableCell>
                        {item.isBlocking ? (
                          <Badge variant="destructive">Blocking</Badge>
                        ) : (
                          <Badge variant="outline">No</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">{item.email || '-'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
