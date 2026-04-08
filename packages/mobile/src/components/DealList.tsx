import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';

export interface Deal {
  id: number;
  borrowerName: string;
  loanAmount: number;
  status: 'pipeline' | 'underwriting' | 'approved' | 'funded' | 'closed';
  daysInPipeline: number;
  conditions: number;
  assignedTo: string;
  createdAt: string;
}

interface DealListProps {
  deals: Deal[];
  isLoading: boolean;
  onDealPress: (deal: Deal) => void;
  viewMode: 'list' | 'kanban';
}

const STATUS_COLORS: Record<Deal['status'], string> = {
  pipeline: '#3b82f6',
  underwriting: '#f59e0b',
  approved: '#10b981',
  funded: '#8b5cf6',
  closed: '#6b7280',
};

const STATUS_LABELS: Record<Deal['status'], string> = {
  pipeline: 'Pipeline',
  underwriting: 'Underwriting',
  approved: 'Approved',
  funded: 'Funded',
  closed: 'Closed',
};

// Deal Card Component
function DealCard({ deal, onPress }: { deal: Deal; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.dealCard} onPress={onPress}>
      <View style={styles.dealCardHeader}>
        <Text style={styles.dealCardTitle}>{deal.borrowerName}</Text>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: STATUS_COLORS[deal.status] },
          ]}
        >
          <Text style={styles.statusBadgeText}>
            {STATUS_LABELS[deal.status]}
          </Text>
        </View>
      </View>

      <View style={styles.dealCardContent}>
        <View style={styles.dealCardRow}>
          <Text style={styles.dealCardLabel}>Loan Amount:</Text>
          <Text style={styles.dealCardValue}>
            ${(deal.loanAmount / 1000).toFixed(0)}K
          </Text>
        </View>

        <View style={styles.dealCardRow}>
          <Text style={styles.dealCardLabel}>Days in Pipeline:</Text>
          <Text style={styles.dealCardValue}>{deal.daysInPipeline} days</Text>
        </View>

        <View style={styles.dealCardRow}>
          <Text style={styles.dealCardLabel}>Pending Conditions:</Text>
          <Text style={styles.dealCardValue}>{deal.conditions}</Text>
        </View>
      </View>

      <View style={styles.dealCardFooter}>
        <Text style={styles.dealCardFooterText}>
          Assigned to: {deal.assignedTo}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

// List View Component
function ListView({
  deals,
  onDealPress,
}: {
  deals: Deal[];
  onDealPress: (deal: Deal) => void;
}) {
  return (
    <FlatList
      data={deals}
      keyExtractor={(item) => item.id.toString()}
      renderItem={({ item }) => (
        <DealCard deal={item} onPress={() => onDealPress(item)} />
      )}
      contentContainerStyle={styles.listViewContainer}
      showsVerticalScrollIndicator={false}
    />
  );
}

// Kanban View Component
function KanbanView({
  deals,
  onDealPress,
}: {
  deals: Deal[];
  onDealPress: (deal: Deal) => void;
}) {
  const statuses: Deal['status'][] = [
    'pipeline',
    'underwriting',
    'approved',
    'funded',
    'closed',
  ];

  const dealsByStatus = useMemo(() => {
    const grouped: Record<Deal['status'], Deal[]> = {
      pipeline: [],
      underwriting: [],
      approved: [],
      funded: [],
      closed: [],
    };

    deals.forEach((deal) => {
      grouped[deal.status].push(deal);
    });

    return grouped;
  }, [deals]);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.kanbanContainer}
    >
      {statuses.map((status) => (
        <View key={status} style={styles.kanbanColumn}>
          <View
            style={[
              styles.kanbanColumnHeader,
              { borderTopColor: STATUS_COLORS[status] },
            ]}
          >
            <Text style={styles.kanbanColumnTitle}>
              {STATUS_LABELS[status]}
            </Text>
            <View style={styles.kanbanColumnBadge}>
              <Text style={styles.kanbanColumnBadgeText}>
                {dealsByStatus[status].length}
              </Text>
            </View>
          </View>

          <FlatList
            data={dealsByStatus[status]}
            keyExtractor={(item) => item.id.toString()}
            renderItem={({ item }) => (
              <DealCard deal={item} onPress={() => onDealPress(item)} />
            )}
            scrollEnabled={false}
            contentContainerStyle={styles.kanbanColumnContent}
          />
        </View>
      ))}
    </ScrollView>
  );
}

// Main Component
export function DealList({
  deals,
  isLoading,
  onDealPress,
  viewMode,
}: DealListProps) {
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Loading deals...</Text>
      </View>
    );
  }

  if (deals.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyTitle}>No Deals Found</Text>
        <Text style={styles.emptyText}>
          You don't have any deals assigned yet.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {viewMode === 'list' ? (
        <ListView deals={deals} onDealPress={onDealPress} />
      ) : (
        <KanbanView deals={deals} onDealPress={onDealPress} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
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
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
  // List View Styles
  listViewContainer: {
    padding: 12,
  },
  // Deal Card Styles
  dealCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#2563eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  dealCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 8,
  },
  dealCardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginLeft: 8,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
  dealCardContent: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dealCardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  dealCardLabel: {
    fontSize: 12,
    color: '#6b7280',
  },
  dealCardValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1f2937',
  },
  dealCardFooter: {
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dealCardFooterText: {
    fontSize: 11,
    color: '#9ca3af',
  },
  // Kanban View Styles
  kanbanContainer: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  kanbanColumn: {
    width: 280,
    marginRight: 12,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    overflow: 'hidden',
  },
  kanbanColumnHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderTopWidth: 3,
    backgroundColor: '#fff',
  },
  kanbanColumnTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
  },
  kanbanColumnBadge: {
    backgroundColor: '#e5e7eb',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  kanbanColumnBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  kanbanColumnContent: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
});
