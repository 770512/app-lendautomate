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
  Modal,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { trpc } from '../../lib/trpc';
import { DealList, Deal } from '../../components/DealList';
import { DealSearchFilter } from '../../components/DealSearchFilter';
import { useOfflineDeals } from '../../hooks/useOfflineDeals';
import { useNetworkStatus, useSync, useSyncStatus } from '../../hooks/useNetworkStatus';
import { SyncStatusBar, OfflineModeBanner, SyncProgressModal } from '../../components/SyncStatusBar';

export default function DealPipelineScreen() {
  const navigation = useNavigation();
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [status, setStatus] = useState<'pipeline' | 'underwriting' | 'approved' | 'funded' | 'closed' | undefined>();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [userId, setUserId] = useState<number>(0);

  // Get current user
  const { data: authData } = trpc.auth.me.useQuery();
  
  useEffect(() => {
    if (authData?.user?.id) {
      setUserId(authData.user.id);
    }
  }, [authData]);

  // Handle deal selection from search
  const handleSelectDeal = (deal: any) => {
    setShowSearchModal(false);
    navigation.navigate('DealDetail', { dealId: deal.id });
  };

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
    } finally {
      setIsRefreshing(false);
    }
  };

  // Handle deal tap
  const handleDealTap = (dealId: number) => {
    navigation.navigate('DealDetail', { dealId });
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Offline Mode Banner */}
      {!networkStatus.isConnected && <OfflineModeBanner />}

      {/* Sync Status Bar */}
      <SyncStatusBar
        isSyncing={isSyncing}
        syncProgress={syncProgress}
        syncError={syncError}
        onSync={startSync}
      />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Deal Pipeline</Text>
        <TouchableOpacity
          style={styles.syncButton}
          onPress={() => setShowSyncModal(true)}
        >
          <Text style={styles.syncButtonText}>⚙️</Text>
        </TouchableOpacity>
      </View>

      {/* Stats Bar */}
      <View style={styles.statsBar}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{dealStats.total}</Text>
          <Text style={styles.statLabel}>Total</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{dealStats.pipeline}</Text>
          <Text style={styles.statLabel}>Pipeline</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{dealStats.underwriting}</Text>
          <Text style={styles.statLabel}>Underwriting</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>${(dealStats.totalAmount / 1000000).toFixed(1)}M</Text>
          <Text style={styles.statLabel}>Amount</Text>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchBar}>
        <TouchableOpacity
          style={styles.searchInput}
          onPress={() => setShowSearchModal(true)}
        >
          <Text style={styles.searchPlaceholder}>🔍 Search deals by borrower, loan #, address...</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.searchButton}
          onPress={() => setShowSearchModal(true)}
        >
          <Text style={styles.searchButtonText}>🔍</Text>
        </TouchableOpacity>
      </View>

      {/* Search Modal */}
      <Modal
        visible={showSearchModal}
        animationType="slide"
        onRequestClose={() => setShowSearchModal(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Search Deals</Text>
            <TouchableOpacity onPress={() => setShowSearchModal(false)}>
              <Text style={styles.modalCloseButton}>✕</Text>
            </TouchableOpacity>
          </View>
          <DealSearchFilter
            userId={userId}
            onSelectDeal={handleSelectDeal}
          />
        </SafeAreaView>
      </Modal>

      {/* View Mode Switcher */}
      <View style={styles.viewModeSwitcher}>
        <TouchableOpacity
          style={[styles.viewModeButton, viewMode === 'list' && styles.viewModeButtonActive]}
          onPress={() => setViewMode('list')}
        >
          <Text style={styles.viewModeButtonText}>📋 List</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.viewModeButton, viewMode === 'kanban' && styles.viewModeButtonActive]}
          onPress={() => setViewMode('kanban')}
        >
          <Text style={styles.viewModeButtonText}>📊 Kanban</Text>
        </TouchableOpacity>
      </View>

      {/* Deal List */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loadingText}>Loading deals...</Text>
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Error loading deals</Text>
          <TouchableOpacity style={styles.retryButton} onPress={handleRefresh}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : deals.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No deals found</Text>
          <Text style={styles.emptySubtext}>Try adjusting your filters or search</Text>
        </View>
      ) : (
        <FlatList
          data={deals}
          renderItem={({ item }) => (
            <DealList
              deal={item}
              onPress={() => handleDealTap(item.id)}
            />
          )}
          keyExtractor={(item) => item.id.toString()}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
          }
          contentContainerStyle={styles.listContent}
        />
      )}

      {/* Sync Progress Modal */}
      <SyncProgressModal
        visible={showSyncModal}
        isSyncing={isSyncing}
        progress={syncProgress}
        onClose={() => setShowSyncModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1f2937',
  },
  syncButton: {
    padding: 8,
  },
  syncButtonText: {
    fontSize: 18,
  },
  statsBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2563eb',
  },
  statLabel: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 4,
  },
  searchBar: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#1f2937',
    justifyContent: 'center',
  },
  searchPlaceholder: {
    fontSize: 13,
    color: '#9ca3af',
  },
  searchButton: {
    marginLeft: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#2563eb',
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchButtonText: {
    fontSize: 16,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937',
  },
  modalCloseButton: {
    fontSize: 20,
    color: '#6b7280',
    fontWeight: '600',
  },
  viewModeSwitcher: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  viewModeButton: {
    flex: 1,
    marginHorizontal: 4,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    alignItems: 'center',
  },
  viewModeButtonActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  viewModeButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1f2937',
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 14,
    color: '#dc2626',
    marginBottom: 12,
  },
  retryButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#2563eb',
    borderRadius: 6,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  emptySubtext: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 4,
  },
  listContent: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
});
