import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { trpc } from '../lib/trpc';

export interface NotificationPayload {
  type: 'collection_call_reminder' | 'overdue_payment' | 'promised_payment_due' | 'deal_update' | 'condition_approved' | 'document_uploaded';
  title: string;
  body: string;
  data: Record<string, any>;
  priority?: 'high' | 'normal';
}

export interface LocalNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  timestamp: Date;
  read: boolean;
  actionUrl?: string;
  data?: Record<string, any>;
}

class NotificationService {
  private notificationListener: Notifications.Subscription | null = null;
  private responseListener: Notifications.Subscription | null = null;
  private localNotifications: Map<string, LocalNotification> = new Map();

  /**
   * Initialize notification service and request permissions
   */
  async initialize(): Promise<string | null> {
    try {
      // Set notification handler
      Notifications.setNotificationHandler({
        handleNotification: async (notification) => {
          return {
            shouldShowAlert: true,
            shouldPlaySound: true,
            shouldSetBadge: true,
          };
        },
      });

      // Request permissions
      if (Device.isDevice) {
        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;

        if (existingStatus !== 'granted') {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }

        if (finalStatus !== 'granted') {
          console.warn('Failed to get push token for push notification!');
          return null;
        }

        // Get FCM token
        const token = await this.getFCMToken();
        return token;
      } else {
        console.warn('Must use physical device for push notifications');
        return null;
      }
    } catch (error) {
      console.error('Error initializing notifications:', error);
      return null;
    }
  }

  /**
   * Get FCM token for push notifications
   */
  private async getFCMToken(): Promise<string | null> {
    try {
      const projectId = Constants.expoConfig?.extra?.eas?.projectId;
      if (!projectId) {
        console.warn('Project ID not found in app config');
        return null;
      }

      const token = await Notifications.getExpoPushTokenAsync({
        projectId,
      });

      return token.data;
    } catch (error) {
      console.error('Error getting FCM token:', error);
      return null;
    }
  }

  /**
   * Register FCM token with backend
   */
  async registerFCMToken(userId: number, token: string): Promise<void> {
    try {
      // Send token to backend for storage
      // This would be a tRPC mutation call
      console.log(`Registered FCM token for user ${userId}: ${token}`);
    } catch (error) {
      console.error('Error registering FCM token:', error);
    }
  }

  /**
   * Start listening for notifications
   */
  startListening(onNotificationReceived: (notification: LocalNotification) => void): void {
    // Listen for notifications when app is in foreground
    this.notificationListener = Notifications.addNotificationReceivedListener((notification) => {
      const localNotif = this.parseNotification(notification);
      this.localNotifications.set(localNotif.id, localNotif);
      onNotificationReceived(localNotif);
    });

    // Listen for notification responses (when user taps notification)
    this.responseListener = Notifications.addNotificationResponseReceivedListener((response) => {
      const notification = response.notification;
      const data = notification.request.content.data;

      // Handle notification tap action
      this.handleNotificationTap(data);
    });
  }

  /**
   * Stop listening for notifications
   */
  stopListening(): void {
    if (this.notificationListener) {
      Notifications.removeNotificationSubscription(this.notificationListener);
    }
    if (this.responseListener) {
      Notifications.removeNotificationSubscription(this.responseListener);
    }
  }

  /**
   * Parse remote notification to local format
   */
  private parseNotification(notification: Notifications.Notification): LocalNotification {
    const content = notification.request.content;
    const data = content.data as Record<string, any>;

    return {
      id: notification.request.identifier,
      type: data.type || 'unknown',
      title: content.title || 'Notification',
      body: content.body || '',
      timestamp: new Date(),
      read: false,
      actionUrl: data.actionUrl,
      data,
    };
  }

  /**
   * Handle notification tap action
   */
  private handleNotificationTap(data: Record<string, any>): void {
    const type = data.type as string;

    switch (type) {
      case 'collection_call_reminder':
        // Navigate to collection call screen
        console.log('Navigate to collection call:', data.loanId);
        break;

      case 'overdue_payment':
        // Navigate to overdue payment details
        console.log('Navigate to overdue payment:', data.loanId);
        break;

      case 'promised_payment_due':
        // Navigate to payment arrangement
        console.log('Navigate to payment arrangement:', data.arrangementId);
        break;

      case 'deal_update':
        // Navigate to deal detail
        console.log('Navigate to deal:', data.dealId);
        break;

      case 'condition_approved':
        // Navigate to deal conditions
        console.log('Navigate to conditions:', data.dealId);
        break;

      case 'document_uploaded':
        // Navigate to deal documents
        console.log('Navigate to documents:', data.dealId);
        break;

      default:
        console.warn('Unknown notification type:', type);
    }
  }

  /**
   * Send local notification (for testing or offline scenarios)
   */
  async sendLocalNotification(payload: NotificationPayload): Promise<void> {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: payload.title,
          body: payload.body,
          data: payload.data,
          sound: 'default',
          badge: 1,
        },
        trigger: { seconds: 1 },
      });
    } catch (error) {
      console.error('Error sending local notification:', error);
    }
  }

  /**
   * Get all local notifications
   */
  getLocalNotifications(): LocalNotification[] {
    return Array.from(this.localNotifications.values()).sort(
      (a, b) => b.timestamp.getTime() - a.timestamp.getTime()
    );
  }

  /**
   * Mark notification as read
   */
  markAsRead(notificationId: string): void {
    const notification = this.localNotifications.get(notificationId);
    if (notification) {
      notification.read = true;
    }
  }

  /**
   * Clear all notifications
   */
  clearAllNotifications(): void {
    this.localNotifications.clear();
  }

  /**
   * Get unread notification count
   */
  getUnreadCount(): number {
    return Array.from(this.localNotifications.values()).filter((n) => !n.read).length;
  }

  /**
   * Handle collection call reminder
   */
  async handleCollectionCallReminder(loanId: number, borrowerName: string): Promise<void> {
    await this.sendLocalNotification({
      type: 'collection_call_reminder',
      title: 'Collection Call Reminder',
      body: `Time to call ${borrowerName} regarding loan #${loanId}`,
      priority: 'high',
      data: { loanId, borrowerName, actionUrl: `/collection-calls/${loanId}` },
    });
  }

  /**
   * Handle overdue payment alert
   */
  async handleOverduePaymentAlert(loanId: number, borrowerName: string, dpd: number): Promise<void> {
    await this.sendLocalNotification({
      type: 'overdue_payment',
      title: 'Overdue Payment Alert',
      body: `${borrowerName}'s loan is ${dpd} days past due. Immediate action required.`,
      priority: 'high',
      data: { loanId, borrowerName, dpd, actionUrl: `/delinquent-loans/${loanId}` },
    });
  }

  /**
   * Handle promised payment due reminder
   */
  async handlePromisedPaymentDueReminder(
    arrangementId: number,
    borrowerName: string,
    dueDate: Date
  ): Promise<void> {
    const daysUntilDue = Math.ceil(
      (dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    );

    await this.sendLocalNotification({
      type: 'promised_payment_due',
      title: 'Promised Payment Due Soon',
      body: `${borrowerName}'s promised payment is due in ${daysUntilDue} day${daysUntilDue !== 1 ? 's' : ''}`,
      priority: 'normal',
      data: { arrangementId, borrowerName, dueDate: dueDate.toISOString(), actionUrl: `/payment-arrangements/${arrangementId}` },
    });
  }

  /**
   * Handle deal update notification
   */
  async handleDealUpdateNotification(dealId: number, updateType: string, details: string): Promise<void> {
    await this.sendLocalNotification({
      type: 'deal_update',
      title: 'Deal Update',
      body: `${updateType}: ${details}`,
      priority: 'normal',
      data: { dealId, updateType, details, actionUrl: `/deals/${dealId}` },
    });
  }

  /**
   * Handle condition approved notification
   */
  async handleConditionApprovedNotification(dealId: number, conditionName: string): Promise<void> {
    await this.sendLocalNotification({
      type: 'condition_approved',
      title: 'Condition Approved',
      body: `Condition "${conditionName}" has been approved`,
      priority: 'normal',
      data: { dealId, conditionName, actionUrl: `/deals/${dealId}/conditions` },
    });
  }

  /**
   * Handle document uploaded notification
   */
  async handleDocumentUploadedNotification(dealId: number, documentName: string): Promise<void> {
    await this.sendLocalNotification({
      type: 'document_uploaded',
      title: 'Document Uploaded',
      body: `New document: ${documentName}`,
      priority: 'normal',
      data: { dealId, documentName, actionUrl: `/deals/${dealId}/documents` },
    });
  }
}

export const notificationService = new NotificationService();
