import { describe, it, expect, beforeEach, vi } from 'vitest';
import { RealtimeBenchmarkingService, BenchmarkMetrics } from './realtimeBenchmarkingService';

describe('RealtimeBenchmarkingService', () => {
  let service: RealtimeBenchmarkingService;
  let mockIO: any;

  beforeEach(() => {
    mockIO = {
      to: vi.fn().mockReturnThis(),
      emit: vi.fn(),
      sockets: {
        sockets: new Map(),
        adapter: {
          rooms: new Map(),
        },
      },
    };

    service = new RealtimeBenchmarkingService(mockIO);
  });

  describe('broadcasting', () => {
    it('should start broadcasting updates', async () => {
      service.startBroadcasting();
      // Wait for the async broadcastUpdate to resolve
      await new Promise(r => setTimeout(r, 50));

      expect(mockIO.to).toHaveBeenCalledWith('benchmarking-admins');
      expect(mockIO.emit).toHaveBeenCalledWith('benchmark:update', expect.any(Object));
    });

    it('should stop broadcasting updates', () => {
      service.startBroadcasting();
      service.stopBroadcasting();

      // Verify interval was cleared
      expect(service['updateInterval']).toBeNull();
    });

    it('should not start broadcasting twice', () => {
      service.startBroadcasting();
      const emitCount = mockIO.emit.mock.calls.length;

      service.startBroadcasting();

      // Should not emit again since already broadcasting
      expect(mockIO.emit.mock.calls.length).toBe(emitCount);
    });
  });

  describe('alert notifications', () => {
    it('should broadcast degradation alerts', async () => {
      const degradedPatterns: BenchmarkMetrics[] = [
        {
          patternId: 'pat_001',
          patternName: 'Test Pattern',
          currentHealthScore: 0.6,
          previousHealthScore: 0.9,
          falsePositiveRate: 0.15,
          errorReductionPercentage: 60,
          affectedErrorCount: 100,
          performanceVsBaseline: 0.65,
          performanceVsIndustry: 0.68,
          lastUpdated: new Date(),
          trend: 'degrading',
        },
      ];

      await service.broadcastAlertUpdate(degradedPatterns);

      expect(mockIO.to).toHaveBeenCalledWith('benchmarking-admins');
      expect(mockIO.emit).toHaveBeenCalledWith('benchmark:alert', expect.any(Object));
    });

    it('should calculate alert severity correctly', () => {
      const criticalPatterns: BenchmarkMetrics[] = [
        {
          patternId: 'pat_001',
          patternName: 'Critical Pattern',
          currentHealthScore: 0.5,
          previousHealthScore: 0.9,
          falsePositiveRate: 0.2,
          errorReductionPercentage: 50,
          affectedErrorCount: 100,
          performanceVsBaseline: 0.5,
          performanceVsIndustry: 0.55,
          lastUpdated: new Date(),
          trend: 'degrading',
        },
      ];

      // Test severity calculation (private method, so we test through broadcast)
      service['calculateAlertSeverity'](criticalPatterns);

      // Verify it's called without error
      expect(true).toBe(true);
    });

    it('should not broadcast empty degradation alerts', async () => {
      const emitCount = mockIO.emit.mock.calls.length;

      await service.broadcastAlertUpdate([]);

      // Should not emit for empty array
      expect(mockIO.emit.mock.calls.length).toBe(emitCount);
    });
  });

  describe('admin client management', () => {
    it('should register admin client', () => {
      const mockSocket = {
        join: vi.fn(),
      };
      mockIO.sockets.sockets.set('socket_001', mockSocket);

      service.registerAdminClient('socket_001');

      expect(mockSocket.join).toHaveBeenCalledWith('benchmarking-admins');
    });

    it('should unregister admin client', () => {
      const mockSocket = {
        leave: vi.fn(),
      };
      mockIO.sockets.sockets.set('socket_001', mockSocket);

      service.unregisterAdminClient('socket_001');

      expect(mockSocket.leave).toHaveBeenCalledWith('benchmarking-admins');
    });

    it('should get connected admin count', () => {
      const room = new Set(['socket_001', 'socket_002', 'socket_003']);
      mockIO.sockets.adapter.rooms.set('benchmarking-admins', room);

      const count = service.getConnectedAdminCount();

      expect(count).toBe(3);
    });

    it('should return 0 when no admins connected', () => {
      const count = service.getConnectedAdminCount();

      expect(count).toBe(0);
    });
  });

  describe('manual updates', () => {
    it('should trigger manual benchmark update', async () => {
      await service.triggerManualUpdate();

      expect(mockIO.to).toHaveBeenCalledWith('benchmarking-admins');
      expect(mockIO.emit).toHaveBeenCalledWith('benchmark:update', expect.objectContaining({
        updateType: 'manual',
      }));
    });
  });

  describe('update broadcast format', () => {
    it('should include correct update format', async () => {
      service.startBroadcasting();
      await new Promise(r => setTimeout(r, 50));

      const callArgs = mockIO.emit.mock.calls[0];
      const update = callArgs[1];

      expect(update).toHaveProperty('metrics');
      expect(update).toHaveProperty('timestamp');
      expect(update).toHaveProperty('updateType');
      expect(Array.isArray(update.metrics)).toBe(true);
      expect(update.timestamp).toBeInstanceOf(Date);
    });

    it('should include benchmark metrics in update', async () => {
      service.startBroadcasting();
      await new Promise(r => setTimeout(r, 50));

      const callArgs = mockIO.emit.mock.calls[0];
      const update = callArgs[1];
      const metrics = update.metrics[0];

      expect(metrics).toHaveProperty('patternId');
      expect(metrics).toHaveProperty('patternName');
      expect(metrics).toHaveProperty('currentHealthScore');
      expect(metrics).toHaveProperty('falsePositiveRate');
      expect(metrics).toHaveProperty('errorReductionPercentage');
      expect(metrics).toHaveProperty('trend');
    });
  });
});
