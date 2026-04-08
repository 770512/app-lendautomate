import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { trpc } from '../../lib/trpc';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { useOfflineDeals } from '../../hooks/useOfflineDeals';

interface DelinquentLoan {
  id: number;
  borrowerName: string;
  loanAmount: number;
  daysDelinquent: number;
  status: string;
  lastPaymentDate: string;
  nextPaymentDue: string;
  collectionStatus: 'not_started' | 'in_progress' | 'resolved' | 'legal_action';
  assignedAgent?: string;
  phone?: string;
  email?: string;
}

export default function DelinquentLoansScreen() {
  const navigation = useNavigation();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'daysDelinquent' | 'loanAmount'>('daysDelinquent');

  const networkStatus = useNetworkStatus();

  // Fetch delinquent loans
  const {
    data: onlineData,
    isLoading: isOnlineLoading,
    refetch: refetchOnlineLoans,
  } = trpc.mobileDeals.listDelinquentLoans.useQuery(
    {
      page: 1,
      limit: 100,
      status: filterStatus as string | undefined,
      sortBy,
    },
    {
      enabled: networkStatus.isConnected && networkStatus.isInternetReachable,
    }
  );

  // Offline data
  const { deals: offlineLoans, isLoading: isOfflineLoading } = useOfflineDeals({
    status: 'delinquent',
    limit: 100,
  });

  const loans: DelinquentLoan[] = networkStatus.isConnected && networkStatus.isInternetReachable
    ? (onlineData?.data || [])
    : offlineLoans.map((deal) => ({
        id: deal.id,
        borrowerName: deal.borrowerName,
        loanAmount: deal.loanAmount,
        daysDelinquent: 30, // Mock data
        status: deal.status,
        lastPaymentDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        nextPaymentDue: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
        collectionStatus: 'in_progress' as const,
        phone: '555-0100',
        email: deal.borrowerEmail,
      }));

  const isLoading = networkStatus.isConnected && networkStatus.isInternetReachable
    ? isOnlineLoading
    : isOfflineLoading;

  // Statistics
  const stats = {
    total: loans.length,
    notStarted: loans.filter((l) => l.collectionStatus === 'not_started').length,
    inProgress: loans.filter((l) => l.collectionStatus === 'in_progress').length,
    resolved: loans.filter((l) => l.collectionStatus === 'resolved').length,
    legalAction: loans.filter((l) => l.collectionStatus === 'legal_action').length,
    totalDelinquent: loans.reduce((sum, l) => sum + l.loanAmount, 0),
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      if (networkStatus.isConnected && networkStatus.isInternetReachable) {
        await refetchOnlineLoans();
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to refresh loans');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleLoanPress = (loan: DelinquentLoan) => {
    navigation.navigate('CollectionDetail', { loanId: loan.id });
  };

  const handleCallLoan = (loan: DelinquentLoan) => {
    if (!loan.phone) {
      Alert.alert('No Phone', 'Phone number not available for this borrower');
      return;
    }
    // TODO: Implement phone call integration
    Alert.alert('Call', `Calling ${loan.borrowerName} at ${loan.phone}`);
  };

  const renderLoanCard = ({ item }: { item: DelinquentLoan }) => (
    <TouchableOpacity
      style={styles.loanCard}
      onPress={() => handleLoanPress(item)}
      activeOpacity={0.7}
    >
      {/* Header */}
      <View style={styles.cardHeader}>
        <View style={styles.borrowerInfo}>
          <Text style={styles.borrowerName}>{item.borrowerName}</Text>
          <Text style={styles.loanAmount}>${item.loanAmount.toLocaleString()}</Text>
        </View>
        <View style={[styles.statusBadge, getStatusBadgeStyle(item.collectionStatus)]}>
          <Text style={styles.statusBadgeText}>{getStatusLabel(item.collectionStatus)}</Text>
        </View>
      </View>

      {/* Details */}
      <View style={styles.cardDetails}>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Days Delinquent:</Text>
          <Text style={[styles.detailValue, { color: getDaysDelinquentColor(item.daysDelinquent) }]}>
            {item.daysDelinquent} days
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Last Payment:</Text>
          <Text style={styles.detailValue}>{formatDate(item.lastPaymentDate)}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Next Due:</Text>
          <Text style={styles.detailValue}>{formatDate(item.nextPaymentDue)}</Text>
        </View>
      </View>

      {/* Contact */}
      {item.phone && (
        <View style={styles.cardContact}>
          <TouchableOpacity
            style={styles.callButton}
            onPress={() => handleCallLoan(item)}
          >
            <Text style={styles.callButtonIcon}>📞</Text>
            <Text style={styles.callButtonText}>{item.phone}</Text>
          </TouchableOpacity>
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Delinquent Loans</Text>
        <Text style={styles.headerSubtitle}>{stats.total} loans • ${(stats.totalDelinquent / 1000000).toFixed(1)}M</Text>
      </View>

      {/* Stats Bar */}
      <View style={styles.statsBar}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{stats.notStarted}</Text>
          <Text style={styles.statLabel}>Not Started</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: '#f59e0b' }]}>{stats.inProgress}</Text>
          <Text style={styles.statLabel}>In Progress</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: '#10b981' }]}>{stats.resolved}</Text>
          <Text style={styles.statLabel}>Resolved</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: '#ef4444' }]}>{stats.legalAction}</Text>
          <Text style={styles.statLabel}>Legal</Text>
        </View>
      </View>

      {/* Filters */}
      <View style={styles.filterBar}>
        <TouchableOpacity
          style={[styles.filterButton, !filterStatus && styles.filterButtonActive]}
          onPress={() => setFilterStatus(null)}
        >
          <Text style={[styles.filterButtonText, !filterStatus && styles.filterButtonTextActive]}>All</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, filterStatus === 'not_started' && styles.filterButtonActive]}
          onPress={() => setFilterStatus('not_started')}
        >
          <Text style={[styles.filterButtonText, filterStatus === 'not_started' && styles.filterButtonTextActive]}>
            Not Started
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, filterStatus === 'in_progress' && styles.filterButtonActive]}
          onPress={() => setFilterStatus('in_progress')}
        >
          <Text style={[styles.filterButtonText, filterStatus === 'in_progress' && styles.filterButtonTextActive]}>
            In Progress
          </Text>
        </TouchableOpacity>
      </View>

      {/* Loan List */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loadingText}>Loading delinquent loans...</Text>
        </View>
      ) : loans.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📭</Text>
          <Text style={styles.emptyTitle}>No Delinquent Loans</Text>
          <Text style={styles.emptyText}>Great work! No delinquent loans to collect.</Text>
        </View>
      ) : (
        <FlatList
          data={loans}
          renderItem={renderLoanCard}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

// Helper functions
function getStatusBadgeStyle(status: string) {
  switch (status) {
    case 'not_started':
      return { backgroundColor: '#f3f4f6', borderColor: '#d1d5db' };
    case 'in_progress':
      return { backgroundColor: '#fef3c7', borderColor: '#fcd34d' };
    case 'resolved':
      return { backgroundColor: '#d1fae5', borderColor: '#6ee7b7' };
    case 'legal_action':
      return { backgroundColor: '#fee2e2', borderColor: '#fecaca' };
    default:
      return { backgroundColor: '#f3f4f6', borderColor: '#d1d5db' };
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case 'not_started':
      return 'Not Started';
    case 'in_progress':
      return 'In Progress';
    case 'resolved':
      return 'Resolved';
    case 'legal_action':
      return 'Legal Action';
    default:
      return status;
  }
}

function getDaysDelinquentColor(days: number): string {
  if (days >= 90) return '#ef4444'; // Red
  if (days >= 60) return '#f59e0b'; // Orange
  if (days >= 30) return '#eab308'; // Yellow
  return '#10b981'; // Green
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#6b7280',
  },
  statsBar: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
  },
  statLabel: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
  },
  filterBar: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: '#fff',
    gap: 8,
  },
  filterButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#f9fafb',
  },
  filterButtonActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  filterButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
  },
  filterButtonTextActive: {
    color: '#fff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#6b7280',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  listContent: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  loanCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#2563eb',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  borrowerInfo: {
    flex: 1,
  },
  borrowerName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 2,
  },
  loanAmount: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2563eb',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6b7280',
  },
  cardDetails: {
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  detailLabel: {
    fontSize: 12,
    color: '#6b7280',
  },
  detailValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1f2937',
  },
  cardContact: {
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingTopY: 12,
  },
  callButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  callButtonIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  callButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2563eb',
  },
});
