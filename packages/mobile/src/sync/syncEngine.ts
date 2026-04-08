import { getDatabase } from '../db/database';
import * as queries from '../db/queries';
import type { Deal, DealCondition, DealNote, SyncQueue } from '../db/database';

export interface SyncResult {
  success: boolean;
  itemId: number;
  error?: string;
  conflictResolved?: boolean;
}

export interface SyncOptions {
  maxRetries?: number;
  retryDelay?: number;
  conflictStrategy?: 'local' | 'remote' | 'merge';
}

const DEFAULT_OPTIONS: SyncOptions = {
  maxRetries: 3,
  retryDelay: 1000,
  conflictStrategy: 'remote',
};

/**
 * Sync engine for managing offline changes
 */
export class SyncEngine {
  private options: SyncOptions;
  private isSyncing = false;

  constructor(options: Partial<SyncOptions> = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  /**
   * Start syncing pending changes
   */
  async startSync(onProgress?: (progress: number) => void): Promise<SyncResult[]> {
    if (this.isSyncing) {
      console.warn('Sync already in progress');
      return [];
    }

    this.isSyncing = true;
    const results: SyncResult[] = [];

    try {
      // Update sync status
      await queries.updateSyncStatusRecord({
        isSyncing: true,
        lastError: undefined,
      });

      // Get pending items
      const pendingItems = await queries.getPendingSyncItems(100);

      if (pendingItems.length === 0) {
        console.log('No pending items to sync');
        await queries.updateSyncStatusRecord({ isSyncing: false });
        return results;
      }

      // Process each item
      for (let i = 0; i < pendingItems.length; i++) {
        const item = pendingItems[i];
        const result = await this.syncItem(item);
        results.push(result);

        // Update progress
        if (onProgress) {
          onProgress((i + 1) / pendingItems.length);
        }

        // Add delay between syncs to avoid overwhelming server
        if (i < pendingItems.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }

      // Update sync status
      const pendingCount = await queries.getPendingSyncCount();
      await queries.updateSyncStatusRecord({
        isSyncing: false,
        lastSyncAt: Date.now(),
        pendingCount,
      });

      console.log(`Sync completed: ${results.filter(r => r.success).length}/${results.length} items synced`);
    } catch (error) {
      console.error('Sync error:', error);
      await queries.updateSyncStatusRecord({
        isSyncing: false,
        lastError: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      this.isSyncing = false;
    }

    return results;
  }

  /**
   * Sync a single item
   */
  private async syncItem(item: SyncQueue): Promise<SyncResult> {
    try {
      // Mark as syncing
      await queries.updateSyncStatus(item.id, 'syncing');

      // TODO: Call backend API to sync the item
      // For now, just mark as synced
      await queries.updateSyncStatus(item.id, 'synced');

      // Delete from queue after successful sync
      await queries.deleteSyncItem(item.id);

      return {
        success: true,
        itemId: item.id,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';

      // Check if we should retry
      if (item.retryCount < (this.options.maxRetries || 3)) {
        await queries.incrementSyncRetry(item.id);
        await queries.updateSyncStatus(item.id, 'failed', errorMessage);

        return {
          success: false,
          itemId: item.id,
          error: errorMessage,
        };
      } else {
        // Max retries exceeded
        await queries.updateSyncStatus(item.id, 'failed', `Max retries exceeded: ${errorMessage}`);

        return {
          success: false,
          itemId: item.id,
          error: `Max retries exceeded: ${errorMessage}`,
        };
      }
    }
  }

  /**
   * Enqueue a local change for sync
   */
  async enqueueChange(
    entityType: 'deal' | 'condition' | 'note',
    entityId: number,
    operation: 'create' | 'update' | 'delete',
    payload: Record<string, any>
  ): Promise<number> {
    const now = Date.now();
    return queries.enqueueSync({
      entityType,
      entityId,
      operation,
      payload,
      status: 'pending',
      retryCount: 0,
      createdAt: now,
      updatedAt: now,
    });
  }

  /**
   * Handle conflict between local and remote versions
   */
  async resolveConflict(
    entityType: 'deal' | 'condition' | 'note',
    localVersion: any,
    remoteVersion: any
  ): Promise<any> {
    const strategy = this.options.conflictStrategy || 'remote';

    switch (strategy) {
      case 'local':
        return localVersion;

      case 'remote':
        return remoteVersion;

      case 'merge':
        return this.mergeVersions(localVersion, remoteVersion);

      default:
        return remoteVersion;
    }
  }

  /**
   * Merge local and remote versions
   */
  private mergeVersions(local: any, remote: any): any {
    const merged = { ...remote };

    // For notes and conditions, prefer local content if it's newer
    if (local.updatedAt > remote.updatedAt) {
      merged.content = local.content;
      merged.title = local.title;
      merged.description = local.description;
      merged.photoUrls = local.photoUrls;
    }

    // Always use the latest timestamp
    merged.updatedAt = Math.max(local.updatedAt, remote.updatedAt);

    return merged;
  }

  /**
   * Get sync status
   */
  async getSyncStatus() {
    return queries.getSyncStatus();
  }

  /**
   * Get pending sync count
   */
  async getPendingCount(): Promise<number> {
    return queries.getPendingSyncCount();
  }

  /**
   * Clear failed sync items
   */
  async clearFailedItems(): Promise<void> {
    const db = await getDatabase();
    await db.runAsync("DELETE FROM sync_queue WHERE status = 'failed'");
  }

  /**
   * Retry failed sync items
   */
  async retryFailedItems(): Promise<SyncResult[]> {
    const db = await getDatabase();
    await db.runAsync(
      "UPDATE sync_queue SET status = 'pending', retryCount = 0 WHERE status = 'failed'"
    );
    return this.startSync();
  }

  /**
   * Check if currently syncing
   */
  isSyncInProgress(): boolean {
    return this.isSyncing;
  }
}

// Singleton instance
let syncEngine: SyncEngine | null = null;

/**
 * Get or create sync engine instance
 */
export function getSyncEngine(options?: Partial<SyncOptions>): SyncEngine {
  if (!syncEngine) {
    syncEngine = new SyncEngine(options);
  }
  return syncEngine;
}
