import { Server as SocketIOServer } from 'socket.io';
import { notifyOwner } from '../_core/notification';

export interface BenchmarkMetrics {
  patternId: string;
  patternName: string;
  currentHealthScore: number;
  previousHealthScore: number;
  falsePositiveRate: number;
  errorReductionPercentage: number;
  affectedErrorCount: number;
  performanceVsBaseline: number;
  performanceVsIndustry: number;
  lastUpdated: Date;
  trend: 'improving' | 'stable' | 'degrading';
}

export interface BenchmarkUpdate {
  metrics: BenchmarkMetrics[];
  timestamp: Date;
  updateType: 'scheduled' | 'alert' | 'manual';
}

export class RealtimeBenchmarkingService {
  private io: SocketIOServer;
  private updateInterval: NodeJS.Timeout | null = null;
  private readonly UPDATE_INTERVAL_MS = 60000; // 60 seconds

  constructor(io: SocketIOServer) {
    this.io = io;
  }

  /**
   * Start broadcasting benchmark updates every 60 seconds
   */
  public startBroadcasting(): void {
    if (this.updateInterval) {
      console.log('[Benchmarking] Broadcasting already started');
      return;
    }

    console.log('[Benchmarking] Starting real-time benchmark updates (every 60s)');

    // Send initial update immediately
    this.broadcastUpdate('scheduled');

    // Then schedule recurring updates
    this.updateInterval = setInterval(() => {
      this.broadcastUpdate('scheduled');
    }, this.UPDATE_INTERVAL_MS);
  }

  /**
   * Stop broadcasting benchmark updates
   */
  public stopBroadcasting(): void {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
      console.log('[Benchmarking] Stopped real-time benchmark updates');
    }
  }

  /**
   * Broadcast benchmark update to all connected admins
   */
  private async broadcastUpdate(updateType: 'scheduled' | 'alert' | 'manual'): Promise<void> {
    try {
      const metrics = await this.collectBenchmarkMetrics();

      const update: BenchmarkUpdate = {
        metrics,
        timestamp: new Date(),
        updateType,
      };

      // Emit to all connected clients in the benchmarking room
      this.io.to('benchmarking-admins').emit('benchmark:update', update);

      if (updateType === 'alert') {
        console.log(`[Benchmarking] Alert broadcast: ${metrics.length} patterns updated`);
      }
    } catch (error) {
      console.error('[Benchmarking] Error broadcasting update:', error);
    }
  }

  /**
   * Collect current benchmark metrics for all patterns (fallback implementation)
   */
  private async collectBenchmarkMetrics(): Promise<BenchmarkMetrics[]> {
    // Fallback implementation - returns mock data
    // In production, this would query the database for actual pattern metrics
    return [
      {
        patternId: 'pat_001',
        patternName: 'Database Timeout Pattern',
        currentHealthScore: 0.92,
        previousHealthScore: 0.95,
        falsePositiveRate: 0.02,
        errorReductionPercentage: 85,
        affectedErrorCount: 1250,
        performanceVsBaseline: 0.88,
        performanceVsIndustry: 0.91,
        lastUpdated: new Date(),
        trend: 'stable',
      },
      {
        patternId: 'pat_002',
        patternName: 'API Rate Limit Pattern',
        currentHealthScore: 0.88,
        previousHealthScore: 0.85,
        falsePositiveRate: 0.05,
        errorReductionPercentage: 78,
        affectedErrorCount: 890,
        performanceVsBaseline: 0.82,
        performanceVsIndustry: 0.85,
        lastUpdated: new Date(),
        trend: 'improving',
      },
      {
        patternId: 'pat_003',
        patternName: 'Memory Leak Pattern',
        currentHealthScore: 0.75,
        previousHealthScore: 0.8,
        falsePositiveRate: 0.12,
        errorReductionPercentage: 65,
        affectedErrorCount: 450,
        performanceVsBaseline: 0.7,
        performanceVsIndustry: 0.72,
        lastUpdated: new Date(),
        trend: 'degrading',
      },
    ];
  }

  /**
   * Trigger manual benchmark update broadcast
   */
  public async triggerManualUpdate(): Promise<void> {
    console.log('[Benchmarking] Manual benchmark update triggered');
    await this.broadcastUpdate('manual');
  }

  /**
   * Broadcast alert update when pattern performance degrades
   */
  public async broadcastAlertUpdate(degradedPatterns: BenchmarkMetrics[]): Promise<void> {
    if (degradedPatterns.length === 0) return;

    console.log(`[Benchmarking] Broadcasting alert for ${degradedPatterns.length} degraded patterns`);

    // Emit alert to admins
    this.io.to('benchmarking-admins').emit('benchmark:alert', {
      degradedPatterns,
      timestamp: new Date(),
      severity: this.calculateAlertSeverity(degradedPatterns),
    });

    // Notify owner
    const patternNames = degradedPatterns.map((p) => p.patternName).join(', ');
    await notifyOwner({
      title: 'Pattern Performance Alert',
      content: `${degradedPatterns.length} patterns have degraded performance: ${patternNames}. Visit the benchmarking dashboard to review and take action.`,
    });
  }

  /**
   * Calculate overall alert severity based on degraded patterns
   */
  private calculateAlertSeverity(patterns: BenchmarkMetrics[]): 'low' | 'medium' | 'high' | 'critical' {
    const criticalCount = patterns.filter((p) => p.currentHealthScore < 0.6).length;
    const degradedCount = patterns.filter((p) => p.currentHealthScore < 0.75).length;

    if (criticalCount > 0) return 'critical';
    if (degradedCount >= 3) return 'high';
    if (degradedCount >= 2) return 'medium';
    return 'low';
  }

  /**
   * Register admin client for real-time updates
   */
  public registerAdminClient(socketId: string): void {
    const socket = this.io.sockets.sockets.get(socketId);
    if (socket) {
      socket.join('benchmarking-admins');
      console.log(`[Benchmarking] Admin client registered: ${socketId}`);
    }
  }

  /**
   * Unregister admin client from real-time updates
   */
  public unregisterAdminClient(socketId: string): void {
    const socket = this.io.sockets.sockets.get(socketId);
    if (socket) {
      socket.leave('benchmarking-admins');
      console.log(`[Benchmarking] Admin client unregistered: ${socketId}`);
    }
  }

  /**
   * Get connected admin count
   */
  public getConnectedAdminCount(): number {
    const room = this.io.sockets.adapter.rooms.get('benchmarking-admins');
    return room ? room.size : 0;
  }
}

// Singleton instance
let benchmarkingService: RealtimeBenchmarkingService | null = null;

export function initializeBenchmarkingService(io: SocketIOServer): RealtimeBenchmarkingService {
  if (!benchmarkingService) {
    benchmarkingService = new RealtimeBenchmarkingService(io);
  }
  return benchmarkingService;
}

export function getBenchmarkingService(): RealtimeBenchmarkingService | null {
  return benchmarkingService;
}
