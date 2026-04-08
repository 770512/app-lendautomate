import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { trpc } from '../../lib/trpc';
import { DealList, Deal } from '../../components/DealList';

export default function DealPipelineScreen() {
  const navigation = useNavigation();
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [status, setStatus] = useState<'pipeline' | 'underwriting' | 'approved' | 'funded' | 'closed' | undefined>();

  // Fetch deals using tRPC
  const { data, isLoading, error } = trpc.mobileDeals.listForLoanOfficer.useQuery({
    page: 1,
    limit: 50,
    status,
  });

  const deals: Deal[] = (data?.data || []).map((deal) => ({
    ...deal,
    conditions: 0, // Will fetch separately if needed
  }));

  const dealStats = {
    total: data?.total || 0,
    pipeline: deals.filter((d) => d.status === 'pipeline').length,
    underwriting: deals.filter((d) => d.status === 'underwriting').length,
    approved: deals.filter((d) => d.status === 'approved').length,
    totalAmount: deals.reduce((sum, d) => sum + d.loanAmount, 0),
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
      <DealList
        deals={deals}
        isLoading={isLoading}
        onDealPress={handleDealPress}
        viewMode={viewMode}
      />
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
});
