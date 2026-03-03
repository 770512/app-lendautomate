import { useState, useMemo } from 'react';
import { Search, Filter, CheckCircle, XCircle, Clock, TrendingUp, TrendingDown } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

/**
 * Underwriting Dashboard
 * 
 * Features:
 * - View loan applications with AI risk scores
 * - Review underwriting decisions
 * - Override decisions (admin only)
 * - Track approval rates and statistics
 */

interface Application {
  id: string;
  borrowerId: string;
  borrowerName: string;
  loanAmount: number;
  loanTerm: number;
  purpose: string;
  creditScore?: number;
  debtToIncomeRatio?: number;
  status: 'pending' | 'approved' | 'rejected' | 'manual_review';
  riskScore?: number;
  recommendation?: 'auto_approve' | 'auto_reject' | 'manual_review';
  submittedAt: Date;
  decidedAt?: Date;
}

export default function UnderwritingDashboard() {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Application['status']>('all');
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const [isReviewOpen, setIsReviewOpen] = useState(false);

  // Mock data
  const applications: Application[] = [
    {
      id: 'app_001',
      borrowerId: 'borrower_001',
      borrowerName: 'John Smith',
      loanAmount: 250000,
      loanTerm: 360,
      purpose: 'Home Purchase',
      creditScore: 750,
      debtToIncomeRatio: 0.28,
      status: 'approved',
      riskScore: 25,
      recommendation: 'auto_approve',
      submittedAt: new Date('2026-03-03T10:00:00'),
      decidedAt: new Date('2026-03-03T10:15:00'),
    },
    {
      id: 'app_002',
      borrowerId: 'borrower_002',
      borrowerName: 'Jane Doe',
      loanAmount: 350000,
      loanTerm: 300,
      purpose: 'Refinance',
      creditScore: 680,
      debtToIncomeRatio: 0.42,
      status: 'manual_review',
      riskScore: 55,
      recommendation: 'manual_review',
      submittedAt: new Date('2026-03-02T14:30:00'),
    },
    {
      id: 'app_003',
      borrowerId: 'borrower_003',
      borrowerName: 'Robert Johnson',
      loanAmount: 150000,
      loanTerm: 180,
      purpose: 'Debt Consolidation',
      creditScore: 620,
      debtToIncomeRatio: 0.55,
      status: 'rejected',
      riskScore: 82,
      recommendation: 'auto_reject',
      submittedAt: new Date('2026-03-01T09:00:00'),
      decidedAt: new Date('2026-03-01T09:20:00'),
    },
    {
      id: 'app_004',
      borrowerId: 'borrower_004',
      borrowerName: 'Sarah Williams',
      loanAmount: 400000,
      loanTerm: 360,
      purpose: 'Home Purchase',
      creditScore: 720,
      debtToIncomeRatio: 0.35,
      status: 'pending',
      riskScore: 38,
      recommendation: 'manual_review',
      submittedAt: new Date('2026-03-03T15:45:00'),
    },
  ];

  // Filter applications
  const filteredApplications = useMemo(() => {
    return applications.filter((app) => {
      const matchesSearch =
        app.borrowerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        app.id.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus = statusFilter === 'all' || app.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [searchTerm, statusFilter]);

  // Calculate statistics
  const stats = {
    total: applications.length,
    approved: applications.filter((a) => a.status === 'approved').length,
    rejected: applications.filter((a) => a.status === 'rejected').length,
    pending: applications.filter((a) => a.status === 'pending').length,
    manualReview: applications.filter((a) => a.status === 'manual_review').length,
    approvalRate: applications.length > 0
      ? ((applications.filter((a) => a.status === 'approved').length / applications.length) * 100).toFixed(1)
      : '0',
    avgRiskScore: applications.length > 0
      ? (applications.reduce((sum, a) => sum + (a.riskScore || 0), 0) / applications.length).toFixed(1)
      : '0',
  };

  const getStatusBadge = (status: Application['status']) => {
    switch (status) {
      case 'approved':
        return (
          <Badge className="bg-green-100 text-green-800 flex items-center gap-1">
            <CheckCircle className="w-3 h-3" />
            Approved
          </Badge>
        );
      case 'rejected':
        return (
          <Badge className="bg-red-100 text-red-800 flex items-center gap-1">
            <XCircle className="w-3 h-3" />
            Rejected
          </Badge>
        );
      case 'pending':
        return (
          <Badge className="bg-blue-100 text-blue-800 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            Pending
          </Badge>
        );
      case 'manual_review':
        return (
          <Badge className="bg-orange-100 text-orange-800">Manual Review</Badge>
        );
    }
  };

  const getRiskScoreBadge = (score?: number) => {
    if (!score) return null;
    if (score < 30) return <Badge className="bg-green-100 text-green-800">Low Risk</Badge>;
    if (score < 60) return <Badge className="bg-yellow-100 text-yellow-800">Medium Risk</Badge>;
    return <Badge className="bg-red-100 text-red-800">High Risk</Badge>;
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Underwriting Dashboard</h1>
        <p className="text-gray-600 mt-1">AI-powered loan application review and approval workflow</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-3xl font-bold text-gray-900">{stats.total}</div>
            <p className="text-xs text-gray-600 mt-1">Total Applications</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-3xl font-bold text-green-600">{stats.approved}</div>
            <p className="text-xs text-gray-600 mt-1">Approved ({stats.approvalRate}%)</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-3xl font-bold text-red-600">{stats.rejected}</div>
            <p className="text-xs text-gray-600 mt-1">Rejected</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-3xl font-bold text-orange-600">{stats.manualReview}</div>
            <p className="text-xs text-gray-600 mt-1">Manual Review</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            {/* Search */}
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-2">Search</label>
              <div className="relative">
                <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <Input
                  placeholder="Borrower name, Application ID..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            {/* Status Filter */}
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-2">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="manual_review">Manual Review</option>
              </select>
            </div>

            {/* Risk Score Filter */}
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-2">Risk Level</label>
              <select className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                <option>All Risk Levels</option>
                <option>Low Risk (0-30)</option>
                <option>Medium Risk (30-60)</option>
                <option>High Risk (60-100)</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Applications Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Applications ({filteredApplications.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Borrower</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Loan Amount</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Credit Score</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Risk Score</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Status</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Submitted</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredApplications.map((app) => (
                  <tr key={app.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-gray-900">{app.borrowerName}</div>
                      <div className="text-xs text-gray-600">{app.id}</div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-gray-900">
                      ${app.loanAmount.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-gray-700">{app.creditScore || 'N/A'}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900">{app.riskScore}</span>
                        {getRiskScoreBadge(app.riskScore)}
                      </div>
                    </td>
                    <td className="py-3 px-4">{getStatusBadge(app.status)}</td>
                    <td className="py-3 px-4 text-gray-700 text-xs">
                      {app.submittedAt.toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => {
                          setSelectedApp(app);
                          setIsReviewOpen(true);
                        }}
                        className="text-blue-600 hover:text-blue-800 font-semibold"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Application Review Modal */}
      {isReviewOpen && selectedApp && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-2xl max-h-96 overflow-y-auto">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Application Review</CardTitle>
                <button
                  onClick={() => setIsReviewOpen(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ✕
                </button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Borrower Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-600 font-semibold">Borrower Name</p>
                  <p className="text-sm text-gray-900">{selectedApp.borrowerName}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-600 font-semibold">Application ID</p>
                  <p className="text-sm text-gray-900">{selectedApp.id}</p>
                </div>
              </div>

              {/* Loan Details */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-600 font-semibold">Loan Amount</p>
                  <p className="text-sm font-semibold text-gray-900">
                    ${selectedApp.loanAmount.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-600 font-semibold">Loan Term</p>
                  <p className="text-sm text-gray-900">{selectedApp.loanTerm} months</p>
                </div>
              </div>

              {/* Financial Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-600 font-semibold">Credit Score</p>
                  <p className="text-sm text-gray-900">{selectedApp.creditScore || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-600 font-semibold">Debt-to-Income</p>
                  <p className="text-sm text-gray-900">
                    {selectedApp.debtToIncomeRatio ? `${(selectedApp.debtToIncomeRatio * 100).toFixed(1)}%` : 'N/A'}
                  </p>
                </div>
              </div>

              {/* Risk Assessment */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-xs text-blue-700 font-semibold mb-2">AI Risk Assessment</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-xs text-blue-600">Risk Score</p>
                    <p className="text-lg font-bold text-blue-900">{selectedApp.riskScore}/100</p>
                  </div>
                  <div>
                    <p className="text-xs text-blue-600">Recommendation</p>
                    <p className="text-sm font-semibold text-blue-900">{selectedApp.recommendation}</p>
                  </div>
                </div>
              </div>

              {/* Current Status */}
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-600 font-semibold">Current Status</p>
                  <p className="text-sm mt-1">{getStatusBadge(selectedApp.status)}</p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2 pt-4">
                <Button className="flex-1 bg-green-600 hover:bg-green-700">Approve</Button>
                <Button className="flex-1 bg-red-600 hover:bg-red-700">Reject</Button>
                <Button className="flex-1 bg-orange-600 hover:bg-orange-700">Manual Review</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
