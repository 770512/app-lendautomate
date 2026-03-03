import { useEffect, useState } from 'react';
import { trpc } from '@/lib/trpc';

export interface PendingCounts {
  modifications: number;
  refinancing: number;
  restructuring: number;
  workflow: number;
}

/**
 * Hook to fetch pending modification counts for sidebar badges
 * Updates every 30 seconds to show real-time pending approvals
 */
export function usePendingModificationCounts() {
  const [counts, setCounts] = useState<PendingCounts>({
    modifications: 0,
    refinancing: 0,
    restructuring: 0,
    workflow: 0,
  });

  // Fetch modification stats
  const { data: modStats, isLoading: modLoading } = trpc.loanModifications.getModificationStats.useQuery(
    undefined,
    { refetchInterval: 30000 } // Refetch every 30 seconds
  );

  // Update counts when data changes
  useEffect(() => {
    if (modStats) {
      setCounts({
        modifications: modStats.pendingCount || 0,
        refinancing: modStats.pendingRefinancingCount || 0,
        restructuring: modStats.pendingRestructuringCount || 0,
        workflow: modStats.pendingApprovalCount || 0,
      });
    }
  }, [modStats]);

  return {
    counts,
    isLoading: modLoading,
    total: counts.modifications + counts.refinancing + counts.restructuring + counts.workflow,
  };
}
