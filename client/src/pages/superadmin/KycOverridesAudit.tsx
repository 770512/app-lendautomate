import { useState } from 'react';
import { SuperAdminLayout } from '@/components/SuperAdminLayout';
import { trpc } from '@/lib/trpc';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { ShieldAlert, Search, ChevronLeft, ChevronRight, Download, X } from 'lucide-react';

const PAGE_SIZE = 25;

export default function KycOverridesAudit() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const applySearch = () => { setSearch(searchInput.trim()); setPage(1); };
  const clearFilters = () => { setSearch(''); setSearchInput(''); setStartDate(''); setEndDate(''); setPage(1); };
  const hasFilters = search || startDate || endDate;

  const { data, isLoading } = trpc.kyc.getKycOverrides.useQuery(
    { page, limit: PAGE_SIZE, search: search || undefined, startDate: startDate || undefined, endDate: endDate || undefined },
    { placeholderData: 'keepPrevious' as any } as any
  );

  const overrides = (data as any)?.overrides ?? [];
  const total = (data as any)?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const exportCsv = () => {
    const header = ['Deal ID', 'Loan #', 'Borrower', 'Admin', 'Admin Email', 'Justification', 'New Stage', 'Overridden At'];
    const rows = overrides.map((o: any) => [
      o.dealId,
      `"${(o.loanNumber ?? '').replace(/"/g, '""')}"`,
      `"${(o.borrowerName ?? '').replace(/"/g, '""')}"`,
      `"${(o.adminName ?? '').replace(/"/g, '""')}"`,
      o.adminEmail ?? '',
      `"${(o.justification ?? '').replace(/"/g, '""')}"`,
      o.newStage ?? '',
      o.createdAt ? new Date(o.createdAt).toLocaleString() : '',
    ]);
    const csv = [header, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kyc-overrides-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <SuperAdminLayout>
      <div className="p-6 max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <ShieldAlert className="w-6 h-6 text-amber-400" />
              KYC Gate Overrides
            </h1>
            <p className="text-slate-400 text-sm mt-0.5">
              Audit log of all deals where the KYC completion gate was bypassed by an admin.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="border-slate-700 text-slate-300 hover:bg-slate-800"
            onClick={exportCsv}
            disabled={overrides.length === 0}
          >
            <Download className="w-4 h-4 mr-1.5" /> Export CSV
          </Button>
        </div>

        {/* Filters */}
        <Card className="bg-slate-900 border-slate-800 mb-4">
          <CardContent className="pt-4 pb-3">
            <div className="flex flex-wrap gap-3 items-end">
              <div className="flex-1 min-w-48">
                <label className="text-xs text-slate-400 mb-1 block">Search deal / borrower / admin</label>
                <div className="flex gap-2">
                  <Input
                    value={searchInput}
                    onChange={e => setSearchInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && applySearch()}
                    placeholder="Loan #, borrower name, admin email..."
                    className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 h-8 text-sm"
                  />
                  <Button size="sm" variant="secondary" onClick={applySearch} className="h-8">
                    <Search className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">From</label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={e => { setStartDate(e.target.value); setPage(1); }}
                  className="bg-slate-800 border-slate-700 text-slate-100 h-8 text-sm w-36"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">To</label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={e => { setEndDate(e.target.value); setPage(1); }}
                  className="bg-slate-800 border-slate-700 text-slate-100 h-8 text-sm w-36"
                />
              </div>
              {hasFilters && (
                <Button size="sm" variant="ghost" onClick={clearFilters} className="h-8 text-slate-400 hover:text-slate-200">
                  <X className="w-3.5 h-3.5 mr-1" /> Clear
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Table */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="text-sm text-slate-300 font-medium">
              {isLoading ? 'Loading...' : `${total} override${total !== 1 ? 's' : ''} found`}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-10 bg-slate-800 rounded animate-pulse" />
                ))}
              </div>
            ) : overrides.length === 0 ? (
              <div className="text-center py-12 text-slate-500">
                <ShieldAlert className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">No KYC gate overrides found</p>
                {hasFilters && <p className="text-xs mt-1">Try clearing your filters</p>}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="border-slate-800 hover:bg-transparent">
                    <TableHead className="text-slate-400 text-xs">Deal</TableHead>
                    <TableHead className="text-slate-400 text-xs">Borrower</TableHead>
                    <TableHead className="text-slate-400 text-xs">Admin</TableHead>
                    <TableHead className="text-slate-400 text-xs">New Stage</TableHead>
                    <TableHead className="text-slate-400 text-xs">Justification</TableHead>
                    <TableHead className="text-slate-400 text-xs">Overridden At</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overrides.map((o: any, i: number) => (
                    <TableRow key={i} className="border-slate-800 hover:bg-slate-800/50">
                      <TableCell className="text-slate-200 text-xs font-mono">
                        {o.loanNumber ?? `#${o.dealId}`}
                      </TableCell>
                      <TableCell className="text-slate-300 text-xs">{o.borrowerName ?? '—'}</TableCell>
                      <TableCell className="text-slate-300 text-xs">
                        <div>{o.adminName ?? '—'}</div>
                        <div className="text-slate-500 text-[10px]">{o.adminEmail}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px] border-amber-600/50 text-amber-400 capitalize">
                          {(o.newStage ?? '').replace(/_/g, ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-slate-400 text-xs max-w-xs truncate" title={o.justification}>
                        {o.justification ?? '—'}
                      </TableCell>
                      <TableCell className="text-slate-500 text-xs whitespace-nowrap">
                        {o.createdAt ? new Date(o.createdAt).toLocaleString() : '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-800">
                <p className="text-xs text-slate-500">
                  Showing {((page - 1) * PAGE_SIZE) + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 border-slate-700 text-slate-300 hover:bg-slate-800"
                    disabled={page === 1}
                    onClick={() => setPage(p => p - 1)}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 border-slate-700 text-slate-300 hover:bg-slate-800"
                    disabled={page === totalPages}
                    onClick={() => setPage(p => p + 1)}
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </SuperAdminLayout>
  );
}
