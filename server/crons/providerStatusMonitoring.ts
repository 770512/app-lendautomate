import { CronJob } from 'cron';
import { notifyOwner } from '../_core/notification';
import { createProviderAlert, formatProviderAlert, shouldNotifyForAlert } from '../../client/src/utils/providerStatusNotifications';

/**
 * Provider Status Monitoring Cron Job
 * Runs every 5 minutes to check provider health and send notifications
 */

interface ProviderHealthCheck {
  name: string;
  check: () => Promise<boolean>;
  lastStatus?: 'available' | 'unavailable' | 'degraded';
  recoveryAttempts?: number;
}

const providers: ProviderHealthCheck[] = [
  {
    name: 'Database',
    check: async () => {
      try {
        // Simple database connectivity check
        const result = await fetch('/api/health/db', { method: 'GET' });
        return result.ok;
      } catch {
        return false;
      }
    },
  },
  {
    name: 'WebSocket',
    check: async () => {
      try {
        // Check WebSocket connectivity
        return new Promise((resolve) => {
          const ws = new WebSocket(`${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`);
          const timeout = setTimeout(() => {
            ws.close();
            resolve(false);
          }, 5000);

          ws.onopen = () => {
            clearTimeout(timeout);
            ws.close();
            resolve(true);
          };

          ws.onerror = () => {
            clearTimeout(timeout);
            resolve(false);
          };
        });
      } catch {
        return false;
      }
    },
  },
  {
    name: 'RealtimeNotifications',
    check: async () => {
      try {
        // Check if Socket.IO is available
        const result = await fetch('/api/health/realtime', { method: 'GET' });
        return result.ok;
      } catch {
        return false;
      }
    },
  },
  {
    name: 'OAuth',
    check: async () => {
      try {
        // Check OAuth server connectivity
        const result = await fetch('/api/health/oauth', { method: 'GET' });
        return result.ok;
      } catch {
        return false;
      }
    },
  },
];

/**
 * Check all providers and send notifications if status changes
 */
async function checkProviderHealth() {
  console.log('[ProviderMonitoring] Starting health check at', new Date().toISOString());

  for (const provider of providers) {
    try {
      const isHealthy = await provider.check();
      const currentStatus = isHealthy ? 'available' : 'unavailable';

      // Check if status changed
      if (provider.lastStatus !== currentStatus) {
        console.log(`[ProviderMonitoring] ${provider.name} status changed: ${provider.lastStatus} -> ${currentStatus}`);

        // Create alert
        const alert = createProviderAlert(
          provider.name,
          currentStatus,
          currentStatus === 'unavailable' ? 'Health check failed' : 'Provider recovered',
          provider.recoveryAttempts || 0
        );

        // Send notification if needed
        if (shouldNotifyForAlert(alert)) {
          const formatted = formatProviderAlert(alert);
          await notifyOwner({
            title: formatted.title,
            content: formatted.content,
          });

          console.log(`[ProviderMonitoring] Notification sent for ${provider.name}`);
        }

        // Update status
        provider.lastStatus = currentStatus;

        // Reset recovery attempts on recovery
        if (currentStatus === 'available') {
          provider.recoveryAttempts = 0;
        } else {
          provider.recoveryAttempts = (provider.recoveryAttempts || 0) + 1;
        }
      }
    } catch (error) {
      console.error(`[ProviderMonitoring] Error checking ${provider.name}:`, error);
    }
  }

  console.log('[ProviderMonitoring] Health check completed');
}

/**
 * Initialize the provider monitoring cron job
 */
export function initializeProviderMonitoring() {
  // Run every 5 minutes
  const job = new CronJob('*/5 * * * *', async () => {
    try {
      await checkProviderHealth();
    } catch (error) {
      console.error('[ProviderMonitoring] Cron job error:', error);
    }
  });

  job.start();
  console.log('[ProviderMonitoring] Cron job initialized (runs every 5 minutes)');

  return job;
}

/**
 * Get current provider status
 */
export function getProviderStatus() {
  return providers.map((p) => ({
    name: p.name,
    status: p.lastStatus || 'unknown',
    recoveryAttempts: p.recoveryAttempts || 0,
  }));
}

/**
 * Manually trigger a health check
 */
export async function triggerHealthCheck() {
  return checkProviderHealth();
}
