import { useState } from 'react';
import { ChevronDown, ChevronUp, DollarSign, Percent, TrendingUp } from 'lucide-react';

/**
 * Mobile Loan Selector Component
 * 
 * Features:
 * - Collapsible loan cards for easy browsing
 * - Touch-friendly tap targets (min 44px)
 * - Quick loan details preview
 * - Selection state indication
 * - Optimized for small screens
 */

export interface LoanOption {
  id: string;
  borrowerName: string;
  loanAmount: number;
  currentRate: number;
  monthlyPayment: number;
  remainingTerm: number;
  status: 'active' | 'delinquent' | 'current';
}

interface MobileLoanSelectorProps {
  loans: LoanOption[];
  selectedLoanId?: string;
  onSelectLoan: (loanId: string) => void;
}

export default function MobileLoanSelector({
  loans,
  selectedLoanId,
  onSelectLoan,
}: MobileLoanSelectorProps) {
  const [expandedLoanId, setExpandedLoanId] = useState<string | null>(selectedLoanId || null);

  const toggleLoanExpand = (loanId: string) => {
    setExpandedLoanId(expandedLoanId === loanId ? null : loanId);
  };

  const handleSelectLoan = (loanId: string) => {
    setExpandedLoanId(loanId);
    onSelectLoan(loanId);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'current':
        return <span className="text-xs font-semibold text-green-700 bg-green-100 px-2 py-1 rounded">Current</span>;
      case 'delinquent':
        return <span className="text-xs font-semibold text-red-700 bg-red-100 px-2 py-1 rounded">Delinquent</span>;
      default:
        return <span className="text-xs font-semibold text-blue-700 bg-blue-100 px-2 py-1 rounded">Active</span>;
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  return (
    <div className="w-full space-y-2">
      {loans.map((loan) => {
        const isSelected = selectedLoanId === loan.id;
        const isExpanded = expandedLoanId === loan.id;

        return (
          <div
            key={loan.id}
            className={`rounded-lg border-2 transition ${
              isSelected
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 bg-white'
            }`}
          >
            {/* Loan Card Header - Always Visible */}
            <button
              onClick={() => handleSelectLoan(loan.id)}
              className="w-full flex items-center justify-between p-3 active:bg-gray-100 transition"
            >
              {/* Left Content */}
              <div className="flex-1 text-left">
                <div className="font-semibold text-gray-900 text-sm mb-1">
                  {loan.borrowerName}
                </div>
                <div className="flex items-center gap-2 mb-2">
                  {getStatusBadge(loan.status)}
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-gray-600">Amount:</span>
                    <div className="font-bold text-gray-900">{formatCurrency(loan.loanAmount)}</div>
                  </div>
                  <div>
                    <span className="text-gray-600">Rate:</span>
                    <div className="font-bold text-gray-900">{loan.currentRate}%</div>
                  </div>
                </div>
              </div>

              {/* Right Content - Selection Indicator */}
              <div className="flex flex-col items-center gap-2 ml-3">
                {isSelected && (
                  <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center">
                    <span className="text-white text-sm font-bold">✓</span>
                  </div>
                )}
                {isExpanded ? (
                  <ChevronUp className="w-5 h-5 text-gray-400" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-400" />
                )}
              </div>
            </button>

            {/* Expanded Details */}
            {isExpanded && (
              <div className="border-t border-gray-200 px-3 py-3 space-y-2 bg-gray-50">
                {/* Monthly Payment */}
                <div className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-blue-600" />
                    <span className="text-xs text-gray-600 font-medium">Monthly Payment</span>
                  </div>
                  <span className="font-bold text-gray-900 text-sm">
                    {formatCurrency(loan.monthlyPayment)}
                  </span>
                </div>

                {/* Remaining Term */}
                <div className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-green-600" />
                    <span className="text-xs text-gray-600 font-medium">Remaining Term</span>
                  </div>
                  <span className="font-bold text-gray-900 text-sm">
                    {loan.remainingTerm} months
                  </span>
                </div>

                {/* Interest Rate */}
                <div className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-2">
                    <Percent className="w-4 h-4 text-orange-600" />
                    <span className="text-xs text-gray-600 font-medium">Interest Rate</span>
                  </div>
                  <span className="font-bold text-gray-900 text-sm">
                    {loan.currentRate}%
                  </span>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => handleSelectLoan(loan.id)}
                    className="flex-1 py-2 px-3 bg-blue-600 text-white rounded font-semibold text-sm active:bg-blue-700 transition"
                  >
                    Compare
                  </button>
                  <button
                    onClick={() => toggleLoanExpand(loan.id)}
                    className="flex-1 py-2 px-3 border border-gray-300 text-gray-700 rounded font-semibold text-sm active:bg-gray-100 transition"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
