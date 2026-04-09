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
import { LineChart, BarChart } from 'react-native-chart-kit';
import { useAuth } from '../../hooks/useAuth';
import { trpc } from '../../lib/trpc';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { db } from '../../db/database';

interface CollectionsMetrics {
  totalDelinquentLoans: number;
  loansOver30DPD: number;
  loansOver60DPD: number;
  loansOver90DPD: number;
  totalContactsThisMonth: number;
  contactSuccessRate: number;
  promisedPaymentsThisMonth: number;
  promisedPaymentsReceived: number;
  averageCollectionTime: number;
  collectionRate: number;
  recentActivity: CollectionActivityItem[];
  delinquencyTrend: DelinquencyData[];
  collectionPerformance: PerformanceData[];
  topDebtors: DebtorItem[];
}

interface CollectionActivityItem {
  id: string;
  type: 'contact_made' | 'payment_received' | 'promise_made' | 'promise_broken';
  title: string;
  timestamp: Date;
  loanId: number;
  borrowerName: string;
  amount?: number;
}

interface DelinquencyData {
  date: string;
  over30: number;
  over60: number;
  over90: number;
}

interface PerformanceData {
  date: string;
  contacts: number;
  payments: number;
}

interface DebtorItem {
  id: number;
  borrowerName: string;
  daysOverdue: number;
  balance: number;
  lastContact: Date;
}

export const CollectionsAgentDashboardScreen: React.FC = () => {
  const { user } = useAuth();
  const { isOnline } = useNetworkStatus();
  const [metrics, setMetrics] = useState<CollectionsMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Fetch collections metrics
  const { data: dashboardData, isLoading, refetch } = trpc.mobileDeals.getCollectionsMetrics.useQuery(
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
        const cachedMetrics = await db.getCollectionsMetrics();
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
        <ActivityIndicator size="large" color="#dc2626" />
        <Text style={styles.loadingText}>Loading collections data...</Text>
      </View>
    );
  }

  if (!metrics) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Unable to load collections dashboard</Text>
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
        <Text style={styles.greeting}>Collections Dashboard</Text>
        <Text style={styles.date}>{new Date().toLocaleDateString()}</Text>
      </View>

      {/* Delinquency Overview */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Delinquency Overview</Text>
        <View style={styles.delinquencyGrid}>
          <DelinquencyCard
            label="30+ DPD"
            count={metrics.loansOver30DPD}
            color="#f59e0b"
            icon="⚠️"
          />
          <DelinquencyCard
            label="60+ DPD"
            count={metrics.loansOver60DPD}
            color="#ff6b6b"
            icon="🔴"
          />
          <DelinquencyCard
            label="90+ DPD"
            count={metrics.loansOver90DPD}
            color="#dc2626"
            icon="🚨"
          />
        </View>
      </View>

      {/* Collection Performance Metrics */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Performance Metrics</Text>
        <View style={styles.metricsGrid}>
          <MetricCard
            title="Contacts This Month"
            value={metrics.totalContactsThisMonth}
            icon="📞"
            color="#3b82f6"
          />
          <MetricCard
            title="Contact Success Rate"
            value={`${metrics.contactSuccessRate}%`}
            icon="✓"
            color="#10b981"
          />
          <MetricCard
            title="Promised Payments"
            value={metrics.promisedPaymentsThisMonth}
            icon="💰"
            color="#8b5cf6"
          />
          <MetricCard
            title="Payments Received"
            value={metrics.promisedPaymentsReceived}
            icon="✅"
            color="#06b6d4"
          />
        </View>
      </View>

      {/* Delinquency Trend */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Delinquency Trend</Text>
        <View style={styles.chartContainer}>
          <LineChart
            data={{
              labels: metrics.delinquencyTrend.map((d) => d.date),
              datasets: [
                {
                  data: metrics.delinquencyTrend.map((d) => d.over30),
                  color: (opacity = 1) => `rgba(245, 158, 11, ${opacity})`,
                  strokeWidth: 2,
                },
                {
                  data: metrics.delinquencyTrend.map((d) => d.over60),
                  color: (opacity = 1) => `rgba(255, 107, 107, ${opacity})`,
                  strokeWidth: 2,
                },
                {
                  data: metrics.delinquencyTrend.map((d) => d.over90),
                  color: (opacity = 1) => `rgba(220, 38, 38, ${opacity})`,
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
                stroke: '#3b82f6',
              },
            }}
            bezier
            style={{ marginVertical: 8, borderRadius: 8 }}
          />
        </View>
      </View>

      {/* Collection Performance */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Collection Activity</Text>
        <View style={styles.chartContainer}>
          <BarChart
            data={{
              labels: metrics.collectionPerformance.map((d) => d.date),
              datasets: [
                {
                  data: metrics.collectionPerformance.map((d) => d.contacts),
                  color: (opacity = 1) => `rgba(59, 130, 246, ${opacity})`,
                },
                {
                  data: metrics.collectionPerformance.map((d) => d.payments),
                  color: (opacity = 1) => `rgba(16, 185, 129, ${opacity})`,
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
            }}
            style={{ marginVertical: 8, borderRadius: 8 }}
          />
        </View>
      </View>

      {/* Top Debtors */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Top Debtors</Text>
          <TouchableOpacity>
            <Text style={styles.viewAllLink}>View All</Text>
          </TouchableOpacity>
        </View>

        {metrics.topDebtors.length === 0 ? (
          <Text style={styles.emptyText}>No debtors</Text>
        ) : (
          metrics.topDebtors.slice(0, 5).map((debtor) => (
            <DebtorCard key={debtor.id} debtor={debtor} />
          ))
        )}
      </View>

      {/* Recent Activity */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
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
        <Text style={styles.sectionTitle}>Summary</Text>
        <View style={styles.statsGrid}>
          <StatItem
            label="Avg Collection Time"
            value={`${metrics.averageCollectionTime} days`}
            subtext="Average"
          />
          <StatItem
            label="Collection Rate"
            value={`${metrics.collectionRate}%`}
            subtext="Success rate"
          />
          <StatItem
            label="Total Delinquent"
            value={metrics.totalDelinquentLoans}
            subtext="Loans"
          />
        </View>
      </View>
    </ScrollView>
  );
};

// Helper Components

interface DelinquencyCardProps {
  label: string;
  count: number;
  color: string;
  icon: string;
}

const DelinquencyCard: React.FC<DelinquencyCardProps> = ({ label, count, color, icon }) => (
  <View style={[styles.delinquencyCard, { borderLeftColor: color }]}>
    <Text style={styles.delinquencyIcon}>{icon}</Text>
    <View style={styles.delinquencyContent}>
      <Text style={styles.delinquencyCount}>{count}</Text>
      <Text style={styles.delinquencyLabel}>{label}</Text>
    </View>
  </View>
);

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

interface DebtorCardProps {
  debtor: DebtorItem;
}

const DebtorCard: React.FC<DebtorCardProps> = ({ debtor }) => (
  <View style={styles.debtorCard}>
    <View style={styles.debtorInfo}>
      <Text style={styles.debtorName}>{debtor.borrowerName}</Text>
      <Text style={styles.debtorBalance}>${debtor.balance.toLocaleString()}</Text>
      <Text style={styles.debtorContact}>
        Last contact: {new Date(debtor.lastContact).toLocaleDateString()}
      </Text>
    </View>
    <View
      style={[
        styles.debtorDPD,
        {
          backgroundColor:
            debtor.daysOverdue > 90
              ? '#fecaca'
              : debtor.daysOverdue > 60
              ? '#fed7aa'
              : '#fef3c7',
        },
      ]}
    >
      <Text
        style={{
          color:
            debtor.daysOverdue > 90
              ? '#dc2626'
              : debtor.daysOverdue > 60
              ? '#ea580c'
              : '#b45309',
          fontWeight: '700',
        }}
      >
        {debtor.daysOverdue}+ DPD
      </Text>
    </View>
  </View>
);

interface ActivityCardProps {
  activity: CollectionActivityItem;
}

const ActivityCard: React.FC<ActivityCardProps> = ({ activity }) => {
  const getActivityIcon = (type: string): string => {
    switch (type) {
      case 'contact_made':
        return '📞';
      case 'payment_received':
        return '💰';
      case 'promise_made':
        return '🤝';
      case 'promise_broken':
        return '❌';
      default:
        return '📌';
    }
  };

  return (
    <View style={styles.activityCard}>
      <Text style={styles.activityIcon}>{getActivityIcon(activity.type)}</Text>
      <View style={styles.activityContent}>
        <Text style={styles.activityTitle}>{activity.title}</Text>
        <Text style={styles.activityBorrower}>{activity.borrowerName}</Text>
        {activity.amount && (
          <Text style={styles.activityAmount}>${activity.amount.toLocaleString()}</Text>
        )}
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
const generateMockMetrics = (): CollectionsMetrics => ({
  totalDelinquentLoans: 24,
  loansOver30DPD: 18,
  loansOver60DPD: 12,
  loansOver90DPD: 6,
  totalContactsThisMonth: 87,
  contactSuccessRate: 72,
  promisedPaymentsThisMonth: 14,
  promisedPaymentsReceived: 11,
  averageCollectionTime: 38,
  collectionRate: 68,
  recentActivity: [
    {
      id: '1',
      type: 'payment_received',
      title: 'Payment Received',
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
      loanId: 1,
      borrowerName: 'John Smith',
      amount: 5000,
    },
    {
      id: '2',
      type: 'contact_made',
      title: 'Contact Made',
      timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000),
      loanId: 2,
      borrowerName: 'Jane Doe',
    },
    {
      id: '3',
      type: 'promise_made',
      title: 'Promise Made',
      timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000),
      loanId: 3,
      borrowerName: 'Bob Johnson',
      amount: 3500,
    },
  ],
  delinquencyTrend: [
    { date: 'Mon', over30: 18, over60: 12, over90: 6 },
    { date: 'Tue', over30: 19, over60: 13, over90: 6 },
    { date: 'Wed', over30: 18, over60: 12, over90: 6 },
    { date: 'Thu', over30: 20, over60: 14, over90: 7 },
    { date: 'Fri', over30: 19, over60: 13, over90: 6 },
    { date: 'Sat', over30: 18, over60: 12, over90: 6 },
    { date: 'Sun', over30: 18, over60: 12, over90: 6 },
  ],
  collectionPerformance: [
    { date: 'Mon', contacts: 12, payments: 2 },
    { date: 'Tue', contacts: 14, payments: 3 },
    { date: 'Wed', contacts: 13, payments: 2 },
    { date: 'Thu', contacts: 15, payments: 2 },
    { date: 'Fri', contacts: 16, payments: 3 },
    { date: 'Sat', contacts: 10, payments: 2 },
    { date: 'Sun', contacts: 7, payments: 1 },
  ],
  topDebtors: [
    {
      id: 1,
      borrowerName: 'John Smith',
      daysOverdue: 95,
      balance: 45000,
      lastContact: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    },
    {
      id: 2,
      borrowerName: 'Jane Doe',
      daysOverdue: 72,
      balance: 32000,
      lastContact: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    },
    {
      id: 3,
      borrowerName: 'Bob Johnson',
      daysOverdue: 65,
      balance: 28500,
      lastContact: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    },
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
  sectionHeader: {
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
  delinquencyGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  delinquencyCard: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    borderLeftWidth: 4,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  delinquencyIcon: {
    fontSize: 24,
    marginRight: 8,
  },
  delinquencyContent: {
    flex: 1,
  },
  delinquencyCount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
  },
  delinquencyLabel: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricCard: {
    flex: 1,
    minWidth: '48%',
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    borderLeftWidth: 4,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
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
  chartContainer: {
    alignItems: 'center',
    marginVertical: 8,
  },
  debtorCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  debtorInfo: {
    flex: 1,
  },
  debtorName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1f2937',
  },
  debtorBalance: {
    fontSize: 14,
    fontWeight: '700',
    color: '#dc2626',
    marginTop: 2,
  },
  debtorContact: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
  },
  debtorDPD: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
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
  activityBorrower: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  activityAmount: {
    fontSize: 12,
    fontWeight: '600',
    color: '#dc2626',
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
    color: '#dc2626',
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
});

export default CollectionsAgentDashboardScreen;
