import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
  Alert,
  RefreshControl,
  FlatList,
} from 'react-native';
import { useRoute } from '@react-navigation/native';
import { trpc } from '../../lib/trpc';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import * as queries from '../../db/queries';

interface PaymentArrangement {
  id: number;
  loanId: number;
  promisedAmount: number;
  promisedDate: string;
  status: 'pending' | 'partial' | 'fulfilled' | 'broken';
  createdAt: string;
  lastPaymentDate?: string;
  lastPaymentAmount?: number;
  notes?: string;
}

export default function PaymentArrangementScreen() {
  const route = useRoute();
  const { loanId } = route.params as { loanId: number };

  const [arrangements, setArrangements] = useState<PaymentArrangement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedArrangement, setSelectedArrangement] = useState<PaymentArrangement | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');

  const networkStatus = useNetworkStatus();

  const loadArrangements = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await queries.getPaymentArrangementsByLoanId(loanId);
      setArrangements(data);
    } catch (error) {
      console.error('Load arrangements error:', error);
      Alert.alert('Error', 'Failed to load payment arrangements');
    } finally {
      setIsLoading(false);
    }
  }, [loanId]);

  React.useEffect(() => {
    loadArrangements();
  }, [loadArrangements]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadArrangements();
    setIsRefreshing(false);
  };

  const handleRecordPayment = async () => {
    if (!selectedArrangement || !paymentAmount.trim()) {
      Alert.alert('Error', 'Please enter a payment amount');
      return;
    }

    try {
      const amount = parseFloat(paymentAmount);
      if (isNaN(amount) || amount <= 0) {
        Alert.alert('Error', 'Please enter a valid amount');
        return;
      }

      // Update arrangement status
      const newStatus = amount >= selectedArrangement.promisedAmount ? 'fulfilled' : 'partial';
      const updatedArrangement = {
        ...selectedArrangement,
        status: newStatus,
        lastPaymentDate: new Date().toISOString(),
        lastPaymentAmount: amount,
      };

      await queries.updatePaymentArrangement(updatedArrangement);

      // Enqueue for sync if online
      if (networkStatus.isConnected) {
        const syncEngine = (await import('../../sync/syncEngine')).getSyncEngine();
        await syncEngine.enqueueChange('paymentArrangement', selectedArrangement.id, 'update', updatedArrangement);
      }

      // Update local state
      setArrangements(arrangements.map((a) => (a.id === selectedArrangement.id ? updatedArrangement : a)));

      Alert.alert(
        'Success',
        networkStatus.isConnected
          ? `Payment recorded and queued for sync`
          : `Payment recorded locally. It will sync when you're back online.`
      );

      setShowPaymentModal(false);
      setPaymentAmount('');
      setSelectedArrangement(null);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to record payment';
      Alert.alert('Error', errorMessage);
    }
  };

  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'fulfilled':
        return '#10b981';
      case 'partial':
        return '#f59e0b';
      case 'pending':
        return '#3b82f6';
      case 'broken':
        return '#ef4444';
      default:
        return '#6b7280';
    }
  };

  const getStatusIcon = (status: string): string => {
    switch (status) {
      case 'fulfilled':
        return '✅';
      case 'partial':
        return '⏳';
      case 'pending':
        return '⏰';
      case 'broken':
        return '❌';
      default:
        return '•';
    }
  };

  const getDaysUntilDue = (dueDate: string): number => {
    const due = new Date(dueDate);
    const today = new Date();
    const diff = due.getTime() - today.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  const isOverdue = (dueDate: string): boolean => {
    return getDaysUntilDue(dueDate) < 0;
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563eb" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Payment Arrangements</Text>
        <Text style={styles.headerSubtitle}>Loan #{loanId}</Text>
      </View>

      {/* Offline Banner */}
      {!networkStatus.isConnected && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineBannerText}>📡 Offline - Changes will sync when connected</Text>
        </View>
      )}

      {/* Summary Stats */}
      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{arrangements.length}</Text>
          <Text style={styles.statLabel}>Total</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>
            {arrangements.filter((a) => a.status === 'pending').length}
          </Text>
          <Text style={styles.statLabel}>Pending</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>
            {arrangements.filter((a) => a.status === 'fulfilled').length}
          </Text>
          <Text style={styles.statLabel}>Fulfilled</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>
            {arrangements.filter((a) => a.status === 'broken').length}
          </Text>
          <Text style={styles.statLabel}>Broken</Text>
        </View>
      </View>

      {/* Arrangements List */}
      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
      >
        {arrangements.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📋</Text>
            <Text style={styles.emptyTitle}>No Payment Arrangements</Text>
            <Text style={styles.emptyText}>No payment arrangements recorded yet</Text>
          </View>
        ) : (
          arrangements.map((arrangement) => (
            <TouchableOpacity
              key={arrangement.id}
              style={styles.arrangementCard}
              onPress={() => {
                setSelectedArrangement(arrangement);
                setShowPaymentModal(true);
              }}
            >
              <View style={styles.arrangementHeader}>
                <View style={styles.arrangementStatus}>
                  <Text style={styles.statusIcon}>{getStatusIcon(arrangement.status)}</Text>
                  <View style={styles.arrangementInfo}>
                    <Text style={styles.arrangementAmount}>
                      ${arrangement.promisedAmount.toLocaleString()}
                    </Text>
                    <Text style={styles.arrangementDate}>
                      Due: {new Date(arrangement.promisedDate).toLocaleDateString()}
                    </Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: getStatusColor(arrangement.status) },
                  ]}
                >
                  <Text style={styles.statusBadgeText}>{arrangement.status}</Text>
                </View>
              </View>

              {/* Due Status */}
              {arrangement.status !== 'fulfilled' && (
                <View style={styles.dueStatus}>
                  {isOverdue(arrangement.promisedDate) ? (
                    <Text style={styles.overdueText}>
                      ⚠️ Overdue by {Math.abs(getDaysUntilDue(arrangement.promisedDate))} days
                    </Text>
                  ) : (
                    <Text style={styles.dueText}>
                      Due in {getDaysUntilDue(arrangement.promisedDate)} days
                    </Text>
                  )}
                </View>
              )}

              {/* Last Payment */}
              {arrangement.lastPaymentDate && (
                <View style={styles.lastPaymentInfo}>
                  <Text style={styles.lastPaymentLabel}>Last Payment:</Text>
                  <Text style={styles.lastPaymentAmount}>
                    ${arrangement.lastPaymentAmount?.toLocaleString()} on{' '}
                    {new Date(arrangement.lastPaymentDate).toLocaleDateString()}
                  </Text>
                </View>
              )}

              {/* Notes */}
              {arrangement.notes && (
                <Text style={styles.arrangementNotes}>{arrangement.notes}</Text>
              )}

              {/* Action Button */}
              {arrangement.status !== 'fulfilled' && (
                <TouchableOpacity style={styles.recordPaymentButton}>
                  <Text style={styles.recordPaymentButtonText}>Record Payment</Text>
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Payment Modal */}
      {showPaymentModal && selectedArrangement && (
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Record Payment</Text>
              <TouchableOpacity onPress={() => setShowPaymentModal(false)}>
                <Text style={styles.modalCloseButton}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalContent}>
              <View style={styles.modalRow}>
                <Text style={styles.modalLabel}>Promised Amount:</Text>
                <Text style={styles.modalValue}>
                  ${selectedArrangement.promisedAmount.toLocaleString()}
                </Text>
              </View>

              <View style={styles.modalRow}>
                <Text style={styles.modalLabel}>Due Date:</Text>
                <Text style={styles.modalValue}>
                  {new Date(selectedArrangement.promisedDate).toLocaleDateString()}
                </Text>
              </View>

              {selectedArrangement.lastPaymentAmount && (
                <View style={styles.modalRow}>
                  <Text style={styles.modalLabel}>Already Paid:</Text>
                  <Text style={styles.modalValue}>
                    ${selectedArrangement.lastPaymentAmount.toLocaleString()}
                  </Text>
                </View>
              )}

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Payment Amount</Text>
                <View style={styles.inputWrapper}>
                  <Text style={styles.currencySymbol}>$</Text>
                  <input
                    style={styles.input}
                    placeholder="0.00"
                    value={paymentAmount}
                    onChangeText={setPaymentAmount}
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => setShowPaymentModal(false)}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.submitButton}
                  onPress={handleRecordPayment}
                >
                  <Text style={styles.submitButtonText}>Record Payment</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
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
  header: {
    paddingHorizontal: 16,
    paddingVertical: 16,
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
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2563eb',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    color: '#6b7280',
    fontWeight: '500',
  },
  content: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  arrangementCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#2563eb',
  },
  arrangementHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  arrangementStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  statusIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  arrangementInfo: {
    flex: 1,
  },
  arrangementAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 2,
  },
  arrangementDate: {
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
  dueStatus: {
    marginBottom: 8,
  },
  overdueText: {
    fontSize: 12,
    color: '#ef4444',
    fontWeight: '500',
  },
  dueText: {
    fontSize: 12,
    color: '#10b981',
    fontWeight: '500',
  },
  lastPaymentInfo: {
    backgroundColor: '#f3f4f6',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginBottom: 8,
  },
  lastPaymentLabel: {
    fontSize: 11,
    color: '#6b7280',
    fontWeight: '500',
  },
  lastPaymentAmount: {
    fontSize: 12,
    color: '#1f2937',
    fontWeight: '600',
  },
  arrangementNotes: {
    fontSize: 12,
    color: '#4b5563',
    marginBottom: 8,
    fontStyle: 'italic',
  },
  recordPaymentButton: {
    backgroundColor: '#2563eb',
    borderRadius: 6,
    paddingVertical: 8,
    alignItems: 'center',
  },
  recordPaymentButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 48,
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
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modal: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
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
  },
  modalContent: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  modalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  modalLabel: {
    fontSize: 13,
    color: '#6b7280',
    fontWeight: '500',
  },
  modalValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1f2937',
  },
  inputContainer: {
    marginVertical: 16,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 6,
    paddingHorizontal: 12,
  },
  currencySymbol: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
    marginRight: 4,
  },
  input: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1f2937',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  cancelButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 6,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
  },
  submitButton: {
    flex: 1,
    backgroundColor: '#2563eb',
    borderRadius: 6,
    paddingVertical: 12,
    alignItems: 'center',
  },
  submitButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
});
