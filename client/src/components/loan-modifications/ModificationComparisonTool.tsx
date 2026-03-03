import { useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { TrendingDown, TrendingUp, DollarSign, Calendar, Percent, AlertCircle } from 'lucide-react';

/**
 * Modification Comparison Tool Component
 * 
 * Features:
 * - Side-by-side before/after loan term comparison
 * - Visual indicators for savings and changes
 * - Impact analysis (monthly payment, total interest, maturity date)
 * - Break-even analysis for refinancing
 * - Borrower-friendly summary
 */

export interface LoanComparisonData {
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

interface ModificationComparisonToolProps {
  data: LoanComparisonData;
  showBreakEvenAnalysis?: boolean;
}

export function ModificationComparisonTool({
  data,
  showBreakEvenAnalysis = true,
}: ModificationComparisonToolProps) {
  // Calculate key metrics
  const metrics = useMemo(() => {
    const monthlyPaymentChange = data.modifiedLoan.monthlyPayment - data.originalLoan.monthlyPayment;
    const monthlyPaymentChangePercent = (monthlyPaymentChange / data.originalLoan.monthlyPayment) * 100;
    
    const interestSavings = data.originalLoan.totalInterestRemaining - data.modifiedLoan.totalInterestRemaining;
    const interestSavingsPercent = (interestSavings / data.originalLoan.totalInterestRemaining) * 100;
    
    const rateChange = data.modifiedLoan.interestRate - data.originalLoan.interestRate;
    const rateChangePercent = ((data.modifiedLoan.interestRate - data.originalLoan.interestRate) / data.originalLoan.interestRate) * 100;
    
    const termChange = data.modifiedLoan.remainingTerm - data.originalLoan.remainingTerm;
    
    const totalMonthlyPaymentChange = Math.abs(monthlyPaymentChange) * data.modifiedLoan.remainingTerm;
    
    // Break-even analysis: months until refinancing costs are recovered
    const refinancingCosts = data.remainingBalance * 0.02; // Assume 2% refinancing cost
    const monthlyPaymentSavings = Math.max(0, data.originalLoan.monthlyPayment - data.modifiedLoan.monthlyPayment);
    const breakEvenMonths = monthlyPaymentSavings > 0 ? Math.ceil(refinancingCosts / monthlyPaymentSavings) : 0;

    return {
      monthlyPaymentChange,
      monthlyPaymentChangePercent,
      interestSavings,
      interestSavingsPercent,
      rateChange,
      rateChangePercent,
      termChange,
      totalMonthlyPaymentChange,
      breakEvenMonths,
      refinancingCosts,
      monthlyPaymentSavings,
    };
  }, [data]);

  const getImpactBadge = (value: number, label: string) => {
    if (value === 0) return <Badge variant="outline">{label}: No change</Badge>;
    if (value > 0) {
      return (
        <Badge className="bg-red-100 text-red-800">
          <TrendingUp className="w-3 h-3 mr-1" />
          {label}: +${Math.abs(value).toFixed(2)}
        </Badge>
      );
    }
    return (
      <Badge className="bg-green-100 text-green-800">
        <TrendingDown className="w-3 h-3 mr-1" />
        {label}: -${Math.abs(value).toFixed(2)}
      </Badge>
    );
  };

  const getMaturityDateChange = () => {
    const originalDate = new Date(data.originalLoan.maturityDate);
    const modifiedDate = new Date(data.modifiedLoan.maturityDate);
    const daysChange = Math.floor((modifiedDate.getTime() - originalDate.getTime()) / (1000 * 60 * 60 * 24));
    const yearsChange = (daysChange / 365).toFixed(1);
    
    if (daysChange === 0) return 'No change';
    if (daysChange > 0) return `Extended by ${yearsChange} years`;
    return `Shortened by ${Math.abs(parseFloat(yearsChange))} years`;
  };

  return (
    <div className="space-y-6">
      {/* Impact Summary */}
      <Card className="border-blue-200 bg-blue-50">
        <CardHeader>
          <CardTitle className="text-lg">Modification Impact Summary</CardTitle>
          <CardDescription>Key changes and financial impact of this modification</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Monthly Payment Impact */}
            <div className="bg-white rounded-lg p-4 border">
              <div className="flex items-center gap-2 mb-2">
                <DollarSign className="w-4 h-4 text-gray-600" />
                <span className="text-sm font-semibold text-gray-700">Monthly Payment</span>
              </div>
              <div className="text-2xl font-bold">
                ${data.modifiedLoan.monthlyPayment.toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </div>
              <div className="text-xs text-gray-600 mt-1">
                Was: ${data.originalLoan.monthlyPayment.toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </div>
              {getImpactBadge(metrics.monthlyPaymentChange, 'Change')}
            </div>

            {/* Interest Rate Impact */}
            <div className="bg-white rounded-lg p-4 border">
              <div className="flex items-center gap-2 mb-2">
                <Percent className="w-4 h-4 text-gray-600" />
                <span className="text-sm font-semibold text-gray-700">Interest Rate</span>
              </div>
              <div className="text-2xl font-bold">{data.modifiedLoan.interestRate.toFixed(2)}%</div>
              <div className="text-xs text-gray-600 mt-1">
                Was: {data.originalLoan.interestRate.toFixed(2)}%
              </div>
              <Badge
                className={
                  metrics.rateChange <= 0
                    ? 'bg-green-100 text-green-800 mt-2'
                    : 'bg-red-100 text-red-800 mt-2'
                }
              >
                {metrics.rateChange <= 0 ? '↓' : '↑'} {Math.abs(metrics.rateChange).toFixed(2)}%
              </Badge>
            </div>

            {/* Total Interest Savings */}
            <div className="bg-white rounded-lg p-4 border">
              <div className="flex items-center gap-2 mb-2">
                <TrendingDown className="w-4 h-4 text-green-600" />
                <span className="text-sm font-semibold text-gray-700">Interest Savings</span>
              </div>
              <div className="text-2xl font-bold text-green-600">
                ${metrics.interestSavings.toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </div>
              <div className="text-xs text-gray-600 mt-1">
                {metrics.interestSavingsPercent.toFixed(1)}% reduction
              </div>
            </div>

            {/* Maturity Date Change */}
            <div className="bg-white rounded-lg p-4 border">
              <div className="flex items-center gap-2 mb-2">
                <Calendar className="w-4 h-4 text-gray-600" />
                <span className="text-sm font-semibold text-gray-700">Maturity Date</span>
              </div>
              <div className="text-sm font-bold">
                {new Date(data.modifiedLoan.maturityDate).toLocaleDateString()}
              </div>
              <div className="text-xs text-gray-600 mt-1">
                {getMaturityDateChange()}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Side-by-Side Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Original Loan */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Current Loan Terms</CardTitle>
            <CardDescription>Your existing loan structure</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="border-b pb-3">
                <div className="text-xs text-gray-600 mb-1">Interest Rate</div>
                <div className="text-2xl font-bold">{data.originalLoan.interestRate.toFixed(2)}%</div>
              </div>

              <div className="border-b pb-3">
                <div className="text-xs text-gray-600 mb-1">Monthly Payment</div>
                <div className="text-2xl font-bold">
                  ${data.originalLoan.monthlyPayment.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </div>
              </div>

              <div className="border-b pb-3">
                <div className="text-xs text-gray-600 mb-1">Remaining Balance</div>
                <div className="text-xl font-bold">
                  ${data.originalLoan.remainingBalance.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </div>
              </div>

              <div className="border-b pb-3">
                <div className="text-xs text-gray-600 mb-1">Remaining Term</div>
                <div className="text-xl font-bold">{data.originalLoan.remainingTerm} months</div>
              </div>

              <div className="border-b pb-3">
                <div className="text-xs text-gray-600 mb-1">Maturity Date</div>
                <div className="text-lg font-bold">
                  {new Date(data.originalLoan.maturityDate).toLocaleDateString()}
                </div>
              </div>

              <div>
                <div className="text-xs text-gray-600 mb-1">Total Interest (Remaining)</div>
                <div className="text-xl font-bold text-orange-600">
                  ${data.originalLoan.totalInterestRemaining.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Modified Loan */}
        <Card className="border-green-200">
          <CardHeader>
            <CardTitle className="text-lg">Modified Loan Terms</CardTitle>
            <CardDescription>Your new loan structure after modification</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="border-b pb-3">
                <div className="text-xs text-gray-600 mb-1">Interest Rate</div>
                <div className="text-2xl font-bold text-green-600">
                  {data.modifiedLoan.interestRate.toFixed(2)}%
                </div>
                <div className="text-xs text-green-600 mt-1">
                  {metrics.rateChange <= 0 ? '↓' : '↑'} {Math.abs(metrics.rateChange).toFixed(2)}%
                </div>
              </div>

              <div className="border-b pb-3">
                <div className="text-xs text-gray-600 mb-1">Monthly Payment</div>
                <div className="text-2xl font-bold text-green-600">
                  ${data.modifiedLoan.monthlyPayment.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </div>
                <div className={`text-xs mt-1 ${metrics.monthlyPaymentChange < 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {metrics.monthlyPaymentChange < 0 ? '↓' : '↑'} ${Math.abs(metrics.monthlyPaymentChange).toFixed(2)}/month
                </div>
              </div>

              <div className="border-b pb-3">
                <div className="text-xs text-gray-600 mb-1">Remaining Balance</div>
                <div className="text-xl font-bold">
                  ${data.modifiedLoan.remainingBalance.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </div>
              </div>

              <div className="border-b pb-3">
                <div className="text-xs text-gray-600 mb-1">Remaining Term</div>
                <div className="text-xl font-bold">
                  {data.modifiedLoan.remainingTerm} months
                </div>
                <div className={`text-xs mt-1 ${metrics.termChange > 0 ? 'text-orange-600' : 'text-green-600'}`}>
                  {metrics.termChange > 0 ? '+' : ''}{metrics.termChange} months
                </div>
              </div>

              <div className="border-b pb-3">
                <div className="text-xs text-gray-600 mb-1">Maturity Date</div>
                <div className="text-lg font-bold text-green-600">
                  {new Date(data.modifiedLoan.maturityDate).toLocaleDateString()}
                </div>
              </div>

              <div>
                <div className="text-xs text-gray-600 mb-1">Total Interest (Remaining)</div>
                <div className="text-xl font-bold text-green-600">
                  ${data.modifiedLoan.totalInterestRemaining.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </div>
                <div className="text-xs text-green-600 mt-1">
                  Save ${metrics.interestSavings.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Break-Even Analysis */}
      {showBreakEvenAnalysis && data.modificationType === 'refinance' && (
        <Card>
          <CardHeader>
            <CardTitle>Break-Even Analysis</CardTitle>
            <CardDescription>How long until refinancing costs are recovered through savings</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                <div className="text-sm text-blue-900 mb-1">Estimated Refinancing Costs</div>
                <div className="text-2xl font-bold text-blue-600">
                  ${metrics.refinancingCosts.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </div>
                <div className="text-xs text-blue-800 mt-2">Based on 2% of loan amount</div>
              </div>

              <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                <div className="text-sm text-green-900 mb-1">Monthly Savings</div>
                <div className="text-2xl font-bold text-green-600">
                  ${metrics.monthlyPaymentSavings.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </div>
                <div className="text-xs text-green-800 mt-2">From lower monthly payment</div>
              </div>

              <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
                <div className="text-sm text-purple-900 mb-1">Break-Even Point</div>
                <div className="text-2xl font-bold text-purple-600">{metrics.breakEvenMonths} months</div>
                <div className="text-xs text-purple-800 mt-2">
                  {metrics.breakEvenMonths > 0
                    ? `About ${(metrics.breakEvenMonths / 12).toFixed(1)} years`
                    : 'Immediate savings'}
                </div>
              </div>
            </div>

            {metrics.breakEvenMonths > data.modifiedLoan.remainingTerm && (
              <Alert className="mt-4 border-orange-300 bg-orange-50">
                <AlertCircle className="h-4 w-4 text-orange-600" />
                <AlertDescription className="text-orange-800">
                  Break-even point ({metrics.breakEvenMonths} months) exceeds remaining loan term ({data.modifiedLoan.remainingTerm} months). You may not recover refinancing costs before loan maturity.
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      {/* Borrower Summary */}
      <Card className="border-green-200 bg-green-50">
        <CardHeader>
          <CardTitle className="text-green-900">What This Means for You</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3 text-green-900">
            {metrics.monthlyPaymentChange < 0 && (
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-green-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-sm font-bold">✓</span>
                </div>
                <div>
                  <p className="font-semibold">Lower Monthly Payment</p>
                  <p className="text-sm">
                    Your monthly payment will decrease by ${Math.abs(metrics.monthlyPaymentChange).toFixed(2)}, freeing up ${(Math.abs(metrics.monthlyPaymentChange) * 12).toFixed(0)}/year.
                  </p>
                </div>
              </div>
            )}

            {metrics.interestSavings > 0 && (
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-green-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-sm font-bold">✓</span>
                </div>
                <div>
                  <p className="font-semibold">Total Interest Savings</p>
                  <p className="text-sm">
                    You'll save ${metrics.interestSavings.toLocaleString('en-US', { maximumFractionDigits: 0 })} in total interest over the life of the loan.
                  </p>
                </div>
              </div>
            )}

            {metrics.termChange < 0 && (
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-green-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-sm font-bold">✓</span>
                </div>
                <div>
                  <p className="font-semibold">Shorter Loan Term</p>
                  <p className="text-sm">
                    You'll pay off your loan {Math.abs(metrics.termChange)} months earlier, becoming debt-free sooner.
                  </p>
                </div>
              </div>
            )}

            {metrics.monthlyPaymentChange > 0 && (
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-orange-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-sm font-bold">!</span>
                </div>
                <div>
                  <p className="font-semibold">Higher Monthly Payment</p>
                  <p className="text-sm">
                    Your monthly payment will increase by ${metrics.monthlyPaymentChange.toFixed(2)}.
                  </p>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
