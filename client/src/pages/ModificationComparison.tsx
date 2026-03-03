import { useState } from 'react';
import { ModificationComparisonTool, LoanComparisonData } from '@/components/loan-modifications/ModificationComparisonTool';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowRight, Download, Share2, AlertCircle } from 'lucide-react';

/**
 * Modification Comparison Page
 * 
 * Displays side-by-side before/after loan term comparison
 * with impact analysis and break-even calculations
 */

export default function ModificationComparison() {
  const [selectedLoan, setSelectedLoan] = useState<string>('');
  const [comparisonData, setComparisonData] = useState<LoanComparisonData | null>(null);

  // Mock loan data for demonstration
  const mockLoans = [
    {
      id: 'loan_001',
      borrowerName: 'John Smith',
      loanAmount: 350000,
      currentRate: 6.5,
    },
    {
      id: 'loan_002',
      borrowerName: 'Jane Doe',
      loanAmount: 425000,
      currentRate: 7.2,
    },
    {
      id: 'loan_003',
      borrowerName: 'Robert Johnson',
      loanAmount: 500000,
      currentRate: 6.8,
    },
  ];

  const handleLoadComparison = (loanId: string) => {
    setSelectedLoan(loanId);
    const loan = mockLoans.find((l) => l.id === loanId);
    if (!loan) return;

    // Generate mock comparison data
    const originalMaturityDate = new Date();
    originalMaturityDate.setFullYear(originalMaturityDate.getFullYear() + 25);

    const modifiedMaturityDate = new Date();
    modifiedMaturityDate.setFullYear(modifiedMaturityDate.getFullYear() + 20);

    setComparisonData({
      originalLoan: {
        interestRate: loan.currentRate,
        monthlyPayment: 2350,
        maturityDate: originalMaturityDate,
        remainingBalance: loan.loanAmount * 0.92,
        remainingTerm: 300,
        totalInterestRemaining: 125000,
      },
      modifiedLoan: {
        interestRate: 5.75,
        monthlyPayment: 2145,
        maturityDate: modifiedMaturityDate,
        remainingBalance: loan.loanAmount * 0.92,
        remainingTerm: 240,
        totalInterestRemaining: 85000,
      },
      modificationType: 'refinance',
    });
  };

  const handleDownloadComparison = () => {
    if (!comparisonData) return;
    // In production, this would generate a PDF report
    console.log('Downloading comparison report...');
  };

  const handleShareComparison = () => {
    if (!comparisonData) return;
    // In production, this would share via email or link
    console.log('Sharing comparison...');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Loan Modification Comparison</h1>
        <p className="text-gray-600 mt-1">
          Compare your current loan terms with proposed modifications to understand the impact
        </p>
      </div>

      {/* Loan Selection */}
      <Card>
        <CardHeader>
          <CardTitle>Select a Loan</CardTitle>
          <CardDescription>Choose a loan to view modification comparison</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {mockLoans.map((loan) => (
              <div
                key={loan.id}
                className={`border rounded-lg p-4 cursor-pointer transition ${
                  selectedLoan === loan.id
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
                onClick={() => handleLoadComparison(loan.id)}
              >
                <div className="font-semibold text-gray-900">{loan.borrowerName}</div>
                <div className="text-sm text-gray-600 mt-1">
                  Loan Amount: ${loan.loanAmount.toLocaleString()}
                </div>
                <div className="text-sm text-gray-600">
                  Current Rate: {loan.currentRate}%
                </div>
                {selectedLoan === loan.id && (
                  <div className="mt-3 text-sm font-semibold text-blue-600">✓ Selected</div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Comparison Display */}
      {comparisonData ? (
        <>
          {/* Action Buttons */}
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={handleDownloadComparison} className="gap-2">
              <Download className="w-4 h-4" />
              Download Report
            </Button>
            <Button variant="outline" onClick={handleShareComparison} className="gap-2">
              <Share2 className="w-4 h-4" />
              Share
            </Button>
            <Button className="gap-2">
              <ArrowRight className="w-4 h-4" />
              Accept Modification
            </Button>
          </div>

          {/* Comparison Tool */}
          <ModificationComparisonTool data={comparisonData} showBreakEvenAnalysis={true} />

          {/* Additional Information */}
          <Card>
            <CardHeader>
              <CardTitle>Important Considerations</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    This comparison is based on current market rates and your loan profile. Actual terms may vary based on final underwriting.
                  </AlertDescription>
                </Alert>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                    <h4 className="font-semibold text-blue-900 mb-2">Refinancing Costs</h4>
                    <p className="text-sm text-blue-800">
                      Typical refinancing costs include origination fees (0.5-1%), appraisal ($400-600), and title insurance. These are typically rolled into the new loan amount.
                    </p>
                  </div>

                  <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                    <h4 className="font-semibold text-green-900 mb-2">Next Steps</h4>
                    <p className="text-sm text-green-800">
                      Once you accept this modification, our team will review your application and contact you within 2-3 business days with next steps.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      ) : (
        <Card className="text-center py-12">
          <CardContent>
            <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">Select a loan above to view modification comparison</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
