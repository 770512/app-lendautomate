import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  SafeAreaView,
  ScrollView,
  Alert,
} from 'react-native';
import { formatDistanceToNow } from 'date-fns';

export interface SyncConflict {
  id: string;
  entityType: 'deal' | 'note' | 'condition' | 'document';
  entityId: number;
  field: string;
  localValue: any;
  serverValue: any;
  localUpdatedAt: Date;
  serverUpdatedAt: Date;
  localVersion: number;
  serverVersion: number;
}

interface SyncConflictResolutionProps {
  visible: boolean;
  conflicts: SyncConflict[];
  onResolve: (conflictId: string, resolution: 'local' | 'server') => Promise<void>;
  onClose: () => void;
}

export const SyncConflictResolution: React.FC<SyncConflictResolutionProps> = ({
  visible,
  conflicts,
  onResolve,
  onClose,
}) => {
  const [resolving, setResolving] = useState<string | null>(null);
  const [resolvedConflicts, setResolvedConflicts] = useState<Set<string>>(new Set());

  const handleResolve = async (conflictId: string, resolution: 'local' | 'server') => {
    setResolving(conflictId);
    try {
      await onResolve(conflictId, resolution);
      setResolvedConflicts((prev) => new Set([...prev, conflictId]));
    } catch (error) {
      Alert.alert('Error', 'Failed to resolve conflict. Please try again.');
    } finally {
      setResolving(null);
    }
  };

  const unresolvedConflicts = conflicts.filter(
    (c) => !resolvedConflicts.has(c.id)
  );

  const allResolved = unresolvedConflicts.length === 0;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Sync Conflicts</Text>
          <TouchableOpacity
            onPress={onClose}
            disabled={!allResolved}
          >
            <Text style={[
              styles.closeButton,
              !allResolved && styles.closeButtonDisabled,
            ]}>
              ✕
            </Text>
          </TouchableOpacity>
        </View>

        {/* Conflict Summary */}
        <View style={styles.summary}>
          <Text style={styles.summaryText}>
            {unresolvedConflicts.length} conflict{unresolvedConflicts.length !== 1 ? 's' : ''} detected
          </Text>
          <Text style={styles.summarySubtext}>
            Choose which version to keep for each conflict
          </Text>
        </View>

        {/* Conflicts List */}
        <ScrollView style={styles.conflictsList}>
          {unresolvedConflicts.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>✓ All conflicts resolved</Text>
              <Text style={styles.emptySubtext}>You can now close this dialog</Text>
            </View>
          ) : (
            unresolvedConflicts.map((conflict) => (
              <View key={conflict.id} style={styles.conflictCard}>
                {/* Conflict Header */}
                <View style={styles.conflictHeader}>
                  <View style={styles.conflictInfo}>
                    <Text style={styles.conflictType}>
                      {conflict.entityType.charAt(0).toUpperCase() + conflict.entityType.slice(1)} • {conflict.field}
                    </Text>
                    <Text style={styles.conflictId}>ID: {conflict.entityId}</Text>
                  </View>
                  {resolving === conflict.id && (
                    <Text style={styles.resolvingIndicator}>⏳</Text>
                  )}
                </View>

                {/* Local Version */}
                <View style={styles.versionContainer}>
                  <View style={styles.versionHeader}>
                    <Text style={styles.versionLabel}>📱 Your Version (Local)</Text>
                    <Text style={styles.versionTime}>
                      {formatDistanceToNow(new Date(conflict.localUpdatedAt), { addSuffix: true })}
                    </Text>
                  </View>
                  <View style={styles.versionContent}>
                    <Text style={styles.versionValue}>
                      {JSON.stringify(conflict.localValue, null, 2)}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[
                      styles.resolveButton,
                      styles.resolveButtonLocal,
                      resolving === conflict.id && styles.resolveButtonDisabled,
                    ]}
                    onPress={() => handleResolve(conflict.id, 'local')}
                    disabled={resolving === conflict.id}
                  >
                    <Text style={styles.resolveButtonText}>
                      {resolving === conflict.id ? 'Resolving...' : 'Keep Local'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Conflict Indicator */}
                <View style={styles.conflictIndicator}>
                  <Text style={styles.conflictIndicatorText}>⚠️ CONFLICT</Text>
                </View>

                {/* Server Version */}
                <View style={styles.versionContainer}>
                  <View style={styles.versionHeader}>
                    <Text style={styles.versionLabel}>☁️ Server Version</Text>
                    <Text style={styles.versionTime}>
                      {formatDistanceToNow(new Date(conflict.serverUpdatedAt), { addSuffix: true })}
                    </Text>
                  </View>
                  <View style={styles.versionContent}>
                    <Text style={styles.versionValue}>
                      {JSON.stringify(conflict.serverValue, null, 2)}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[
                      styles.resolveButton,
                      styles.resolveButtonServer,
                      resolving === conflict.id && styles.resolveButtonDisabled,
                    ]}
                    onPress={() => handleResolve(conflict.id, 'server')}
                    disabled={resolving === conflict.id}
                  >
                    <Text style={styles.resolveButtonText}>
                      {resolving === conflict.id ? 'Resolving...' : 'Keep Server'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Conflict Details */}
                <View style={styles.conflictDetails}>
                  <Text style={styles.detailsLabel}>Details</Text>
                  <Text style={styles.detailsText}>
                    Local Version: {conflict.localVersion} • Server Version: {conflict.serverVersion}
                  </Text>
                </View>
              </View>
            ))
          )}
        </ScrollView>

        {/* Footer */}
        {allResolved && (
          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.closeButtonFinal}
              onPress={onClose}
            >
              <Text style={styles.closeButtonFinalText}>Done</Text>
            </TouchableOpacity>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
};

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
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
  },
  closeButton: {
    fontSize: 20,
    color: '#6b7280',
    fontWeight: '600',
  },
  closeButtonDisabled: {
    opacity: 0.5,
  },
  summary: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fef3c7',
    borderBottomWidth: 1,
    borderBottomColor: '#fcd34d',
  },
  summaryText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#92400e',
  },
  summarySubtext: {
    fontSize: 12,
    color: '#b45309',
    marginTop: 4,
  },
  conflictsList: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#10b981',
  },
  emptySubtext: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 4,
  },
  conflictCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    marginBottom: 12,
    overflow: 'hidden',
  },
  conflictHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#f3f4f6',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  conflictInfo: {
    flex: 1,
  },
  conflictType: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1f2937',
  },
  conflictId: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
  },
  resolvingIndicator: {
    fontSize: 16,
  },
  versionContainer: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  versionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  versionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1f2937',
  },
  versionTime: {
    fontSize: 11,
    color: '#6b7280',
  },
  versionContent: {
    backgroundColor: '#f9fafb',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    paddingHorizontal: 8,
    paddingVertical: 8,
    marginBottom: 8,
  },
  versionValue: {
    fontSize: 11,
    color: '#374151',
    fontFamily: 'monospace',
  },
  resolveButton: {
    paddingVertical: 8,
    borderRadius: 4,
    alignItems: 'center',
  },
  resolveButtonLocal: {
    backgroundColor: '#dbeafe',
    borderWidth: 1,
    borderColor: '#93c5fd',
  },
  resolveButtonServer: {
    backgroundColor: '#dcfce7',
    borderWidth: 1,
    borderColor: '#86efac',
  },
  resolveButtonDisabled: {
    opacity: 0.6,
  },
  resolveButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1f2937',
  },
  conflictIndicator: {
    alignItems: 'center',
    paddingVertical: 8,
    backgroundColor: '#fef2f2',
    borderTopWidth: 1,
    borderTopColor: '#fee2e2',
    borderBottomWidth: 1,
    borderBottomColor: '#fee2e2',
  },
  conflictIndicatorText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#dc2626',
  },
  conflictDetails: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#f3f4f6',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  detailsLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6b7280',
  },
  detailsText: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
  },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  closeButtonFinal: {
    backgroundColor: '#2563eb',
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  closeButtonFinalText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
});
