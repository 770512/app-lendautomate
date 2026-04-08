import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Configure notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export interface NotificationPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
  type?: 'alert' | 'reminder' | 'update' | 'payment';
  priority?: 'high' | 'normal' | 'low';
}

export interface AlertNotification extends NotificationPayload {
  type: 'alert';
  alertId: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
}

export interface ReminderNotification extends NotificationPayload {
  type: 'reminder';
  reminderId: string;
  reminderType: 'overdue_payment' | 'promised_payment_due' | 'collection_call_due';
}

export interface PaymentNotification extends NotificationPayload {
  type: 'payment';
  loanId: string;
  paymentStatus: 'promised' | 'received' | 'overdue' | 'arrangement_broken';
}

class FCMService {
  private expoPushToken: string | null = null;
  private notificationListeners: ((notification: Notifications.Notification) => void)[] = [];

  /**
   * Initialize FCM and request permissions
   */
  async initialize(): Promise<string | null> {
    try {
      // Check if device is physical
      if (!Device.isDevice) {
        console.warn('FCM: Must use physical device for push notifications');
        return null;
      }

      // Request notification permissions
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        console.warn('FCM: Failed to get push token for push notification!');
        return null;
      }

      // Get Expo push token
      const projectId = Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
      if (!projectId) {
        console.error('FCM: Project ID not found in config');
        return null;
      }

      const token = await Notifications.getExpoPushTokenAsync({ projectId });
      this.expoPushToken = token.data;

      console.log('FCM: Expo push token:', this.expoPushToken);

      // Configure Android notification channel
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'default',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#FF231F7C',
          sound: 'default',
        });

        // Create high-priority channel for critical alerts
        await Notifications.setNotificationChannelAsync('critical', {
          name: 'Critical Alerts',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 500, 500, 500],
          lightColor: '#FF0000',
          sound: 'default',
          bypassDnd: true,
        });

        // Create reminder channel
        await Notifications.setNotificationChannelAsync('reminders', {
          name: 'Reminders',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          sound: 'default',
        });
      }

      return this.expoPushToken;
    } catch (error) {
      console.error('FCM: Initialization error:', error);
      return null;
    }
  }

  /**
   * Get current push token
   */
  getToken(): string | null {
    return this.expoPushToken;
  }

  /**
   * Send local notification (for testing or offline scenarios)
   */
  async sendLocalNotification(notification: NotificationPayload): Promise<string> {
    try {
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: notification.title,
          body: notification.body,
          data: notification.data || {},
          sound: 'default',
          badge: 1,
        },
        trigger: null, // Send immediately
      });

      console.log('FCM: Local notification sent:', notificationId);
      return notificationId;
    } catch (error) {
      console.error('FCM: Send local notification error:', error);
      throw error;
    }
  }

  /**
   * Schedule a notification for a specific time
   */
  async scheduleNotification(
    notification: NotificationPayload,
    triggerDate: Date
  ): Promise<string> {
    try {
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: notification.title,
          body: notification.body,
          data: notification.data || {},
          sound: 'default',
          badge: 1,
        },
        trigger: triggerDate,
      });

      console.log('FCM: Notification scheduled:', notificationId);
      return notificationId;
    } catch (error) {
      console.error('FCM: Schedule notification error:', error);
      throw error;
    }
  }

  /**
   * Send alert notification (high priority)
   */
  async sendAlertNotification(alert: AlertNotification): Promise<string> {
    const channelId = alert.severity === 'critical' ? 'critical' : 'default';

    return this.sendLocalNotification({
      ...alert,
      priority: 'high',
    });
  }

  /**
   * Send reminder notification
   */
  async sendReminderNotification(reminder: ReminderNotification): Promise<string> {
    const reminderTypeLabels: Record<string, string> = {
      overdue_payment: '💰 Overdue Payment',
      promised_payment_due: '📅 Promised Payment Due',
      collection_call_due: '📞 Collection Call Due',
    };

    return this.sendLocalNotification({
      ...reminder,
      title: reminderTypeLabels[reminder.reminderType] || reminder.title,
      priority: 'high',
    });
  }

  /**
   * Send payment notification
   */
  async sendPaymentNotification(payment: PaymentNotification): Promise<string> {
    const statusEmojis: Record<string, string> = {
      promised: '✋',
      received: '✅',
      overdue: '⚠️',
      arrangement_broken: '❌',
    };

    const statusLabels: Record<string, string> = {
      promised: 'Payment Promised',
      received: 'Payment Received',
      overdue: 'Payment Overdue',
      arrangement_broken: 'Arrangement Broken',
    };

    return this.sendLocalNotification({
      ...payment,
      title: `${statusEmojis[payment.paymentStatus]} ${statusLabels[payment.paymentStatus]}`,
      priority: payment.paymentStatus === 'overdue' ? 'high' : 'normal',
    });
  }

  /**
   * Listen to incoming notifications
   */
  onNotificationReceived(callback: (notification: Notifications.Notification) => void): void {
    const subscription = Notifications.addNotificationReceivedListener(callback);
    this.notificationListeners.push(callback);
  }

  /**
   * Listen to notification responses (when user taps notification)
   */
  onNotificationResponse(
    callback: (response: Notifications.NotificationResponse) => void
  ): (() => void) {
    return Notifications.addNotificationResponseReceivedListener(callback).remove;
  }

  /**
   * Cancel a scheduled notification
   */
  async cancelNotification(notificationId: string): Promise<void> {
    try {
      await Notifications.cancelScheduledNotificationAsync(notificationId);
      console.log('FCM: Notification cancelled:', notificationId);
    } catch (error) {
      console.error('FCM: Cancel notification error:', error);
    }
  }

  /**
   * Cancel all scheduled notifications
   */
  async cancelAllNotifications(): Promise<void> {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      console.log('FCM: All notifications cancelled');
    } catch (error) {
      console.error('FCM: Cancel all notifications error:', error);
    }
  }

  /**
   * Get all scheduled notifications
   */
  async getScheduledNotifications(): Promise<Notifications.NotificationRequest[]> {
    try {
      return await Notifications.getAllScheduledNotificationsAsync();
    } catch (error) {
      console.error('FCM: Get scheduled notifications error:', error);
      return [];
    }
  }

  /**
   * Send overdue payment alert
   */
  async sendOverduePaymentAlert(loanId: number, daysOverdue: number): Promise<string> {
    return this.sendAlertNotification({
      type: 'alert',
      alertId: `overdue_${loanId}_${Date.now()}`,
      severity: daysOverdue > 30 ? 'critical' : 'high',
      title: '⚠️ Overdue Payment Alert',
      body: `Loan #${loanId} is ${daysOverdue} days overdue. Immediate action required.`,
      data: {
        loanId: loanId.toString(),
        daysOverdue: daysOverdue.toString(),
        actionType: 'view_loan',
      },
    });
  }

  /**
   * Send promised payment due reminder
   */
  async sendPromisedPaymentReminder(
    loanId: number,
    amount: number,
    dueDate: string
  ): Promise<string> {
    return this.sendReminderNotification({
      type: 'reminder',
      reminderId: `promised_${loanId}_${Date.now()}`,
      reminderType: 'promised_payment_due',
      title: '📅 Promised Payment Due',
      body: `Borrower promised $${amount} payment on ${new Date(dueDate).toLocaleDateString()}`,
      data: {
        loanId: loanId.toString(),
        amount: amount.toString(),
        dueDate,
        actionType: 'view_arrangement',
      },
    });
  }

  /**
   * Send collection call due reminder
   */
  async sendCollectionCallReminder(loanId: number, borrowerName: string): Promise<string> {
    return this.sendReminderNotification({
      type: 'reminder',
      reminderId: `collection_${loanId}_${Date.now()}`,
      reminderType: 'collection_call_due',
      title: '📞 Collection Call Due',
      body: `Time to call ${borrowerName} regarding Loan #${loanId}`,
      data: {
        loanId: loanId.toString(),
        borrowerName,
        actionType: 'start_call',
      },
    });
  }

  /**
   * Send payment received notification
   */
  async sendPaymentReceivedNotification(
    loanId: number,
    amount: number,
    borrowerName: string
  ): Promise<string> {
    return this.sendPaymentNotification({
      type: 'payment',
      paymentStatus: 'received',
      loanId: loanId.toString(),
      title: '✅ Payment Received',
      body: `${borrowerName} paid $${amount} on Loan #${loanId}`,
      data: {
        loanId: loanId.toString(),
        amount: amount.toString(),
        borrowerName,
        actionType: 'view_payment',
      },
    });
  }

  /**
   * Clean up listeners
   */
  cleanup(): void {
    this.notificationListeners = [];
  }
}

// Export singleton instance
export const fcmService = new FCMService();
