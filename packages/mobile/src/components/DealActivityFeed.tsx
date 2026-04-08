import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import * as queries from '../db/queries';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

export interface DealActivity {
  id: number;
  dealId: number;
  type: 'note' | 'condition' | 'document' | 'status_change' | 'comment' | 'assignment';
  title: string;
  description: string;
  actor: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

interface DealActivityFeedProps {
  dealId: number;
  onRefresh?: () => Promise<void>;
}

export const DealActivityFeed: React.FC<DealActivityFeedProps> = ({ dealId, onRefresh }) => {
  const [activities, setActivities] = useState<DealActivity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const networkStatus = useNetworkStatus();

  useEffect(() => {
    loadActivities();
  }, [dealId]);

  const loadActivities = async () => {
    setIsLoading(true);
    try {
      const data = await queries.getDealActivities(dealId);
      setActivities(data);
    } catch (error) {
      console.error('Load activities error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      if (onRefresh) {
        await onRefresh();
      } else {
        await loadActivities();
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  const getActivityIcon = (type: string): string => {
    switch (type) {
      case 'note':
        return '📝';
      case 'condition':
        return '✅';
      case 'document':
        return '📄';
      case 'status_change':
        return '🔄';
      case 'comment':
        return '💬';
      case 'assignment':
        return '👤';
      default:
        return '•';
    }
  };

  const getActivityColor = (type: string): string => {
    switch (type) {
      case 'note':
        return '#3b82f6';
      case 'condition':
        return '#10b981';
      case 'document':
        return '#f59e0b';
      case 'status_change':
        return '#8b5cf6';
      case 'comment':
        return '#ec4899';
      case 'assignment':
        return '#06b6d4';
      default:
        return '#6b7280';
    }
  };

  const formatTime = (timestamp: string): string => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;

    return date.toLocaleDateString();
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
    >
      {/* Offline Banner */}
      {!networkStatus.isConnected && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineBannerText}>📡 Offline - Showing cached activities</Text>
        </View>
      )}

      {activities.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📋</Text>
          <Text style={styles.emptyTitle}>No Activity Yet</Text>
          <Text style={styles.emptyText}>Activity will appear here as you work on this deal</Text>
        </View>
      ) : (
        <View style={styles.timeline}>
          {/* Timeline Line */}
          <View style={styles.timelineLineContainer}>
            <View style={styles.timelineLine} />
          </View>

          {/* Activity Items */}
          {activities.map((activity, index) => (
            <View key={activity.id} style={styles.activityItemContainer}>
              {/* Timeline Dot */}
              <View
                style={[
                  styles.timelineDot,
                  { backgroundColor: getActivityColor(activity.type) },
                ]}
              >
                <Text style={styles.timelineDotIcon}>{getActivityIcon(activity.type)}</Text>
              </View>

              {/* Activity Card */}
              <View style={styles.activityCard}>
                {/* Header */}
                <View style={styles.activityHeader}>
                  <View style={styles.activityTitleContainer}>
                    <Text style={styles.activityTitle}>{activity.title}</Text>
                    <Text style={styles.activityType}>{activity.type.replace('_', ' ')}</Text>
                  </View>
                  <Text style={styles.activityTime}>{formatTime(activity.timestamp)}</Text>
                </View>

                {/* Description */}
                {activity.description && (
                  <Text style={styles.activityDescription}>{activity.description}</Text>
                )}

                {/* Actor */}
                <View style={styles.activityFooter}>
                  <Text style={styles.activityActor}>by {activity.actor}</Text>
                  <Text style={styles.activityDate}>
                    {new Date(activity.timestamp).toLocaleDateString()} at{' '}
                    {new Date(activity.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>

                {/* Metadata */}
                {activity.metadata && Object.keys(activity.metadata).length > 0 && (
                  <View style={styles.metadataContainer}>
                    {Object.entries(activity.metadata).map(([key, value]) => (
                      <View key={key} style={styles.metadataItem}>
                        <Text style={styles.metadataKey}>{key}:</Text>
                        <Text style={styles.metadataValue}>{String(value)}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  offlineBanner: {
    backgroundColor: '#fef3c7',
    borderBottomWidth: 1,
    borderBottomColor: '#fcd34d',
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginHorizontal: 12,
    marginTop: 12,
    marginBottom: 12,
    borderRadius: 6,
  },
  offlineBannerText: {
    fontSize: 13,
    color: '#92400e',
    fontWeight: '500',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 200,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 13,
    color: '#6b7280',
  },
  timeline: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    position: 'relative',
  },
  timelineLineContainer: {
    position: 'absolute',
    left: 12 + 24, // padding + half dot width
    top: 0,
    bottom: 0,
    width: 2,
  },
  timelineLine: {
    flex: 1,
    backgroundColor: '#e5e7eb',
  },
  activityItemContainer: {
    flexDirection: 'row',
    marginBottom: 24,
    paddingLeft: 16,
  },
  timelineDot: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: -32,
    marginRight: 12,
    borderWidth: 3,
    borderColor: '#f8f9fa',
  },
  timelineDotIcon: {
    fontSize: 20,
  },
  activityCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#e5e7eb',
  },
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  activityTitleContainer: {
    flex: 1,
    marginRight: 8,
  },
  activityTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 2,
  },
  activityType: {
    fontSize: 11,
    color: '#9ca3af',
    fontWeight: '500',
    textTransform: 'capitalize',
  },
  activityTime: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
  },
  activityDescription: {
    fontSize: 13,
    color: '#4b5563',
    lineHeight: 18,
    marginBottom: 8,
  },
  activityFooter: {
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
    paddingTopVertical: 8,
  },
  activityActor: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
    marginBottom: 2,
  },
  activityDate: {
    fontSize: 11,
    color: '#9ca3af',
  },
  metadataContainer: {
    marginTopVertical: 8,
    backgroundColor: '#f9fafb',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  metadataItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 2,
  },
  metadataKey: {
    fontSize: 11,
    color: '#6b7280',
    fontWeight: '500',
  },
  metadataValue: {
    fontSize: 11,
    color: '#1f2937',
    fontWeight: '600',
  },
});
