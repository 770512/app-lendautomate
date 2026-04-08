import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useSyncStatus, useNetworkStatus } from '../hooks/useNetworkStatus';

interface SyncStatusBarProps {
  onSyncPress?: () => void;
}

export function SyncStatusBar({ onSyncPress }: SyncStatusBarProps) {
  const networkStatus = useNetworkStatus();
  const syncStatus = useSyncStatus();

  if (networkStatus.isConnected && !syncStatus.isSyncing && syncStatus.pendingCount === 0) {
    return null; // Don't show if everything is synced and connected
  }

  const getStatusMessage = () => {
    if (!networkStatus.isConnected) {
      return 'Offline - Changes will sync when connected';
    }
    if (syncStatus.isSyncing) {
      return 'Syncing changes...';
    }
    if (syncStatus.pendingCount > 0) {
      return `${syncStatus.pendingCount} pending changes`;
    }
    if (syncStatus.failedCount > 0) {
      return `${syncStatus.failedCount} failed to sync`;
    }
    return 'All synced';
  };

  const getStatusColor = () => {
    if (!networkStatus.isConnected) {
      return '#f59e0b'; // Amber
    }
    if (syncStatus.failedCount > 0) {
      return '#ef4444'; // Red
    }
    if (syncStatus.isSyncing || syncStatus.pendingCount > 0) {
      return '#3b82f6'; // Blue
    }
    return '#10b981'; // Green
  };

  return (
    <TouchableOpacity
      style={[styles.container, { backgroundColor: getStatusColor() }]}
      onPress={onSyncPress}
      disabled={!onSyncPress}
    >
      <View style={styles.content}>
        {syncStatus.isSyncing && <ActivityIndicator size="small" color="#fff" />}
        <Text style={styles.text}>{getStatusMessage()}</Text>
      </View>
    </TouchableOpacity>
  );
}

interface OfflineModeBannerProps {
  visible: boolean;
}

export function OfflineModeBanner({ visible }: OfflineModeBannerProps) {
  if (!visible) return null;

  return (
    <View style={styles.offlineBanner}>
      <Text style={styles.offlineBannerText}>📡 You are offline</Text>
      <Text style={styles.offlineBannerSubtext}>
        Your changes will sync automatically when you're back online
      </Text>
    </View>
  );
}

interface SyncProgressModalProps {
  visible: boolean;
  progress: number;
  isSyncing: boolean;
  onCancel?: () => void;
}

export function SyncProgressModal({
  visible,
  progress,
  isSyncing,
  onCancel,
}: SyncProgressModalProps) {
  if (!visible) return null;

  return (
    <View style={styles.progressContainer}>
      <View style={styles.progressContent}>
        <Text style={styles.progressTitle}>Syncing Changes</Text>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.round(progress * 100)}%` },
            ]}
          />
        </View>
        <Text style={styles.progressText}>{Math.round(progress * 100)}%</Text>
        {onCancel && !isSyncing && (
          <TouchableOpacity style={styles.cancelButton} onPress={onCancel}>
            <Text style={styles.cancelButtonText}>Done</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

interface SyncHistoryItemProps {
  timestamp: number;
  itemCount: number;
  success: boolean;
}

export function SyncHistoryItem({
  timestamp,
  itemCount,
  success,
}: SyncHistoryItemProps) {
  const date = new Date(timestamp);
  const timeStr = date.toLocaleTimeString();
  const statusIcon = success ? '✓' : '✗';
  const statusColor = success ? '#10b981' : '#ef4444';

  return (
    <View style={styles.historyItem}>
      <Text style={[styles.historyIcon, { color: statusColor }]}>{statusIcon}</Text>
      <View style={styles.historyContent}>
        <Text style={styles.historyTime}>{timeStr}</Text>
        <Text style={styles.historyDetails}>
          {itemCount} item{itemCount !== 1 ? 's' : ''} {success ? 'synced' : 'failed'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  text: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  offlineBanner: {
    backgroundColor: '#fef3c7',
    borderBottomWidth: 1,
    borderBottomColor: '#fcd34d',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  offlineBannerText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#92400e',
    marginBottom: 4,
  },
  offlineBannerSubtext: {
    fontSize: 12,
    color: '#b45309',
  },
  progressContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 24,
    width: '80%',
    maxWidth: 300,
  },
  progressTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 16,
    textAlign: 'center',
  },
  progressBar: {
    height: 8,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#3b82f6',
  },
  progressText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 16,
  },
  cancelButton: {
    backgroundColor: '#3b82f6',
    borderRadius: 6,
    paddingVertical: 10,
  },
  cancelButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  historyIcon: {
    fontSize: 16,
    fontWeight: 'bold',
    marginRight: 12,
  },
  historyContent: {
    flex: 1,
  },
  historyTime: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
  },
  historyDetails: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
});
