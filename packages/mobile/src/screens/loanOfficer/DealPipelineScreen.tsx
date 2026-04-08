import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { DealList, Deal } from '../../components/DealList';

export default function DealPipelineScreen() {
  const navigation = useNavigation();
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [deals, setDeals] = useState<Deal[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Mock data - replace with tRPC query
  useEffect(() => {
    const loadDeals = async () => {
      try {
        setIsLoading(true);
        // TODO: Replace with actual tRPC query
        // const { data } = await trpc.deals.getByLoanOfficer.useQuery();

        // Mock data for now
        const mockDeals: Deal[] = [
          {
            id: 1,
            borrowerName: 'John Smith',
            loanAmount: 350000,
            status: 'pipeline',
            daysInPipeline: 5,
            conditions: 3,
            assignedTo: 'You',
            createdAt: '2026-04-03',
          },
          {
            id: 2,
            borrowerName: 'Sarah Johnson',
            loanAmount: 500000,
            status: 'underwriting',
            daysInPipeline: 12,
            conditions: 2,
            assignedTo: 'You',
            createdAt: '2026-03-27',
          },
          {
            id: 3,
            borrowerName: 'Michael Brown',
            loanAmount: 425000,
            status: 'approved',
            daysInPipeline: 18,
            conditions: 0,
            assignedTo: 'You',
            createdAt: '2026-03-21',
          },
          {
            id: 4,
            borrowerName: 'Emily Davis',
            loanAmount: 600000,
            status: 'funded',
            daysInPipeline: 25,
            conditions: 0,
            assignedTo: 'You',
            createdAt: '2026-03-14',
          },
          {
            id: 5,
            borrowerName: 'Robert Wilson',
            loanAmount: 375000,
            status: 'pipeline',
            daysInPipeline: 3,
            conditions: 5,
            assignedTo: 'You',
            createdAt: '2026-04-05',
          },
          {
            id: 6,
            borrowerName: 'Jessica Martinez',
            loanAmount: 550000,
            status: 'underwriting',
            daysInPipeline: 8,
            conditions: 1,
            assignedTo: 'You',
            createdAt: '2026-03-31',
          },
        ];

        setDeals(mockDeals);
      } catch (error) {
        console.error('Failed to load deals:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadDeals();
  }, []);

  const handleDealPress = (deal: Deal) => {
    // Navigate to deal detail screen
    navigation.navigate('DealDetail', { dealId: deal.id });
  };

  const dealStats = {
    total: deals.length,
    pipeline: deals.filter((d) => d.status === 'pipeline').length,
    underwriting: deals.filter((d) => d.status === 'underwriting').length,
    approved: deals.filter((d) => d.status === 'approved').length,
    totalAmount: deals.reduce((sum, d) => sum + d.loanAmount, 0),
  };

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
