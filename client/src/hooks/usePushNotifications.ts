import { useEffect, useState, useCallback } from 'react';

/**
 * Custom hook for managing Web Push notifications
 * 
 * Features:
 * - Subscribe/unsubscribe from push notifications
 * - Manage notification preferences
 * - Handle permission requests
 * - Track subscription status
 */

export interface NotificationPreferences {
  modificationApprovals: boolean;
  paymentReminders: boolean;
  rateAlerts: boolean;
  signatureRequests: boolean;
  restructuringUpdates: boolean;
}

export interface PushSubscriptionStatus {
  isSupported: boolean;
  isSubscribed: boolean;
  isLoading: boolean;
  permission: NotificationPermission;
  error: string | null;
}

export function usePushNotifications() {
  const [status, setStatus] = useState<PushSubscriptionStatus>({
    isSupported: 'serviceWorker' in navigator && 'PushManager' in window,
    isSubscribed: false,
    isLoading: false,
    permission: 'default',
    error: null,
  });

  const [preferences, setPreferences] = useState<NotificationPreferences>({
    modificationApprovals: true,
    paymentReminders: true,
    rateAlerts: true,
    signatureRequests: true,
    restructuringUpdates: true,
  });

  // Check current subscription status on mount
  useEffect(() => {
    if (!status.isSupported) return;

    const checkSubscription = async () => {
      try {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        
        setStatus((prev) => ({
          ...prev,
          isSubscribed: !!subscription,
          permission: Notification.permission,
        }));

        // Load preferences from localStorage
        const savedPreferences = localStorage.getItem('pushPreferences');
        if (savedPreferences) {
          setPreferences(JSON.parse(savedPreferences));
        }
      } catch (error) {
        console.error('[Push Notifications] Error checking subscription:', error);
        setStatus((prev) => ({
          ...prev,
          error: 'Failed to check subscription status',
        }));
      }
    };

    checkSubscription();
  }, [status.isSupported]);

  // Request notification permission
  const requestPermission = useCallback(async () => {
    if (!status.isSupported) {
      setStatus((prev) => ({
        ...prev,
        error: 'Push notifications not supported',
      }));
      return false;
    }

    try {
      const permission = await Notification.requestPermission();
      setStatus((prev) => ({
        ...prev,
        permission,
      }));
      return permission === 'granted';
    } catch (error) {
      console.error('[Push Notifications] Error requesting permission:', error);
      setStatus((prev) => ({
        ...prev,
        error: 'Failed to request permission',
      }));
      return false;
    }
  }, [status.isSupported]);

  // Subscribe to push notifications
  const subscribe = useCallback(async () => {
    if (!status.isSupported) {
      setStatus((prev) => ({
        ...prev,
        error: 'Push notifications not supported',
      }));
      return false;
    }

    setStatus((prev) => ({ ...prev, isLoading: true }));

    try {
      // Request permission if not granted
      if (Notification.permission !== 'granted') {
        const granted = await requestPermission();
        if (!granted) {
          setStatus((prev) => ({
            ...prev,
            isLoading: false,
            error: 'Notification permission denied',
          }));
          return false;
        }
      }

      // Get service worker registration
      const registration = await navigator.serviceWorker.ready;

      // Get VAPID public key
      const vapidPublicKey = process.env.VITE_VAPID_PUBLIC_KEY;
      if (!vapidPublicKey) {
        throw new Error('VAPID public key not configured');
      }

      // Subscribe to push manager
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });

      // Send subscription to server
      const response = await fetch('/api/trpc/notifications.subscribeToPush', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscription: subscription.toJSON(),
          preferences,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to save subscription');
      }

      setStatus((prev) => ({
        ...prev,
        isSubscribed: true,
        isLoading: false,
        error: null,
      }));

      console.log('[Push Notifications] Successfully subscribed');
      return true;
    } catch (error) {
      console.error('[Push Notifications] Subscription error:', error);
      setStatus((prev) => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : 'Subscription failed',
      }));
      return false;
    }
  }, [status.isSupported, requestPermission, preferences]);

  // Unsubscribe from push notifications
  const unsubscribe = useCallback(async () => {
    setStatus((prev) => ({ ...prev, isLoading: true }));

    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();

      if (subscription) {
        // Unsubscribe from push manager
        await subscription.unsubscribe();

        // Notify server
        await fetch('/api/trpc/notifications.unsubscribeFromPush', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            endpoint: subscription.endpoint,
          }),
        });
      }

      setStatus((prev) => ({
        ...prev,
        isSubscribed: false,
        isLoading: false,
        error: null,
      }));

      console.log('[Push Notifications] Successfully unsubscribed');
      return true;
    } catch (error) {
      console.error('[Push Notifications] Unsubscription error:', error);
      setStatus((prev) => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : 'Unsubscription failed',
      }));
      return false;
    }
  }, []);

  // Update notification preferences
  const updatePreferences = useCallback(
    async (newPreferences: Partial<NotificationPreferences>) => {
      const updated = { ...preferences, ...newPreferences };
      setPreferences(updated);

      // Save to localStorage
      localStorage.setItem('pushPreferences', JSON.stringify(updated));

      // Send to server
      try {
        await fetch('/api/trpc/notifications.updatePreferences', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated),
        });
      } catch (error) {
        console.error('[Push Notifications] Error updating preferences:', error);
      }
    },
    [preferences]
  );

  return {
    status,
    preferences,
    requestPermission,
    subscribe,
    unsubscribe,
    updatePreferences,
  };
}

/**
 * Convert VAPID public key from base64 to Uint8Array
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }

  return outputArray;
}

/**
 * Hook for displaying push notification status
 */
export function usePushNotificationStatus() {
  const { status, preferences, subscribe, unsubscribe, updatePreferences } =
    usePushNotifications();

  return {
    isSupported: status.isSupported,
    isSubscribed: status.isSubscribed,
    isLoading: status.isLoading,
    permission: status.permission,
    error: status.error,
    preferences,
    subscribe,
    unsubscribe,
    updatePreferences,
    statusMessage: !status.isSupported
      ? 'Push notifications not supported on this device'
      : status.isSubscribed
      ? 'Push notifications enabled'
      : status.permission === 'denied'
      ? 'Push notifications blocked. Enable in browser settings.'
      : 'Push notifications disabled',
  };
}
