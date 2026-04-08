# Mobile App Development TODO

## Sprint 1: Setup & Architecture (Weeks 1-2)

### Core Infrastructure
- [x] Project scaffold with Expo
- [x] TypeScript configuration
- [x] Navigation structure (React Navigation)
- [x] State management (Zustand)
- [x] tRPC client setup (placeholder)
- [ ] API client implementation
- [ ] Database setup (SQLite) - IN PROGRESS
- [ ] Offline sync engine - IN PROGRESS

### Authentication
- [ ] Login screen UI
- [ ] Signup screen UI
- [ ] OAuth integration
- [ ] Session management
- [ ] Token refresh logic

### Design System
- [ ] Define color palette
- [ ] Create reusable components
- [ ] Implement theming
- [ ] Create component library

### Testing
- [ ] Jest setup
- [ ] Unit test examples
- [ ] Integration test setup

## Sprint 2: Loan Officer Core Features (Weeks 3-4)

### Deal Pipeline
- [ ] Deal list screen (Kanban view)
- [ ] Deal list screen (List view)
- [ ] View switcher (Kanban/List)
- [ ] Deal filtering
- [ ] Deal sorting
- [ ] Pagination

### Deal Detail
- [ ] Deal detail screen
- [ ] Overview tab
- [ ] Conditions tab
- [ ] Documents tab
- [ ] Notes tab
- [ ] Timeline tab
- [ ] Deal status display

### Notes Management
- [ ] Add note form
- [ ] Camera integration
- [ ] Photo capture
- [ ] Photo gallery
- [ ] Note list
- [ ] Note editing
- [ ] Note deletion

### Offline Sync - IN PROGRESS
- [ ] SQLite database schema and migrations
- [ ] Offline sync engine with conflict resolution
- [ ] Network status detection and sync triggers
- [ ] Sync UI components and progress tracking
- [ ] End-to-end offline scenario testing

## Sprint 3: Loan Officer Workflows (Weeks 5-6)

### Document Management
- [ ] Document upload
- [ ] File picker integration
- [ ] Camera upload
- [ ] Gallery upload
- [ ] File manager integration
- [ ] Document preview
- [ ] PDF viewer
- [ ] Document list

### Condition Management
- [ ] Condition list
- [ ] Mark condition satisfied
- [ ] Add new condition
- [ ] Condition status tracking
- [ ] Condition history

### Deal Updates
- [ ] Update deal status
- [ ] Status change confirmation
- [ ] Status history
- [ ] Deal assignment
- [ ] Deal reassignment

### Notifications
- [ ] Push notification setup
- [ ] Deal update notifications
- [ ] Condition notifications
- [ ] Status change notifications
- [ ] Notification preferences

## Sprint 4: Collections Agent Features (Weeks 7-8)

### Delinquent Loans List
- [ ] Delinquent loans list
- [ ] DPD tier filtering
- [ ] Agent filtering
- [ ] Status filtering
- [ ] Sorting options
- [ ] Pagination
- [ ] Search functionality

### Loan Detail
- [ ] Loan detail screen
- [ ] Overview tab
- [ ] Payment history tab
- [ ] Collection notes tab
- [ ] Timeline tab
- [ ] Loan status display

### Collection Call Logging
- [ ] Collection call form
- [ ] Call outcome selection
- [ ] Call notes
- [ ] Call timestamp
- [ ] Call duration tracking
- [ ] Call history

### Payment Arrangements
- [ ] Payment arrangement form
- [ ] Amount input
- [ ] Due date selection
- [ ] Arrangement status
- [ ] Arrangement history
- [ ] Confirmation

### Collection Status Updates
- [ ] Update collection status
- [ ] Status change confirmation
- [ ] Status history
- [ ] Agent reassignment

## Sprint 5: Notifications & Sync (Weeks 9-10)

### Push Notifications
- [ ] Firebase Cloud Messaging setup
- [ ] Notification service
- [ ] Notification handling
- [ ] Notification permissions
- [ ] Notification preferences
- [ ] Quiet hours support
- [ ] DND mode support

### Background Sync
- [ ] Background task setup
- [ ] Sync scheduling
- [ ] Incremental sync
- [ ] Conflict resolution
- [ ] Sync status tracking
- [ ] Sync error handling
- [ ] Sync retry logic

### Local Caching
- [ ] SQLite schema
- [ ] Cache expiration
- [ ] Cache invalidation
- [ ] Cache size management
- [ ] Offline data availability

### Network Status
- [ ] Network detection
- [ ] Connection status UI
- [ ] Offline mode UI
- [ ] Sync status indicator
- [ ] Retry on connection

## Sprint 6: Testing & Release (Weeks 11-12)

### Performance Optimization
- [ ] Bundle size optimization
- [ ] Code splitting
- [ ] Image optimization
- [ ] Database query optimization
- [ ] Memory leak fixes
- [ ] Performance profiling

### Security Hardening
- [ ] Token encryption
- [ ] SSL pinning
- [ ] Secure storage
- [ ] Input validation
- [ ] XSS prevention
- [ ] CSRF prevention
- [ ] Security audit

### Testing
- [ ] Unit tests (>70% coverage)
- [ ] Integration tests
- [ ] E2E tests
- [ ] Performance tests
- [ ] Security tests
- [ ] UAT testing

### Release Preparation
- [ ] iOS build
- [ ] Android build
- [ ] App store submission (iOS)
- [ ] Play store submission (Android)
- [ ] Beta testing
- [ ] Release notes
- [ ] Documentation

### Post-Release
- [ ] Monitor crash rates
- [ ] Monitor performance
- [ ] Collect user feedback
- [ ] Plan Phase 2 features

## Phase 2: Collections Agent Features (Future)

- [ ] Advanced filtering
- [ ] Bulk operations
- [ ] Payment processing
- [ ] Document management
- [ ] Reporting

## Phase 3: Underwriter Features (Future)

- [ ] Condition management
- [ ] Document review
- [ ] Approval workflow
- [ ] Reporting

## Phase 4: Fund Manager Features (Future)

- [ ] Portfolio dashboard
- [ ] Performance metrics
- [ ] Investor reporting
- [ ] Deal analytics

## Phase 5: Borrower Portal (Future)

- [ ] Loan status
- [ ] Payment tracking
- [ ] Document upload
- [ ] Communication

---

**Last Updated:** April 8, 2026  
**Current Sprint:** 1 (Setup & Architecture)
