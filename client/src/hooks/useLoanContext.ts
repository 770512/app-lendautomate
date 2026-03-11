import { useQuery } from '@tanstack/react-query';
import { trpc } from '@/lib/trpc';

export interface LoanContextData {
  loanId: number;
  loanNumber: string;
  borrowerName: string;
  borrowerEmail: string;
  currentDpd: number;
  totalOwed: number;
  paymentHistory: string;
  currentStage: string;
  recoveryStrategy?: string;
}

export function useLoanContext(loanId: number) {
  const { data: loanData, isLoading, error } = trpc.loans.getById.useQuery(
    { loanId },
    { enabled: loanId > 0 }
  );

  const loanContext: LoanContextData | null = loanData ? {
    loanId: loanData.id,
    loanNumber: loanData.loanNumber || `LOAN-${loanData.id}`,
    borrowerName: loanData.borrowerName || 'Unknown',
    borrowerEmail: loanData.borrowerEmail || '',
    currentDpd: loanData.currentDpd || 0,
    totalOwed: loanData.totalOwed || 0,
    paymentHistory: loanData.paymentHistory || 'No payment history',
    currentStage: loanData.currentStage || 'Collections',
    recoveryStrategy: loanData.recoveryStrategy,
  } : null;

  return {
    loanContext,
    isLoading,
    error,
  };
}
