import * as FileSystem from 'expo-file-system';
import { getDatabase } from '../db/database';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

interface UploadResult {
  success: boolean;
  url?: string;
  localPath?: string;
  error?: string;
}

/**
 * Service for uploading photos to S3 with offline fallback
 */
export class PhotoUploadService {
  private static instance: PhotoUploadService;

  private constructor() {}

  static getInstance(): PhotoUploadService {
    if (!PhotoUploadService.instance) {
      PhotoUploadService.instance = new PhotoUploadService();
    }
    return PhotoUploadService.instance;
  }

  /**
   * Upload photo to S3 or store locally if offline
   */
  async uploadPhoto(
    photoUri: string,
    dealId: number,
    noteId: number,
    isOnline: boolean
  ): Promise<UploadResult> {
    try {
      // Read photo file
      const fileInfo = await FileSystem.getInfoAsync(photoUri);
      if (!fileInfo.exists) {
        return {
          success: false,
          error: 'Photo file not found',
        };
      }

      // Get file size
      const fileSize = fileInfo.size || 0;
      if (fileSize > 10 * 1024 * 1024) {
        // 10MB limit
        return {
          success: false,
          error: 'Photo size exceeds 10MB limit',
        };
      }

      if (isOnline) {
        // Upload to S3
        return await this.uploadToS3(photoUri, dealId, noteId);
      } else {
        // Store locally
        return await this.storeLocally(photoUri, dealId, noteId);
      }
    } catch (error) {
      console.error('Photo upload error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Upload photo to S3
   */
  private async uploadToS3(
    photoUri: string,
    dealId: number,
    noteId: number
  ): Promise<UploadResult> {
    try {
      // Generate unique filename
      const timestamp = Date.now();
      const filename = `deals/${dealId}/notes/${noteId}/photo-${timestamp}.jpg`;

      // TODO: Implement actual S3 upload via tRPC
      // For now, return mock S3 URL
      const s3Url = `https://your-bucket.s3.amazonaws.com/${filename}`;

      // In real implementation:
      // 1. Read file as base64
      // 2. Call tRPC procedure to get presigned URL
      // 3. Upload to S3 using presigned URL
      // 4. Return S3 URL

      return {
        success: true,
        url: s3Url,
      };
    } catch (error) {
      console.error('S3 upload error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'S3 upload failed',
      };
    }
  }

  /**
   * Store photo locally for later sync
   */
  private async storeLocally(
    photoUri: string,
    dealId: number,
    noteId: number
  ): Promise<UploadResult> {
    try {
      // Create local storage directory
      const localDir = `${FileSystem.documentDirectory}photos/deals/${dealId}/notes/${noteId}`;
      await FileSystem.makeDirectoryAsync(localDir, { intermediates: true });

      // Copy photo to local storage
      const timestamp = Date.now();
      const localPath = `${localDir}/photo-${timestamp}.jpg`;
      await FileSystem.copyAsync({
        from: photoUri,
        to: localPath,
      });

      // Store metadata in database
      const db = await getDatabase();
      await db.runAsync(
        `INSERT INTO offline_photos (dealId, noteId, localPath, uploadedAt, createdAt) 
         VALUES (?, ?, ?, ?, ?)`,
        [dealId, noteId, localPath, null, Date.now()]
      );

      return {
        success: true,
        localPath,
      };
    } catch (error) {
      console.error('Local storage error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Local storage failed',
      };
    }
  }

  /**
   * Sync locally stored photos to S3
   */
  async syncOfflinePhotos(): Promise<{ success: number; failed: number }> {
    try {
      const db = await getDatabase();

      // Get all unsynced photos
      const unsyncedPhotos = await db.getAllAsync(
        `SELECT * FROM offline_photos WHERE uploadedAt IS NULL ORDER BY createdAt ASC`
      );

      let successCount = 0;
      let failedCount = 0;

      for (const photo of unsyncedPhotos) {
        try {
          // Upload to S3
          const result = await this.uploadToS3(
            photo.localPath,
            photo.dealId,
            photo.noteId
          );

          if (result.success && result.url) {
            // Update database with S3 URL
            await db.runAsync(
              `UPDATE offline_photos SET uploadedAt = ?, s3Url = ? WHERE id = ?`,
              [Date.now(), result.url, photo.id]
            );
            successCount++;
          } else {
            failedCount++;
          }
        } catch (error) {
          console.error(`Failed to sync photo ${photo.id}:`, error);
          failedCount++;
        }
      }

      return { success: successCount, failed: failedCount };
    } catch (error) {
      console.error('Sync offline photos error:', error);
      return { success: 0, failed: 0 };
    }
  }

  /**
   * Get presigned URL for uploading to S3
   */
  async getPresignedUrl(dealId: number, noteId: number): Promise<string | null> {
    try {
      // TODO: Call tRPC procedure to get presigned URL
      // trpc.mobileDeals.getPhotoUploadUrl.mutate({ dealId, noteId })
      return null;
    } catch (error) {
      console.error('Get presigned URL error:', error);
      return null;
    }
  }

  /**
   * Delete local photo
   */
  async deleteLocalPhoto(localPath: string): Promise<boolean> {
    try {
      await FileSystem.deleteAsync(localPath);
      return true;
    } catch (error) {
      console.error('Delete local photo error:', error);
      return false;
    }
  }

  /**
   * Get local photo URI
   */
  async getLocalPhotoUri(dealId: number, noteId: number, photoId: string): Promise<string | null> {
    try {
      const localDir = `${FileSystem.documentDirectory}photos/deals/${dealId}/notes/${noteId}`;
      const photoPath = `${localDir}/${photoId}.jpg`;

      const fileInfo = await FileSystem.getInfoAsync(photoPath);
      if (fileInfo.exists) {
        return photoPath;
      }

      return null;
    } catch (error) {
      console.error('Get local photo URI error:', error);
      return null;
    }
  }
}

/**
 * Hook to use photo upload service
 */
export function usePhotoUpload() {
  const photoService = PhotoUploadService.getInstance();

  return {
    uploadPhoto: (photoUri: string, dealId: number, noteId: number, isOnline: boolean) =>
      photoService.uploadPhoto(photoUri, dealId, noteId, isOnline),
    syncOfflinePhotos: () => photoService.syncOfflinePhotos(),
    deleteLocalPhoto: (localPath: string) => photoService.deleteLocalPhoto(localPath),
    getLocalPhotoUri: (dealId: number, noteId: number, photoId: string) =>
      photoService.getLocalPhotoUri(dealId, noteId, photoId),
  };
}
