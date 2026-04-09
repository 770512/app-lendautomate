import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { LineChart, BarChart, PieChart } from 'react-native-chart-kit';
import { useAuth } from '../../hooks/useAuth';
import { trpc } from '../../lib/trpc';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { db } from '../../db/database';

interface DashboardMetrics {
  totalDeals: number;
  activeDeals: number;
  closedDeals: number;
  pendingConditions: number;
  overdueTasks: number;
  thisMonthClosed: number;
  averageCycleTime: number;
  conversionRate: number;
  recentActivity: ActivityItem[];
  dealsByStatus: DealStatusBreakdown;
  performanceTrend: PerformanceData[];
}

interface ActivityItem {
  id: string;
  type: 'deal_created' | 'deal_closed' | 'condition_approved' | 'document_uploaded';
  title: string;
  timestamp: Date;
  dealId: number;
  dealName: string;
}

interface DealStatusBreakdown {
  prospecting: number;
  qualification: number;
  proposal: number;
  negotiation: number;
  closed: number;
}

interface PerformanceData {
  date: string;
  closed: number;
  revenue: number;
}

export const DashboardScreen: React.FC = () => {
  const { user } = useAuth();
  const { isOnline } = useNetworkStatus();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Fetch dashboard metrics
  const { data: dashboardData, isLoading, refetch } = trpc.mobileDeals.getDashboardMetrics.useQuery(
    { userId: user?.id || 0 },
    { enabled: !!user?.id && isOnline }
  );

  // Load metrics from cache or backend
  useEffect(() => {
    loadMetrics();
  }, [dashboardData, isOnline]);

  const loadMetrics = async () => {
    try {
      setLoading(true);

      if (isOnline && dashboardData) {
        // Use fresh data from backend
        setMetrics(dashboardData);
      } else {
        // Load from local cache
        const cachedMetrics = await db.getDashboardMetrics();
        if (cachedMetrics) {
          setMetrics(cachedMetrics);
        } else {
          // Generate mock metrics for demo
          setMetrics(generateMockMetrics());
        }
      }
    } catch (error) {
      console.error('Error loading metrics:', error);
      setMetrics(generateMockMetrics());
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  if (!metrics) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Unable to load dashboard</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.greeting}>Welcome back, {user?.name}!</Text>
        <Text style={styles.date}>{new Date().toLocaleDateString()}</Text>
      </View>

      {/* Key Metrics Cards */}
      <View style={styles.metricsGrid}>
        <MetricCard
          title="Active Deals"
          value={metrics.activeDeals}
          icon="📋"
          color="#3b82f6"
        />
        <MetricCard
          title="Pending Conditions"
          value={metrics.pendingConditions}
          icon="⏳"
          color="#f59e0b"
        />
        <MetricCard
          title="This Month Closed"
          value={metrics.thisMonthClosed}
          icon="✅"
          color="#10b981"
        />
        <MetricCard
          title="Conversion Rate"
          value={`${metrics.conversionRate}%`}
          icon="📈"
          color="#8b5cf6"
        />
      </View>

      {/* Performance Metrics */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Performance Trend</Text>
        <View style={styles.chartContainer}>
          <LineChart
            data={{
              labels: metrics.performanceTrend.map((d) => d.date),
              datasets: [
                {
                  data: metrics.performanceTrend.map((d) => d.closed),
                  color: (opacity = 1) => `rgba(37, 99, 235, ${opacity})`,
                  strokeWidth: 2,
                },
              ],
            }}
            width={350}
            height={220}
            chartConfig={{
              backgroundColor: '#fff',
              backgroundGradientFrom: '#fff',
              backgroundGradientTo: '#fff',
              decimalPlaces: 0,
              color: (opacity = 1) => `rgba(107, 114, 128, ${opacity})`,
              labelColor: (opacity = 1) => `rgba(107, 114, 128, ${opacity})`,
              style: { borderRadius: 8 },
              propsForDots: {
                r: '4',
                strokeWidth: '2',
                stroke: '#2563eb',
              },
            }}
            bezier
            style={{ marginVertical: 8, borderRadius: 8 }}
          />
        </View>
      </View>

      {/* Deal Status Breakdown */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Deal Pipeline</Text>
        <View style={styles.pipelineGrid}>
          <PipelineCard
            label="Prospecting"
            count={metrics.dealsByStatus.prospecting}
            color="#3b82f6"
          />
          <PipelineCard
            label="Qualification"
            count={metrics.dealsByStatus.qualification}
            color="#06b6d4"
          />
          <PipelineCard
            label="Proposal"
            count={metrics.dealsByStatus.proposal}
            color="#f59e0b"
          />
          <PipelineCard
            label="Negotiation"
            count={metrics.dealsByStatus.negotiation}
            color="#ec4899"
          />
          <PipelineCard
            label="Closed"
            count={metrics.dealsByStatus.closed}
            color="#10b981"
          />
        </View>
      </View>

      {/* Recent Activity */}
      <View style={styles.section}>
        <View style={styles.activityHeader}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
          <TouchableOpacity>
            <Text style={styles.viewAllLink}>View All</Text>
          </TouchableOpacity>
        </View>

        {metrics.recentActivity.length === 0 ? (
          <Text style={styles.emptyText}>No recent activity</Text>
        ) : (
          metrics.recentActivity.slice(0, 5).map((activity) => (
            <ActivityCard key={activity.id} activity={activity} />
          ))
        )}
      </View>

      {/* Stats Summary */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Statistics</Text>
        <View style={styles.statsGrid}>
          <StatItem
            label="Total Deals"
            value={metrics.totalDeals}
            subtext="All time"
          />
          <StatItem
            label="Avg Cycle Time"
            value={`${metrics.averageCycleTime} days`}
            subtext="Average"
          />
          <StatItem
            label="Overdue Tasks"
            value={metrics.overdueTasks}
            subtext="Action needed"
          />
        </View>
      </View>

      {/* Offline Indicator */}
      {!isOnline && (
        <View style={styles.offlineBar}>
          <Text style={styles.offlineText}>📡 You're offline - viewing cached data</Text>
        </View>
      )}
    </ScrollView>
  );
};

// Helper Components

interface MetricCardProps {
  title: string;
  value: number | string;
  icon: string;
  color: string;
}

const MetricCard: React.FC<MetricCardProps> = ({ title, value, icon, color }) => (
  <View style={[styles.metricCard, { borderLeftColor: color }]}>
    <Text style={styles.metricIcon}>{icon}</Text>
    <View style={styles.metricContent}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricTitle}>{title}</Text>
    </View>
  </View>
);

interface PipelineCardProps {
  label: string;
  count: number;
  color: string;
}

const PipelineCard: React.FC<PipelineCardProps> = ({ label, count, color }) => (
  <View style={[styles.pipelineCard, { borderTopColor: color }]}>
    <Text style={styles.pipelineCount}>{count}</Text>
    <Text style={styles.pipelineLabel}>{label}</Text>
  </View>
);

interface ActivityCardProps {
  activity: ActivityItem;
}

const ActivityCard: React.FC<ActivityCardProps> = ({ activity }) => {
  const getActivityIcon = (type: string): string => {
    switch (type) {
      case 'deal_created':
        return '📝';
      case 'deal_closed':
        return '✅';
      case 'condition_approved':
        return '☑️';
      case 'document_uploaded':
        return '📄';
      default:
        return '📌';
    }
  };

  return (
    <View style={styles.activityCard}>
      <Text style={styles.activityIcon}>{getActivityIcon(activity.type)}</Text>
      <View style={styles.activityContent}>
        <Text style={styles.activityTitle}>{activity.title}</Text>
        <Text style={styles.activityDeal}>{activity.dealName}</Text>
        <Text style={styles.activityTime}>
          {new Date(activity.timestamp).toLocaleDateString()}
        </Text>
      </View>
    </View>
  );
};

interface StatItemProps {
  label: string;
  value: string | number;
  subtext: string;
}

const StatItem: React.FC<StatItemProps> = ({ label, value, subtext }) => (
  <View style={styles.statItem}>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
    <Text style={styles.statSubtext}>{subtext}</Text>
  </View>
);

// Mock Data Generator
const generateMockMetrics = (): DashboardMetrics => ({
  totalDeals: 24,
  activeDeals: 8,
  closedDeals: 16,
  pendingConditions: 3,
  overdueTasks: 1,
  thisMonthClosed: 3,
  averageCycleTime: 45,
  conversionRate: 67,
  recentActivity: [
    {
      id: '1',
      type: 'deal_closed',
      title: 'Deal Closed',
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
      dealId: 1,
      dealName: 'John Smith - $250K',
    },
    {
      id: '2',
      type: 'condition_approved',
      title: 'Condition Approved',
      timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000),
      dealId: 2,
      dealName: 'Jane Doe - $180K',
    },
    {
      id: '3',
      type: 'document_uploaded',
      title: 'Document Uploaded',
      timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000),
      dealId: 3,
      dealName: 'Bob Johnson - $320K',
    },
  ],
  dealsByStatus: {
    prospecting: 4,
    qualification: 2,
    proposal: 1,
    negotiation: 1,
    closed: 16,
  },
  performanceTrend: [
    { date: 'Mon', closed: 1, revenue: 250 },
    { date: 'Tue', closed: 0, revenue: 0 },
    { date: 'Wed', closed: 2, revenue: 430 },
    { date: 'Thu', closed: 0, revenue: 0 },
    { date: 'Fri', closed: 1, revenue: 180 },
    { date: 'Sat', closed: 0, revenue: 0 },
    { date: 'Sun', closed: 0, revenue: 0 },
  ],
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#6b7280',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
  },
  errorText: {
    fontSize: 16,
    color: '#dc2626',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  greeting: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1f2937',
  },
  date: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 8,
    paddingVertical: 12,
    gap: 8,
  },
  metricCard: {
    flex: 1,
    minWidth: '48%',
    backgroundColor: '#fff',
    borderRadius: 8,
    borderLeftWidth: 4,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 4,
    marginVertical: 4,
  },
  metricIcon: {
    fontSize: 24,
    marginRight: 8,
  },
  metricContent: {
    flex: 1,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
  },
  metricTitle: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
  },
  section: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    marginVertical: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 12,
  },
  chartContainer: {
    alignItems: 'center',
    marginVertical: 8,
  },
  pipelineGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  pipelineCard: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    borderTopWidth: 3,
    padding: 12,
    alignItems: 'center',
  },
  pipelineCount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
  },
  pipelineLabel: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 4,
    textAlign: 'center',
  },
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  viewAllLink: {
    fontSize: 12,
    color: '#2563eb',
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 13,
    color: '#9ca3af',
    textAlign: 'center',
    paddingVertical: 16,
  },
  activityCard: {
    flexDirection: 'row',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  activityIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  activityContent: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1f2937',
  },
  activityDeal: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  activityTime: {
    fontSize: 11,
    color: '#9ca3af',
    marginTop: 2,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  statItem: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2563eb',
  },
  statLabel: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 4,
  },
  statSubtext: {
    fontSize: 10,
    color: '#9ca3af',
    marginTop: 2,
  },
  offlineBar: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginVertical: 8,
    borderRadius: 6,
    marginHorizontal: 16,
  },
  offlineText: {
    fontSize: 12,
    color: '#92400e',
    fontWeight: '500',
  },
});
