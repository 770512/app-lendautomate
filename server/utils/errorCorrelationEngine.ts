/**
 * Error Correlation Engine
 * Analyzes error patterns, timestamps, and user sessions to group related errors
 * and surface root causes
 */

interface ErrorRecord {
  id: string;
  userId: number;
  errorMessage: string;
  affectedPage: string;
  severity: string;
  createdAt: Date;
  stackTrace?: string;
  userAgent?: string;
  sessionId?: string;
  metadata?: Record<string, any>;
}

interface ErrorCluster {
  id: string;
  errorMessages: string[];
  affectedPages: string[];
  userIds: number[];
  sessionIds: string[];
  errorCount: number;
  uniqueUsers: number;
  timeRange: {
    start: Date;
    end: Date;
    duration: number; // in milliseconds
  };
  severity: 'critical' | 'high' | 'medium' | 'low';
  confidence: number; // 0-1 score indicating correlation strength
  rootCauseHypotheses: RootCauseHypothesis[];
  metadata: {
    commonPages: string[];
    commonTimes: string[];
    affectedBrowsers: string[];
    affectedDevices: string[];
  };
}

interface RootCauseHypothesis {
  hypothesis: string;
  confidence: number;
  evidence: string[];
  suggestedFix?: string;
}

interface CorrelationMetrics {
  temporalCorrelation: number; // 0-1, how close errors are in time
  spatialCorrelation: number; // 0-1, how similar affected pages are
  userCorrelation: number; // 0-1, how many users are affected
  patternSimilarity: number; // 0-1, how similar error messages are
  overallScore: number; // 0-1, combined correlation score
}

/**
 * Normalize error message for pattern matching
 * Removes variable parts like timestamps, IDs, URLs
 */
export function normalizeErrorMessage(message: string): string {
  return message
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/g, '[TIMESTAMP]')
    .replace(/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/gi, '[UUID]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, '[EMAIL]')
    .replace(/https?:\/\/[^\s]+/g, '[URL]')
    .replace(/\d+/g, '[NUM]')
    .toLowerCase()
    .trim();
}

/**
 * Calculate string similarity using Levenshtein distance
 */
export function calculateStringSimilarity(str1: string, str2: string): number {
  const len1 = str1.length;
  const len2 = str2.length;
  const matrix: number[][] = Array(len1 + 1)
    .fill(null)
    .map(() => Array(len2 + 1).fill(0));

  for (let i = 0; i <= len1; i++) matrix[i][0] = i;
  for (let j = 0; j <= len2; j++) matrix[0][j] = j;

  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost,
      );
    }
  }

  const maxLen = Math.max(len1, len2);
  return maxLen === 0 ? 1 : 1 - matrix[len1][len2] / maxLen;
}

/**
 * Calculate temporal correlation between errors
 * Errors within 5 minutes are highly correlated
 */
export function calculateTemporalCorrelation(timestamps: Date[]): number {
  if (timestamps.length < 2) return 0;

  const sorted = [...timestamps].sort((a, b) => a.getTime() - b.getTime());
  const gaps: number[] = [];

  for (let i = 1; i < sorted.length; i++) {
    gaps.push(sorted[i].getTime() - sorted[i - 1].getTime());
  }

  const avgGap = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const maxGap = Math.max(...gaps);
  const fiveMinutes = 5 * 60 * 1000;

  // Errors within 5 minutes get higher correlation
  if (maxGap < fiveMinutes) return 0.9;
  if (avgGap < fiveMinutes) return 0.7;
  if (maxGap < 30 * 60 * 1000) return 0.5; // 30 minutes
  return 0.2;
}

/**
 * Calculate spatial correlation based on affected pages
 */
export function calculateSpatialCorrelation(pages: string[]): number {
  if (pages.length < 2) return 0;

  const uniquePages = new Set(pages);
  if (uniquePages.size === 1) return 1; // All on same page

  // Calculate page path similarity
  const pagePaths = Array.from(uniquePages);
  let totalSimilarity = 0;
  let comparisons = 0;

  for (let i = 0; i < pagePaths.length; i++) {
    for (let j = i + 1; j < pagePaths.length; j++) {
      totalSimilarity += calculateStringSimilarity(pagePaths[i], pagePaths[j]);
      comparisons++;
    }
  }

  return comparisons > 0 ? totalSimilarity / comparisons : 0;
}

/**
 * Calculate user correlation based on affected users
 */
export function calculateUserCorrelation(userIds: number[]): number {
  if (userIds.length < 2) return 0;

  const uniqueUsers = new Set(userIds);
  const userCount = uniqueUsers.size;
  const totalReports = userIds.length;

  // Higher correlation if many users report same error
  const ratio = totalReports / userCount;
  return Math.min(ratio / 5, 1); // Normalize to 0-1
}

/**
 * Calculate pattern similarity between error messages
 */
export function calculatePatternSimilarity(messages: string[]): number {
  if (messages.length < 2) return 0;

  const normalized = messages.map(normalizeErrorMessage);
  let totalSimilarity = 0;
  let comparisons = 0;

  for (let i = 0; i < normalized.length; i++) {
    for (let j = i + 1; j < normalized.length; j++) {
      totalSimilarity += calculateStringSimilarity(normalized[i], normalized[j]);
      comparisons++;
    }
  }

  return comparisons > 0 ? totalSimilarity / comparisons : 0;
}

/**
 * Calculate overall correlation metrics
 */
export function calculateCorrelationMetrics(errors: ErrorRecord[]): CorrelationMetrics {
  if (errors.length === 0) {
    return {
      temporalCorrelation: 0,
      spatialCorrelation: 0,
      userCorrelation: 0,
      patternSimilarity: 0,
      overallScore: 0,
    };
  }

  const temporalCorrelation = calculateTemporalCorrelation(errors.map((e) => e.createdAt));
  const spatialCorrelation = calculateSpatialCorrelation(errors.map((e) => e.affectedPage));
  const userCorrelation = calculateUserCorrelation(errors.map((e) => e.userId));
  const patternSimilarity = calculatePatternSimilarity(errors.map((e) => e.errorMessage));

  // Weighted average of all metrics
  const overallScore =
    temporalCorrelation * 0.3 +
    spatialCorrelation * 0.2 +
    userCorrelation * 0.25 +
    patternSimilarity * 0.25;

  return {
    temporalCorrelation,
    spatialCorrelation,
    userCorrelation,
    patternSimilarity,
    overallScore,
  };
}

/**
 * Cluster errors based on correlation metrics
 */
export function clusterErrors(
  errors: ErrorRecord[],
  correlationThreshold: number = 0.6,
): ErrorCluster[] {
  if (errors.length === 0) return [];

  const clusters: ErrorCluster[] = [];
  const processed = new Set<string>();

  for (const error of errors) {
    if (processed.has(error.id)) continue;

    const cluster: ErrorRecord[] = [error];
    processed.add(error.id);

    // Find related errors
    for (const otherError of errors) {
      if (processed.has(otherError.id)) continue;

      // Calculate correlation between this error and the cluster
      const clusterErrors = [...cluster, otherError];
      const metrics = calculateCorrelationMetrics(clusterErrors);

      if (metrics.overallScore >= correlationThreshold) {
        cluster.push(otherError);
        processed.add(otherError.id);
      }
    }

    // Create cluster object
    if (cluster.length > 0) {
      const clusterId = `cluster-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      const clusterObj = createCluster(clusterId, cluster);
      clusters.push(clusterObj);
    }
  }

  return clusters.sort((a, b) => b.errorCount - a.errorCount);
}

/**
 * Create cluster object from grouped errors
 */
function createCluster(id: string, errors: ErrorRecord[]): ErrorCluster {
  const timestamps = errors.map((e) => e.createdAt);
  const userIds = errors.map((e) => e.userId);
  const sessionIds = errors.map((e) => e.sessionId).filter(Boolean) as string[];
  const pages = errors.map((e) => e.affectedPage);
  const messages = errors.map((e) => e.errorMessage);

  const timeRange = {
    start: new Date(Math.min(...timestamps.map((t) => t.getTime()))),
    end: new Date(Math.max(...timestamps.map((t) => t.getTime()))),
    duration: Math.max(...timestamps.map((t) => t.getTime())) -
      Math.min(...timestamps.map((t) => t.getTime())),
  };

  const metrics = calculateCorrelationMetrics(errors);
  const severity = determineSeverity(errors);
  const rootCauses = analyzeRootCauses(errors);

  // Extract metadata
  const commonPages = getTopItems(pages, 3);
  const commonTimes = extractCommonTimes(timestamps, 3);
  const affectedBrowsers = extractBrowsers(errors);
  const affectedDevices = extractDevices(errors);

  return {
    id,
    errorMessages: [...new Set(messages)],
    affectedPages: [...new Set(pages)],
    userIds: [...new Set(userIds)],
    sessionIds: [...new Set(sessionIds)],
    errorCount: errors.length,
    uniqueUsers: new Set(userIds).size,
    timeRange,
    severity,
    confidence: metrics.overallScore,
    rootCauseHypotheses: rootCauses,
    metadata: {
      commonPages,
      commonTimes,
      affectedBrowsers,
      affectedDevices,
    },
  };
}

/**
 * Determine cluster severity based on errors
 */
function determineSeverity(errors: ErrorRecord[]): 'critical' | 'high' | 'medium' | 'low' {
  const severities = errors.map((e) => e.severity);

  if (severities.includes('critical')) return 'critical';
  if (severities.includes('high')) return 'high';
  if (severities.includes('medium')) return 'medium';
  return 'low';
}

/**
 * Analyze root causes from error cluster
 */
function analyzeRootCauses(errors: ErrorRecord[]): RootCauseHypothesis[] {
  const hypotheses: RootCauseHypothesis[] = [];

  // Hypothesis 1: Same page causing errors
  const pageGroups = new Map<string, ErrorRecord[]>();
  errors.forEach((e) => {
    if (!pageGroups.has(e.affectedPage)) {
      pageGroups.set(e.affectedPage, []);
    }
    pageGroups.get(e.affectedPage)!.push(e);
  });

  for (const [page, pageErrors] of pageGroups) {
    if (pageErrors.length >= 3) {
      hypotheses.push({
        hypothesis: `Page component issue: ${page}`,
        confidence: Math.min(pageErrors.length / errors.length, 1),
        evidence: [
          `${pageErrors.length} errors on this page`,
          `Affects ${new Set(pageErrors.map((e) => e.userId)).size} unique users`,
        ],
        suggestedFix: `Investigate component rendering and state management on ${page}`,
      });
    }
  }

  // Hypothesis 2: Temporal pattern (e.g., during specific time)
  const timestamps = errors.map((e) => e.createdAt);
  const hours = timestamps.map((t) => t.getHours());
  const hourCounts = new Map<number, number>();

  hours.forEach((h) => {
    hourCounts.set(h, (hourCounts.get(h) || 0) + 1);
  });

  const maxHour = Array.from(hourCounts.entries()).sort((a, b) => b[1] - a[1])[0];
  if (maxHour && maxHour[1] >= errors.length * 0.5) {
    hypotheses.push({
      hypothesis: `Temporal pattern: Errors spike around ${maxHour[0]}:00`,
      confidence: maxHour[1] / errors.length,
      evidence: [
        `${maxHour[1]} errors during hour ${maxHour[0]}`,
        'Possible scheduled job or batch process issue',
      ],
      suggestedFix: 'Check for scheduled tasks or batch operations running at this time',
    });
  }

  // Hypothesis 3: User-specific issue
  const userGroups = new Map<number, ErrorRecord[]>();
  errors.forEach((e) => {
    if (!userGroups.has(e.userId)) {
      userGroups.set(e.userId, []);
    }
    userGroups.get(e.userId)!.push(e);
  });

  for (const [userId, userErrors] of userGroups) {
    if (userErrors.length >= 5) {
      hypotheses.push({
        hypothesis: `User-specific issue: User ${userId}`,
        confidence: userErrors.length / errors.length,
        evidence: [
          `${userErrors.length} errors from single user`,
          'Possible data corruption or account-specific issue',
        ],
        suggestedFix: `Investigate user ${userId}'s account and data integrity`,
      });
    }
  }

  return hypotheses.sort((a, b) => b.confidence - a.confidence).slice(0, 3);
}

/**
 * Get top N items from array
 */
function getTopItems(items: string[], n: number): string[] {
  const counts = new Map<string, number>();
  items.forEach((item) => {
    counts.set(item, (counts.get(item) || 0) + 1);
  });

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([item]) => item);
}

/**
 * Extract common times from timestamps
 */
function extractCommonTimes(timestamps: Date[], n: number): string[] {
  const hours = timestamps.map((t) => `${t.getHours()}:00`);
  return getTopItems(hours, n);
}

/**
 * Extract browser types from user agents
 */
function extractBrowsers(errors: ErrorRecord[]): string[] {
  const browsers = new Set<string>();

  errors.forEach((e) => {
    if (!e.userAgent) return;

    if (e.userAgent.includes('Chrome')) browsers.add('Chrome');
    if (e.userAgent.includes('Firefox')) browsers.add('Firefox');
    if (e.userAgent.includes('Safari')) browsers.add('Safari');
    if (e.userAgent.includes('Edge')) browsers.add('Edge');
  });

  return Array.from(browsers);
}

/**
 * Extract device types from user agents
 */
function extractDevices(errors: ErrorRecord[]): string[] {
  const devices = new Set<string>();

  errors.forEach((e) => {
    if (!e.userAgent) return;

    if (e.userAgent.includes('Mobile')) devices.add('Mobile');
    if (e.userAgent.includes('Tablet')) devices.add('Tablet');
    if (!e.userAgent.includes('Mobile') && !e.userAgent.includes('Tablet')) {
      devices.add('Desktop');
    }
  });

  return Array.from(devices);
}

/**
 * Find related clusters
 */
export function findRelatedClusters(
  clusters: ErrorCluster[],
  similarityThreshold: number = 0.7,
): ErrorCluster[][] {
  const groups: ErrorCluster[][] = [];
  const processed = new Set<string>();

  for (const cluster of clusters) {
    if (processed.has(cluster.id)) continue;

    const group = [cluster];
    processed.add(cluster.id);

    for (const otherCluster of clusters) {
      if (processed.has(otherCluster.id)) continue;

      // Calculate similarity between clusters
      const messageSimilarity = calculatePatternSimilarity([
        ...cluster.errorMessages,
        ...otherCluster.errorMessages,
      ]);

      if (messageSimilarity >= similarityThreshold) {
        group.push(otherCluster);
        processed.add(otherCluster.id);
      }
    }

    groups.push(group);
  }

  return groups;
}
