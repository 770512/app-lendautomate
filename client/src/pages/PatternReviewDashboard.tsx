import { useEffect, useState } from 'react';
import { useLocalAuth } from '@/contexts/AuthContext';
import { trpc } from '@/lib/trpc';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { AlertCircle, CheckCircle, XCircle, TrendingUp, Eye, Trash2, ThumbsUp, ThumbsDown } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

interface SuppressionPattern {
  id: string;
  pattern: string;
  type: 'regex' | 'exact' | 'contains' | 'startsWith';
  confidence: number;
  falsePositiveCount: number;
  truePositiveCount: number;
  source: 'auto' | 'manual';
  status: 'pending' | 'approved' | 'rejected' | 'testing';
  createdAt: Date;
  approvedAt?: Date;
  approvedBy?: string;
  rejectionReason?: string;
  testingMetrics?: {
    falsePositiveRate: number;
    truePositiveRate: number;
    precision: number;
    recall: number;
    f1Score: number;
  };
  abTestResults?: {
    controlGroup: number;
    treatmentGroup: number;
    improvement: number;
  };
}

export default function PatternReviewDashboard() {
  const auth = useLocalAuth();
  const [patterns, setPatterns] = useState<SuppressionPattern[]>([]);
  const [filteredPatterns, setFilteredPatterns] = useState<SuppressionPattern[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'testing'>('pending');
  const [selectedPattern, setSelectedPattern] = useState<SuppressionPattern | null>(null);
  const [approvalNotes, setApprovalNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');

  // Mock data - replace with actual tRPC call
  useEffect(() => {
    const mockPatterns: SuppressionPattern[] = [
      {
        id: 'auto-1',
        pattern: '^Connection timeout.*',
        type: 'regex',
        confidence: 0.92,
        falsePositiveCount: 3,
        truePositiveCount: 97,
        source: 'auto',
        status: 'pending',
        createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        testingMetrics: {
          falsePositiveRate: 0.03,
          truePositiveRate: 0.97,
          precision: 0.97,
          recall: 0.97,
          f1Score: 0.97,
        },
      },
      {
        id: 'auto-2',
        pattern: 'CORS error',
        type: 'contains',
        confidence: 0.85,
        falsePositiveCount: 8,
        truePositiveCount: 92,
        source: 'auto',
        status: 'testing',
        createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        testingMetrics: {
          falsePositiveRate: 0.08,
          truePositiveRate: 0.92,
          precision: 0.92,
          recall: 0.92,
          f1Score: 0.92,
        },
        abTestResults: {
          controlGroup: 1000,
          treatmentGroup: 1000,
          improvement: 12,
        },
      },
      {
        id: 'auto-3',
        pattern: 'Database pool exhausted',
        type: 'exact',
        confidence: 0.88,
        falsePositiveCount: 2,
        truePositiveCount: 98,
        source: 'auto',
        status: 'pending',
        createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      },
    ];
    setPatterns(mockPatterns);
  }, []);

  // Filter patterns
  useEffect(() => {
    let filtered = patterns;

    if (statusFilter !== 'all') {
      filtered = filtered.filter((p) => p.status === statusFilter);
    }

    if (searchTerm) {
      filtered = filtered.filter(
        (p) =>
          p.pattern.toLowerCase().includes(searchTerm.toLowerCase()) ||
          p.id.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredPatterns(filtered);
  }, [patterns, statusFilter, searchTerm]);

  const handleApprove = (pattern: SuppressionPattern) => {
    setPatterns(
      patterns.map((p) =>
        p.id === pattern.id
          ? {
              ...p,
              status: 'approved',
              approvedAt: new Date(),
              approvedBy: auth?.user?.name || 'Unknown',
            }
          : p
      )
    );
    setSelectedPattern(null);
    setApprovalNotes('');
  };

  const handleReject = (pattern: SuppressionPattern) => {
    setPatterns(
      patterns.map((p) =>
        p.id === pattern.id
          ? {
              ...p,
              status: 'rejected',
              rejectionReason,
            }
          : p
      )
    );
    setSelectedPattern(null);
    setRejectionReason('');
  };

  const handleStartTesting = (pattern: SuppressionPattern) => {
    setPatterns(
      patterns.map((p) =>
        p.id === pattern.id
          ? {
              ...p,
              status: 'testing',
            }
          : p
      )
    );
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
        return 'bg-green-100 text-green-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      case 'testing':
        return 'bg-blue-100 text-blue-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.9) return 'text-green-600';
    if (confidence >= 0.8) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Pattern Review Dashboard</h1>
        <p className="text-gray-600 mt-2">Review and approve auto-learned error suppression patterns</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Pending Review</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{patterns.filter((p) => p.status === 'pending').length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Approved</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {patterns.filter((p) => p.status === 'approved').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Testing</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {patterns.filter((p) => p.status === 'testing').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Avg Confidence</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {(patterns.reduce((a, b) => a + b.confidence, 0) / patterns.length * 100).toFixed(0)}%
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex gap-4">
        <Input
          placeholder="Search patterns..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-xs"
        />
        <Select value={statusFilter} onValueChange={(value: any) => setStatusFilter(value)}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="testing">Testing</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Patterns List */}
      <div className="space-y-4">
        {filteredPatterns.map((pattern) => (
          <Card key={pattern.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <h3 className="font-mono text-sm font-semibold">{pattern.pattern}</h3>
                    <Badge className={getStatusColor(pattern.status)}>{pattern.status}</Badge>
                    <Badge variant="outline">{pattern.type}</Badge>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">
                    ID: {pattern.id} • Created {new Date(pattern.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm" onClick={() => setSelectedPattern(pattern)}>
                      <Eye className="w-4 h-4 mr-2" />
                      Review
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl">
                    <DialogHeader>
                      <DialogTitle>Review Pattern: {pattern.pattern}</DialogTitle>
                      <DialogDescription>
                        Analyze metrics and decide whether to approve, reject, or test this pattern
                      </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-6">
                      {/* Metrics */}
                      <div className="grid grid-cols-3 gap-4">
                        <div className="bg-gray-50 p-4 rounded-lg">
                          <p className="text-sm text-gray-600">Confidence</p>
                          <p className={`text-2xl font-bold ${getConfidenceColor(pattern.confidence)}`}>
                            {(pattern.confidence * 100).toFixed(0)}%
                          </p>
                        </div>
                        <div className="bg-gray-50 p-4 rounded-lg">
                          <p className="text-sm text-gray-600">True Positives</p>
                          <p className="text-2xl font-bold text-green-600">{pattern.truePositiveCount}</p>
                        </div>
                        <div className="bg-gray-50 p-4 rounded-lg">
                          <p className="text-sm text-gray-600">False Positives</p>
                          <p className="text-2xl font-bold text-red-600">{pattern.falsePositiveCount}</p>
                        </div>
                      </div>

                      {/* Testing Metrics */}
                      {pattern.testingMetrics && (
                        <div>
                          <h4 className="font-semibold mb-3">Testing Metrics</h4>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="flex justify-between p-2 bg-gray-50 rounded">
                              <span className="text-sm">Precision</span>
                              <span className="font-semibold">{(pattern.testingMetrics.precision * 100).toFixed(1)}%</span>
                            </div>
                            <div className="flex justify-between p-2 bg-gray-50 rounded">
                              <span className="text-sm">Recall</span>
                              <span className="font-semibold">{(pattern.testingMetrics.recall * 100).toFixed(1)}%</span>
                            </div>
                            <div className="flex justify-between p-2 bg-gray-50 rounded">
                              <span className="text-sm">F1 Score</span>
                              <span className="font-semibold">{(pattern.testingMetrics.f1Score * 100).toFixed(1)}%</span>
                            </div>
                            <div className="flex justify-between p-2 bg-gray-50 rounded">
                              <span className="text-sm">False Positive Rate</span>
                              <span className="font-semibold">{(pattern.testingMetrics.falsePositiveRate * 100).toFixed(1)}%</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* A/B Test Results */}
                      {pattern.abTestResults && (
                        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                          <h4 className="font-semibold mb-3 flex items-center gap-2">
                            <TrendingUp className="w-4 h-4" />
                            A/B Test Results
                          </h4>
                          <div className="grid grid-cols-3 gap-4">
                            <div>
                              <p className="text-sm text-gray-600">Control Group</p>
                              <p className="text-lg font-bold">{pattern.abTestResults.controlGroup}</p>
                            </div>
                            <div>
                              <p className="text-sm text-gray-600">Treatment Group</p>
                              <p className="text-lg font-bold">{pattern.abTestResults.treatmentGroup}</p>
                            </div>
                            <div>
                              <p className="text-sm text-gray-600">Improvement</p>
                              <p className="text-lg font-bold text-green-600">
                                +{pattern.abTestResults.improvement}%
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Approval Notes */}
                      {pattern.status !== 'pending' && (
                        <div>
                          <h4 className="font-semibold mb-2">Decision Details</h4>
                          {pattern.status === 'approved' && (
                            <div className="bg-green-50 p-3 rounded border border-green-200">
                              <p className="text-sm">
                                <CheckCircle className="w-4 h-4 inline mr-2 text-green-600" />
                                Approved by {pattern.approvedBy} on{' '}
                                {pattern.approvedAt?.toLocaleDateString()}
                              </p>
                            </div>
                          )}
                          {pattern.status === 'rejected' && (
                            <div className="bg-red-50 p-3 rounded border border-red-200">
                              <p className="text-sm font-semibold mb-1">Rejection Reason:</p>
                              <p className="text-sm">{pattern.rejectionReason}</p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Action Buttons */}
                      {pattern.status === 'pending' && (
                        <div className="flex gap-3">
                          <Button
                            onClick={() => handleApprove(pattern)}
                            className="flex-1 bg-green-600 hover:bg-green-700"
                          >
                            <CheckCircle className="w-4 h-4 mr-2" />
                            Approve
                          </Button>
                          <Button
                            onClick={() => handleStartTesting(pattern)}
                            variant="outline"
                            className="flex-1"
                          >
                            <TrendingUp className="w-4 h-4 mr-2" />
                            Start A/B Test
                          </Button>
                          <Button
                            onClick={() => handleReject(pattern)}
                            variant="destructive"
                            className="flex-1"
                          >
                            <XCircle className="w-4 h-4 mr-2" />
                            Reject
                          </Button>
                        </div>
                      )}

                      {pattern.status === 'testing' && (
                        <div className="flex gap-3">
                          <Button
                            onClick={() => handleApprove(pattern)}
                            className="flex-1 bg-green-600 hover:bg-green-700"
                          >
                            <CheckCircle className="w-4 h-4 mr-2" />
                            Approve Based on Test
                          </Button>
                          <Button
                            onClick={() => handleReject(pattern)}
                            variant="destructive"
                            className="flex-1"
                          >
                            <XCircle className="w-4 h-4 mr-2" />
                            Reject
                          </Button>
                        </div>
                      )}
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-gray-600">Confidence</p>
                  <p className={`font-semibold ${getConfidenceColor(pattern.confidence)}`}>
                    {(pattern.confidence * 100).toFixed(0)}%
                  </p>
                </div>
                <div>
                  <p className="text-gray-600">True Positives</p>
                  <p className="font-semibold text-green-600">{pattern.truePositiveCount}</p>
                </div>
                <div>
                  <p className="text-gray-600">False Positives</p>
                  <p className="font-semibold text-red-600">{pattern.falsePositiveCount}</p>
                </div>
                <div>
                  <p className="text-gray-600">Source</p>
                  <p className="font-semibold">
                    <Badge variant={pattern.source === 'auto' ? 'default' : 'secondary'}>
                      {pattern.source}
                    </Badge>
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredPatterns.length === 0 && (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center text-gray-500">
              <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p>No patterns found matching your filters</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
