// Offline Service for Mobile Compliance Dashboard
// Handles offline data caching, sync, and real-time alerts

interface OfflineData {
  violations: Array<{
    id: string;
    type: string;
    loanId: string;
    status: string;
    timestamp: string;
  }>;
  loans: Array<{
    id: string;
    borrowerName: string;
    status: string;
    complianceScore: number;
  }>;
  alerts: Array<{
    id: string;
    type: string;
    severity: string;
    title: string;
    timestamp: string;
  }>;
}

interface PendingChange {
  type: 'review' | 'remediate' | 'escalate';
  violationId: string;
  timestamp: string;
  notes?: string;
}

class OfflineService {
  private dbName = 'ComplianceOfficerDB';
  private storeName = 'offlineData';
  private changesStoreName = 'pendingChanges';
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, 1);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(this.changesStoreName)) {
          db.createObjectStore(this.changesStoreName, { keyPath: 'id', autoIncrement: true });
        }
      };
    });
  }

  async saveOfflineData(data: OfflineData): Promise<void> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);

      const dataWithTimestamp = {
        id: 'offlineData',
        ...data,
        lastSyncTime: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
      };

      const request = store.put(dataWithTimestamp);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  async getOfflineData(): Promise<OfflineData | null> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.get('offlineData');

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const result = request.result;
        if (result && result.expiresAt && new Date(result.expiresAt) > new Date()) {
          resolve(result);
        } else {
          resolve(null);
        }
      };
    });
  }

  async addPendingChange(change: PendingChange): Promise<void> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.changesStoreName], 'readwrite');
      const store = transaction.objectStore(this.changesStoreName);
      const request = store.add(change);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  async getPendingChanges(): Promise<PendingChange[]> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.changesStoreName], 'readonly');
      const store = transaction.objectStore(this.changesStoreName);
      const request = store.getAll();

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
  }

  async clearPendingChanges(): Promise<void> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.changesStoreName], 'readwrite');
      const store = transaction.objectStore(this.changesStoreName);
      const request = store.clear();

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  isOnline(): boolean {
    return navigator.onLine;
  }

  onOnline(callback: () => void): void {
    window.addEventListener('online', callback);
  }

  onOffline(callback: () => void): void {
    window.addEventListener('offline', callback);
  }
}

// Real-Time Alerts Service
class RealTimeAlertsService {
  private eventSource: EventSource | null = null;
  private listeners: Map<string, Set<(data: any) => void>> = new Map();

  connect(apiUrl: string, apiKey: string): void {
    const url = new URL(`${apiUrl}/api/alerts/stream`);
    url.searchParams.append('apiKey', apiKey);

    this.eventSource = new EventSource(url.toString());

    this.eventSource.addEventListener('alert', (event) => {
      const data = JSON.parse(event.data);
      this.emit('alert', data);
    });

    this.eventSource.addEventListener('violation', (event) => {
      const data = JSON.parse(event.data);
      this.emit('violation', data);
    });

    this.eventSource.addEventListener('remediation', (event) => {
      const data = JSON.parse(event.data);
      this.emit('remediation', data);
    });

    this.eventSource.onerror = () => {
      this.reconnect(apiUrl, apiKey);
    };
  }

  private reconnect(apiUrl: string, apiKey: string): void {
    setTimeout(() => {
      this.connect(apiUrl, apiKey);
    }, 5000);
  }

  on(eventType: string, callback: (data: any) => void): void {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }
    this.listeners.get(eventType)!.add(callback);
  }

  off(eventType: string, callback: (data: any) => void): void {
    if (this.listeners.has(eventType)) {
      this.listeners.get(eventType)!.delete(callback);
    }
  }

  private emit(eventType: string, data: any): void {
    if (this.listeners.has(eventType)) {
      this.listeners.get(eventType)!.forEach((callback) => {
        callback(data);
      });
    }
  }

  disconnect(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }
}

// Push Notifications Service
class PushNotificationsService {
  async requestPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
      console.warn('Notifications not supported');
      return 'denied';
    }

    if (Notification.permission === 'granted') {
      return 'granted';
    }

    return Notification.requestPermission();
  }

  async subscribeToPushNotifications(vapidPublicKey: string): Promise<PushSubscription | null> {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      console.warn('Push notifications not supported');
      return null;
    }

    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: this.urlBase64ToUint8Array(vapidPublicKey),
      });

      return subscription;
    } catch (error) {
      console.error('Failed to subscribe to push notifications:', error);
      return null;
    }
  }

  private urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }

    return outputArray;
  }

  showNotification(title: string, options?: NotificationOptions): void {
    if (Notification.permission === 'granted') {
      new Notification(title, {
        icon: '/logo.png',
        badge: '/badge.png',
        ...options,
      });
    }
  }
}

// Export singleton instances
export const offlineService = new OfflineService();
export const realTimeAlertsService = new RealTimeAlertsService();
export const pushNotificationsService = new PushNotificationsService();

// Initialize offline service on app load
if (typeof window !== 'undefined') {
  offlineService.init().catch(console.error);

  // Listen for online/offline events
  offlineService.onOnline(() => {
    console.log('App is online');
    // Trigger sync of pending changes
  });

  offlineService.onOffline(() => {
    console.log('App is offline');
  });
}
