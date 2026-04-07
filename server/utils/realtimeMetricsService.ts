import { Server as SocketIOServer } from 'socket.io';
import { PatternPerformanceMetrics } from '../types';
import { calculateHealthScore, detectPerformanceDegradation } from './patternPerformanceMetrics';

export interface MetricsUpdate {
  patternId: string;
  metrics: PatternPerformanceMetrics;
  healthScore: number;
  status: 'active' | 'degraded' | 'critical';
  alerts: Array<{
    alertId: string;
    severity: 'warning' | 'critical';
    reason: string;
  }>;
  timestamp: Date;
}

export class RealtimeMetricsService {
  private io: SocketIOServer;
  private metricsCache: Map<string, PatternPerformanceMetrics[]> = new Map();
  private updateInterval: NodeJS.Timeout | null = null;
  private readonly CACHE_SIZE = 100;
  private readonly UPDATE_INTERVAL = 30000; // 30 seconds

  constructor(io: SocketIOServer) {
    this.io = io;
  }

  /**
   * Start broadcasting metrics updates to all connected clients
   */
  startBroadcasting(metricsProvider: () => Promise<PatternPerformanceMetrics[]>) {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }

    this.updateInterval = setInterval(async () => {
      try {
        const metrics = await metricsProvider();
        this.broadcastMetrics(metrics);
      } catch (error) {
        console.error('[RealtimeMetrics] Error fetching metrics:', error);
      }
    }, this.UPDATE_INTERVAL);
  }

  /**
   * Stop broadcasting metrics
   */
  stopBroadcasting() {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
  }

  /**
   * Broadcast metrics updates to all connected clients
   */
  private broadcastMetrics(metrics: PatternPerformanceMetrics[]) {
    for (const metric of metrics) {
      const patternId = metric.patternId;
      
      // Update cache
      if (!this.metricsCache.has(patternId)) {
        this.metricsCache.set(patternId, []);
      }
      
      const cache = this.metricsCache.get(patternId)!;
      cache.push(metric);
      
      // Keep only recent metrics
      if (cache.length > this.CACHE_SIZE) {
        cache.shift();
      }

      // Detect degradation
      const alerts = detectPerformanceDegradation(metric, cache, {
        falsePositiveRateIncrease: 0.05,
        errorReductionDecrease: 10,
        responseTimeIncrease: 50,
      });

      // Calculate health score
      const healthScore = calculateHealthScore(metric);

      // Determine status
      let status: 'active' | 'degraded' | 'critical' = 'active';
      if (alerts.some(a => a.severity === 'critical')) {
        status = 'critical';
      } else if (alerts.some(a => a.severity === 'warning')) {
        status = 'degraded';
      }

      // Create update payload
      const update: MetricsUpdate = {
        patternId,
        metrics: metric,
        healthScore,
        status,
        alerts: alerts.map(a => ({
          alertId: a.alertId,
          severity: a.severity,
          reason: a.reason,
        })),
        timestamp: new Date(),
      };

      // Broadcast to all connected clients
      this.io.emit('pattern:metrics:update', update);

      // Emit critical alerts separately for immediate notification
      if (status === 'critical') {
        this.io.emit('pattern:alert:critical', {
          patternId,
          alerts: update.alerts,
          timestamp: new Date(),
        });
      }
    }
  }

  /**
   * Subscribe to metrics updates for a specific pattern
   */
  subscribeToPattern(patternId: string, callback: (update: MetricsUpdate) => void) {
    this.io.on('pattern:metrics:update', (update: MetricsUpdate) => {
      if (update.patternId === patternId) {
        callback(update);
      }
    });
  }

  /**
   * Get cached metrics for a pattern
   */
  getCachedMetrics(patternId: string): PatternPerformanceMetrics[] {
    return this.metricsCache.get(patternId) || [];
  }

  /**
   * Clear cache for a pattern
   */
  clearCache(patternId: string) {
    this.metricsCache.delete(patternId);
  }

  /**
   * Get all cached patterns
   */
  getAllCachedPatterns(): string[] {
    return Array.from(this.metricsCache.keys());
  }
}

export function initializeRealtimeMetrics(io: SocketIOServer): RealtimeMetricsService {
  const service = new RealtimeMetricsService(io);
  
  // Listen for client connections
  io.on('connection', (socket) => {
    console.log(`[RealtimeMetrics] Client connected: ${socket.id}`);

    // Handle pattern subscription
    socket.on('pattern:subscribe', (patternId: string) => {
      socket.join(`pattern:${patternId}`);
      console.log(`[RealtimeMetrics] Client subscribed to pattern: ${patternId}`);
    });

    // Handle pattern unsubscription
    socket.on('pattern:unsubscribe', (patternId: string) => {
      socket.leave(`pattern:${patternId}`);
      console.log(`[RealtimeMetrics] Client unsubscribed from pattern: ${patternId}`);
    });

    // Handle disconnection
    socket.on('disconnect', () => {
      console.log(`[RealtimeMetrics] Client disconnected: ${socket.id}`);
    });
  });

  return service;
}
