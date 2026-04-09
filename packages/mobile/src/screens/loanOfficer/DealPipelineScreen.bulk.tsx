import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  FlatList,
  Checkbox,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { DealList } from '../../components/DealList';
import { DealSearchFilter } from '../../components/DealSearchFilter';
import { SyncStatusBar } from '../../components/SyncStatusBar';
import { useOfflineDeals } from '../../hooks/useOfflineDeals';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { useDealStatusUpdate } from '../../hooks/useDealStatusUpdate';
import { trpc } from '../../lib/trpc';

interface Deal {
  id: number;
  borrowerName: string;
  loanAmount: number;
  status: string;
  assignedLO: string;
  createdAt: Date;
  selected?: boolean;
}

const DEAL_STATUSES = [
  { id: 'prospecting', label: 'Prospecting', color: '#3b82f6' },
  { id: 'qualification', label: 'Qualification', color: '#06b6d4' },
  { id: 'proposal', label: 'Proposal', color: '#f59e0b' },
  { id: 'negotiation', label: 'Negotiation', color: '#ec4899' },
  { id: 'closed', label: 'Closed', color: '#10b981' },
];

export const DealPipelineScreen: React.FC = () => {
  const navigation = useNavigation();
  const { isOnline } = useNetworkStatus();
  const { updateDealStatus } = useDealStatusUpdate();

  // State management
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [selectedDeals, setSelectedDeals] = useState<Set<number>>(new Set());
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [bulkStatusTarget, setBulkStatusTarget] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Fetch deals
  const { data: deals = [], isLoading, refetch } = trpc.mobileDeals.list.useQuery(
    { limit: 100, offset: 0 },
    { enabled: isOnline }
  );

  // Load offline deals if needed
  const { offlineDeals } = useOfflineDeals();
  const displayDeals = isOnline ? deals : offlineDeals;

  // Toggle deal selection
  const toggleDealSelection = (dealId: number) => {
    const newSelected = new Set(selectedDeals);
    if (newSelected.has(dealId)) {
      newSelected.delete(dealId);
    } else {
      newSelected.add(dealId);
    }
    setSelectedDeals(newSelected);
  };

  // Select all deals in current view
  const selectAllDeals = () => {
    const allIds = new Set(displayDeals.map((d) => d.id));
    setSelectedDeals(allIds);
  };

  // Deselect all deals
  const deselectAllDeals = () => {
    setSelectedDeals(new Set());
  };

  // Handle bulk status update
  const handleBulkStatusUpdate = async (newStatus: string) => {
    if (selectedDeals.size === 0) {
      Alert.alert('No deals selected', 'Please select at least one deal');
      return;
    }

    Alert.alert(
      'Confirm Bulk Update',
      `Move ${selectedDeals.size} deal(s) to ${newStatus}?`,
      [
        { text: 'Cancel', onPress: () => {}, style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            setLoading(true);
            try {
              const updatePromises = Array.from(selectedDeals).map((dealId) =>
                updateDealStatus(dealId, newStatus)
              );

              await Promise.all(updatePromises);

              Alert.alert(
                'Success',
                `${selectedDeals.size} deal(s) updated to ${newStatus}`
              );

              // Clear selection and refresh
              setSelectedDeals(new Set());
              setIsSelectMode(false);
              await refetch();
            } catch (error) {
              Alert.alert('Error', 'Failed to update deals. Please try again.');
              console.error('Bulk update error:', error);
            } finally {
              setLoading(false);
            }
          },
          style: 'default',
        },
      ]
    );
  };

  // Render bulk action toolbar
  const renderBulkActionToolbar = () => {
    if (!isSelectMode || selectedDeals.size === 0) return null;

    return (
      <View style={styles.bulkActionToolbar}>
        <View style={styles.bulkActionLeft}>
          <Text style={styles.bulkActionText}>{selectedDeals.size} selected</Text>
          <TouchableOpacity onPress={deselectAllDeals} style={styles.bulkActionButton}>
            <Text style={styles.bulkActionButtonText}>Deselect All</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.bulkActionRight}>
          <TouchableOpacity
            onPress={() => handleBulkStatusUpdate('negotiation')}
            style={[styles.bulkStatusButton, { backgroundColor: '#ec4899' }]}
            disabled={loading}
          >
            <Text style={styles.bulkStatusButtonText}>→ Negotiation</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleBulkStatusUpdate('proposal')}
            style={[styles.bulkStatusButton, { backgroundColor: '#f59e0b' }]}
            disabled={loading}
          >
            <Text style={styles.bulkStatusButtonText}>→ Proposal</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // Render deal card with checkbox
  const renderDealCardWithCheckbox = (deal: Deal) => (
    <View style={styles.dealCardContainer}>
      {isSelectMode && (
        <TouchableOpacity
          style={styles.checkbox}
          onPress={() => toggleDealSelection(deal.id)}
        >
          <View
            style={[
              styles.checkboxBox,
              selectedDeals.has(deal.id) && styles.checkboxBoxChecked,
            ]}
          >
            {selectedDeals.has(deal.id) && (
              <Text style={styles.checkboxMark}>✓</Text>
            )}
          </View>
        </TouchableOpacity>
      )}

      <TouchableOpacity
        style={[styles.dealCard, isSelectMode && styles.dealCardCompact]}
        onPress={() => {
          if (isSelectMode) {
            toggleDealSelection(deal.id);
          } else {
            navigation.navigate('DealDetail', { dealId: deal.id });
          }
        }}
        onLongPress={() => {
          if (!isSelectMode) {
            setIsSelectMode(true);
            setSelectedDeals(new Set([deal.id]));
          }
        }}
      >
        <View style={styles.dealCardContent}>
          <Text style={styles.dealBorrowerName}>{deal.borrowerName}</Text>
          <Text style={styles.dealAmount}>${deal.loanAmount.toLocaleString()}</Text>
          <View style={styles.dealMeta}>
            <View
              style={[
                styles.dealStatusBadge,
                { backgroundColor: DEAL_STATUSES.find((s) => s.id === deal.status)?.color },
              ]}
            >
              <Text style={styles.dealStatusText}>
                {DEAL_STATUSES.find((s) => s.id === deal.status)?.label}
              </Text>
            </View>
            <Text style={styles.dealDate}>
              {new Date(deal.createdAt).toLocaleDateString()}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );

  if (isLoading && !displayDeals.length) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Loading deals...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header with view mode toggle */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Deal Pipeline</Text>
          <Text style={styles.headerSubtitle}>{displayDeals.length} deals</Text>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={[
              styles.viewModeButton,
              viewMode === 'kanban' && styles.viewModeButtonActive,
            ]}
            onPress={() => setViewMode('kanban')}
          >
            <Text style={styles.viewModeButtonText}>📊</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.viewModeButton,
              viewMode === 'list' && styles.viewModeButtonActive,
            ]}
            onPress={() => setViewMode('list')}
          >
            <Text style={styles.viewModeButtonText}>📋</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.selectModeButton,
              isSelectMode && styles.selectModeButtonActive,
            ]}
            onPress={() => {
              setIsSelectMode(!isSelectMode);
              if (!isSelectMode) {
                setSelectedDeals(new Set());
              }
            }}
          >
            <Text style={styles.selectModeButtonText}>☑️</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Bulk action toolbar */}
      {renderBulkActionToolbar()}

      {/* Search and filter */}
      <DealSearchFilter onFilterChange={() => refetch()} />

      {/* Sync status */}
      <SyncStatusBar />

      {/* Deal list/kanban view */}
      {viewMode === 'list' ? (
        <FlatList
          data={displayDeals}
          renderItem={({ item }) => renderDealCardWithCheckbox(item)}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContainer}
          onEndReached={() => refetch()}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No deals found</Text>
            </View>
          }
        />
      ) : (
        <ScrollView style={styles.kanbanContainer}>
          {DEAL_STATUSES.map((status) => (
            <View key={status.id} style={styles.kanbanColumn}>
              <View style={[styles.columnHeader, { borderTopColor: status.color }]}>
                <Text style={styles.columnTitle}>{status.label}</Text>
                <Text style={styles.columnCount}>
                  {displayDeals.filter((d) => d.status === status.id).length}
                </Text>
              </View>

              <View style={styles.columnCards}>
                {displayDeals
                  .filter((d) => d.status === status.id)
                  .map((deal) => renderDealCardWithCheckbox(deal))}
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.loadingOverlayText}>Updating deals...</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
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
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  headerRight: {
    flexDirection: 'row',
    gap: 8,
  },
  viewModeButton: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewModeButtonActive: {
    backgroundColor: '#dbeafe',
  },
  viewModeButtonText: {
    fontSize: 18,
  },
  selectModeButton: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectModeButtonActive: {
    backgroundColor: '#fef3c7',
  },
  selectModeButtonText: {
    fontSize: 18,
  },
  bulkActionToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fef3c7',
    borderBottomWidth: 1,
    borderBottomColor: '#fcd34d',
  },
  bulkActionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bulkActionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#92400e',
  },
  bulkActionButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#fff',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#fcd34d',
  },
  bulkActionButtonText: {
    fontSize: 11,
    color: '#92400e',
    fontWeight: '600',
  },
  bulkActionRight: {
    flexDirection: 'row',
    gap: 8,
  },
  bulkStatusButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  bulkStatusButtonText: {
    fontSize: 11,
    color: '#fff',
    fontWeight: '600',
  },
  listContainer: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dealCardContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
  },
  checkbox: {
    padding: 8,
    marginRight: 4,
  },
  checkboxBox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#d1d5db',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxBoxChecked: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  checkboxMark: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  dealCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginHorizontal: 4,
    marginVertical: 4,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  dealCardCompact: {
    marginLeft: 0,
  },
  dealCardContent: {
    gap: 6,
  },
  dealBorrowerName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
  },
  dealAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2563eb',
  },
  dealMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dealStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  dealStatusText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: '600',
  },
  dealDate: {
    fontSize: 10,
    color: '#9ca3af',
  },
  kanbanContainer: {
    flex: 1,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  kanbanColumn: {
    marginRight: 12,
    marginBottom: 12,
  },
  columnHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#f3f4f6',
    borderTopWidth: 3,
    borderRadius: 6,
    marginBottom: 8,
  },
  columnTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1f2937',
  },
  columnCount: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    backgroundColor: '#fff',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  columnCards: {
    gap: 8,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyText: {
    fontSize: 14,
    color: '#9ca3af',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
  loadingOverlayText: {
    marginTop: 12,
    fontSize: 14,
    color: '#fff',
  },
});

export default DealPipelineScreen;
