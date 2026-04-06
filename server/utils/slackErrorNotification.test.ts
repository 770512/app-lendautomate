import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  sendErrorToSlack,
  getSlackConfig,
  testSlackWebhook,
} from './slackErrorNotification';

describe('Slack Error Notification', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getSlackConfig', () => {
    it('should return null if webhook URL is not configured', () => {
      delete process.env.SLACK_ERROR_WEBHOOK_URL;
      const config = getSlackConfig();
      expect(config).toBeNull();
    });

    it('should return config with webhook URL', () => {
      process.env.SLACK_ERROR_WEBHOOK_URL = 'https://hooks.slack.com/services/test';
      const config = getSlackConfig();
      expect(config).toBeDefined();
      expect(config?.webhookUrl).toBe('https://hooks.slack.com/services/test');
    });

    it('should include optional configuration', () => {
      process.env.SLACK_ERROR_WEBHOOK_URL = 'https://hooks.slack.com/services/test';
      process.env.SLACK_ERROR_CHANNEL = '#errors';
      process.env.SLACK_MENTION_ON_CRITICAL = 'true';
      process.env.SLACK_MIN_SEVERITY = 'high';

      const config = getSlackConfig();
      expect(config?.channel).toBe('#errors');
      expect(config?.mentionOnCritical).toBe(true);
      expect(config?.minSeverity).toBe('high');
    });
  });

  describe('sendErrorToSlack', () => {
    const mockConfig = {
      webhookUrl: 'https://hooks.slack.com/services/test',
      minSeverity: 'high' as const,
    };

    it('should not send if error severity is below threshold', async () => {
      const fetchSpy = vi.spyOn(global, 'fetch' as any).mockResolvedValue({
        ok: true,
      });

      const error = {
        errorType: 'ValidationError',
        errorMessage: 'Invalid input',
        affectedPage: '/form',
        severity: 'low' as const,
        timestamp: new Date().toISOString(),
      };

      const result = await sendErrorToSlack(error, mockConfig);
      expect(result).toBe(false);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('should send error to Slack for high severity', async () => {
      const fetchSpy = vi.spyOn(global, 'fetch' as any).mockResolvedValue({
        ok: true,
      });

      const error = {
        errorType: 'ContextError',
        errorMessage: 'useHelp must be used within HelpProvider',
        affectedPage: '/login',
        severity: 'high' as const,
        timestamp: new Date().toISOString(),
      };

      const result = await sendErrorToSlack(error, mockConfig);
      expect(result).toBe(true);
      expect(fetchSpy).toHaveBeenCalledWith(mockConfig.webhookUrl, expect.any(Object));
    });

    it('should send error to Slack for critical severity', async () => {
      const fetchSpy = vi.spyOn(global, 'fetch' as any).mockResolvedValue({
        ok: true,
      });

      const error = {
        errorType: 'DatabaseError',
        errorMessage: 'Connection failed',
        affectedPage: '/dashboard',
        severity: 'critical' as const,
        timestamp: new Date().toISOString(),
      };

      const result = await sendErrorToSlack(error, mockConfig);
      expect(result).toBe(true);
      expect(fetchSpy).toHaveBeenCalled();
    });

    it('should include mention for critical errors when configured', async () => {
      const fetchSpy = vi.spyOn(global, 'fetch' as any).mockResolvedValue({
        ok: true,
      });

      const configWithMention = {
        ...mockConfig,
        mentionOnCritical: true,
      };

      const error = {
        errorType: 'SystemError',
        errorMessage: 'System failure',
        affectedPage: '/admin',
        severity: 'critical' as const,
        timestamp: new Date().toISOString(),
      };

      await sendErrorToSlack(error, configWithMention);

      const callArgs = fetchSpy.mock.calls[0];
      const body = JSON.parse(callArgs[1].body);
      expect(body.attachments[0].pretext).toContain('Critical error detected');
    });

    it('should handle fetch errors gracefully', async () => {
      vi.spyOn(global, 'fetch' as any).mockRejectedValue(new Error('Network error'));

      const error = {
        errorType: 'TestError',
        errorMessage: 'Test',
        affectedPage: '/test',
        severity: 'high' as const,
        timestamp: new Date().toISOString(),
      };

      const result = await sendErrorToSlack(error, mockConfig);
      expect(result).toBe(false);
    });

    it('should handle non-ok responses', async () => {
      vi.spyOn(global, 'fetch' as any).mockResolvedValue({
        ok: false,
        statusText: 'Unauthorized',
      });

      const error = {
        errorType: 'TestError',
        errorMessage: 'Test',
        affectedPage: '/test',
        severity: 'high' as const,
        timestamp: new Date().toISOString(),
      };

      const result = await sendErrorToSlack(error, mockConfig);
      expect(result).toBe(false);
    });
  });

  describe('testSlackWebhook', () => {
    it('should return true for successful webhook test', async () => {
      vi.spyOn(global, 'fetch' as any).mockResolvedValue({
        ok: true,
      });

      const result = await testSlackWebhook('https://hooks.slack.com/services/test');
      expect(result).toBe(true);
    });

    it('should return false for failed webhook test', async () => {
      vi.spyOn(global, 'fetch' as any).mockResolvedValue({
        ok: false,
      });

      const result = await testSlackWebhook('https://hooks.slack.com/services/test');
      expect(result).toBe(false);
    });

    it('should return false on network error', async () => {
      vi.spyOn(global, 'fetch' as any).mockRejectedValue(new Error('Network error'));

      const result = await testSlackWebhook('https://hooks.slack.com/services/test');
      expect(result).toBe(false);
    });
  });
});
