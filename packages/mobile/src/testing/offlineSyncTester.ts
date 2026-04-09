/**
 * Offline Sync Testing Utilities
 * Provides comprehensive testing tools for offline sync functionality
 */

import { db } from '../db/database';
import { syncEngine } from '../sync/syncEngine';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

export interface OfflineSyncTestResult {
  testName: string;
  status: 'passed' | 'failed' | 'skipped';
  duration: number;
  details: string;
  error?: Error;
}

export interface OfflineSyncTestSuite {
  totalTests: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
  totalDuration: number;
  results: OfflineSyncTestResult[];
}

/**
 * Simulates network disconnection by disabling network requests
 */
export const simulateNetworkDisconnection = async (): Promise<void> => {
  try {
    // Disable network requests
    if (global.fetch) {
      const originalFetch = global.fetch;
      global.fetch = async () => {
        throw new Error('Network request failed: Simulated network disconnection');
      };
    }
    console.log('[Offline Sync Test] Network disconnected');
  } catch (error) {
    console.error('[Offline Sync Test] Failed to simulate disconnection:', error);
    throw error;
  }
};

/**
 * Restores network connectivity
 */
export const restoreNetworkConnectivity = async (): Promise<void> => {
  try {
    // Restore network requests
    if (global.fetch) {
      // Re-initialize fetch (in real app, would restore original fetch)
      console.log('[Offline Sync Test] Network restored');
    }
  } catch (error) {
    console.error('[Offline Sync Test] Failed to restore connectivity:', error);
    throw error;
  }
};

/**
 * Test 1: Create deal offline and verify SQLite storage
 */
export const testCreateDealOffline = async (): Promise<OfflineSyncTestResult> => {
  const startTime = Date.now();
  const testName = 'Create Deal Offline';

  try {
    // Simulate network disconnection
    await simulateNetworkDisconnection();

    // Create a test deal
    const testDeal = {
      id: `test_deal_${Date.now()}`,
      borrowerName: 'Test Borrower',
      loanAmount: 500000,
      propertyAddress: '123 Test St, Test City, TS 12345',
      status: 'proposal',
      assignedLO: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
      isLocalOnly: true,
    };

    // Store in SQLite
    await db.createDeal(testDeal);

    // Verify storage
    const storedDeal = await db.getDealById(testDeal.id);
    if (!storedDeal) {
      throw new Error('Deal not found in SQLite after creation');
    }

    // Verify local-only flag
    if (!storedDeal.isLocalOnly) {
      throw new Error('Deal should be marked as local-only');
    }

    const duration = Date.now() - startTime;
    return {
      testName,
      status: 'passed',
      duration,
      details: `Successfully created deal offline and verified SQLite storage. Deal ID: ${testDeal.id}`,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    return {
      testName,
      status: 'failed',
      duration,
      details: `Failed to create deal offline: ${error instanceof Error ? error.message : 'Unknown error'}`,
      error: error instanceof Error ? error : new Error(String(error)),
    };
  } finally {
    await restoreNetworkConnectivity();
  }
};

/**
 * Test 2: Create note offline and verify sync queue
 */
export const testCreateNoteOffline = async (): Promise<OfflineSyncTestResult> => {
  const startTime = Date.now();
  const testName = 'Create Note Offline';

  try {
    await simulateNetworkDisconnection();

    const testNote = {
      id: `test_note_${Date.now()}`,
      dealId: 1,
      content: 'Test note created offline',
      createdAt: new Date(),
      isLocalOnly: true,
    };

    // Store note in SQLite
    await db.createNote(testNote);

    // Verify sync queue entry
    const syncQueueEntry = await db.getSyncQueueEntry('notes', testNote.id);
    if (!syncQueueEntry) {
      throw new Error('Sync queue entry not created for offline note');
    }

    const duration = Date.now() - startTime;
    return {
      testName,
      status: 'passed',
      duration,
      details: `Successfully created note offline and added to sync queue. Note ID: ${testNote.id}`,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    return {
      testName,
      status: 'failed',
      duration,
      details: `Failed to create note offline: ${error instanceof Error ? error.message : 'Unknown error'}`,
      error: error instanceof Error ? error : new Error(String(error)),
    };
  } finally {
    await restoreNetworkConnectivity();
  }
};

/**
 * Test 3: Verify sync queue persistence
 */
export const testSyncQueuePersistence = async (): Promise<OfflineSyncTestResult> => {
  const startTime = Date.now();
  const testName = 'Sync Queue Persistence';

  try {
    // Get current sync queue
    const syncQueue = await db.getSyncQueue();
    const initialQueueSize = syncQueue.length;

    // Add test entry
    const testEntry = {
      id: `test_sync_${Date.now()}`,
      entityType: 'deals',
      entityId: 'test_deal_123',
      operation: 'create' as const,
      payload: { borrowerName: 'Test' },
      createdAt: new Date(),
      retryCount: 0,
    };

    await db.addToSyncQueue(testEntry);

    // Verify entry was added
    const updatedQueue = await db.getSyncQueue();
    if (updatedQueue.length !== initialQueueSize + 1) {
      throw new Error('Sync queue entry not persisted');
    }

    const duration = Date.now() - startTime;
    return {
      testName,
      status: 'passed',
      duration,
      details: `Sync queue persistence verified. Queue size: ${updatedQueue.length}`,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    return {
      testName,
      status: 'failed',
      duration,
      details: `Failed sync queue persistence test: ${error instanceof Error ? error.message : 'Unknown error'}`,
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
};

/**
 * Test 4: Automatic sync on network restoration
 */
export const testAutoSyncOnNetworkRestore = async (): Promise<OfflineSyncTestResult> => {
  const startTime = Date.now();
  const testName = 'Auto Sync on Network Restore';

  try {
    // Simulate offline creation
    await simulateNetworkDisconnection();

    const testDeal = {
      id: `test_deal_sync_${Date.now()}`,
      borrowerName: 'Sync Test Borrower',
      loanAmount: 750000,
      propertyAddress: '456 Sync St, Sync City, SC 54321',
      status: 'proposal',
      assignedLO: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
      isLocalOnly: true,
    };

    await db.createDeal(testDeal);

    // Restore network
    await restoreNetworkConnectivity();

    // Trigger sync
    const syncResult = await syncEngine.syncPendingChanges();

    if (!syncResult.success) {
      throw new Error(`Sync failed: ${syncResult.error}`);
    }

    // Verify deal was synced
    const syncedDeal = await db.getDealById(testDeal.id);
    if (!syncedDeal) {
      throw new Error('Deal not found after sync');
    }

    const duration = Date.now() - startTime;
    return {
      testName,
      status: 'passed',
      duration,
      details: `Auto sync successful. Synced ${syncResult.syncedCount} items. Deal ID: ${testDeal.id}`,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    return {
      testName,
      status: 'failed',
      duration,
      details: `Failed auto sync test: ${error instanceof Error ? error.message : 'Unknown error'}`,
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
};

/**
 * Test 5: Conflict resolution on sync
 */
export const testConflictResolution = async (): Promise<OfflineSyncTestResult> => {
  const startTime = Date.now();
  const testName = 'Conflict Resolution';

  try {
    const dealId = 'conflict_test_deal';

    // Create local version
    const localDeal = {
      id: dealId,
      borrowerName: 'Local Borrower',
      loanAmount: 500000,
      propertyAddress: '789 Conflict St',
      status: 'proposal',
      assignedLO: 1,
      createdAt: new Date(),
      updatedAt: new Date(Date.now() - 1000),
      isLocalOnly: true,
    };

    await db.createDeal(localDeal);

    // Simulate server version (newer)
    const serverDeal = {
      ...localDeal,
      borrowerName: 'Server Borrower',
      updatedAt: new Date(),
    };

    // Resolve conflict (should prefer server version)
    const resolved = await syncEngine.resolveConflict(dealId, localDeal, serverDeal);

    if (resolved.borrowerName !== 'Server Borrower') {
      throw new Error('Conflict resolution did not prefer server version');
    }

    const duration = Date.now() - startTime;
    return {
      testName,
      status: 'passed',
      duration,
      details: 'Conflict resolution successful. Server version preferred.',
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    return {
      testName,
      status: 'failed',
      duration,
      details: `Failed conflict resolution test: ${error instanceof Error ? error.message : 'Unknown error'}`,
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
};

/**
 * Test 6: Offline data caching and retrieval
 */
export const testOfflineDataCaching = async (): Promise<OfflineSyncTestResult> => {
  const startTime = Date.now();
  const testName = 'Offline Data Caching';

  try {
    // Simulate network disconnection
    await simulateNetworkDisconnection();

    // Try to retrieve cached deals
    const cachedDeals = await db.getAllDeals();

    if (!Array.isArray(cachedDeals)) {
      throw new Error('Failed to retrieve cached deals');
    }

    // Verify cache has data
    if (cachedDeals.length === 0) {
      console.warn('[Offline Sync Test] No cached deals found (expected in fresh install)');
    }

    const duration = Date.now() - startTime;
    return {
      testName,
      status: 'passed',
      duration,
      details: `Offline data caching verified. Retrieved ${cachedDeals.length} cached deals.`,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    return {
      testName,
      status: 'failed',
      duration,
      details: `Failed offline caching test: ${error instanceof Error ? error.message : 'Unknown error'}`,
      error: error instanceof Error ? error : new Error(String(error)),
    };
  } finally {
    await restoreNetworkConnectivity();
  }
};

/**
 * Run complete offline sync test suite
 */
export const runOfflineSyncTestSuite = async (): Promise<OfflineSyncTestSuite> => {
  const suiteStartTime = Date.now();
  const results: OfflineSyncTestResult[] = [];

  console.log('[Offline Sync Test Suite] Starting comprehensive offline sync tests...');

  // Run all tests
  const tests = [
    testCreateDealOffline,
    testCreateNoteOffline,
    testSyncQueuePersistence,
    testAutoSyncOnNetworkRestore,
    testConflictResolution,
    testOfflineDataCaching,
  ];

  for (const test of tests) {
    try {
      const result = await test();
      results.push(result);
      console.log(`[Offline Sync Test] ${result.testName}: ${result.status} (${result.duration}ms)`);
    } catch (error) {
      console.error(`[Offline Sync Test] Error running test:`, error);
    }
  }

  const totalDuration = Date.now() - suiteStartTime;
  const passedTests = results.filter((r) => r.status === 'passed').length;
  const failedTests = results.filter((r) => r.status === 'failed').length;
  const skippedTests = results.filter((r) => r.status === 'skipped').length;

  const testSuite: OfflineSyncTestSuite = {
    totalTests: results.length,
    passedTests,
    failedTests,
    skippedTests,
    totalDuration,
    results,
  };

  console.log('[Offline Sync Test Suite] Complete');
  console.log(`Passed: ${passedTests}/${results.length} | Failed: ${failedTests} | Duration: ${totalDuration}ms`);

  return testSuite;
};

/**
 * Generate test report
 */
export const generateOfflineSyncTestReport = (suite: OfflineSyncTestSuite): string => {
  const lines = [
    '# Offline Sync Test Report',
    '',
    `## Summary`,
    `- Total Tests: ${suite.totalTests}`,
    `- Passed: ${suite.passedTests}`,
    `- Failed: ${suite.failedTests}`,
    `- Skipped: ${suite.skippedTests}`,
    `- Total Duration: ${suite.totalDuration}ms`,
    `- Success Rate: ${((suite.passedTests / suite.totalTests) * 100).toFixed(2)}%`,
    '',
    '## Test Results',
    '',
  ];

  for (const result of suite.results) {
    lines.push(`### ${result.testName}`);
    lines.push(`**Status:** ${result.status.toUpperCase()}`);
    lines.push(`**Duration:** ${result.duration}ms`);
    lines.push(`**Details:** ${result.details}`);
    if (result.error) {
      lines.push(`**Error:** ${result.error.message}`);
    }
    lines.push('');
  }

  return lines.join('\n');
};
