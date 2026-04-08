import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
  RefreshControl,
  FlatList,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { trpc } from '../../lib/trpc';
import { DealList, Deal } from '../../components/DealList';
import { useOfflineDeals } from '../../hooks/useOfflineDeals';
import { useNetworkStatus, useSync, useSyncStatus } from '../../hooks/useNetworkStatus';
import { SyncStatusBar, OfflineModeBanner, SyncProgressModal } from '../../components/SyncStatusBar';

export default function DealPipelineScreen() {
  const navigation = useNavigation();
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [status, setStatus] = useState<'pipeline' | 'underwriting' | 'approved' | 'funded' | 'closed' | undefined>();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showSyncModal, setShowSyncModal] = useState(false);

  // Network and sync hooks
  const networkStatus = useNetworkStatus();
  const { isSyncing, syncProgress, syncError, startSync } = useSync();
  const syncStatus = useSyncStatus();

  // Online data (from tRPC)
  const {
    data: onlineData,
    isLoading: isOnlineLoading,
    error: onlineError,
    refetch: refetchOnlineDeals,
  } = trpc.mobileDeals.listForLoanOfficer.useQuery(
    { page: 1, limit: 50, status },
    {
      enabled: networkStatus.isConnected && networkStatus.isInternetReachable,
      staleTime: 5 * 60 * 1000, // 5 minutes
    }
  );

  // Offline data (from SQLite)
  const { deals: offlineDeals, isLoading: isOfflineLoading, refreshDeals: refreshOfflineDeals } =
    useOfflineDeals({
      status: status as string | undefined,
      limit: 50,
    });

  // Determine which data to display
  const deals: Deal[] = networkStatus.isConnected && networkStatus.isInternetReachable
    ? (onlineData?.data || []).map((deal) => ({
        ...deal,
        conditions: 0,
      }))
    : offlineDeals;

  const isLoading = networkStatus.isConnected && networkStatus.isInternetReachable ? isOnlineLoading : isOfflineLoading;
  const error = networkStatus.isConnected && networkStatus.isInternetReachable ? onlineError : null;

  const dealStats = {
    total: deals.length,
    pipeline: deals.filter((d) => d.status === 'pipeline').length,
    underwriting: deals.filter((d) => d.status === 'underwriting').length,
    approved: deals.filter((d) => d.status === 'approved').length,
    totalAmount: deals.reduce((sum, d) => sum + (d.loanAmount || 0), 0),
  };

  // Handle refresh
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      if (networkStatus.isConnected && networkStatus.isInternetReachable) {
        await refetchOnlineDeals();
      } else {
        await refreshOfflineDeals();
      }
    } catch (err) {
      console.error('Refresh error:', err);
      Alert.alert('Error', 'Failed to refresh deals');
    } finally {
      setIsRefreshing(false);
    }
  };

  // Handle sync
  const handleSync = async () => {
    setShowSyncModal(true);
    await startSync();
  };

  const handleDealPress = (deal: Deal) => {
    navigation.navigate('DealDetail', { dealId: deal.id });
  };

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Error Loading Deals</Text>
          <Text style={styles.errorText}>{error.message}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Offline Banner */}
      <OfflineModeBanner visible={!networkStatus.isConnected} />

      {/* Sync Status Bar */}
      <SyncStatusBar onSyncPress={handleSync} />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Deal Pipeline</Text>
          <Text style={styles.headerSubtitle}>
            {dealStats.total} deals • ${(dealStats.totalAmount / 1000000).toFixed(1)}M AUM
          </Text>
        </View>
      </View>

      {/* Stats Bar */}
      <View style={styles.statsBar}>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Pipeline</Text>
          <Text style={styles.statValue}>{dealStats.pipeline}</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Underwriting</Text>
          <Text style={styles.statValue}>{dealStats.underwriting}</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Approved</Text>
          <Text style={styles.statValue}>{dealStats.approved}</Text>
        </View>
      </View>

      {/* Status Filter */}
      <View style={styles.filterBar}>
        <TouchableOpacity
          style={[styles.filterButton, !status && styles.filterButtonActive]}
          onPress={() => setStatus(undefined)}
        >
          <Text
            style={[
              styles.filterButtonText,
              !status && styles.filterButtonTextActive,
            ]}
          >
            All
          </Text>
        </TouchableOpacity>
        {(['pipeline', 'underwriting', 'approved'] as const).map((s) => (
          <TouchableOpacity
            key={s}
            style={[styles.filterButton, status === s && styles.filterButtonActive]}
            onPress={() => setStatus(s)}
          >
            <Text
              style={[
                styles.filterButtonText,
                status === s && styles.filterButtonTextActive,
              ]}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* View Mode Switcher */}
      <View style={styles.viewModeSwitcher}>
        <TouchableOpacity
          style={[
            styles.viewModeButton,
            viewMode === 'list' && styles.viewModeButtonActive,
          ]}
          onPress={() => setViewMode('list')}
        >
          <Text
            style={[
              styles.viewModeButtonText,
              viewMode === 'list' && styles.viewModeButtonTextActive,
            ]}
          >
            List View
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.viewModeButton,
            viewMode === 'kanban' && styles.viewModeButtonActive,
          ]}
          onPress={() => setViewMode('kanban')}
        >
          <Text
            style={[
              styles.viewModeButtonText,
              viewMode === 'kanban' && styles.viewModeButtonTextActive,
            ]}
          >
            Kanban View
          </Text>
        </TouchableOpacity>
      </View>

      {/* Deal List */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loadingText}>
            {networkStatus.isConnected ? 'Loading from server...' : 'Loading from local storage...'}
          </Text>
        </View>
      ) : (
        <DealList
          deals={deals}
          isLoading={false}
          onDealPress={handleDealPress}
          viewMode={viewMode}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
        />
      )}

      {/* Sync Progress Modal */}
      <SyncProgressModal
        visible={showSyncModal}
        progress={syncProgress}
        isSyncing={isSyncing}
        onCancel={() => setShowSyncModal(false)}
      />

      {/* Sync Error Alert */}
      {syncError && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>⚠️ {syncError}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#dc2626',
    marginBottom: 8,
  },
  errorText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#6b7280',
  },
  statsBar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2563eb',
  },
  statDivider: {
    width: 1,
    backgroundColor: '#e5e7eb',
    marginHorizontal: 8,
  },
  filterBar: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  filterButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f3f4f6',
    marginHorizontal: 4,
  },
  filterButtonActive: {
    backgroundColor: '#2563eb',
  },
  filterButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
  },
  filterButtonTextActive: {
    color: '#fff',
  },
  viewModeSwitcher: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  viewModeButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: '#f3f4f6',
    marginHorizontal: 4,
    alignItems: 'center',
  },
  viewModeButtonActive: {
    backgroundColor: '#2563eb',
  },
  viewModeButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
  },
  viewModeButtonTextActive: {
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
  errorBanner: {
    backgroundColor: '#fee2e2',
    borderTopWidth: 1,
    borderTopColor: '#fecaca',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  errorText: {
    fontSize: 13,
    color: '#991b1b',
    fontWeight: '500',
  },
});
