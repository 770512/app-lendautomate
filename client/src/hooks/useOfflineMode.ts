import { useEffect, useState, useCallback } from 'react';

/**
 * Custom hook for managing offline mode and local storage caching
 * 
 * Features:
 * - Detects online/offline status
 * - Caches comparisons and recommendations
 * - Syncs data when connection restored
 * - Manages IndexedDB for large datasets
 */

export interface CachedComparison {
  id: string;
  loanId: string;
  data: any;
  timestamp: number;
  synced: boolean;
}

export interface CachedRecommendation {
  id: string;
  loanId: string;
  data: any;
  timestamp: number;
  synced: boolean;
}

export function useOfflineMode() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Monitor online/offline status
  useEffect(() => {
    const handleOnline = () => {
      console.log('[Offline Mode] Connection restored');
      setIsOnline(true);
      setSyncError(null);
      // Trigger sync
      syncOfflineData();
    };

    const handleOffline = () => {
      console.log('[Offline Mode] Connection lost');
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Register service worker
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/service-worker.js')
        .then((registration) => {
          console.log('[Service Worker] Registered:', registration);
        })
        .catch((error) => {
          console.error('[Service Worker] Registration failed:', error);
        });
    }
  }, []);

  // Cache comparison data
  const cacheComparison = useCallback(async (loanId: string, data: any) => {
    try {
      const comparison: CachedComparison = {
        id: `comp_${loanId}_${Date.now()}`,
        loanId,
        data,
        timestamp: Date.now(),
        synced: false,
      };

      // Store in localStorage for quick access
      const cached = JSON.parse(localStorage.getItem('cachedComparisons') || '[]');
      cached.push(comparison);
      localStorage.setItem('cachedComparisons', JSON.stringify(cached));

      // Also store in IndexedDB for larger datasets
      const db = await openIndexedDB();
      const transaction = db.transaction('cachedComparisons', 'readwrite');
      transaction.objectStore('cachedComparisons').add(comparison);

      console.log('[Offline Mode] Cached comparison:', comparison.id);
      return comparison.id;
    } catch (error) {
      console.error('[Offline Mode] Cache comparison error:', error);
      throw error;
    }
  }, []);

  // Retrieve cached comparison
  const getCachedComparison = useCallback(async (loanId: string) => {
    try {
      const cached = JSON.parse(localStorage.getItem('cachedComparisons') || '[]');
      return cached.filter((c: CachedComparison) => c.loanId === loanId);
    } catch (error) {
      console.error('[Offline Mode] Get cached comparison error:', error);
      return [];
    }
  }, []);

  // Cache recommendation data
  const cacheRecommendation = useCallback(async (loanId: string, data: any) => {
    try {
      const recommendation: CachedRecommendation = {
        id: `rec_${loanId}_${Date.now()}`,
        loanId,
        data,
        timestamp: Date.now(),
        synced: false,
      };

      const cached = JSON.parse(localStorage.getItem('cachedRecommendations') || '[]');
      cached.push(recommendation);
      localStorage.setItem('cachedRecommendations', JSON.stringify(cached));

      console.log('[Offline Mode] Cached recommendation:', recommendation.id);
      return recommendation.id;
    } catch (error) {
      console.error('[Offline Mode] Cache recommendation error:', error);
      throw error;
    }
  }, []);

  // Retrieve cached recommendations
  const getCachedRecommendations = useCallback(async (loanId: string) => {
    try {
      const cached = JSON.parse(localStorage.getItem('cachedRecommendations') || '[]');
      return cached.filter((r: CachedRecommendation) => r.loanId === loanId);
    } catch (error) {
      console.error('[Offline Mode] Get cached recommendations error:', error);
      return [];
    }
  }, []);

  // Sync offline data when online
  const syncOfflineData = useCallback(async () => {
    if (!isOnline) return;

    setIsSyncing(true);
    setSyncError(null);

    try {
      // Sync pending modifications
      const pendingMods = JSON.parse(localStorage.getItem('pendingModifications') || '[]');
      for (const mod of pendingMods) {
        try {
          const response = await fetch('/api/trpc/loanModifications.submitModification', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(mod.data),
          });

          if (response.ok) {
            const updated = pendingMods.filter((m: any) => m.id !== mod.id);
            localStorage.setItem('pendingModifications', JSON.stringify(updated));
            console.log('[Offline Mode] Synced modification:', mod.id);
          }
        } catch (error) {
          console.error('[Offline Mode] Failed to sync modification:', error);
          setSyncError('Failed to sync some modifications. Will retry later.');
        }
      }

      // Sync pending signatures
      const pendingSigs = JSON.parse(localStorage.getItem('pendingSignatures') || '[]');
      for (const sig of pendingSigs) {
        try {
          const response = await fetch('/api/trpc/documents.submitSignature', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(sig.data),
          });

          if (response.ok) {
            const updated = pendingSigs.filter((s: any) => s.id !== sig.id);
            localStorage.setItem('pendingSignatures', JSON.stringify(updated));
            console.log('[Offline Mode] Synced signature:', sig.id);
          }
        } catch (error) {
          console.error('[Offline Mode] Failed to sync signature:', error);
          setSyncError('Failed to sync some signatures. Will retry later.');
        }
      }
    } catch (error) {
      console.error('[Offline Mode] Sync error:', error);
      setSyncError('Sync failed. Will retry when connection is stable.');
    } finally {
      setIsSyncing(false);
    }
  }, [isOnline]);

  // Save pending modification for offline sync
  const savePendingModification = useCallback((modificationData: any) => {
    try {
      const pending = JSON.parse(localStorage.getItem('pendingModifications') || '[]');
      pending.push({
        id: `mod_${Date.now()}`,
        data: modificationData,
        timestamp: Date.now(),
      });
      localStorage.setItem('pendingModifications', JSON.stringify(pending));
      console.log('[Offline Mode] Saved pending modification');
    } catch (error) {
      console.error('[Offline Mode] Save pending modification error:', error);
    }
  }, []);

  // Save pending signature for offline sync
  const savePendingSignature = useCallback((signatureData: any) => {
    try {
      const pending = JSON.parse(localStorage.getItem('pendingSignatures') || '[]');
      pending.push({
        id: `sig_${Date.now()}`,
        data: signatureData,
        timestamp: Date.now(),
      });
      localStorage.setItem('pendingSignatures', JSON.stringify(pending));
      console.log('[Offline Mode] Saved pending signature');
    } catch (error) {
      console.error('[Offline Mode] Save pending signature error:', error);
    }
  }, []);

  // Clear all cache
  const clearCache = useCallback(async () => {
    try {
      localStorage.removeItem('cachedComparisons');
      localStorage.removeItem('cachedRecommendations');
      localStorage.removeItem('pendingModifications');
      localStorage.removeItem('pendingSignatures');

      // Clear service worker caches
      if ('caches' in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map((name) => caches.delete(name)));
      }

      console.log('[Offline Mode] Cache cleared');
    } catch (error) {
      console.error('[Offline Mode] Clear cache error:', error);
    }
  }, []);

  return {
    isOnline,
    isSyncing,
    syncError,
    cacheComparison,
    getCachedComparison,
    cacheRecommendation,
    getCachedRecommendations,
    syncOfflineData,
    savePendingModification,
    savePendingSignature,
    clearCache,
  };
}

// IndexedDB helper
function openIndexedDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('MortgageAutomator', 1);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      if (!db.objectStoreNames.contains('cachedComparisons')) {
        db.createObjectStore('cachedComparisons', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('cachedRecommendations')) {
        db.createObjectStore('cachedRecommendations', { keyPath: 'id' });
      }
    };
  });
}

/**
 * Hook for displaying offline status indicator
 */
export function useOfflineIndicator() {
  const { isOnline, isSyncing, syncError } = useOfflineMode();

  return {
    shouldShowOfflineIndicator: !isOnline,
    shouldShowSyncingIndicator: isSyncing,
    syncErrorMessage: syncError,
    statusMessage: !isOnline
      ? 'You are offline. Changes will sync when you reconnect.'
      : isSyncing
      ? 'Syncing your changes...'
      : null,
  };
}
