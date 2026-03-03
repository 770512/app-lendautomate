import { useState } from 'react';
import { ChevronDown, ChevronUp, TrendingDown, DollarSign, Calendar, Percent } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

/**
 * Mobile-Optimized Modification Comparison Component
 * 
 * Features:
 * - Responsive design optimized for phones (320px+)
 * - Collapsible sections for easy navigation
 * - Touch-friendly buttons and controls
 * - Vertical stacking for mobile, side-by-side for desktop
 * - Simplified visual hierarchy for small screens
 */

export interface MobileComparisonData {
  originalLoan: {
    interestRate: number;
    monthlyPayment: number;
    maturityDate: Date;
    remainingBalance: number;
    remainingTerm: number;
    totalInterestRemaining: number;
  };
  modifiedLoan: {
    interestRate: number;
    monthlyPayment: number;
    maturityDate: Date;
    remainingBalance: number;
    remainingTerm: number;
    totalInterestRemaining: number;
  };
  modificationType: 'rate_change' | 'term_extension' | 'payment_modification' | 'refinance';
}

interface MobileModificationComparisonProps {
  data: MobileComparisonData;
  onAccept?: () => void;
  onDecline?: () => void;
}

export default function MobileModificationComparison({
  data,
  onAccept,
  onDecline,
}: MobileModificationComparisonProps) {
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    summary: true,
    payments: true,
    terms: false,
    savings: false,
    breakeven: false,
  });

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  // Calculate metrics
  const paymentChange = data.modifiedLoan.monthlyPayment - data.originalLoan.monthlyPayment;
  const paymentChangePercent = (paymentChange / data.originalLoan.monthlyPayment) * 100;
  const interestSavings = data.originalLoan.totalInterestRemaining - data.modifiedLoan.totalInterestRemaining;
  const interestSavingsPercent = (interestSavings / data.originalLoan.totalInterestRemaining) * 100;
  const rateChange = data.modifiedLoan.interestRate - data.originalLoan.interestRate;
  const termChange = data.modifiedLoan.remainingTerm - data.originalLoan.remainingTerm;
  const refinancingCosts = 7000; // Estimated
  const breakEvenMonths = Math.ceil(refinancingCosts / Math.abs(paymentChange));

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
  };

  // Summary metrics for quick view
  const SummaryMetric = ({ label, value, change, isPositive }: any) => (
    <div className="flex items-center justify-between py-2 px-3 bg-gray-50 rounded mb-2">
      <span className="text-xs text-gray-600 font-medium">{label}</span>
      <div className="text-right">
        <div className="text-sm font-bold text-gray-900">{value}</div>
        {change !== undefined && (
          <div className={`text-xs font-semibold ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
            {isPositive ? '✓' : ''} {change}
          </div>
        )}
      </div>
    </div>
  );

  // Collapsible section header
  const SectionHeader = ({ title, section, icon: Icon }: any) => (
    <button
      onClick={() => toggleSection(section)}
      className="w-full flex items-center justify-between py-3 px-4 bg-white border border-gray-200 rounded-lg mb-3 active:bg-gray-50 transition"
    >
      <div className="flex items-center gap-2">
        <Icon className="w-5 h-5 text-blue-600" />
        <span className="font-semibold text-gray-900 text-sm">{title}</span>
      </div>
      {expandedSections[section] ? (
        <ChevronUp className="w-5 h-5 text-gray-400" />
      ) : (
        <ChevronDown className="w-5 h-5 text-gray-400" />
      )}
    </button>
  );

  return (
    <div className="w-full max-w-full bg-white">
      {/* Mobile Header Summary */}
      <div className="sticky top-0 z-10 bg-gradient-to-b from-blue-50 to-white px-4 py-3 border-b border-gray-200">
        <h2 className="text-lg font-bold text-gray-900 mb-2">Loan Modification</h2>
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-white rounded border border-gray-200 p-2">
            <div className="text-xs text-gray-600 font-medium">Monthly Payment</div>
            <div className={`text-sm font-bold ${paymentChange < 0 ? 'text-green-600' : 'text-red-600'}`}>
              {paymentChange < 0 ? '↓' : '↑'} {Math.abs(paymentChangePercent).toFixed(1)}%
            </div>
          </div>
          <div className="bg-white rounded border border-gray-200 p-2">
            <div className="text-xs text-gray-600 font-medium">Total Savings</div>
            <div className="text-sm font-bold text-green-600">
              {formatCurrency(interestSavings)}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="px-4 py-4 pb-24">
        {/* Summary Section */}
        {expandedSections.summary && (
          <div className="mb-4">
            <SectionHeader title="Quick Summary" section="summary" icon={TrendingDown} />
            <div className="bg-blue-50 rounded-lg p-3 border border-blue-200 mb-3">
              <SummaryMetric
                label="Interest Rate"
                value={`${data.modifiedLoan.interestRate}%`}
                change={`${rateChange > 0 ? '+' : ''}${rateChange.toFixed(2)}%`}
                isPositive={rateChange < 0}
              />
              <SummaryMetric
                label="Monthly Payment"
                value={formatCurrency(data.modifiedLoan.monthlyPayment)}
                change={`${paymentChange > 0 ? '+' : ''}${formatCurrency(paymentChange)}`}
                isPositive={paymentChange < 0}
              />
              <SummaryMetric
                label="Interest Savings"
                value={formatCurrency(interestSavings)}
                change={`${interestSavingsPercent.toFixed(1)}% less`}
                isPositive={true}
              />
            </div>
          </div>
        )}

        {/* Payments Section */}
        {expandedSections.payments && (
          <div className="mb-4">
            <SectionHeader title="Payment Comparison" section="payments" icon={DollarSign} />
            <div className="space-y-2">
              {/* Original Payment */}
              <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                <div className="text-xs text-gray-600 font-semibold mb-1">Current Payment</div>
                <div className="text-2xl font-bold text-gray-900 mb-1">
                  {formatCurrency(data.originalLoan.monthlyPayment)}
                </div>
                <div className="text-xs text-gray-600">
                  {data.originalLoan.remainingTerm} months remaining
                </div>
              </div>

              {/* Arrow */}
              <div className="flex justify-center py-1">
                <div className="text-2xl text-blue-600">↓</div>
              </div>

              {/* Modified Payment */}
              <div className={`rounded-lg p-3 border-2 ${
                paymentChange < 0
                  ? 'bg-green-50 border-green-300'
                  : 'bg-orange-50 border-orange-300'
              }`}>
                <div className="text-xs font-semibold mb-1">
                  {paymentChange < 0 ? 'New Payment (Lower)' : 'New Payment (Higher)'}
                </div>
                <div className={`text-2xl font-bold mb-1 ${
                  paymentChange < 0 ? 'text-green-700' : 'text-orange-700'
                }`}>
                  {formatCurrency(data.modifiedLoan.monthlyPayment)}
                </div>
                <div className={`text-xs font-semibold ${
                  paymentChange < 0 ? 'text-green-700' : 'text-orange-700'
                }`}>
                  {paymentChange < 0 ? '✓' : ''} {paymentChange > 0 ? '+' : ''}{formatCurrency(paymentChange)} per month
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Terms Section */}
        {expandedSections.terms && (
          <div className="mb-4">
            <SectionHeader title="Loan Terms" section="terms" icon={Calendar} />
            <div className="space-y-2">
              <div className="bg-white rounded-lg p-3 border border-gray-200">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-xs text-gray-600 font-medium mb-1">Current Rate</div>
                    <div className="text-lg font-bold text-gray-900">
                      {data.originalLoan.interestRate}%
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-600 font-medium mb-1">New Rate</div>
                    <div className="text-lg font-bold text-blue-600">
                      {data.modifiedLoan.interestRate}%
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg p-3 border border-gray-200">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-xs text-gray-600 font-medium mb-1">Current Maturity</div>
                    <div className="text-sm font-bold text-gray-900">
                      {formatDate(data.originalLoan.maturityDate)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-600 font-medium mb-1">New Maturity</div>
                    <div className="text-sm font-bold text-blue-600">
                      {formatDate(data.modifiedLoan.maturityDate)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg p-3 border border-gray-200">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-xs text-gray-600 font-medium mb-1">Current Term</div>
                    <div className="text-sm font-bold text-gray-900">
                      {data.originalLoan.remainingTerm} months
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-600 font-medium mb-1">New Term</div>
                    <div className="text-sm font-bold text-blue-600">
                      {data.modifiedLoan.remainingTerm} months
                      {termChange !== 0 && (
                        <span className={termChange < 0 ? 'text-green-600' : 'text-orange-600'}>
                          {' '}({termChange > 0 ? '+' : ''}{termChange})
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Savings Section */}
        {expandedSections.savings && (
          <div className="mb-4">
            <SectionHeader title="Total Interest Savings" section="savings" icon={TrendingDown} />
            <div className="bg-green-50 rounded-lg p-4 border-2 border-green-300">
              <div className="text-center">
                <div className="text-xs text-green-700 font-semibold mb-1">Total Interest Savings</div>
                <div className="text-3xl font-bold text-green-700 mb-2">
                  {formatCurrency(interestSavings)}
                </div>
                <div className="text-sm text-green-700 font-semibold">
                  {interestSavingsPercent.toFixed(1)}% reduction in interest
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-green-300">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <div className="text-green-700 font-medium">Current Interest</div>
                    <div className="font-bold text-gray-900">
                      {formatCurrency(data.originalLoan.totalInterestRemaining)}
                    </div>
                  </div>
                  <div>
                    <div className="text-green-700 font-medium">New Interest</div>
                    <div className="font-bold text-gray-900">
                      {formatCurrency(data.modifiedLoan.totalInterestRemaining)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Break-Even Analysis */}
        {expandedSections.breakeven && paymentChange < 0 && (
          <div className="mb-4">
            <SectionHeader title="Break-Even Analysis" section="breakeven" icon={Percent} />
            <div className="bg-purple-50 rounded-lg p-4 border-2 border-purple-300">
              <div className="text-center">
                <div className="text-xs text-purple-700 font-semibold mb-1">Break-Even Point</div>
                <div className="text-3xl font-bold text-purple-700 mb-1">
                  {breakEvenMonths} months
                </div>
                <div className="text-sm text-purple-700">
                  (~{(breakEvenMonths / 12).toFixed(1)} years)
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-purple-300">
                <div className="text-xs text-purple-700 font-medium mb-2">
                  After {breakEvenMonths} months, you'll start saving money
                </div>
                <div className="space-y-1 text-xs text-purple-700">
                  <div>• Refinancing costs: {formatCurrency(refinancingCosts)}</div>
                  <div>• Monthly savings: {formatCurrency(Math.abs(paymentChange))}</div>
                  <div>• Total savings after 5 years: {formatCurrency(Math.abs(paymentChange) * 60 - refinancingCosts)}</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Fixed Bottom Action Buttons */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-4 py-3 flex gap-2 max-w-full">
        <button
          onClick={onDecline}
          className="flex-1 py-3 px-4 border border-gray-300 rounded-lg font-semibold text-gray-700 active:bg-gray-50 transition text-sm"
        >
          Decline
        </button>
        <button
          onClick={onAccept}
          className="flex-1 py-3 px-4 bg-blue-600 text-white rounded-lg font-semibold active:bg-blue-700 transition text-sm"
        >
          Accept
        </button>
      </div>
    </div>
  );
}
