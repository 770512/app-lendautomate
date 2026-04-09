import { useMutation, useQueryClient } from '@tanstack/react-query';
import { trpc } from '../lib/trpc';
import { db } from '../db/database';
import { syncEngine } from '../sync/syncEngine';
import { useNetworkStatus } from './useNetworkStatus';

export interface UpdateDealStatusInput {
  dealId: number;
  status: string;
  notes?: string;
}

export const useDealStatusUpdate = () => {
  const queryClient = useQueryClient();
  const { isOnline } = useNetworkStatus();

  const mutation = useMutation({
    mutationFn: async (input: UpdateDealStatusInput) => {
      if (isOnline) {
        // Online: Call backend API
        return await trpc.mobileDeals.updateStatus.mutate(input);
      } else {
        // Offline: Store in sync queue
        const syncItem = {
          id: `deal-status-${input.dealId}-${Date.now()}`,
          type: 'deal_status_update',
          dealId: input.dealId,
          status: input.status,
          notes: input.notes,
          timestamp: Date.now(),
          isLocalOnly: true,
          synced: false,
        };

        // Save to local database
        await db.addSyncQueueItem(syncItem);
        return { success: true, isLocalOnly: true };
      }
    },

    onMutate: async (input) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({
        queryKey: ['mobileDeals', 'list'],
      });

      // Snapshot the previous value
      const previousDeals = queryClient.getQueryData(['mobileDeals', 'list']);

      // Optimistically update the cache
      queryClient.setQueryData(['mobileDeals', 'list'], (old: any) => {
        if (!old) return old;
        return {
          ...old,
          deals: old.deals.map((deal: any) =>
            deal.id === input.dealId
              ? { ...deal, status: input.status, updatedAt: new Date() }
              : deal
          ),
        };
      });

      // Also update the individual deal detail if cached
      queryClient.setQueryData(['mobileDeals', 'detail', input.dealId], (old: any) => {
        if (!old) return old;
        return {
          ...old,
          status: input.status,
          updatedAt: new Date(),
        };
      });

      return { previousDeals };
    },

    onError: (err, input, context) => {
      // Rollback on error
      if (context?.previousDeals) {
        queryClient.setQueryData(['mobileDeals', 'list'], context.previousDeals);
      }
      console.error('Error updating deal status:', err);
    },

    onSuccess: async (data, input) => {
      // Invalidate queries to refetch
      await queryClient.invalidateQueries({
        queryKey: ['mobileDeals', 'list'],
      });

      await queryClient.invalidateQueries({
        queryKey: ['mobileDeals', 'detail', input.dealId],
      });

      // If offline, trigger sync when back online
      if (!isOnline) {
        console.log('Deal status update queued for sync');
      }
    },
  });

  return mutation;
};

/**
 * Hook to handle deal status update from Kanban view
 */
export const useKanbanDealStatusUpdate = () => {
  const mutation = useDealStatusUpdate();

  const updateDealStatus = async (dealId: number, newStatus: string) => {
    try {
      await mutation.mutateAsync({
        dealId,
        status: newStatus,
      });
    } catch (error) {
      console.error('Failed to update deal status:', error);
      throw error;
    }
  };

  return {
    updateDealStatus,
    isLoading: mutation.isPending,
    error: mutation.error,
  };
};
