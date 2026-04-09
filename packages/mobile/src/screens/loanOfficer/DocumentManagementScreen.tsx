import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  FlatList,
  Alert,
  Share,
  Dimensions,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { Ionicons } from '@expo/vector-icons';
import { useRoute, useNavigation } from '@react-navigation/native';
import { trpc } from '../../lib/trpc';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { db } from '../../db/database';
import { photoUploadService } from '../../services/photoUploadService';

interface Document {
  id: string;
  dealId: number;
  fileName: string;
  fileType: 'appraisal' | 'insurance' | 'title' | 'inspection' | 'other';
  fileSize: number;
  uploadedAt: Date;
  uploadedBy: string;
  url: string;
  isLocalOnly?: boolean;
  localPath?: string;
}

interface DocumentCategory {
  type: 'appraisal' | 'insurance' | 'title' | 'inspection' | 'other';
  label: string;
  icon: string;
  description: string;
}

const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  {
    type: 'appraisal',
    label: 'Property Appraisal',
    icon: 'document-text',
    description: 'Professional property valuation',
  },
  {
    type: 'insurance',
    label: 'Insurance Documents',
    icon: 'shield-checkmark',
    description: 'Homeowners insurance policy',
  },
  {
    type: 'title',
    label: 'Title Documents',
    icon: 'key',
    description: 'Property title and deed',
  },
  {
    type: 'inspection',
    label: 'Inspection Reports',
    icon: 'checkmark-circle',
    description: 'Property inspection results',
  },
  {
    type: 'other',
    label: 'Other Documents',
    icon: 'document',
    description: 'Additional supporting documents',
  },
];

export const DocumentManagementScreen: React.FC = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { dealId } = route.params || {};
  const { isOnline } = useNetworkStatus();

  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  // Fetch documents
  const { data: documentsData, isLoading } = trpc.mobileDeals.getDocuments.useQuery(
    { dealId: dealId || 0 },
    { enabled: !!dealId && isOnline }
  );

  useEffect(() => {
    loadDocuments();
  }, [documentsData, isOnline]);

  const loadDocuments = async () => {
    try {
      setLoading(true);

      if (isOnline && documentsData) {
        // Use fresh data from backend
        setDocuments(documentsData);
      } else {
        // Load from local cache
        const cachedDocuments = await db.getDocuments(dealId);
        if (cachedDocuments) {
          setDocuments(cachedDocuments);
        }
      }
    } catch (error) {
      console.error('Error loading documents:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*', 'application/msword'],
      });

      if (result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        await handleUploadDocument(asset.uri, asset.name, selectedCategory || 'other');
      }
    } catch (error) {
      console.error('Error picking document:', error);
      Alert.alert('Error', 'Failed to pick document');
    }
  };

  const handleUploadDocument = async (
    uri: string,
    fileName: string,
    fileType: string
  ) => {
    try {
      setUploading(true);

      const fileInfo = await FileSystem.getInfoAsync(uri);
      const fileSize = fileInfo.size || 0;

      // Create document object
      const document: Document = {
        id: `doc_${Date.now()}`,
        dealId: dealId,
        fileName,
        fileType: fileType as any,
        fileSize,
        uploadedAt: new Date(),
        uploadedBy: 'Current User',
        url: '',
        isLocalOnly: !isOnline,
        localPath: uri,
      };

      if (isOnline) {
        // Upload to S3
        try {
          const uploadResult = await photoUploadService.uploadFile(uri, fileName);
          document.url = uploadResult.url;
        } catch (uploadError) {
          console.warn('S3 upload failed, storing locally:', uploadError);
          document.isLocalOnly = true;
          document.localPath = uri;
        }
      } else {
        // Store locally
        document.isLocalOnly = true;
        document.localPath = uri;
      }

      // Save to database
      await db.createDocument(document);
      setDocuments((prev) => [document, ...prev]);

      // Add to sync queue if offline
      if (!isOnline) {
        await db.addToSyncQueue({
          id: `doc_sync_${document.id}`,
          entityType: 'documents',
          entityId: document.id,
          operation: 'create',
          payload: document,
          createdAt: new Date(),
          retryCount: 0,
        });
      }

      Alert.alert('Success', `${fileName} uploaded successfully`);
      setShowUploadModal(false);
      setSelectedCategory(null);
    } catch (error) {
      console.error('Error uploading document:', error);
      Alert.alert('Error', 'Failed to upload document');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDocument = (documentId: string) => {
    Alert.alert('Delete Document', 'Are you sure you want to delete this document?', [
      { text: 'Cancel' },
      {
        text: 'Delete',
        onPress: async () => {
          try {
            await db.deleteDocument(documentId);
            setDocuments((prev) => prev.filter((d) => d.id !== documentId));

            // Add to sync queue
            await db.addToSyncQueue({
              id: `doc_delete_${documentId}`,
              entityType: 'documents',
              entityId: documentId,
              operation: 'delete',
              payload: { id: documentId },
              createdAt: new Date(),
              retryCount: 0,
            });

            Alert.alert('Success', 'Document deleted');
          } catch (error) {
            console.error('Error deleting document:', error);
            Alert.alert('Error', 'Failed to delete document');
          }
        },
      },
    ]);
  };

  const handleShareDocument = async (document: Document) => {
    try {
      if (document.localPath) {
        await Share.share({
          url: document.localPath,
          title: document.fileName,
        });
      } else if (document.url) {
        await Share.share({
          url: document.url,
          title: document.fileName,
        });
      }
    } catch (error) {
      console.error('Error sharing document:', error);
    }
  };

  const handleDownloadDocument = async (document: Document) => {
    try {
      if (!document.url && !document.localPath) {
        Alert.alert('Error', 'Document not available');
        return;
      }

      const sourceUri = document.localPath || document.url;
      const fileName = document.fileName;
      const downloadPath = `${FileSystem.documentDirectory}${fileName}`;

      if (document.localPath) {
        // Already local
        Alert.alert('Success', `Document saved to ${downloadPath}`);
      } else {
        // Download from URL
        const downloadResult = await FileSystem.downloadAsync(sourceUri, downloadPath);
        if (downloadResult.status === 200) {
          Alert.alert('Success', `Document downloaded to ${downloadPath}`);
        }
      }
    } catch (error) {
      console.error('Error downloading document:', error);
      Alert.alert('Error', 'Failed to download document');
    }
  };

  const getFilteredDocuments = () => {
    if (!selectedCategory) return documents;
    return documents.filter((d) => d.fileType === selectedCategory);
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const getDocumentIcon = (fileType: string): string => {
    switch (fileType) {
      case 'appraisal':
        return 'document-text';
      case 'insurance':
        return 'shield-checkmark';
      case 'title':
        return 'key';
      case 'inspection':
        return 'checkmark-circle';
      default:
        return 'document';
    }
  };

  const filteredDocuments = getFilteredDocuments();

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Loading documents...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={24} color="#1f2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Deal Documents</Text>
        <TouchableOpacity onPress={() => setShowUploadModal(true)}>
          <Ionicons name="add-circle" size={24} color="#2563eb" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        {/* Category Filter */}
        <View style={styles.categorySection}>
          <Text style={styles.sectionTitle}>Document Types</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.categoryScroll}
          >
            <TouchableOpacity
              style={[
                styles.categoryButton,
                !selectedCategory && styles.categoryButtonActive,
              ]}
              onPress={() => setSelectedCategory(null)}
            >
              <Text
                style={[
                  styles.categoryButtonText,
                  !selectedCategory && styles.categoryButtonTextActive,
                ]}
              >
                All
              </Text>
            </TouchableOpacity>

            {DOCUMENT_CATEGORIES.map((category) => (
              <TouchableOpacity
                key={category.type}
                style={[
                  styles.categoryButton,
                  selectedCategory === category.type && styles.categoryButtonActive,
                ]}
                onPress={() => setSelectedCategory(category.type)}
              >
                <Ionicons
                  name={category.icon as any}
                  size={16}
                  color={
                    selectedCategory === category.type ? '#fff' : '#6b7280'
                  }
                  style={styles.categoryIcon}
                />
                <Text
                  style={[
                    styles.categoryButtonText,
                    selectedCategory === category.type &&
                      styles.categoryButtonTextActive,
                  ]}
                >
                  {category.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Documents List */}
        {filteredDocuments.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="document-outline" size={48} color="#d1d5db" />
            <Text style={styles.emptyText}>No documents</Text>
            <Text style={styles.emptySubtext}>
              Upload documents to attach to this deal
            </Text>
          </View>
        ) : (
          <View style={styles.documentsSection}>
            <Text style={styles.sectionTitle}>
              {filteredDocuments.length} Document
              {filteredDocuments.length !== 1 ? 's' : ''}
            </Text>

            {filteredDocuments.map((document) => (
              <View key={document.id} style={styles.documentCard}>
                <View style={styles.documentIcon}>
                  <Ionicons
                    name={getDocumentIcon(document.fileType) as any}
                    size={24}
                    color="#2563eb"
                  />
                </View>

                <View style={styles.documentInfo}>
                  <Text style={styles.documentName} numberOfLines={1}>
                    {document.fileName}
                  </Text>
                  <Text style={styles.documentMeta}>
                    {formatFileSize(document.fileSize)} •{' '}
                    {new Date(document.uploadedAt).toLocaleDateString()}
                  </Text>
                  {document.isLocalOnly && (
                    <View style={styles.localBadge}>
                      <Ionicons name="cloud-offline" size={12} color="#f59e0b" />
                      <Text style={styles.localBadgeText}>Offline</Text>
                    </View>
                  )}
                </View>

                <View style={styles.documentActions}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => {
                      setSelectedDocument(document);
                      setShowPreviewModal(true);
                    }}
                  >
                    <Ionicons name="eye" size={18} color="#6b7280" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleDownloadDocument(document)}
                  >
                    <Ionicons name="download" size={18} color="#6b7280" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleShareDocument(document)}
                  >
                    <Ionicons name="share-social" size={18} color="#6b7280" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleDeleteDocument(document.id)}
                  >
                    <Ionicons name="trash" size={18} color="#dc2626" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Offline Notice */}
        {!isOnline && (
          <View style={styles.offlineNotice}>
            <Ionicons name="cloud-offline" size={16} color="#f59e0b" />
            <Text style={styles.offlineText}>
              Offline mode: Documents will sync when connection is restored
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Upload Modal */}
      <Modal
        visible={showUploadModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowUploadModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Upload Document</Text>
              <TouchableOpacity onPress={() => setShowUploadModal(false)}>
                <Ionicons name="close" size={24} color="#1f2937" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>Select Document Type</Text>

            <ScrollView style={styles.categoryList}>
              {DOCUMENT_CATEGORIES.map((category) => (
                <TouchableOpacity
                  key={category.type}
                  style={[
                    styles.categoryListItem,
                    selectedCategory === category.type &&
                      styles.categoryListItemSelected,
                  ]}
                  onPress={() => setSelectedCategory(category.type)}
                >
                  <Ionicons
                    name={category.icon as any}
                    size={24}
                    color={
                      selectedCategory === category.type
                        ? '#2563eb'
                        : '#6b7280'
                    }
                  />
                  <View style={styles.categoryListContent}>
                    <Text
                      style={[
                        styles.categoryListLabel,
                        selectedCategory === category.type &&
                          styles.categoryListLabelSelected,
                      ]}
                    >
                      {category.label}
                    </Text>
                    <Text style={styles.categoryListDescription}>
                      {category.description}
                    </Text>
                  </View>
                  {selectedCategory === category.type && (
                    <Ionicons
                      name="checkmark-circle"
                      size={20}
                      color="#2563eb"
                    />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity
              style={[
                styles.uploadButton,
                !selectedCategory && styles.uploadButtonDisabled,
              ]}
              onPress={handlePickDocument}
              disabled={!selectedCategory || uploading}
            >
              {uploading ? (
                <>
                  <ActivityIndicator size="small" color="#fff" />
                  <Text style={styles.uploadButtonText}>Uploading...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="cloud-upload" size={18} color="#fff" />
                  <Text style={styles.uploadButtonText}>Choose File</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => setShowUploadModal(false)}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Preview Modal */}
      <Modal
        visible={showPreviewModal}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowPreviewModal(false)}
      >
        <View style={styles.previewContainer}>
          <View style={styles.previewHeader}>
            <TouchableOpacity onPress={() => setShowPreviewModal(false)}>
              <Ionicons name="chevron-back" size={24} color="#1f2937" />
            </TouchableOpacity>
            <Text style={styles.previewTitle} numberOfLines={1}>
              {selectedDocument?.fileName}
            </Text>
            <View style={{ width: 24 }} />
          </View>

          <View style={styles.previewContent}>
            <Ionicons
              name={getDocumentIcon(selectedDocument?.fileType || 'other') as any}
              size={64}
              color="#2563eb"
            />
            <Text style={styles.previewFileName}>{selectedDocument?.fileName}</Text>
            <Text style={styles.previewFileSize}>
              {formatFileSize(selectedDocument?.fileSize || 0)}
            </Text>
            <Text style={styles.previewDate}>
              Uploaded: {selectedDocument?.uploadedAt.toLocaleDateString()}
            </Text>

            <View style={styles.previewActions}>
              <TouchableOpacity
                style={styles.previewButton}
                onPress={() => {
                  if (selectedDocument) {
                    handleDownloadDocument(selectedDocument);
                  }
                }}
              >
                <Ionicons name="download" size={20} color="#2563eb" />
                <Text style={styles.previewButtonText}>Download</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.previewButton}
                onPress={() => {
                  if (selectedDocument) {
                    handleShareDocument(selectedDocument);
                  }
                }}
              >
                <Ionicons name="share-social" size={20} color="#2563eb" />
                <Text style={styles.previewButtonText}>Share</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    backgroundColor: '#f9fafb',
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
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
  },
  content: {
    flex: 1,
  },
  categorySection: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  categoryScroll: {
    marginHorizontal: -16,
    paddingHorizontal: 16,
  },
  categoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
    borderRadius: 16,
    backgroundColor: '#f3f4f6',
  },
  categoryButtonActive: {
    backgroundColor: '#2563eb',
  },
  categoryIcon: {
    marginRight: 4,
  },
  categoryButtonText: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
  },
  categoryButtonTextActive: {
    color: '#fff',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 64,
  },
  emptyText: {
    marginTop: 12,
    fontSize: 16,
    fontWeight: '600',
    color: '#6b7280',
  },
  emptySubtext: {
    marginTop: 4,
    fontSize: 13,
    color: '#9ca3af',
  },
  documentsSection: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  documentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginVertical: 4,
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  documentIcon: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  documentInfo: {
    flex: 1,
  },
  documentName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1f2937',
  },
  documentMeta: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
  },
  localBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: '#fef3c7',
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  localBadgeText: {
    fontSize: 10,
    color: '#b45309',
    marginLeft: 2,
    fontWeight: '500',
  },
  documentActions: {
    flexDirection: 'row',
    gap: 4,
  },
  actionButton: {
    padding: 8,
  },
  offlineNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fef3c7',
    borderRadius: 8,
  },
  offlineText: {
    marginLeft: 8,
    fontSize: 12,
    color: '#b45309',
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingTop: 16,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937',
  },
  modalSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
    marginHorizontal: 16,
    marginVertical: 12,
  },
  categoryList: {
    maxHeight: 300,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  categoryListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginVertical: 4,
    backgroundColor: '#f9fafb',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  categoryListItemSelected: {
    backgroundColor: '#eff6ff',
    borderColor: '#2563eb',
  },
  categoryListContent: {
    flex: 1,
    marginHorizontal: 12,
  },
  categoryListLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1f2937',
  },
  categoryListLabelSelected: {
    color: '#2563eb',
  },
  categoryListDescription: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 16,
    marginBottom: 8,
    paddingVertical: 12,
    backgroundColor: '#2563eb',
    borderRadius: 8,
  },
  uploadButtonDisabled: {
    backgroundColor: '#d1d5db',
  },
  uploadButtonText: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  cancelButton: {
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 16,
    paddingVertical: 12,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
  },
  previewContainer: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  previewTitle: {
    flex: 1,
    marginHorizontal: 12,
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  previewContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  previewFileName: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    textAlign: 'center',
  },
  previewFileSize: {
    marginTop: 8,
    fontSize: 13,
    color: '#6b7280',
  },
  previewDate: {
    marginTop: 4,
    fontSize: 12,
    color: '#9ca3af',
  },
  previewActions: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 32,
  },
  previewButton: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: '#eff6ff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2563eb',
  },
  previewButtonText: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: '600',
    color: '#2563eb',
  },
});

export default DocumentManagementScreen;
