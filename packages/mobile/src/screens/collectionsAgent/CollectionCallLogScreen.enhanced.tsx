import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import { useRoute } from '@react-navigation/native';
import * as queries from '../../db/queries';
import { getSyncEngine } from '../../sync/syncEngine';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { fcmService } from '../../services/fcmService';

interface CollectionCall {
  id: number;
  loanId: number;
  agentId: number;
  callDate: string;
  duration: number;
  outcome: 'no_answer' | 'promised_payment' | 'partial_payment' | 'payment_received' | 'contact_refused' | 'wrong_number';
  notes: string;
  promisedAmount?: number;
  promisedDate?: string;
  paymentArrangement?: string;
}

export default function CollectionCallLogScreen() {
  const route = useRoute();
  const { loanId, borrowerName } = route.params as { loanId: number; borrowerName: string };

  const [callOutcome, setCallOutcome] = useState<CollectionCall['outcome'] | null>(null);
  const [notes, setNotes] = useState('');
  const [promisedAmount, setPromisedAmount] = useState('');
  const [promisedDate, setPromisedDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [callHistory, setCallHistory] = useState<CollectionCall[]>([]);
  const [showOutcomeModal, setShowOutcomeModal] = useState(false);

  const networkStatus = useNetworkStatus();

  const outcomes = [
    { key: 'no_answer', label: 'No Answer', icon: '📵' },
    { key: 'promised_payment', label: 'Promised Payment', icon: '✋' },
    { key: 'partial_payment', label: 'Partial Payment', icon: '💰' },
    { key: 'payment_received', label: 'Payment Received', icon: '✅' },
    { key: 'contact_refused', label: 'Contact Refused', icon: '🚫' },
    { key: 'wrong_number', label: 'Wrong Number', icon: '❌' },
  ] as const;

  const handleSubmitCall = async () => {
    if (!callOutcome || !notes.trim()) {
      setError('Outcome and notes are required');
      return;
    }

    if ((callOutcome === 'promised_payment' || callOutcome === 'partial_payment') && !promisedAmount.trim()) {
      setError('Promised amount is required');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const now = Date.now();
      const callData: CollectionCall = {
        id: now,
        loanId,
        agentId: 1, // TODO: Get from auth context
        callDate: new Date().toISOString(),
        duration: 0, // TODO: Calculate from call duration
        outcome: callOutcome,
        notes: notes.trim(),
        promisedAmount: promisedAmount ? parseInt(promisedAmount) : undefined,
        promisedDate,
        paymentArrangement: `${callOutcome}: ${promisedAmount ? `$${promisedAmount}` : ''} on ${promisedDate || 'TBD'}`,
      };

      // Save to SQLite
      await queries.createCollectionCall(callData);

      // Enqueue for sync if online
      if (networkStatus.isConnected) {
        await getSyncEngine().enqueueChange('collectionCall', callData.id, 'create', callData);
      }

      // Send appropriate FCM notification based on outcome
      await sendOutcomeNotification(callOutcome, callData);

      // Add to history
      setCallHistory([callData, ...callHistory]);

      // Reset form
      setCallOutcome(null);
      setNotes('');
      setPromisedAmount('');
      setPromisedDate('');

      Alert.alert(
        'Success',
        networkStatus.isConnected
          ? 'Call logged and queued for sync'
          : 'Call logged locally. It will sync when you\'re back online.'
      );
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to log call';
      setError(errorMessage);
      console.error('Log call error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const sendOutcomeNotification = async (outcome: string, callData: CollectionCall) => {
    try {
      switch (outcome) {
        case 'payment_received':
          await fcmService.sendPaymentReceivedNotification(
            loanId,
            callData.promisedAmount || 0,
            borrowerName
          );
          break;

        case 'promised_payment':
        case 'partial_payment':
          if (callData.promisedDate) {
            await fcmService.sendPromisedPaymentReminder(
              loanId,
              callData.promisedAmount || 0,
              callData.promisedDate
            );
          }
          break;

        case 'no_answer':
          // Send reminder to follow up
          const followUpDate = new Date();
          followUpDate.setHours(followUpDate.getHours() + 24);
          await fcmService.sendCollectionCallReminder(loanId, borrowerName);
          break;

        case 'contact_refused':
          // Send alert for escalation
          await fcmService.sendAlertNotification({
            type: 'alert',
            alertId: `refused_${loanId}_${Date.now()}`,
            severity: 'high',
            title: '⚠️ Contact Refused',
            body: `${borrowerName} refused contact regarding Loan #${loanId}. May require escalation.`,
            data: {
              loanId: loanId.toString(),
              borrowerName,
              actionType: 'escalate',
            },
          });
          break;
      }
    } catch (error) {
      console.error('FCM notification error:', error);
      // Don't fail the call logging if notification fails
    }
  };

  const getOutcomeColor = (status: string): string => {
    switch (status) {
      case 'payment_received':
        return '#10b981';
      case 'promised_payment':
      case 'partial_payment':
        return '#f59e0b';
      case 'no_answer':
      case 'contact_refused':
        return '#ef4444';
      default:
        return '#6b7280';
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Log Collection Call</Text>
          <Text style={styles.headerSubtitle}>Loan #{loanId} • {borrowerName}</Text>
        </View>

        {/* Error Banner */}
        {error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>⚠️ {error}</Text>
          </View>
        )}

        {/* Offline Banner */}
        {!networkStatus.isConnected && (
          <View style={styles.offlineBanner}>
            <Text style={styles.offlineBannerText}>📡 Offline - Call will sync when connected</Text>
          </View>
        )}

        {/* Call Outcome Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Call Outcome</Text>
          <TouchableOpacity
            style={styles.outcomeSelector}
            onPress={() => setShowOutcomeModal(true)}
          >
            <Text style={styles.outcomeSelectorText}>
              {callOutcome
                ? outcomes.find((o) => o.key === callOutcome)?.label
                : 'Select outcome...'}
            </Text>
          </TouchableOpacity>

          {/* Outcome Modal */}
          <Modal visible={showOutcomeModal} animationType="slide" presentationStyle="formSheet">
            <SafeAreaView style={styles.modal}>
              <View style={styles.modalHeader}>
                <TouchableOpacity onPress={() => setShowOutcomeModal(false)}>
                  <Text style={styles.modalHeaderButton}>Done</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalContent}>
                {outcomes.map((outcome) => (
                  <TouchableOpacity
                    key={outcome.key}
                    style={[
                      styles.outcomeOption,
                      callOutcome === outcome.key && styles.outcomeOptionSelected,
                    ]}
                    onPress={() => {
                      setCallOutcome(outcome.key);
                      setShowOutcomeModal(false);
                    }}
                  >
                    <Text style={styles.outcomeOptionIcon}>{outcome.icon}</Text>
                    <Text style={styles.outcomeOptionLabel}>{outcome.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </SafeAreaView>
          </Modal>
        </View>

        {/* Promised Amount (if applicable) */}
        {(callOutcome === 'promised_payment' || callOutcome === 'partial_payment') && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Promised Amount</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter amount"
              placeholderTextColor="#9ca3af"
              value={promisedAmount}
              onChangeText={setPromisedAmount}
              keyboardType="decimal-pad"
              editable={!isSubmitting}
            />
          </View>
        )}

        {/* Promised Date (if applicable) */}
        {(callOutcome === 'promised_payment' || callOutcome === 'partial_payment') && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Promised Date</Text>
            <TextInput
              style={styles.input}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#9ca3af"
              value={promisedDate}
              onChangeText={setPromisedDate}
              editable={!isSubmitting}
            />
          </View>
        )}

        {/* Notes */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Call Notes</Text>
          <TextInput
            style={styles.notesInput}
            placeholder="Enter call details, borrower comments, etc."
            placeholderTextColor="#9ca3af"
            value={notes}
            onChangeText={setNotes}
            multiline
            editable={!isSubmitting}
            maxLength={1000}
          />
          <Text style={styles.charCount}>{notes.length}/1000</Text>
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
          onPress={handleSubmitCall}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitButtonText}>Log Call & Send Notifications</Text>
          )}
        </TouchableOpacity>

        {/* Call History */}
        {callHistory.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent Calls</Text>
            {callHistory.slice(0, 5).map((call) => (
              <View key={call.id} style={styles.historyItem}>
                <View style={styles.historyItemHeader}>
                  <Text style={styles.historyItemDate}>
                    {new Date(call.callDate).toLocaleDateString()}
                  </Text>
                  <View
                    style={[
                      styles.historyItemOutcomeBadge,
                      { backgroundColor: getOutcomeColor(call.outcome) },
                    ]}
                  >
                    <Text style={styles.historyItemOutcomeText}>
                      {outcomes.find((o) => o.key === call.outcome)?.label}
                    </Text>
                  </View>
                </View>
                <Text style={styles.historyItemNotes}>{call.notes}</Text>
                {call.promisedAmount && (
                  <Text style={styles.historyItemAmount}>
                    Promised: ${call.promisedAmount} on {call.promisedDate}
                  </Text>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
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
  errorBanner: {
    backgroundColor: '#fee2e2',
    borderBottomWidth: 1,
    borderBottomColor: '#fecaca',
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginHorizontal: 12,
    marginTop: 12,
    borderRadius: 6,
  },
  errorText: {
    fontSize: 13,
    color: '#991b1b',
    fontWeight: '500',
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
  section: {
    marginHorizontal: 12,
    marginVertical: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  outcomeSelector: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#fff',
  },
  outcomeSelectorText: {
    fontSize: 14,
    color: '#1f2937',
  },
  input: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1f2937',
    backgroundColor: '#fff',
  },
  notesInput: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1f2937',
    backgroundColor: '#fff',
    minHeight: 100,
    textAlignVertical: 'top',
  },
  charCount: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 4,
    textAlign: 'right',
  },
  submitButton: {
    marginHorizontal: 12,
    marginVertical: 16,
    paddingVertical: 12,
    borderRadius: 6,
    backgroundColor: '#2563eb',
    alignItems: 'center',
  },
  submitButtonDisabled: {
    backgroundColor: '#d1d5db',
  },
  submitButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  modal: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  modalHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    alignItems: 'flex-end',
  },
  modalHeaderButton: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2563eb',
  },
  modalContent: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  outcomeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 8,
    borderRadius: 6,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  outcomeOptionSelected: {
    backgroundColor: '#dbeafe',
    borderColor: '#2563eb',
  },
  outcomeOptionIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  outcomeOptionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
  },
  historyItem: {
    backgroundColor: '#fff',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#2563eb',
  },
  historyItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  historyItemDate: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
  },
  historyItemOutcomeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  historyItemOutcomeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff',
  },
  historyItemNotes: {
    fontSize: 13,
    color: '#1f2937',
    marginBottom: 4,
  },
  historyItemAmount: {
    fontSize: 12,
    fontWeight: '600',
    color: '#10b981',
  },
});
