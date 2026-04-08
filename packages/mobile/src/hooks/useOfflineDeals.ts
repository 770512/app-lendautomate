import { useEffect, useState, useCallback } from 'react';
import * as queries from '../db/queries';
import type { Deal } from '../db/database';
import { useNetworkStatus } from './useNetworkStatus';

export interface UseOfflineDealsOptions {
  status?: string;
  limit?: number;
  offset?: number;
}

/**
 * Hook to load deals from SQLite when offline or as fallback
 */
export function useOfflineDeals(options: UseOfflineDealsOptions = {}) {
  const { status, limit = 50, offset = 0 } = options;
  const [deals, setDeals] = useState<Deal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const networkStatus = useNetworkStatus();

  const loadDeals = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      let loadedDeals: Deal[];

      if (status) {
        loadedDeals = await queries.getDealsByStatus(status, limit, offset);
      } else {
        loadedDeals = await queries.getAllDeals(limit, offset);
      }

      setDeals(loadedDeals);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load deals';
      setError(errorMessage);
      console.error('Failed to load deals from SQLite:', err);
    } finally {
      setIsLoading(false);
    }
  }, [status, limit, offset]);

  useEffect(() => {
    loadDeals();
  }, [loadDeals]);

  const refreshDeals = useCallback(async () => {
    await loadDeals();
  }, [loadDeals]);

  return {
    deals,
    isLoading,
    error,
    isOffline: !networkStatus.isConnected,
    refreshDeals,
  };
}

/**
 * Hook to load a single deal from SQLite
 */
export function useOfflineDeal(dealId: number) {
  const [deal, setDeal] = useState<Deal | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadDeal = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const loadedDeal = await queries.getDealById(dealId);
        setDeal(loadedDeal);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load deal';
        setError(errorMessage);
        console.error('Failed to load deal from SQLite:', err);
      } finally {
        setIsLoading(false);
      }
    };

    loadDeal();
  }, [dealId]);

  return {
    deal,
    isLoading,
    error,
  };
}

/**
 * Hook to get local-only deals (created offline)
 */
export function useLocalOnlyDeals() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadLocalDeals = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const localDeals = await queries.getLocalOnlyDeals();
        setDeals(localDeals);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load local deals';
        setError(errorMessage);
        console.error('Failed to load local deals:', err);
      } finally {
        setIsLoading(false);
      }
    };

    loadLocalDeals();
  }, []);

  return {
    deals,
    isLoading,
    error,
  };
}

/**
 * Hook to get unsynced deals
 */
export function getUnsyncedDeals() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadUnsyncedDeals = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const unsyncedDeals = await queries.getUnsyncedDeals();
        setDeals(unsyncedDeals);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load unsynced deals';
        setError(errorMessage);
        console.error('Failed to load unsynced deals:', err);
      } finally {
        setIsLoading(false);
      }
    };

    loadUnsyncedDeals();
  }, []);

  return {
    deals,
    isLoading,
    error,
  };
}
