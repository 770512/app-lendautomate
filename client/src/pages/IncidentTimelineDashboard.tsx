import { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertCircle, Clock, TrendingUp, Users, Zap, ChevronDown } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { useLocalAuth } from '@/contexts/AuthContext';

interface IncidentEvent {
  timestamp: Date;
  type: 'start' | 'peak' | 'resolution' | 'escalation';
  errorCount: number;
  affectedUsers: number;
  description: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
}

interface Incident {
  id: string;
  clusterId: string;
  startTime: Date;
  endTime?: Date;
  peakTime: Date;
  peakErrorCount: number;
  totalErrors: number;
  affectedUsers: number;
  status: 'ongoing' | 'resolved' | 'escalated';
  severity: 'critical' | 'high' | 'medium' | 'low';
  rootCause?: string;
  resolution?: string;
  events: IncidentEvent[];
  affectedPages: string[];
  errorMessages: string[];
}

export function IncidentTimelineDashboard() {
  const { localUser: user } = useLocalAuth();
  const [selectedIncident, setSelectedIncident] = useState<string | null>(null);
  const [timeRangeHours, setTimeRangeHours] = useState(72);
  const [statusFilter, setStatusFilter] = useState<'all' | 'ongoing' | 'resolved'>('all');

  // Verify user is admin
  if (!user || user.role !== 'admin') {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold">Access Denied</h1>
          <p className="text-gray-600">Only admins can access this dashboard</p>
        </div>
      </div>
    );
  }

  // Mock data - in production, this would come from tRPC
  const mockIncidents: Incident[] = [
    {
      id: 'inc-001',
      clusterId: 'cluster-1',
      startTime: new Date(Date.now() - 2 * 60 * 60 * 1000),
      peakTime: new Date(Date.now() - 1.5 * 60 * 60 * 1000),
      peakErrorCount: 245,
      totalErrors: 450,
      affectedUsers: 87,
      status: 'resolved',
      severity: 'critical',
      rootCause: 'Database connection pool exhaustion',
      resolution: 'Increased pool size from 20 to 50 connections',
      affectedPages: ['/dashboard', '/admin/users', '/admin/reports'],
      errorMessages: ['Connection timeout', 'Database unavailable'],
      events: [
        {
          timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
          type: 'start',
          errorCount: 5,
          affectedUsers: 2,
          description: 'Initial error spike detected',
          severity: 'high',
        },
        {
          timestamp: new Date(Date.now() - 1.5 * 60 * 60 * 1000),
          type: 'peak',
          errorCount: 245,
          affectedUsers: 87,
          description: 'Peak error rate reached',
          severity: 'critical',
        },
        {
          timestamp: new Date(Date.now() - 1 * 60 * 60 * 1000),
          type: 'resolution',
          errorCount: 12,
          affectedUsers: 5,
          description: 'Database pool increased, errors declining',
          severity: 'medium',
        },
      ],
    },
    {
      id: 'inc-002',
      clusterId: 'cluster-2',
      startTime: new Date(Date.now() - 30 * 60 * 1000),
      peakTime: new Date(Date.now() - 15 * 60 * 1000),
      peakErrorCount: 67,
      totalErrors: 120,
      affectedUsers: 34,
      status: 'ongoing',
      severity: 'high',
      affectedPages: ['/deals', '/deal-detail'],
      errorMessages: ['API rate limit exceeded'],
      events: [
        {
          timestamp: new Date(Date.now() - 30 * 60 * 1000),
          type: 'start',
          errorCount: 8,
          affectedUsers: 3,
          description: 'API rate limiting triggered',
          severity: 'high',
        },
        {
          timestamp: new Date(Date.now() - 15 * 60 * 1000),
          type: 'peak',
          errorCount: 67,
          affectedUsers: 34,
          description: 'Peak concurrent requests',
          severity: 'high',
        },
      ],
    },
  ];

  const filteredIncidents = useMemo(() => {
    return mockIncidents.filter((incident) => {
      if (statusFilter === 'all') return true;
      return incident.status === statusFilter;
    });
  }, [statusFilter]);

  const selectedIncidentData = useMemo(() => {
    if (!selectedIncident) return null;
    return mockIncidents.find((i) => i.id === selectedIncident);
  }, [selectedIncident]);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-blue-100 text-blue-800';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ongoing':
        return 'bg-red-100 text-red-800';
      case 'resolved':
        return 'bg-green-100 text-green-800';
      case 'escalated':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDuration = (start: Date, end?: Date) => {
    const endTime = end || new Date();
    const durationMs = endTime.getTime() - start.getTime();
    const hours = Math.floor(durationMs / (1000 * 60 * 60));
    const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Incident Timeline</h1>
        <p className="text-gray-600 mt-2">
          Track error incidents, their progression, and resolution status
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">Time Range (hours)</label>
              <Input
                type="number"
                value={timeRangeHours}
                onChange={(e) => setTimeRangeHours(parseInt(e.target.value))}
                min={1}
                max={720}
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md"
              >
                <option value="all">All Incidents</option>
                <option value="ongoing">Ongoing</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Incidents List */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Incidents ({filteredIncidents.length})</CardTitle>
              <CardDescription>Recent error incidents with timeline</CardDescription>
            </CardHeader>
            <CardContent>
              {filteredIncidents.length === 0 ? (
                <div className="text-center py-8">
                  <AlertCircle className="h-12 w-12 text-gray-300 mx-auto mb-2" />
                  <p className="text-gray-500">No incidents found</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredIncidents.map((incident) => (
                    <div
                      key={incident.id}
                      onClick={() => setSelectedIncident(incident.id)}
                      className={`p-4 border rounded-lg cursor-pointer transition ${
                        selectedIncident === incident.id
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Badge className={getSeverityColor(incident.severity)}>
                            {incident.severity.toUpperCase()}
                          </Badge>
                          <Badge className={getStatusColor(incident.status)}>
                            {incident.status.toUpperCase()}
                          </Badge>
                        </div>
                        <span className="text-sm text-gray-500">
                          {formatDuration(incident.startTime, incident.endTime)}
                        </span>
                      </div>

                      <div className="space-y-2">
                        <div className="text-sm font-medium">
                          {incident.errorMessages[0]}
                        </div>
                        <div className="flex items-center gap-4 text-xs text-gray-600">
                          <span className="flex items-center gap-1">
                            <AlertCircle className="h-3 w-3" />
                            {incident.totalErrors} errors
                          </span>
                          <span className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {incident.affectedUsers} users
                          </span>
                          <span className="flex items-center gap-1">
                            <TrendingUp className="h-3 w-3" />
                            Peak: {incident.peakErrorCount}
                          </span>
                        </div>
                        <div className="text-xs text-gray-500">
                          Started: {incident.startTime.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Details */}
        <div>
          {selectedIncidentData ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Incident Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Timeline Events */}
                <div>
                  <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Timeline
                  </h4>
                  <div className="space-y-2">
                    {selectedIncidentData.events.map((event, idx) => (
                      <div key={idx} className="text-xs border-l-2 border-blue-300 pl-3 py-1">
                        <div className="font-medium text-gray-700">
                          {event.type.toUpperCase()}
                        </div>
                        <div className="text-gray-600">{event.description}</div>
                        <div className="text-gray-500 text-xs mt-1">
                          {event.timestamp.toLocaleTimeString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Root Cause */}
                {selectedIncidentData.rootCause && (
                  <div>
                    <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                      <Zap className="h-4 w-4" />
                      Root Cause
                    </h4>
                    <div className="text-xs bg-yellow-50 p-2 rounded border border-yellow-200">
                      {selectedIncidentData.rootCause}
                    </div>
                  </div>
                )}

                {/* Resolution */}
                {selectedIncidentData.resolution && (
                  <div>
                    <h4 className="text-sm font-medium mb-2">Resolution</h4>
                    <div className="text-xs bg-green-50 p-2 rounded border border-green-200">
                      {selectedIncidentData.resolution}
                    </div>
                  </div>
                )}

                {/* Affected Pages */}
                <div>
                  <h4 className="text-sm font-medium mb-2">Affected Pages</h4>
                  <div className="space-y-1">
                    {selectedIncidentData.affectedPages.map((page) => (
                      <div key={page} className="text-xs bg-gray-100 p-2 rounded">
                        {page}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                {selectedIncidentData.status === 'ongoing' && (
                  <Button className="w-full mt-4" variant="destructive" size="sm">
                    Escalate Incident
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center text-gray-500">
                  <p>Select an incident to view details</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
