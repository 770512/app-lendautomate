import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { trpc } from '../../lib/trpc';
import { AddNoteModal } from '../../components/AddNoteModal';
import { DealActivityFeed } from '../../components/DealActivityFeed';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';

type Tab = 'overview' | 'conditions' | 'documents' | 'notes' | 'timeline' | 'activity';

export default function DealDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [showAddNoteModal, setShowAddNoteModal] = useState(false);
  const [notesRefreshKey, setNotesRefreshKey] = useState(0);
  const networkStatus = useNetworkStatus();
  const dealId = (route.params as any)?.dealId;

  if (!dealId) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Deal not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Fetch deal details
  const { data, isLoading, error } = trpc.mobileDeals.getById.useQuery({
    id: dealId,
  });

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loadingText}>Loading deal details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !data) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Error Loading Deal</Text>
          <Text style={styles.errorText}>{error?.message || 'Unknown error'}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const { deal, conditions, documents, notes, timeline } = data;

  // Auto-switch to activity tab when notes are added
  useEffect(() => {
    if (notesRefreshKey > 0) {
      setActiveTab('activity');
    }
  }, [notesRefreshKey]);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backButton}>← Back</Text>
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.dealTitle}>{deal.borrowerFirstName} {deal.borrowerLastName}</Text>
          <Text style={styles.dealSubtitle}>Loan #{deal.loanNumber}</Text>
        </View>
      </View>

      {/* Tab Navigation */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabBar}
        contentContainerStyle={styles.tabBarContent}
      >
        {(['overview', 'conditions', 'documents', 'notes', 'timeline', 'activity'] as Tab[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text
              style={[
                styles.tabLabel,
                activeTab === tab && styles.tabLabelActive,
              ]}
            >
              {tab === 'activity' ? 'Activity' : tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Offline Banner */}
      {!networkStatus.isConnected && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineBannerText}>📡 Offline Mode - Changes will sync when connected</Text>
        </View>
      )}

      {/* Tab Content */}
      {activeTab === 'activity' ? (
        <View style={styles.activityContainer}>
          <DealActivityFeed key={notesRefreshKey} dealId={dealId} />
        </View>
      ) : (
        <ScrollView style={styles.content}>
          {activeTab === 'overview' && renderOverviewTab(deal)}
          {activeTab === 'conditions' && renderConditionsTab(conditions)}
          {activeTab === 'documents' && renderDocumentsTab(documents)}
          {activeTab === 'notes' && renderNotesTab(notes, dealId, () => setShowAddNoteModal(true))}
          {activeTab === 'timeline' && renderTimelineTab(timeline)}
        </ScrollView>
      )}

      {/* Add Note Modal */}
      <AddNoteModal
        visible={showAddNoteModal}
        dealId={dealId}
        onClose={() => setShowAddNoteModal(false)}
        onNoteAdded={() => {
          setNotesRefreshKey((prev) => prev + 1);
          setShowAddNoteModal(false);
        }}
      />
    </SafeAreaView>
  );
}

// Tab rendering functions
function renderOverviewTab(deal: any) {
  return (
    <View style={styles.tabContent}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Loan Details</Text>
        <DetailRow label="Loan Amount" value={`$${(deal.loanAmount / 1000).toFixed(0)}K`} />
        <DetailRow label="Interest Rate" value={deal.interestRate ? `${deal.interestRate}%` : 'N/A'} />
        <DetailRow label="Term" value={deal.termMonths ? `${deal.termMonths} months` : 'N/A'} />
        <DetailRow label="LTV" value={deal.ltv ? `${deal.ltv}%` : 'N/A'} />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Property Details</Text>
        <DetailRow label="Type" value={deal.propertyType || 'N/A'} />
        <DetailRow label="Address" value={deal.propertyAddress || 'N/A'} />
        <DetailRow label="City" value={deal.propertyCity || 'N/A'} />
        <DetailRow label="State" value={deal.propertyState || 'N/A'} />
        <DetailRow label="Zip" value={deal.propertyZip || 'N/A'} />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Borrower Details</Text>
        <DetailRow label="Name" value={`${deal.borrowerFirstName} ${deal.borrowerLastName}`} />
        <DetailRow label="Email" value={deal.borrowerEmail || 'N/A'} />
        <DetailRow label="Phone" value={deal.borrowerPhone || 'N/A'} />
        <DetailRow label="Company" value={deal.borrowerCompany || 'N/A'} />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Status</Text>
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Current Stage:</Text>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(deal.stage) }]}>
            <Text style={styles.statusBadgeText}>{deal.stage.toUpperCase()}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function renderConditionsTab(conditions: any[]) {
  const unresolvedConditions = conditions.filter((c) => !c.satisfiedAt);
  const resolvedConditions = conditions.filter((c) => c.satisfiedAt);

  return (
    <View style={styles.tabContent}>
      {unresolvedConditions.length > 0 && (
        <View>
          <Text style={styles.sectionTitle}>Pending Conditions ({unresolvedConditions.length})</Text>
          {unresolvedConditions.map((condition) => (
            <View key={condition.id} style={styles.conditionCard}>
              <View style={styles.conditionHeader}>
                <Text style={styles.conditionTitle}>{condition.title}</Text>
                <View
                  style={[
                    styles.priorityBadge,
                    { backgroundColor: getPriorityColor(condition.priority) },
                  ]}
                >
                  <Text style={styles.priorityBadgeText}>{condition.priority}</Text>
                </View>
              </View>
              {condition.description && (
                <Text style={styles.conditionDescription}>{condition.description}</Text>
              )}
              {condition.dueDate && (
                <Text style={styles.conditionDueDate}>Due: {new Date(condition.dueDate).toLocaleDateString()}</Text>
              )}
            </View>
          ))}
        </View>
      )}

      {resolvedConditions.length > 0 && (
        <View style={{ marginTop: 20 }}>
          <Text style={styles.sectionTitle}>Satisfied Conditions ({resolvedConditions.length})</Text>
          {resolvedConditions.map((condition) => (
            <View key={condition.id} style={[styles.conditionCard, styles.resolvedCondition]}>
              <Text style={styles.conditionTitle}>{condition.title}</Text>
              <Text style={styles.satisfiedDate}>
                Satisfied: {new Date(condition.satisfiedAt).toLocaleDateString()}
              </Text>
            </View>
          ))}
        </View>
      )}

      {conditions.length === 0 && (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateText}>No conditions for this deal</Text>
        </View>
      )}
    </View>
  );
}

function renderDocumentsTab(documents: any[]) {
  return (
    <View style={styles.tabContent}>
      {documents.length > 0 ? (
        documents.map((doc) => (
          <View key={doc.id} style={styles.documentCard}>
            <View style={styles.documentHeader}>
              <View>
                <Text style={styles.documentName}>{doc.name}</Text>
                <Text style={styles.documentType}>{doc.documentType}</Text>
              </View>
              {doc.isRequired && (
                <View style={styles.requiredBadge}>
                  <Text style={styles.requiredBadgeText}>Required</Text>
                </View>
              )}
            </View>
            {doc.notes && <Text style={styles.documentNotes}>{doc.notes}</Text>}
          </View>
        ))
      ) : (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateText}>No documents for this deal</Text>
        </View>
      )}
    </View>
  );
}

function renderNotesTab(notes: any[], dealId: number, onAddNote?: () => void) {
  return (
    <View style={styles.tabContent}>
      <TouchableOpacity style={styles.addNoteButton} onPress={onAddNote}>
        <Text style={styles.addNoteButtonText}>+ Add Note with Photo</Text>
      </TouchableOpacity>

      {notes.length > 0 ? (
        notes.map((note) => (
          <View key={note.id} style={styles.noteCard}>
            <Text style={styles.noteDate}>
              {new Date(note.createdAt).toLocaleDateString()} {new Date(note.createdAt).toLocaleTimeString()}
            </Text>
            <Text style={styles.noteContent}>{note.content}</Text>
            {note.metadata?.photoUrls && note.metadata.photoUrls.length > 0 && (
              <View style={styles.photoGrid}>
                {note.metadata.photoUrls.map((url: string, idx: number) => (
                  <Text key={idx} style={styles.photoPlaceholder}>📷 Photo {idx + 1}</Text>
                ))}
              </View>
            )}
          </View>
        ))
      ) : (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateText}>No notes yet. Add one to get started!</Text>
        </View>
      )}
    </View>
  );
}

function renderTimelineTab(timeline: any[]) {
  return (
    <View style={styles.tabContent}>
      {timeline.length > 0 ? (
        timeline.map((event, idx) => (
          <View key={idx} style={styles.timelineEvent}>
            <Text style={styles.timelineDate}>{new Date(event.date).toLocaleDateString()}</Text>
            <Text style={styles.timelineEvent}>{event.description}</Text>
          </View>
        ))
      ) : (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateText}>No timeline events</Text>
        </View>
      )}
    </View>
  );
}

// Helper Components
function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

// Helper Functions
function getStatusColor(stage: string): string {
  const colors: Record<string, string> = {
    lead: '#3b82f6',
    application: '#8b5cf6',
    approval: '#10b981',
    funding: '#f59e0b',
    closed: '#6b7280',
  };
  return colors[stage.toLowerCase()] || '#6b7280';
}

function getPriorityColor(priority: string): string {
  const colors: Record<string, string> = {
    high: '#ef4444',
    medium: '#f59e0b',
    low: '#10b981',
  };
  return colors[priority.toLowerCase()] || '#6b7280';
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
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 8,
  },
  errorText: {
    fontSize: 14,
    color: '#6b7280',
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
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  backButton: {
    fontSize: 16,
    color: '#2563eb',
    fontWeight: '600',
    marginRight: 12,
  },
  headerContent: {
    flex: 1,
  },
  dealTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937',
  },
  dealSubtitle: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  tabBar: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  tabBarContent: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginHorizontal: 4,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: '#2563eb',
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
  },
  tabLabelActive: {
    color: '#2563eb',
  },
  offlineBanner: {
    backgroundColor: '#fef3c7',
    borderBottomWidth: 1,
    borderBottomColor: '#fcd34d',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  offlineBannerText: {
    fontSize: 12,
    color: '#92400e',
    fontWeight: '500',
  },
  content: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  activityContainer: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  tabContent: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#2563eb',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  detailLabel: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1f2937',
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusLabel: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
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
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 8,
    marginTop: 12,
  },
  conditionCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#f59e0b',
  },
  resolvedCondition: {
    borderLeftColor: '#10b981',
    opacity: 0.7,
  },
  conditionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  conditionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1f2937',
    flex: 1,
  },
  priorityBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  priorityBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#fff',
    textTransform: 'capitalize',
  },
  conditionDescription: {
    fontSize: 12,
    color: '#4b5563',
    marginBottom: 6,
  },
  conditionDueDate: {
    fontSize: 11,
    color: '#9ca3af',
  },
  satisfiedDate: {
    fontSize: 11,
    color: '#10b981',
    fontWeight: '500',
  },
  documentCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#8b5cf6',
  },
  documentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  documentName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1f2937',
  },
  documentType: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
  },
  requiredBadge: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  requiredBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#dc2626',
  },
  documentNotes: {
    fontSize: 12,
    color: '#4b5563',
  },
  addNoteButton: {
    backgroundColor: '#2563eb',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    alignItems: 'center',
  },
  addNoteButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#fff',
  },
  noteCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#06b6d4',
  },
  noteDate: {
    fontSize: 11,
    color: '#9ca3af',
    marginBottom: 6,
  },
  noteContent: {
    fontSize: 13,
    color: '#1f2937',
    lineHeight: 18,
    marginBottom: 8,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  photoPlaceholder: {
    fontSize: 12,
    color: '#6b7280',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 4,
  },
  timelineEvent: {
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#8b5cf6',
  },
  timelineDate: {
    fontSize: 11,
    color: '#9ca3af',
    marginBottom: 4,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyStateText: {
    fontSize: 14,
    color: '#6b7280',
  },
});
