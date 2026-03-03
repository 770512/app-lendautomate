import { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Search,
  Download,
  Filter,
  ChevronDown,
  ChevronUp,
  Calendar,
  User,
} from 'lucide-react';

/**
 * Audit Log Viewer Component
 * 
 * Features:
 * - View all rule changes
 * - Filter by action, admin, date range
 * - Search by rule name or description
 * - Export to CSV
 * - Before/after comparison
 */

interface AuditLog {
  id: string;
  ruleId: string;
  timestamp: Date;
  admin: string;
  action: 'created' | 'updated' | 'deleted' | 'activated' | 'deactivated';
  ruleName: string;
  description: string;
  beforeValues?: Record<string, any>;
  afterValues?: Record<string, any>;
}

interface AuditLogViewerProps {
  logs?: AuditLog[];
  onExport?: () => void;
}

export default function AuditLogViewer({ logs = [], onExport }: AuditLogViewerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAction, setSelectedAction] = useState<string | null>(null);
  const [selectedAdmin, setSelectedAdmin] = useState<string | null>(null);
  const [expandedLog, setExpandedLog] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState({ start: '', end: '' });

  // Mock data if none provided
  const mockLogs: AuditLog[] = [
    {
      id: '1',
      ruleId: 'rule_1',
      timestamp: new Date('2026-03-03T14:32:15'),
      admin: 'John Smith',
      action: 'updated',
      ruleName: 'Auto-Approve Low Risk',
      description: 'Changed max risk score from 30 to 35',
      beforeValues: { maxRiskScore: 30 },
      afterValues: { maxRiskScore: 35 },
    },
    {
      id: '2',
      ruleId: 'rule_2',
      timestamp: new Date('2026-03-03T13:15:42'),
      admin: 'Sarah Johnson',
      action: 'created',
      ruleName: 'New Rule - Refinance Eligible',
      description: 'Created new rule for refinancing opportunities',
    },
    {
      id: '3',
      ruleId: 'rule_3',
      timestamp: new Date('2026-03-03T12:08:20'),
      admin: 'Mike Davis',
      action: 'deleted',
      ruleName: 'Experimental Rule',
      description: 'Deleted inactive experimental rule',
    },
    {
      id: '4',
      ruleId: 'rule_4',
      timestamp: new Date('2026-03-03T11:45:33'),
      admin: 'John Smith',
      action: 'activated',
      ruleName: 'Manual Review Medium Risk',
      description: 'Reactivated previously inactive rule',
    },
  ];

  const displayLogs = logs.length > 0 ? logs : mockLogs;

  // Filter logs
  const filteredLogs = useMemo(() => {
    return displayLogs.filter((log) => {
      const matchesSearch =
        searchTerm === '' ||
        log.ruleName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.admin.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesAction = selectedAction === null || log.action === selectedAction;
      const matchesAdmin = selectedAdmin === null || log.admin === selectedAdmin;

      const logDate = new Date(log.timestamp);
      const matchesDateRange =
        (dateRange.start === '' || logDate >= new Date(dateRange.start)) &&
        (dateRange.end === '' || logDate <= new Date(dateRange.end));

      return matchesSearch && matchesAction && matchesAdmin && matchesDateRange;
    });
  }, [displayLogs, searchTerm, selectedAction, selectedAdmin, dateRange]);

  // Get unique values for filters
  const uniqueAdmins = Array.from(new Set(displayLogs.map((log) => log.admin)));
  const uniqueActions = Array.from(new Set(displayLogs.map((log) => log.action)));

  const getActionBadgeColor = (action: string) => {
    switch (action) {
      case 'created':
        return 'bg-green-100 text-green-800';
      case 'updated':
        return 'bg-blue-100 text-blue-800';
      case 'deleted':
        return 'bg-red-100 text-red-800';
      case 'activated':
        return 'bg-yellow-100 text-yellow-800';
      case 'deactivated':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const handleExport = () => {
    // Generate CSV
    const headers = ['Timestamp', 'Admin', 'Action', 'Rule', 'Description'];
    const rows = filteredLogs.map((log) => [
      log.timestamp.toISOString(),
      log.admin,
      log.action,
      log.ruleName,
      log.description,
    ]);

    const csv = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');

    // Download
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-log-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();

    if (onExport) onExport();
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search */}
          <div>
            <label className="text-xs font-semibold text-gray-700 block mb-2">Search</label>
            <div className="relative">
              <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
              <Input
                type="text"
                placeholder="Search by rule name, admin, or description..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {/* Date Range */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-2">Start Date</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <Input
                  type="date"
                  value={dateRange.start}
                  onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                  className="pl-10"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-2">End Date</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <Input
                  type="date"
                  value={dateRange.end}
                  onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                  className="pl-10"
                />
              </div>
            </div>
          </div>

          {/* Action Filter */}
          <div>
            <label className="text-xs font-semibold text-gray-700 block mb-2">Action</label>
            <div className="flex flex-wrap gap-2">
              <Button
                variant={selectedAction === null ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedAction(null)}
              >
                All
              </Button>
              {uniqueActions.map((action) => (
                <Button
                  key={action}
                  variant={selectedAction === action ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedAction(action)}
                  className="capitalize"
                >
                  {action}
                </Button>
              ))}
            </div>
          </div>

          {/* Admin Filter */}
          <div>
            <label className="text-xs font-semibold text-gray-700 block mb-2">Admin</label>
            <div className="flex flex-wrap gap-2">
              <Button
                variant={selectedAdmin === null ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedAdmin(null)}
              >
                All
              </Button>
              {uniqueAdmins.map((admin) => (
                <Button
                  key={admin}
                  variant={selectedAdmin === admin ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedAdmin(admin)}
                >
                  {admin}
                </Button>
              ))}
            </div>
          </div>

          {/* Export Button */}
          <div className="flex gap-2 pt-2">
            <Button
              onClick={handleExport}
              className="flex-1 bg-blue-600 hover:bg-blue-700 flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Export to CSV
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results Summary */}
      <div className="text-sm text-gray-600">
        Showing {filteredLogs.length} of {displayLogs.length} entries
      </div>

      {/* Logs List */}
      <div className="space-y-3">
        {filteredLogs.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center text-gray-500">
              No audit logs found matching your filters.
            </CardContent>
          </Card>
        ) : (
          filteredLogs.map((log) => (
            <Card key={log.id} className="cursor-pointer hover:bg-gray-50 transition">
              <CardContent className="pt-6">
                <div
                  onClick={() =>
                    setExpandedLog(expandedLog === log.id ? null : log.id)
                  }
                  className="flex items-start justify-between"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-xs font-mono text-gray-500">
                        {log.timestamp.toLocaleString()}
                      </span>
                      <Badge className={getActionBadgeColor(log.action)}>
                        {log.action.toUpperCase()}
                      </Badge>
                    </div>
                    <h3 className="font-semibold text-gray-900">{log.ruleName}</h3>
                    <p className="text-sm text-gray-600 mt-1">{log.description}</p>
                    <div className="flex items-center gap-2 mt-2 text-xs text-gray-500">
                      <User className="w-3 h-3" />
                      {log.admin}
                    </div>
                  </div>
                  <div className="ml-4">
                    {expandedLog === log.id ? (
                      <ChevronUp className="w-5 h-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                  </div>
                </div>

                {/* Expanded Details */}
                {expandedLog === log.id && (
                  <div className="mt-4 pt-4 border-t border-gray-200 space-y-3">
                    {log.beforeValues && (
                      <div>
                        <h4 className="text-xs font-semibold text-gray-700 mb-2">Before</h4>
                        <pre className="bg-gray-100 p-2 rounded text-xs overflow-auto max-h-40">
                          {JSON.stringify(log.beforeValues, null, 2)}
                        </pre>
                      </div>
                    )}
                    {log.afterValues && (
                      <div>
                        <h4 className="text-xs font-semibold text-gray-700 mb-2">After</h4>
                        <pre className="bg-gray-100 p-2 rounded text-xs overflow-auto max-h-40">
                          {JSON.stringify(log.afterValues, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
