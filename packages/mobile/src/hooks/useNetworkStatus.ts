import { useEffect, useState, useCallback } from 'react';
import * as Network from 'expo-network';
import { getSyncEngine } from '../sync/syncEngine';

export interface NetworkStatus {
  isConnected: boolean;
  isInternetReachable: boolean;
  type: string;
  isExpensive: boolean;
}

/**
 * Hook to monitor network status and trigger sync
 */
export function useNetworkStatus(onConnectionRestored?: () => void) {
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>({
    isConnected: false,
    isInternetReachable: false,
    type: 'unknown',
    isExpensive: false,
  });
  const [wasOffline, setWasOffline] = useState(false);

  // Check network status
  const checkNetworkStatus = useCallback(async () => {
    try {
      const state = await Network.getNetworkStateAsync();
      const newStatus: NetworkStatus = {
        isConnected: state.isConnected || false,
        isInternetReachable: state.isInternetReachable || false,
        type: state.type || 'unknown',
        isExpensive: state.isExpensive || false,
      };

      setNetworkStatus(newStatus);

      // Handle connection restored
      if (wasOffline && newStatus.isConnected && newStatus.isInternetReachable) {
        console.log('Connection restored, triggering sync');
        setWasOffline(false);

        // Trigger sync
        const syncEngine = getSyncEngine();
        const pendingCount = await syncEngine.getPendingCount();
        if (pendingCount > 0) {
          console.log(`Found ${pendingCount} pending items, starting sync`);
          syncEngine.startSync();
        }

        if (onConnectionRestored) {
          onConnectionRestored();
        }
      } else if (!newStatus.isConnected && !wasOffline) {
        console.log('Connection lost');
        setWasOffline(true);
      }
    } catch (error) {
      console.error('Failed to check network status:', error);
    }
  }, [wasOffline, onConnectionRestored]);

  // Set up network listener
  useEffect(() => {
    // Check immediately
    checkNetworkStatus();

    // Set up listener for network changes
    const subscription = Network.addNetworkStateListener(async (state) => {
      console.log('Network state changed:', state);
      await checkNetworkStatus();
    });

    return () => {
      subscription.remove();
    };
  }, [checkNetworkStatus]);

  return networkStatus;
}

/**
 * Hook to manually trigger sync
 */
export function useSync() {
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState(0);
  const [syncError, setSyncError] = useState<string | null>(null);

  const startSync = useCallback(async () => {
    setIsSyncing(true);
    setSyncError(null);
    setSyncProgress(0);

    try {
      const syncEngine = getSyncEngine();
      const results = await syncEngine.startSync((progress) => {
        setSyncProgress(progress);
      });

      const failedCount = results.filter(r => !r.success).length;
      if (failedCount > 0) {
        setSyncError(`${failedCount} items failed to sync`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setSyncError(errorMessage);
      console.error('Sync error:', error);
    } finally {
      setIsSyncing(false);
    }
  }, []);

  const retryFailedItems = useCallback(async () => {
    setIsSyncing(true);
    setSyncError(null);
    setSyncProgress(0);

    try {
      const syncEngine = getSyncEngine();
      await syncEngine.retryFailedItems();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setSyncError(errorMessage);
      console.error('Retry error:', error);
    } finally {
      setIsSyncing(false);
    }
  }, []);

  const clearFailedItems = useCallback(async () => {
    try {
      const syncEngine = getSyncEngine();
      await syncEngine.clearFailedItems();
    } catch (error) {
      console.error('Clear error:', error);
    }
  }, []);

  return {
    isSyncing,
    syncProgress,
    syncError,
    startSync,
    retryFailedItems,
    clearFailedItems,
  };
}

/**
 * Hook to get sync status
 */
export function useSyncStatus() {
  const [syncStatus, setSyncStatus] = useState({
    lastSyncAt: null as number | null,
    isSyncing: false,
    pendingCount: 0,
    failedCount: 0,
  });

  const refreshStatus = useCallback(async () => {
    try {
      const syncEngine = getSyncEngine();
      const status = await syncEngine.getSyncStatus();
      setSyncStatus(status);
    } catch (error) {
      console.error('Failed to get sync status:', error);
    }
  }, []);

  useEffect(() => {
    refreshStatus();
    const interval = setInterval(refreshStatus, 5000); // Update every 5 seconds

    return () => clearInterval(interval);
  }, [refreshStatus]);

  return {
    ...syncStatus,
    refreshStatus,
  };
}
