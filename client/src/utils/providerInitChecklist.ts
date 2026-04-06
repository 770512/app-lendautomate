/**
 * Provider Initialization Checklist
 * Runs during app startup to verify all required providers are properly initialized
 */

export interface ProviderCheckResult {
  name: string;
  passed: boolean;
  duration: number;
  error?: string;
  details?: Record<string, any>;
}

export interface InitChecklistResult {
  allPassed: boolean;
  totalDuration: number;
  checks: ProviderCheckResult[];
  timestamp: Date;
}

/**
 * Check if a context provider is available
 */
function checkContextProvider(contextName: string, contextValue: any): ProviderCheckResult {
  const startTime = performance.now();
  
  try {
    const passed = contextValue !== undefined && contextValue !== null;
    const duration = performance.now() - startTime;

    return {
      name: contextName,
      passed,
      duration,
      error: passed ? undefined : `${contextName} is not initialized`,
      details: {
        type: 'context',
        available: passed,
      },
    };
  } catch (error) {
    const duration = performance.now() - startTime;
    return {
      name: contextName,
      passed: false,
      duration,
      error: `Failed to check ${contextName}: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Check if DOM is ready
 */
function checkDOM(): ProviderCheckResult {
  const startTime = performance.now();
  
  try {
    const passed = document.readyState === 'interactive' || document.readyState === 'complete';
    const duration = performance.now() - startTime;

    return {
      name: 'DOM',
      passed,
      duration,
      error: passed ? undefined : 'DOM is not ready',
      details: {
        type: 'dom',
        readyState: document.readyState,
      },
    };
  } catch (error) {
    const duration = performance.now() - startTime;
    return {
      name: 'DOM',
      passed: false,
      duration,
      error: `Failed to check DOM: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Check if localStorage is available
 */
function checkLocalStorage(): ProviderCheckResult {
  const startTime = performance.now();
  
  try {
    const testKey = '__init_check_test__';
    localStorage.setItem(testKey, 'test');
    const value = localStorage.getItem(testKey);
    localStorage.removeItem(testKey);
    
    const passed = value === 'test';
    const duration = performance.now() - startTime;

    return {
      name: 'LocalStorage',
      passed,
      duration,
      error: passed ? undefined : 'LocalStorage is not accessible',
      details: {
        type: 'storage',
        accessible: passed,
      },
    };
  } catch (error) {
    const duration = performance.now() - startTime;
    return {
      name: 'LocalStorage',
      passed: false,
      duration,
      error: `Failed to check localStorage: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Check if window object is available
 */
function checkWindow(): ProviderCheckResult {
  const startTime = performance.now();
  
  try {
    const passed = typeof window !== 'undefined' && window !== null;
    const duration = performance.now() - startTime;

    return {
      name: 'Window',
      passed,
      duration,
      error: passed ? undefined : 'Window object is not available',
      details: {
        type: 'window',
        available: passed,
      },
    };
  } catch (error) {
    const duration = performance.now() - startTime;
    return {
      name: 'Window',
      passed: false,
      duration,
      error: `Failed to check window: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Run the complete provider initialization checklist
 */
export async function runProviderInitChecklist(): Promise<InitChecklistResult> {
  const startTime = performance.now();
  const checks: ProviderCheckResult[] = [];

  // Run all checks
  checks.push(checkWindow());
  checks.push(checkDOM());
  checks.push(checkLocalStorage());

  // Additional checks can be added here based on specific provider requirements
  // For example:
  // checks.push(checkThemeProvider(themeContext));
  // checks.push(checkAuthProvider(authContext));
  // checks.push(checkRealtimeProvider(realtimeContext));

  const totalDuration = performance.now() - startTime;
  const allPassed = checks.every((check) => check.passed);

  const result: InitChecklistResult = {
    allPassed,
    totalDuration,
    checks,
    timestamp: new Date(),
  };

  // Log results
  console.log('[Provider Init Checklist]', result);

  // Report failures
  if (!allPassed) {
    const failedChecks = checks.filter((check) => !check.passed);
    console.warn('[Provider Init Checklist] Failed checks:', failedChecks);
  }

  return result;
}

/**
 * Format checklist results for display
 */
export function formatChecklistResults(result: InitChecklistResult): string {
  const lines = [
    `Provider Initialization Checklist - ${result.timestamp.toISOString()}`,
    `Total Duration: ${result.totalDuration.toFixed(2)}ms`,
    `Status: ${result.allPassed ? '✓ All Passed' : '✗ Some Failed'}`,
    '',
    'Checks:',
  ];

  for (const check of result.checks) {
    const status = check.passed ? '✓' : '✗';
    lines.push(`  ${status} ${check.name} (${check.duration.toFixed(2)}ms)`);
    if (check.error) {
      lines.push(`     Error: ${check.error}`);
    }
  }

  return lines.join('\n');
}
