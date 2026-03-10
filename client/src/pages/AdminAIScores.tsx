/**
 * Admin AI Scores Dashboard
 * View credit scores, document analysis, risk assessments, and override decisions
 */

import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertCircle, CheckCircle, XCircle, TrendingUp, FileText, AlertTriangle, Download } from 'lucide-react';
import { trpc } from '@/lib/trpc';

interface ScoreFilter {
  borrowerId: string;
  riskRating: 'all' | 'low' | 'medium' | 'high' | 'critical';
  dateRange: 'today' | 'week' | 'month' | 'all';
}

export function AdminAIScores() {
  const [filters, setFilters] = useState<ScoreFilter>({
    borrowerId: '',
    riskRating: 'all',
    dateRange: 'month',
  });
  const [selectedScore, setSelectedScore] = useState<string | null>(null);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');

  // Fetch AI scores
  const { data: scores, isLoading } = trpc.ai.getAIScores.useQuery(
    {
      borrowerId: filters.borrowerId || undefined,
      riskRating: filters.riskRating !== 'all' ? filters.riskRating : undefined,
      dateRange: filters.dateRange,
    },
    { enabled: true }
  );

  // Fetch accuracy metrics
  const { data: metrics } = trpc.ai.getAccuracyMetrics.useQuery({
    dateRange: filters.dateRange,
  });

  // Override mutation
  const overrideMutation = trpc.ai.overrideAIDecision.useMutation({
    onSuccess: () => {
      setOverrideOpen(false);
      setOverrideReason('');
    },
  });

  // Filter scores
  const filteredScores = useMemo(() => {
    if (!scores) return [];
    return scores.filter((score) => {
      if (filters.borrowerId && !score.borrowerId.includes(filters.borrowerId)) return false;
      if (filters.riskRating !== 'all' && score.riskRating !== filters.riskRating) return false;
      return true;
    });
  }, [scores, filters]);

  const getRiskColor = (rating: string) => {
    switch (rating) {
      case 'low':
        return 'bg-green-100 text-green-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'critical':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getRiskIcon = (rating: string) => {
    switch (rating) {
      case 'low':
        return <CheckCircle className="w-4 h-4" />;
      case 'medium':
        return <AlertTriangle className="w-4 h-4" />;
      case 'high':
        return <AlertCircle className="w-4 h-4" />;
      case 'critical':
        return <XCircle className="w-4 h-4" />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">AI Scores Dashboard</h1>
        <p className="text-gray-600">View credit scores, risk assessments, and manage overrides</p>
      </div>

      {/* Metrics Cards */}
      {metrics && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Avg Credit Score</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{Math.round(metrics.avgCreditScore)}</div>
              <p className="text-xs text-gray-500">
                {metrics.creditScoreTrend > 0 ? '↑' : '↓'} {Math.abs(metrics.creditScoreTrend).toFixed(1)} pts
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Model Accuracy</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{metrics.modelAccuracy}%</div>
              <p className="text-xs text-gray-500">{metrics.totalPredictions} predictions</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Override Rate</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{metrics.overrideRate}%</div>
              <p className="text-xs text-gray-500">{metrics.totalOverrides} overrides</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Risk Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-sm space-y-1">
                <div className="flex justify-between">
                  <span>Low:</span>
                  <span className="font-medium">{metrics.lowRiskCount}</span>
                </div>
                <div className="flex justify-between">
                  <span>Medium:</span>
                  <span className="font-medium">{metrics.mediumRiskCount}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium">Borrower ID</label>
              <Input
                placeholder="Search borrower..."
                value={filters.borrowerId}
                onChange={(e) => setFilters({ ...filters, borrowerId: e.target.value })}
              />
            </div>

            <div>
              <label className="text-sm font-medium">Risk Rating</label>
              <select
                className="w-full px-3 py-2 border rounded-md"
                value={filters.riskRating}
                onChange={(e) => setFilters({ ...filters, riskRating: e.target.value as any })}
              >
                <option value="all">All Ratings</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>

            <div>
              <label className="text-sm font-medium">Date Range</label>
              <select
                className="w-full px-3 py-2 border rounded-md"
                value={filters.dateRange}
                onChange={(e) => setFilters({ ...filters, dateRange: e.target.value as any })}
              >
                <option value="today">Today</option>
                <option value="week">This Week</option>
                <option value="month">This Month</option>
                <option value="all">All Time</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Scores Table */}
      <Card>
        <CardHeader>
          <CardTitle>AI Scores</CardTitle>
          <CardDescription>{filteredScores.length} scores found</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">Loading scores...</div>
          ) : filteredScores.length === 0 ? (
            <div className="text-center py-8 text-gray-500">No scores found</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 px-4">Borrower ID</th>
                    <th className="text-left py-2 px-4">Credit Score</th>
                    <th className="text-left py-2 px-4">Risk Rating</th>
                    <th className="text-left py-2 px-4">Risk Score</th>
                    <th className="text-left py-2 px-4">Approval %</th>
                    <th className="text-left py-2 px-4">Status</th>
                    <th className="text-left py-2 px-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredScores.map((score) => (
                    <tr key={score.id} className="border-b hover:bg-gray-50">
                      <td className="py-3 px-4 font-medium">{score.borrowerId}</td>
                      <td className="py-3 px-4">{score.creditScore}</td>
                      <td className="py-3 px-4">
                        <Badge className={getRiskColor(score.riskRating)}>
                          <span className="mr-1">{getRiskIcon(score.riskRating)}</span>
                          {score.riskRating.charAt(0).toUpperCase() + score.riskRating.slice(1)}
                        </Badge>
                      </td>
                      <td className="py-3 px-4">{score.riskScore}</td>
                      <td className="py-3 px-4">{score.approvalProbability}%</td>
                      <td className="py-3 px-4">
                        <Badge variant={score.overridden ? 'destructive' : 'default'}>
                          {score.overridden ? 'Overridden' : 'AI Decision'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedScore(score.id)}
                        >
                          View
                        </Button>
                        {!score.overridden && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedScore(score.id);
                              setOverrideOpen(true);
                            }}
                          >
                            Override
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Score Details Modal */}
      {selectedScore && (
        <ScoreDetailsModal
          scoreId={selectedScore}
          onClose={() => setSelectedScore(null)}
        />
      )}

      {/* Override Dialog */}
      <Dialog open={overrideOpen} onOpenChange={setOverrideOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Override AI Decision</DialogTitle>
            <DialogDescription>
              Provide a reason for overriding the AI recommendation
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Reason for Override</label>
              <textarea
                className="w-full px-3 py-2 border rounded-md"
                rows={4}
                placeholder="Explain why you're overriding this decision..."
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOverrideOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (selectedScore) {
                    overrideMutation.mutate({
                      scoreId: selectedScore,
                      reason: overrideReason,
                    });
                  }
                }}
                disabled={!overrideReason}
              >
                Confirm Override
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/**
 * Score Details Modal Component
 */
function ScoreDetailsModal({ scoreId, onClose }: { scoreId: string; onClose: () => void }) {
  const { data: score, isLoading } = trpc.ai.getScoreDetails.useQuery({ scoreId });

  if (isLoading) {
    return (
      <Dialog open onOpenChange={onClose}>
        <DialogContent>
          <div className="text-center py-8">Loading score details...</div>
        </DialogContent>
      </Dialog>
    );
  }

  if (!score) {
    return null;
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>AI Score Details - {score.borrowerId}</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="overview" className="w-full">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="credit">Credit Score</TabsTrigger>
            <TabsTrigger value="documents">Documents</TabsTrigger>
            <TabsTrigger value="risk">Risk Assessment</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600">Overall Risk Rating</p>
                <p className="text-2xl font-bold">{score.riskRating}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Risk Score</p>
                <p className="text-2xl font-bold">{score.riskScore}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Approval Probability</p>
                <p className="text-2xl font-bold">{score.approvalProbability}%</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Generated</p>
                <p className="text-sm">{new Date(score.generatedAt).toLocaleDateString()}</p>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="credit" className="space-y-4">
            <div>
              <p className="text-sm text-gray-600">Credit Score</p>
              <p className="text-3xl font-bold">{score.creditScore}</p>
            </div>
            <div>
              <p className="text-sm font-medium mb-2">Risk Factors</p>
              <div className="space-y-2">
                {score.creditRiskFactors?.map((factor, idx) => (
                  <div key={idx} className="text-sm p-2 bg-gray-50 rounded">
                    <p className="font-medium">{factor.name}</p>
                    <p className="text-gray-600">{factor.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="documents" className="space-y-4">
            <div>
              <p className="text-sm font-medium mb-2">Analyzed Documents</p>
              <div className="space-y-2">
                {score.documents?.map((doc, idx) => (
                  <div key={idx} className="text-sm p-2 bg-gray-50 rounded flex justify-between items-center">
                    <div>
                      <p className="font-medium">{doc.type}</p>
                      <p className="text-gray-600">Confidence: {doc.confidence}%</p>
                    </div>
                    <Badge>{doc.status}</Badge>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="risk" className="space-y-4">
            <div>
              <p className="text-sm font-medium mb-2">Risk Factors</p>
              <div className="space-y-2">
                {score.riskFactors?.map((factor, idx) => (
                  <div key={idx} className="text-sm p-2 bg-gray-50 rounded">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-medium">{factor.name}</p>
                        <p className="text-gray-600">{factor.description}</p>
                      </div>
                      <Badge variant={factor.severity === 'high' ? 'destructive' : 'secondary'}>
                        {factor.severity}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium mb-2">Recommendations</p>
              <ul className="space-y-1">
                {score.recommendations?.map((rec, idx) => (
                  <li key={idx} className="text-sm flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 mt-0.5 text-green-600 flex-shrink-0" />
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
