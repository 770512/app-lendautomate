/**
 * useDealContext Hook
 * Provides deal data and copilot context to components
 */

import { useMemo } from 'react';
import { trpc } from '@/lib/trpc';

export interface DealContextData {
  dealId: number;
  loanNumber: string;
  borrowerName: string;
  borrowerEmail?: string;
  loanAmount: number;
  loanRate: number;
  loanTerm: number;
  propertyAddress?: string;
  propertyValue?: number;
  dealStage: string;
  dealStatus: string;
  creditScore?: number;
  riskScore?: number;
  conditions?: Array<{
    title: string;
    description: string;
    status: string;
  }>;
  documents?: Array<{
    name: string;
    type: string;
    status: string;
  }>;
  underwritingNotes?: string;
}

/**
 * Hook to get deal context for copilot
 */
export function useDealContext(dealId: number) {
  const { data: dealData, isLoading, error } = trpc.deals.get.useQuery(
    { id: dealId },
    { enabled: dealId > 0 }
  );

  const dealContext = useMemo<DealContextData | null>(() => {
    if (!dealData) return null;

    return {
      dealId: dealData.id,
      loanNumber: dealData.loanNumber || `LN-${dealData.id}`,
      borrowerName: dealData.borrowerName || 'Borrower',
      borrowerEmail: dealData.borrowerEmail,
      loanAmount: dealData.loanAmount || 0,
      loanRate: dealData.loanRate || 0,
      loanTerm: dealData.loanTerm || 0,
      propertyAddress: dealData.propertyAddress,
      propertyValue: dealData.propertyValue,
      dealStage: dealData.stage || 'application',
      dealStatus: dealData.status || 'active',
      creditScore: dealData.creditScore,
      riskScore: dealData.riskScore,
      underwritingNotes: dealData.underwritingNotes,
      conditions: dealData.conditions?.map(c => ({
        title: c.title,
        description: c.description || '',
        status: c.status,
      })),
      documents: dealData.documents?.map(d => ({
        name: d.name,
        type: d.documentType || 'document',
        status: d.status,
      })),
    };
  }, [dealData]);

  return {
    dealContext,
    isLoading,
    error,
    dealData,
  };
}

/**
 * Hook to get loan context for copilot
 */
export function useLoanContext(loanId: number) {
  const { data: loanData, isLoading, error } = trpc.servicing.getLoan.useQuery(
    { id: loanId },
    { enabled: loanId > 0 }
  );

  const loanContext = useMemo(() => {
    if (!loanData) return null;

    return {
      loanId: loanData.id,
      loanNumber: loanData.loanNumber,
      borrowerName: loanData.borrowerName || 'Borrower',
      loanAmount: loanData.principal || 0,
      loanRate: loanData.rate || 0,
      loanTerm: loanData.term || 0,
      loanStatus: loanData.status,
      maturityDate: loanData.maturityDate,
      fundedDate: loanData.fundedDate,
      currentBalance: loanData.currentBalance,
      nextPaymentDue: loanData.nextPaymentDue,
      nextPaymentAmount: loanData.nextPaymentAmount,
      daysDelinquent: loanData.daysDelinquent,
    };
  }, [loanData]);

  return {
    loanContext,
    isLoading,
    error,
    loanData,
  };
}
