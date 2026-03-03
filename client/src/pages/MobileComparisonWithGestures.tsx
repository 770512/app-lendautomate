import { useState, useRef } from 'react';
import MobileModificationComparison, { MobileComparisonData } from '@/components/loan-modifications/MobileModificationComparison';
import MobileLoanSelector, { LoanOption } from '@/components/loan-modifications/MobileLoanSelector';
import { useTouchGestures, useHapticFeedback, useDeviceOrientation } from '@/hooks/useTouchGestures';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, ArrowLeft } from 'lucide-react';

/**
 * Mobile Comparison Page with Touch Gestures
 * 
 * Features:
 * - Swipe navigation between loans
 * - Touch-friendly controls
 * - Haptic feedback
 * - Orientation detection
 * - Responsive layout
 */

export default function MobileComparisonWithGestures() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { triggerHaptic } = useHapticFeedback();
  const { orientation } = useDeviceOrientation();

  const [selectedLoanId, setSelectedLoanId] = useState<string>('loan_001');
  const [comparisonData, setComparisonData] = useState<MobileComparisonData | null>(null);
  const [currentLoanIndex, setCurrentLoanIndex] = useState(0);

  // Mock loan data
  const mockLoans: LoanOption[] = [
    {
      id: 'loan_001',
      borrowerName: 'John Smith',
      loanAmount: 350000,
      currentRate: 6.5,
      monthlyPayment: 2350,
      remainingTerm: 300,
      status: 'current',
    },
    {
      id: 'loan_002',
      borrowerName: 'Jane Doe',
      loanAmount: 425000,
      currentRate: 7.2,
      monthlyPayment: 2850,
      remainingTerm: 240,
      status: 'current',
    },
    {
      id: 'loan_003',
      borrowerName: 'Robert Johnson',
      loanAmount: 500000,
      currentRate: 6.8,
      monthlyPayment: 3200,
      remainingTerm: 280,
      status: 'current',
    },
  ];

  const handleSelectLoan = (loanId: string) => {
    setSelectedLoanId(loanId);
    const index = mockLoans.findIndex((l) => l.id === loanId);
    setCurrentLoanIndex(index);
    loadComparisonData(loanId);
    triggerHaptic('light');
  };

  const loadComparisonData = (loanId: string) => {
    const loan = mockLoans.find((l) => l.id === loanId);
    if (!loan) return;

    const originalMaturityDate = new Date();
    originalMaturityDate.setFullYear(originalMaturityDate.getFullYear() + 25);

    const modifiedMaturityDate = new Date();
    modifiedMaturityDate.setFullYear(modifiedMaturityDate.getFullYear() + 20);

    setComparisonData({
      originalLoan: {
        interestRate: loan.currentRate,
        monthlyPayment: loan.monthlyPayment,
        maturityDate: originalMaturityDate,
        remainingBalance: loan.loanAmount * 0.92,
        remainingTerm: loan.remainingTerm,
        totalInterestRemaining: 125000,
      },
      modifiedLoan: {
        interestRate: loan.currentRate - 0.75,
        monthlyPayment: loan.monthlyPayment - 205,
        maturityDate: modifiedMaturityDate,
        remainingBalance: loan.loanAmount * 0.92,
        remainingTerm: loan.remainingTerm - 60,
        totalInterestRemaining: 85000,
      },
      modificationType: 'refinance',
    });
  };

  // Gesture handlers
  const handleSwipeLeft = () => {
    // Move to next loan
    if (currentLoanIndex < mockLoans.length - 1) {
      const nextLoan = mockLoans[currentLoanIndex + 1];
      handleSelectLoan(nextLoan.id);
      triggerHaptic('medium');
    }
  };

  const handleSwipeRight = () => {
    // Move to previous loan
    if (currentLoanIndex > 0) {
      const prevLoan = mockLoans[currentLoanIndex - 1];
      handleSelectLoan(prevLoan.id);
      triggerHaptic('medium');
    }
  };

  const handleSwipeUp = () => {
    // Scroll down in comparison view
    triggerHaptic('light');
  };

  const handleSwipeDown = () => {
    // Scroll up in comparison view
    triggerHaptic('light');
  };

  const handleDoubleTap = () => {
    triggerHaptic('heavy');
    console.log('Double tapped - could trigger zoom or expand');
  };

  const { isTouching } = useTouchGestures(containerRef, {
    onSwipeLeft: handleSwipeLeft,
    onSwipeRight: handleSwipeRight,
    onSwipeUp: handleSwipeUp,
    onSwipeDown: handleSwipeDown,
    onDoubleTap: handleDoubleTap,
  });

  const handleAcceptModification = () => {
    triggerHaptic('heavy');
    console.log('Modification accepted');
  };

  const handleDeclineModification = () => {
    triggerHaptic('medium');
    console.log('Modification declined');
  };

  return (
    <div
      ref={containerRef}
      className={`min-h-screen bg-gray-50 ${isTouching ? 'cursor-grabbing' : 'cursor-grab'} ${
        orientation === 'landscape' ? 'landscape' : 'portrait'
      }`}
    >
      {/* Mobile Header */}
      <div className="sticky top-0 z-20 bg-white border-b border-gray-200">
        <div className="flex items-center justify-between px-4 py-3">
          <button className="p-2 -ml-2 active:bg-gray-100 rounded-lg transition">
            <ArrowLeft className="w-6 h-6 text-gray-700" />
          </button>
          <h1 className="text-lg font-bold text-gray-900">Loan Modifications</h1>
          <div className="w-10" />
        </div>

        {/* Loan Navigation Indicator */}
        <div className="px-4 pb-3 flex gap-1 justify-center">
          {mockLoans.map((_, index) => (
            <div
              key={index}
              className={`h-2 rounded-full transition ${
                index === currentLoanIndex ? 'w-6 bg-blue-600' : 'w-2 bg-gray-300'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Gesture Hint */}
      <div className="px-4 pt-3 pb-2">
        <Alert className="bg-blue-50 border-blue-200">
          <AlertCircle className="h-4 w-4 text-blue-600" />
          <AlertDescription className="text-xs text-blue-800">
            💡 Swipe left/right to navigate between loans • Double tap to zoom
          </AlertDescription>
        </Alert>
      </div>

      {/* Loan Selector */}
      <div className="px-4 py-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Your Loans</CardTitle>
            <CardDescription className="text-xs">
              {currentLoanIndex + 1} of {mockLoans.length}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MobileLoanSelector
              loans={mockLoans}
              selectedLoanId={selectedLoanId}
              onSelectLoan={handleSelectLoan}
            />
          </CardContent>
        </Card>
      </div>

      {/* Comparison Display */}
      {comparisonData && (
        <div className="px-4 py-3">
          <MobileModificationComparison
            data={comparisonData}
            onAccept={handleAcceptModification}
            onDecline={handleDeclineModification}
          />
        </div>
      )}

      {/* Gesture Feedback */}
      {isTouching && (
        <div className="fixed bottom-20 left-1/2 transform -translate-x-1/2 bg-gray-900 text-white px-4 py-2 rounded-full text-xs font-semibold pointer-events-none">
          Swiping...
        </div>
      )}

      {/* Orientation Change Notice */}
      {orientation === 'landscape' && (
        <div className="fixed top-20 left-0 right-0 bg-amber-50 border-b border-amber-200 px-4 py-2 text-center">
          <p className="text-xs text-amber-800 font-medium">
            Rotate your device for better viewing
          </p>
        </div>
      )}
    </div>
  );
}
