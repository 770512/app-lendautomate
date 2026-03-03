import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import MobileModificationComparison, { MobileComparisonData } from '@/components/loan-modifications/MobileModificationComparison';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertCircle, ArrowLeft, Share2, Download } from 'lucide-react';

/**
 * Mobile Modification Comparison Page
 * 
 * Optimized for mobile devices with:
 * - Responsive layout (320px+)
 * - Touch-friendly navigation
 * - Collapsible sections
 * - Fixed action buttons
 * - Optimized typography and spacing
 */

export default function MobileModificationComparisonPage() {
  const [, navigate] = useLocation();
  const [selectedLoan, setSelectedLoan] = useState<string>('loan_001');
  const [comparisonData, setComparisonData] = useState<MobileComparisonData | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Mock loan data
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

  useEffect(() => {
    // Load initial comparison
    handleLoadComparison(selectedLoan);
  }, []);

  const handleLoadComparison = (loanId: string) => {
    setIsLoading(true);
    setSelectedLoan(loanId);

    // Simulate API call
    setTimeout(() => {
      const loan = mockLoans.find((l) => l.id === loanId);
      if (!loan) {
        setIsLoading(false);
        return;
      }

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
      setIsLoading(false);
    }, 500);
  };

  const handleAcceptModification = () => {
    console.log('Modification accepted:', selectedLoan);
    // In production, this would submit the modification
  };

  const handleDeclineModification = () => {
    console.log('Modification declined:', selectedLoan);
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: 'Loan Modification Comparison',
        text: 'Check out my loan modification comparison',
        url: window.location.href,
      });
    }
  };

  const handleDownload = () => {
    console.log('Downloading comparison report...');
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-4">
      {/* Mobile Header */}
      <div className="sticky top-0 z-20 bg-white border-b border-gray-200">
        <div className="flex items-center justify-between px-4 py-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 -ml-2 active:bg-gray-100 rounded-lg transition"
          >
            <ArrowLeft className="w-6 h-6 text-gray-700" />
          </button>
          <h1 className="text-lg font-bold text-gray-900">Modification</h1>
          <div className="w-10" /> {/* Spacer for centering */}
        </div>
      </div>

      {/* Loan Selection - Mobile Optimized */}
      {!comparisonData && (
        <div className="px-4 py-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Select a Loan</CardTitle>
              <CardDescription className="text-xs">Choose a loan to compare</CardDescription>
            </CardHeader>
            <CardContent>
              <Select value={selectedLoan} onValueChange={handleLoadComparison}>
                <SelectTrigger className="w-full text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {mockLoans.map((loan) => (
                    <SelectItem key={loan.id} value={loan.id}>
                      {loan.borrowerName} - ${loan.loanAmount.toLocaleString()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Comparison Display */}
      {comparisonData && (
        <>
          {/* Mobile Comparison Component */}
          <div className="mt-4 px-4">
            <MobileModificationComparison
              data={comparisonData}
              onAccept={handleAcceptModification}
              onDecline={handleDeclineModification}
            />
          </div>

          {/* Action Buttons - Below Fixed Buttons */}
          <div className="px-4 pt-24 pb-4 space-y-2">
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={handleShare}
                className="flex-1 gap-2 text-sm h-10"
              >
                <Share2 className="w-4 h-4" />
                Share
              </Button>
              <Button
                variant="outline"
                onClick={handleDownload}
                className="flex-1 gap-2 text-sm h-10"
              >
                <Download className="w-4 h-4" />
                Download
              </Button>
            </div>

            {/* Information Alert */}
            <Alert className="mt-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-xs">
                This comparison is based on current market rates. Actual terms may vary after underwriting.
              </AlertDescription>
            </Alert>

            {/* Additional Info */}
            <Card className="mt-4">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Important Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <div className="bg-blue-50 rounded p-2 border border-blue-200">
                  <p className="text-blue-900 font-medium mb-1">Refinancing Costs</p>
                  <p className="text-blue-800">
                    Typical costs include origination fees, appraisal, and title insurance. These are usually rolled into the new loan.
                  </p>
                </div>

                <div className="bg-green-50 rounded p-2 border border-green-200">
                  <p className="text-green-900 font-medium mb-1">Next Steps</p>
                  <p className="text-green-800">
                    Once accepted, our team will review your application and contact you within 2-3 business days.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="px-4 py-8 text-center">
          <div className="inline-block">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
          <p className="text-sm text-gray-600 mt-2">Loading comparison...</p>
        </div>
      )}
    </div>
  );
}
