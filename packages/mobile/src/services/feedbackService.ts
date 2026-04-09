import { trpc } from '../lib/trpc';
import { useAuth } from '../contexts/AuthContext';

export interface FeedbackSubmission {
  type: 'bug' | 'feature_request' | 'performance_issue' | 'general_feedback';
  title: string;
  description: string;
  screenshots?: string[];
  deviceInfo: {
    model: string;
    osVersion: string;
    appVersion: string;
  };
  userEmail: string;
  userId: string;
  timestamp: number;
}

export class FeedbackService {
  static async submitFeedback(feedback: FeedbackSubmission): Promise<void> {
    try {
      // Call tRPC endpoint to submit feedback
      await trpc.mobile.submitFeedback.mutate({
        type: feedback.type,
        title: feedback.title,
        description: feedback.description,
        screenshots: feedback.screenshots || [],
        deviceInfo: feedback.deviceInfo,
        userEmail: feedback.userEmail,
        userId: feedback.userId,
        timestamp: feedback.timestamp,
      });
    } catch (error) {
      console.error('Failed to submit feedback:', error);
      throw error;
    }
  }

  static async getFeedbackHistory(userId: string): Promise<FeedbackSubmission[]> {
    try {
      const history = await trpc.mobile.getFeedbackHistory.query({ userId });
      return history as FeedbackSubmission[];
    } catch (error) {
      console.error('Failed to fetch feedback history:', error);
      return [];
    }
  }

  static async trackFeatureUsage(featureName: string, duration: number): Promise<void> {
    try {
      await trpc.mobile.trackFeatureUsage.mutate({
        featureName,
        duration,
        timestamp: Date.now(),
      });
    } catch (error) {
      console.error('Failed to track feature usage:', error);
    }
  }
}
