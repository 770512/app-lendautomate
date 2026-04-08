import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  FlatList,
} from 'react-native';
import * as queries from '../db/queries';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

export interface DealSearchResult {
  id: number;
  loanNumber: string;
  borrowerName: string;
  propertyAddress: string;
  loanAmount: number;
  status: string;
  assignedLO: string;
  daysInPipeline: number;
}

export interface SearchFilters {
  query: string;
  status: 'all' | 'my_deals' | 'overdue' | 'pending_conditions' | 'ready_to_close';
  sortBy: 'recent' | 'amount' | 'days_in_pipeline';
}

interface DealSearchFilterProps {
  onSelectDeal: (deal: DealSearchResult) => void;
  userId: number;
}

export const DealSearchFilter: React.FC<DealSearchFilterProps> = ({ onSelectDeal, userId }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<SearchFilters>({
    query: '',
    status: 'all',
    sortBy: 'recent',
  });
  const [results, setResults] = useState<DealSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [savedFilters, setSavedFilters] = useState<Array<{ name: string; filters: SearchFilters }>>([
    { name: 'My Deals', filters: { query: '', status: 'my_deals', sortBy: 'recent' } },
    { name: 'Overdue', filters: { query: '', status: 'overdue', sortBy: 'days_in_pipeline' } },
    { name: 'Pending Conditions', filters: { query: '', status: 'pending_conditions', sortBy: 'recent' } },
    { name: 'Ready to Close', filters: { query: '', status: 'ready_to_close', sortBy: 'amount' } },
  ]);

  const networkStatus = useNetworkStatus();

  const performSearch = useCallback(async (searchFilters: SearchFilters) => {
    setIsSearching(true);
    try {
      let results: DealSearchResult[] = [];

      // Search by query (borrower name, loan number, property address)
      if (searchFilters.query.trim()) {
        results = await queries.searchDeals(searchFilters.query);
      } else {
        // Get deals based on status filter
        switch (searchFilters.status) {
          case 'my_deals':
            results = await queries.getDealsByLoanOfficer(userId);
            break;
          case 'overdue':
            results = await queries.getOverdueDeals();
            break;
          case 'pending_conditions':
            results = await queries.getDealsPendingConditions();
            break;
          case 'ready_to_close':
            results = await queries.getDealsReadyToClose();
            break;
          default:
            results = await queries.getAllDeals();
        }
      }

      // Sort results
      switch (searchFilters.sortBy) {
        case 'amount':
          results.sort((a, b) => b.loanAmount - a.loanAmount);
          break;
        case 'days_in_pipeline':
          results.sort((a, b) => b.daysInPipeline - a.daysInPipeline);
          break;
        case 'recent':
        default:
          // Assume recent is already sorted by default
          break;
      }

      setResults(results);
    } catch (error) {
      console.error('Search error:', error);
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  }, [userId]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    const newFilters = { ...filters, query };
    setFilters(newFilters);
    performSearch(newFilters);
  };

  const handleFilterChange = (newFilters: Partial<SearchFilters>) => {
    const updatedFilters = { ...filters, ...newFilters };
    setFilters(updatedFilters);
    performSearch(updatedFilters);
  };

  const handleSavedFilterPress = (savedFilter: { name: string; filters: SearchFilters }) => {
    setFilters(savedFilter.filters);
    setSearchQuery(savedFilter.filters.query);
    performSearch(savedFilter.filters);
  };

  const renderDealResult = (deal: DealSearchResult) => {
    const getStatusColor = (status: string): string => {
      switch (status) {
        case 'active':
          return '#3b82f6';
        case 'pending':
          return '#f59e0b';
        case 'closed':
          return '#10b981';
        case 'overdue':
          return '#ef4444';
        default:
          return '#6b7280';
      }
    };

    return (
      <TouchableOpacity
        key={deal.id}
        style={styles.resultCard}
        onPress={() => onSelectDeal(deal)}
      >
        <View style={styles.resultHeader}>
          <View style={styles.resultInfo}>
            <Text style={styles.resultBorrower}>{deal.borrowerName}</Text>
            <Text style={styles.resultLoanNumber}>Loan #{deal.loanNumber}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(deal.status) }]}>
            <Text style={styles.statusBadgeText}>{deal.status}</Text>
          </View>
        </View>

        <View style={styles.resultDetails}>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Amount</Text>
            <Text style={styles.detailValue}>${deal.loanAmount.toLocaleString()}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Days in Pipeline</Text>
            <Text style={styles.detailValue}>{deal.daysInPipeline}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Assigned to</Text>
            <Text style={styles.detailValue}>{deal.assignedLO}</Text>
          </View>
        </View>

        <Text style={styles.resultAddress} numberOfLines={1}>
          📍 {deal.propertyAddress}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by borrower, loan #, or address..."
          placeholderTextColor="#9ca3af"
          value={searchQuery}
          onChangeText={handleSearch}
          editable={!isSearching}
        />
        {isSearching && <ActivityIndicator size="small" color="#2563eb" style={styles.searchSpinner} />}
      </View>

      {/* Offline Banner */}
      {!networkStatus.isConnected && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineBannerText}>📡 Offline - Showing cached results</Text>
        </View>
      )}

      {/* Filter Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterTabs}
        contentContainerStyle={styles.filterTabsContent}
      >
        {['all', 'my_deals', 'overdue', 'pending_conditions', 'ready_to_close'].map((status) => (
          <TouchableOpacity
            key={status}
            style={[
              styles.filterTab,
              filters.status === status && styles.filterTabActive,
            ]}
            onPress={() => handleFilterChange({ status: status as SearchFilters['status'] })}
          >
            <Text
              style={[
                styles.filterTabText,
                filters.status === status && styles.filterTabTextActive,
              ]}
            >
              {status === 'all' && 'All'}
              {status === 'my_deals' && 'My Deals'}
              {status === 'overdue' && 'Overdue'}
              {status === 'pending_conditions' && 'Pending Conditions'}
              {status === 'ready_to_close' && 'Ready to Close'}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Sort Options */}
      <View style={styles.sortContainer}>
        <Text style={styles.sortLabel}>Sort by:</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sortOptions}
        >
          {['recent', 'amount', 'days_in_pipeline'].map((sort) => (
            <TouchableOpacity
              key={sort}
              style={[
                styles.sortOption,
                filters.sortBy === sort && styles.sortOptionActive,
              ]}
              onPress={() => handleFilterChange({ sortBy: sort as SearchFilters['sortBy'] })}
            >
              <Text
                style={[
                  styles.sortOptionText,
                  filters.sortBy === sort && styles.sortOptionTextActive,
                ]}
              >
                {sort === 'recent' && 'Recent'}
                {sort === 'amount' && 'Amount'}
                {sort === 'days_in_pipeline' && 'Days in Pipeline'}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Results */}
      {isSearching ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loadingText}>Searching deals...</Text>
        </View>
      ) : results.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>🔍</Text>
          <Text style={styles.emptyTitle}>No Deals Found</Text>
          <Text style={styles.emptyText}>
            Try adjusting your search or filters
          </Text>
        </View>
      ) : (
        <FlatList
          data={results}
          renderItem={({ item }) => renderDealResult(item)}
          keyExtractor={(item) => item.id.toString()}
          scrollEnabled={false}
          contentContainerStyle={styles.resultsList}
        />
      )}

      {/* Saved Filters */}
      {results.length === 0 && !isSearching && !searchQuery && (
        <View style={styles.savedFiltersContainer}>
          <Text style={styles.savedFiltersTitle}>Quick Filters</Text>
          <View style={styles.savedFiltersGrid}>
            {savedFilters.map((filter) => (
              <TouchableOpacity
                key={filter.name}
                style={styles.savedFilterCard}
                onPress={() => handleSavedFilterPress(filter)}
              >
                <Text style={styles.savedFilterIcon}>
                  {filter.name === 'My Deals' && '👤'}
                  {filter.name === 'Overdue' && '⚠️'}
                  {filter.name === 'Pending Conditions' && '✅'}
                  {filter.name === 'Ready to Close' && '🎉'}
                </Text>
                <Text style={styles.savedFilterName}>{filter.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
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
    fontSize: 14,
    color: '#1f2937',
  },
  searchSpinner: {
    marginLeft: 8,
  },
  offlineBanner: {
    backgroundColor: '#fef3c7',
    borderBottomWidth: 1,
    borderBottomColor: '#fcd34d',
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginHorizontal: 12,
    marginTop: 12,
    borderRadius: 6,
  },
  offlineBannerText: {
    fontSize: 13,
    color: '#92400e',
    fontWeight: '500',
  },
  filterTabs: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  filterTabsContent: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  filterTab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#f3f4f6',
  },
  filterTabActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  filterTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
  },
  filterTabTextActive: {
    color: '#fff',
  },
  sortContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  sortLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    marginRight: 8,
  },
  sortOptions: {
    gap: 8,
  },
  sortOption: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#f3f4f6',
  },
  sortOptionActive: {
    backgroundColor: '#dbeafe',
    borderColor: '#2563eb',
  },
  sortOptionText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6b7280',
  },
  sortOptionTextActive: {
    color: '#2563eb',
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
  resultsList: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 12,
  },
  resultCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#2563eb',
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  resultInfo: {
    flex: 1,
  },
  resultBorrower: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 2,
  },
  resultLoanNumber: {
    fontSize: 12,
    color: '#6b7280',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff',
    textTransform: 'capitalize',
  },
  resultDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  detailItem: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 11,
    color: '#9ca3af',
    fontWeight: '500',
    marginBottom: 2,
  },
  detailValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1f2937',
  },
  resultAddress: {
    fontSize: 12,
    color: '#4b5563',
  },
  savedFiltersContainer: {
    paddingHorizontal: 12,
    paddingVertical: 16,
  },
  savedFiltersTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  savedFiltersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  savedFilterCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  savedFilterIcon: {
    fontSize: 28,
    marginBottom: 8,
  },
  savedFilterName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1f2937',
    textAlign: 'center',
  },
});
