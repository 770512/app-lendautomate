# Mobile App Deployment & Backend Integration Tasks

## Phase 1: TestFlight/Play Store Beta Deployment

### iOS TestFlight Deployment
- [ ] Create Apple Developer account and provisioning profiles
- [ ] Configure code signing certificates in Xcode
- [ ] Update app.json with iOS bundle identifier and version
- [ ] Build iOS app with `eas build --platform ios`
- [ ] Submit to TestFlight via EAS Submit
- [ ] Create TestFlight beta group and invite loan officers
- [ ] Monitor crash logs and performance metrics in Xcode Organizer
- [ ] Gather feedback from beta testers

### Android Play Store Beta Deployment
- [ ] Create Google Play Developer account
- [ ] Generate Android signing key and keystore
- [ ] Update app.json with Android package name and version
- [ ] Build Android app with `eas build --platform android`
- [ ] Submit to Google Play beta channel via EAS Submit
- [ ] Create Google Play beta group and invite loan officers
- [ ] Monitor crash logs and performance metrics in Google Play Console
- [ ] Gather feedback from beta testers

### Deployment Configuration
- [ ] Update eas.json with iOS and Android build profiles
- [ ] Configure environment variables for beta (API_URL, FCM_SERVER_KEY)
- [ ] Set up automatic builds on Git commits to main branch
- [ ] Create deployment checklist and runbook

## Phase 2: Backend tRPC Mutations for Document Sync

### Document Upload Mutation
- [ ] Create `mobileDocuments.upload` tRPC procedure
- [ ] Implement S3 upload with presigned URLs
- [ ] Add document metadata storage (dealId, type, uploadedBy, uploadedAt)
- [ ] Implement conflict resolution for concurrent uploads
- [ ] Add retry logic for failed uploads

### Document Sync Mutation
- [ ] Create `mobileDocuments.syncOfflineDocuments` tRPC procedure
- [ ] Implement batch sync for multiple documents
- [ ] Add sync status tracking (pending, synced, failed)
- [ ] Implement conflict detection and resolution UI
- [ ] Add automatic sync on network reconnection

### Document Retrieval Queries
- [ ] Create `mobileDocuments.getByDealId` tRPC query
- [ ] Implement pagination for large document lists
- [ ] Add document preview generation (thumbnails)
- [ ] Cache documents in SQLite for offline access

## Phase 3: Deal Timeline Activity Feed

### Backend Activity Tracking
- [ ] Create `dealActivity` table in database schema
- [ ] Implement activity logging for all deal changes
- [ ] Create `mobileDeals.getActivityFeed` tRPC query
- [ ] Add real-time activity updates via WebSocket

### Frontend Activity Feed Integration
- [ ] Wire DealActivityFeed component to DealDetailScreen Activity tab
- [ ] Implement real-time activity updates
- [ ] Add activity filtering by type (notes, documents, status, conditions)
- [ ] Implement activity search and pagination
- [ ] Add offline caching for activity feed

## Testing & Validation

- [ ] Test offline sync with network disconnection simulation
- [ ] Test document upload/download with various file types
- [ ] Test activity feed with concurrent updates
- [ ] Performance testing with large document lists
- [ ] Battery and data usage profiling
- [ ] Crash reporting and error handling validation
