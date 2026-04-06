import { describe, it, expect, beforeEach } from 'vitest';
import {
  createProviderAlert,
  formatProviderAlert,
  shouldNotifyForAlert,
  getRecoverySuggestions,
  formatAlertForLog,
  type ProviderStatusAlert,
} from './providerStatusNotifications';

describe('providerStatusNotifications', () => {
  let alert: ProviderStatusAlert;

  beforeEach(() => {
    alert = {
      providerName: 'TestProvider',
      status: 'unavailable',
      reason: 'Connection timeout',
      recoveryAttempts: 3,
      timestamp: new Date('2026-04-06T11:00:00Z'),
    };
  });

  describe('createProviderAlert', () => {
    it('should create an alert with all properties', () => {
      const result = createProviderAlert(
        'HelpProvider',
        'unavailable',
        'Context not initialized',
        2
      );

      expect(result.providerName).toBe('HelpProvider');
      expect(result.status).toBe('unavailable');
      expect(result.reason).toBe('Context not initialized');
      expect(result.recoveryAttempts).toBe(2);
      expect(result.timestamp).toBeInstanceOf(Date);
    });

    it('should create an alert with minimal properties', () => {
      const result = createProviderAlert('TestProvider', 'available');

      expect(result.providerName).toBe('TestProvider');
      expect(result.status).toBe('available');
      expect(result.reason).toBeUndefined();
      expect(result.recoveryAttempts).toBeUndefined();
    });
  });

  describe('formatProviderAlert', () => {
    it('should format unavailable alert with warning emoji', () => {
      const formatted = formatProviderAlert(alert);

      expect(formatted.title).toContain('⚠️');
      expect(formatted.title).toContain('Critical');
      expect(formatted.title).toContain('TestProvider');
      expect(formatted.content).toContain('unavailable');
      expect(formatted.content).toContain('Connection timeout');
    });

    it('should include recovery suggestions in unavailable alert', () => {
      const formatted = formatProviderAlert(alert);

      expect(formatted.content).toContain('Recovery Suggestions');
      expect(formatted.content).toContain('Provider Health Dashboard');
      expect(formatted.content).toContain('/admin/provider-health');
    });

    it('should format degraded alert with warning emoji', () => {
      const degradedAlert = { ...alert, status: 'degraded' as const };
      const formatted = formatProviderAlert(degradedAlert);

      expect(formatted.title).toContain('⚡');
      expect(formatted.title).toContain('Warning');
      expect(formatted.content).toContain('degraded');
    });

    it('should format available alert with check emoji', () => {
      const availableAlert = { ...alert, status: 'available' as const };
      const formatted = formatProviderAlert(availableAlert);

      expect(formatted.title).toContain('✓');
      expect(formatted.title).toContain('Recovered');
      expect(formatted.content).toContain('normal operation');
    });

    it('should include recovery attempts in formatted alert', () => {
      const formatted = formatProviderAlert(alert);

      expect(formatted.content).toContain('Recovery attempts: 3');
    });
  });

  describe('shouldNotifyForAlert', () => {
    it('should return true for unavailable status', () => {
      const result = shouldNotifyForAlert(alert);
      expect(result).toBe(true);
    });

    it('should return true for degraded status', () => {
      const degradedAlert = { ...alert, status: 'degraded' as const };
      const result = shouldNotifyForAlert(degradedAlert);
      expect(result).toBe(true);
    });

    it('should return false for available status', () => {
      const availableAlert = { ...alert, status: 'available' as const };
      const result = shouldNotifyForAlert(availableAlert);
      expect(result).toBe(false);
    });
  });

  describe('getRecoverySuggestions', () => {
    it('should return specific suggestions for HelpProvider', () => {
      const suggestions = getRecoverySuggestions('HelpProvider');

      expect(Array.isArray(suggestions)).toBe(true);
      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions[0]).toContain('HelpProvider');
    });

    it('should return specific suggestions for RealtimeNotificationProvider', () => {
      const suggestions = getRecoverySuggestions('RealtimeNotificationProvider');

      expect(suggestions.some((s) => s.includes('WebSocket'))).toBe(true);
    });

    it('should return default suggestions for unknown provider', () => {
      const suggestions = getRecoverySuggestions('UnknownProvider');

      expect(Array.isArray(suggestions)).toBe(true);
      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions[0]).toContain('provider initialization');
    });

    it('should return suggestions for AuthContext', () => {
      const suggestions = getRecoverySuggestions('AuthContext');

      expect(suggestions.some((s) => s.includes('authentication'))).toBe(true);
    });
  });

  describe('formatAlertForLog', () => {
    it('should format alert as log string', () => {
      const formatted = formatAlertForLog(alert);

      expect(typeof formatted).toBe('string');
      expect(formatted).toContain('Provider Status Alert');
      expect(formatted).toContain('TestProvider');
      expect(formatted).toContain('unavailable');
    });

    it('should include timestamp in log format', () => {
      const formatted = formatAlertForLog(alert);

      expect(formatted).toContain('2026-04-06T11:00:00.000Z');
    });

    it('should include reason in log if present', () => {
      const formatted = formatAlertForLog(alert);

      expect(formatted).toContain('Connection timeout');
    });

    it('should include recovery attempts in log if present', () => {
      const formatted = formatAlertForLog(alert);

      expect(formatted).toContain('Recovery Attempts: 3');
    });

    it('should omit reason if not present', () => {
      const alertWithoutReason = { ...alert, reason: undefined };
      const formatted = formatAlertForLog(alertWithoutReason);

      expect(formatted).not.toContain('Reason:');
    });

    it('should omit recovery attempts if not present', () => {
      const alertWithoutAttempts = { ...alert, recoveryAttempts: undefined };
      const formatted = formatAlertForLog(alertWithoutAttempts);

      expect(formatted).not.toContain('Recovery Attempts:');
    });
  });
});
