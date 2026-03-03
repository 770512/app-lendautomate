import { useState, useMemo } from 'react';
import { Search, Download, Eye, Filter, AlertCircle, CheckCircle, Clock } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';

/**
 * Signature Verification Dashboard
 * 
 * Features:
 * - View all submitted signatures with audit trail
 * - Filter by date, status, borrower
 * - IP address and timestamp tracking
 * - Compliance reporting
 * - Fraud detection
 */

interface SignatureRecord {
  id: string;
  documentId: string;
  documentName: string;
  borrowerId: string;
  borrowerName: string;
  loanId: string;
  signatureDataUrl: string;
  timestamp: Date;
  ipAddress: string;
  userAgent: string;
  status: 'pending' | 'verified' | 'rejected' | 'disputed';
  verifiedBy?: string;
  verifiedAt?: Date;
  notes?: string;
  fraudScore: number;
}

export default function SignatureVerificationDashboard() {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SignatureRecord['status']>('all');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [selectedSignature, setSelectedSignature] = useState<SignatureRecord | null>(null);

  // Mock data
  const signatures: SignatureRecord[] = [
    {
      id: 'sig_001',
      documentId: 'doc_001',
      documentName: 'Loan Modification Agreement',
      borrowerId: 'borrower_001',
      borrowerName: 'John Smith',
      loanId: 'loan_001',
      signatureDataUrl: 'data:image/png;base64,...',
      timestamp: new Date('2026-03-03T10:30:00'),
      ipAddress: '192.168.1.100',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_6 like Mac OS X)',
      status: 'verified',
      verifiedBy: 'admin@lendautomate.com',
      verifiedAt: new Date('2026-03-03T10:45:00'),
      fraudScore: 0.05,
    },
    {
      id: 'sig_002',
      documentId: 'doc_002',
      documentName: 'Disclosure Statement',
      borrowerId: 'borrower_002',
      borrowerName: 'Jane Doe',
      loanId: 'loan_002',
      signatureDataUrl: 'data:image/png;base64,...',
      timestamp: new Date('2026-03-02T14:20:00'),
      ipAddress: '203.0.113.45',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      status: 'pending',
      fraudScore: 0.15,
    },
    {
      id: 'sig_003',
      documentId: 'doc_003',
      documentName: 'Terms and Conditions',
      borrowerId: 'borrower_003',
      borrowerName: 'Robert Johnson',
      loanId: 'loan_003',
      signatureDataUrl: 'data:image/png;base64,...',
      timestamp: new Date('2026-03-01T09:15:00'),
      ipAddress: '198.51.100.200',
      userAgent: 'Mozilla/5.0 (Android; Mobile)',
      status: 'verified',
      verifiedBy: 'compliance@lendautomate.com',
      verifiedAt: new Date('2026-03-01T09:30:00'),
      fraudScore: 0.02,
    },
    {
      id: 'sig_004',
      documentId: 'doc_004',
      documentName: 'Modification Agreement',
      borrowerId: 'borrower_001',
      borrowerName: 'John Smith',
      loanId: 'loan_001',
      signatureDataUrl: 'data:image/png;base64,...',
      timestamp: new Date('2026-02-28T16:45:00'),
      ipAddress: '192.168.1.101',
      userAgent: 'Mozilla/5.0 (iPad; CPU OS 14_6)',
      status: 'disputed',
      verifiedBy: 'admin@lendautomate.com',
      verifiedAt: new Date('2026-02-28T17:00:00'),
      notes: 'Signature appears inconsistent with previous submissions',
      fraudScore: 0.72,
    },
  ];

  // Filter signatures
  const filteredSignatures = useMemo(() => {
    return signatures.filter((sig) => {
      const matchesSearch =
        sig.borrowerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        sig.loanId.toLowerCase().includes(searchTerm.toLowerCase()) ||
        sig.documentName.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus = statusFilter === 'all' || sig.status === statusFilter;

      const matchesDate =
        (!dateRange.start || new Date(sig.timestamp) >= new Date(dateRange.start)) &&
        (!dateRange.end || new Date(sig.timestamp) <= new Date(dateRange.end));

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [searchTerm, statusFilter, dateRange]);

  const stats = {
    total: signatures.length,
    verified: signatures.filter((s) => s.status === 'verified').length,
    pending: signatures.filter((s) => s.status === 'pending').length,
    disputed: signatures.filter((s) => s.status === 'disputed').length,
    highRisk: signatures.filter((s) => s.fraudScore > 0.5).length,
  };

  const getStatusBadge = (status: SignatureRecord['status']) => {
    switch (status) {
      case 'verified':
        return (
          <span className="flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-100 px-2 py-1 rounded">
            <CheckCircle className="w-3 h-3" />
            Verified
          </span>
        );
      case 'pending':
        return (
          <span className="flex items-center gap-1 text-xs font-semibold text-orange-700 bg-orange-100 px-2 py-1 rounded">
            <Clock className="w-3 h-3" />
            Pending
          </span>
        );
      case 'disputed':
        return (
          <span className="flex items-center gap-1 text-xs font-semibold text-red-700 bg-red-100 px-2 py-1 rounded">
            <AlertCircle className="w-3 h-3" />
            Disputed
          </span>
        );
      default:
        return <span className="text-xs font-semibold text-gray-600">Unknown</span>;
    }
  };

  const getFraudRiskBadge = (score: number) => {
    if (score < 0.2) return <span className="text-xs font-semibold text-green-600">Low Risk</span>;
    if (score < 0.5) return <span className="text-xs font-semibold text-orange-600">Medium Risk</span>;
    return <span className="text-xs font-semibold text-red-600">High Risk</span>;
  };

  const exportToCSV = () => {
    const headers = [
      'Signature ID',
      'Borrower Name',
      'Loan ID',
      'Document Name',
      'Timestamp',
      'IP Address',
      'Status',
      'Fraud Score',
      'Verified By',
      'Verified At',
    ];

    const rows = filteredSignatures.map((sig) => [
      sig.id,
      sig.borrowerName,
      sig.loanId,
      sig.documentName,
      sig.timestamp.toISOString(),
      sig.ipAddress,
      sig.status,
      sig.fraudScore.toFixed(2),
      sig.verifiedBy || 'N/A',
      sig.verifiedAt?.toISOString() || 'N/A',
    ]);

    const csv = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `signature-audit-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Signature Verification</h1>
        <p className="text-gray-600 mt-1">
          Audit trail and compliance tracking for all submitted signatures
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-3xl font-bold text-gray-900">{stats.total}</div>
            <p className="text-xs text-gray-600 mt-1">Total Signatures</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-3xl font-bold text-green-600">{stats.verified}</div>
            <p className="text-xs text-gray-600 mt-1">Verified</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-3xl font-bold text-orange-600">{stats.pending}</div>
            <p className="text-xs text-gray-600 mt-1">Pending</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-3xl font-bold text-red-600">{stats.disputed}</div>
            <p className="text-xs text-gray-600 mt-1">Disputed</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-3xl font-bold text-red-700">{stats.highRisk}</div>
            <p className="text-xs text-gray-600 mt-1">High Risk</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-4 gap-4">
            {/* Search */}
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-2">Search</label>
              <div className="relative">
                <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <Input
                  placeholder="Borrower, Loan ID, Document..."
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
                <option value="verified">Verified</option>
                <option value="pending">Pending</option>
                <option value="disputed">Disputed</option>
              </select>
            </div>

            {/* Date Range Start */}
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-2">From Date</label>
              <input
                type="date"
                value={dateRange.start}
                onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>

            {/* Date Range End */}
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-2">To Date</label>
              <input
                type="date"
                value={dateRange.end}
                onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
          </div>

          {/* Export Button */}
          <div className="flex justify-end">
            <Button onClick={exportToCSV} variant="outline" className="gap-2">
              <Download className="w-4 h-4" />
              Export CSV
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Signatures Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Signatures ({filteredSignatures.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Borrower</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Document</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Timestamp</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">IP Address</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Status</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Fraud Risk</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredSignatures.map((sig) => (
                  <tr key={sig.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-gray-900">{sig.borrowerName}</div>
                      <div className="text-xs text-gray-600">{sig.loanId}</div>
                    </td>
                    <td className="py-3 px-4 text-gray-700">{sig.documentName}</td>
                    <td className="py-3 px-4 text-gray-700">
                      {sig.timestamp.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-gray-600">{sig.ipAddress}</td>
                    <td className="py-3 px-4">{getStatusBadge(sig.status)}</td>
                    <td className="py-3 px-4">{getFraudRiskBadge(sig.fraudScore)}</td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => setSelectedSignature(sig)}
                        className="text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1"
                      >
                        <Eye className="w-4 h-4" />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Signature Detail Modal */}
      {selectedSignature && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-2xl max-h-96 overflow-y-auto">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Signature Details</CardTitle>
                <button
                  onClick={() => setSelectedSignature(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ✕
                </button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Signature Preview */}
              <div>
                <h3 className="font-semibold text-gray-900 mb-2">Signature Preview</h3>
                <div className="border-2 border-gray-200 rounded-lg p-4 bg-gray-50">
                  <img
                    src={selectedSignature.signatureDataUrl}
                    alt="Signature"
                    className="max-h-40 mx-auto"
                  />
                </div>
              </div>

              {/* Audit Information */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-600 font-semibold">Submitted At</p>
                  <p className="text-sm text-gray-900">
                    {selectedSignature.timestamp.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-600 font-semibold">IP Address</p>
                  <p className="text-sm font-mono text-gray-900">{selectedSignature.ipAddress}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-600 font-semibold">Status</p>
                  <p className="text-sm text-gray-900">{getStatusBadge(selectedSignature.status)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-600 font-semibold">Fraud Score</p>
                  <p className="text-sm text-gray-900">{(selectedSignature.fraudScore * 100).toFixed(1)}%</p>
                </div>
              </div>

              {/* Verification Info */}
              {selectedSignature.verifiedBy && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="text-xs text-blue-700 font-semibold">Verified By</p>
                  <p className="text-sm text-blue-900">{selectedSignature.verifiedBy}</p>
                  <p className="text-xs text-blue-700 mt-1">
                    {selectedSignature.verifiedAt?.toLocaleString()}
                  </p>
                </div>
              )}

              {/* Notes */}
              {selectedSignature.notes && (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{selectedSignature.notes}</AlertDescription>
                </Alert>
              )}

              {/* User Agent */}
              <div>
                <p className="text-xs text-gray-600 font-semibold mb-1">Device Info</p>
                <p className="text-xs text-gray-700 break-words">{selectedSignature.userAgent}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
