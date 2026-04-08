# React Native Mobile App — Detailed Sprint Plan
## Loan Officers (Field) + Collections Agents

**Project:** Mortgage Automator Mobile  
**Platform:** iOS + Android (React Native + Expo)  
**Duration:** 12 weeks (6 sprints × 2 weeks each)  
**Team Size:** 3 engineers + 1 designer + 1 QA  
**Start Date:** Week 1 (April 15, 2026)  
**Target Launch:** Week 12 (July 7, 2026)

---

## Project Overview

### Goals
1. **Primary User:** Loan Officers (field-based deal management)
2. **Secondary User:** Collections Agents (delinquency management)
3. **MVP Scope:** Core workflows for both user types
4. **Quality:** Production-ready iOS + Android apps
5. **Launch:** Beta on iOS TestFlight + Android Play Store beta

### Success Metrics
- ✅ 50%+ LO adoption within 3 months of launch
- ✅ 30%+ reduction in deal cycle time (field validation)
- ✅ 20%+ increase in collection contact rate
- ✅ <2% crash rate in production
- ✅ 4.5+ star rating on app stores

---

## Team Structure

| Role | Count | Responsibilities |
|---|---|---|
| **Lead Engineer** | 1 | Architecture, offline sync, API integration |
| **Frontend Engineer** | 1 | UI/UX implementation, navigation, state management |
| **Mobile Engineer** | 1 | Native modules, camera, file system, push notifications |
| **Designer** | 1 | Wireframes, prototypes, design system, mobile UX |
| **QA Engineer** | 1 | Test planning, automation, device testing |

---

## Sprint Breakdown

---

# SPRINT 1: Project Setup & Architecture (Week 1–2)

**Sprint Goal:** Establish development environment, architecture, and design system  
**Deliverables:** Project scaffold, design system, API client, offline architecture  
**Team Allocation:** All hands (design + engineering)

## Engineering Tasks

### 1.1 Project Initialization
- [ ] Create React Native project using Expo (vs. React Native CLI)
  - **Rationale:** Faster setup, easier testing on physical devices, built-in OTA updates
  - **Command:** `npx create-expo-app MortgageAutomatorMobile`
  - **Estimated Time:** 2 hours
  - **Owner:** Lead Engineer

- [ ] Set up monorepo structure (shared code between web + mobile)
  - **Directory Structure:**
    ```
    mortgage-automator/
    ├── packages/
    │   ├── web/                    (existing React app)
    │   ├── mobile/                 (new React Native app)
    │   ├── shared/                 (shared utilities, types, constants)
    │   └── api-client/             (tRPC client + offline sync)
    ├── tsconfig.json
    └── pnpm-workspace.yaml
    ```
  - **Estimated Time:** 4 hours
  - **Owner:** Lead Engineer

- [ ] Configure TypeScript for React Native
  - **Setup:** tsconfig.json with React Native paths
  - **Estimated Time:** 2 hours
  - **Owner:** Lead Engineer

- [ ] Set up ESLint + Prettier for code quality
  - **Estimated Time:** 2 hours
  - **Owner:** Lead Engineer

- [ ] Configure GitHub Actions for mobile CI/CD
  - **Workflows:**
    - Build on every PR
    - Run tests on every PR
    - Build APK/IPA on release
  - **Estimated Time:** 4 hours
  - **Owner:** Lead Engineer

### 1.2 Core Dependencies & Libraries

- [ ] Install essential packages
  ```bash
  npm install @react-navigation/native @react-navigation/bottom-tabs
  npm install @tanstack/react-query zustand
  npm install @trpc/client @trpc/react-query
  npm install sqlite expo-sqlite
  npm install expo-camera expo-document-picker
  npm install expo-notifications
  npm install react-native-gesture-handler react-native-reanimated
  npm install nativewind (Tailwind for React Native)
  npm install zod (validation)
  ```
  - **Estimated Time:** 2 hours
  - **Owner:** Lead Engineer

- [ ] Set up SQLite for offline storage
  - **Create:** `packages/mobile/src/db/sqlite.ts`
  - **Functions:**
    - `initializeDatabase()` — Create tables
    - `createConnection()` — Get DB connection
    - `runMigrations()` — Apply schema changes
  - **Estimated Time:** 4 hours
  - **Owner:** Lead Engineer

- [ ] Create offline sync engine
  - **File:** `packages/mobile/src/sync/offlineSync.ts`
  - **Features:**
    - Queue offline mutations
    - Sync when online
    - Conflict resolution (last-write-wins)
    - Retry logic with exponential backoff
  - **Estimated Time:** 6 hours
  - **Owner:** Lead Engineer

### 1.3 API Client Setup

- [ ] Create tRPC client for mobile
  - **File:** `packages/api-client/src/mobile.ts`
  - **Features:**
    - HTTP transport (no WebSocket initially)
    - Offline-first request queuing
    - Automatic retry on network failure
    - Request/response logging
  - **Estimated Time:** 4 hours
  - **Owner:** Lead Engineer

- [ ] Set up authentication
  - **File:** `packages/mobile/src/auth/authContext.ts`
  - **Features:**
    - OAuth login flow
    - Token storage (secure storage)
    - Token refresh
    - Logout
  - **Estimated Time:** 4 hours
  - **Owner:** Frontend Engineer

- [ ] Create API hooks for common queries
  - **File:** `packages/mobile/src/hooks/useApi.ts`
  - **Hooks:**
    - `useDeals()` — Fetch deals
    - `useLoan()` — Fetch loan detail
    - `useLoans()` — Fetch delinquent loans
    - `useNotifications()` — Fetch notifications
  - **Estimated Time:** 4 hours
  - **Owner:** Frontend Engineer

### 1.4 State Management

- [ ] Set up Zustand stores
  - **Stores:**
    - `authStore` — User, token, login state
    - `dealStore` — Deals, filters, selected deal
    - `loanStore` — Loans, filters, selected loan
    - `syncStore` — Offline queue, sync status
    - `uiStore` — Navigation, modals, toasts
  - **Estimated Time:** 4 hours
  - **Owner:** Frontend Engineer

- [ ] Create middleware for offline sync
  - **File:** `packages/mobile/src/sync/middleware.ts`
  - **Features:**
    - Intercept mutations
    - Queue if offline
    - Sync when online
  - **Estimated Time:** 3 hours
  - **Owner:** Lead Engineer

### 1.5 Navigation Setup

- [ ] Create navigation structure
  - **File:** `packages/mobile/src/navigation/RootNavigator.tsx`
  - **Structure:**
    ```
    RootNavigator
    ├── AuthStack (Login, Signup)
    └── AppStack
        ├── LoanOfficerTabs
        │   ├── DealPipeline
        │   ├── DealDetail
        │   └── Profile
        └── CollectionAgentTabs
            ├── DelinquentLoans
            ├── LoanDetail
            └── Profile
    ```
  - **Estimated Time:** 4 hours
  - **Owner:** Frontend Engineer

- [ ] Set up bottom tab navigation
  - **Tabs:** Pipeline/Loans, Search, Notifications, Profile
  - **Estimated Time:** 2 hours
  - **Owner:** Frontend Engineer

### 1.6 Design System

- [ ] Create design tokens
  - **File:** `packages/mobile/src/theme/tokens.ts`
  - **Tokens:**
    - Colors (primary, secondary, danger, success, warning)
    - Typography (font sizes, weights, line heights)
    - Spacing (8px grid)
    - Shadows, borders, radius
  - **Estimated Time:** 3 hours
  - **Owner:** Designer

- [ ] Build reusable component library
  - **Components:**
    - `Button` — Primary, secondary, danger variants
    - `Card` — Deal/loan card component
    - `Input` — Text, email, phone inputs
    - `Select` — Dropdown selector
    - `Modal` — Modal dialog
    - `Toast` — Toast notifications
    - `Badge` — Status badges
    - `Skeleton` — Loading skeleton
  - **Estimated Time:** 8 hours
  - **Owner:** Designer + Frontend Engineer

- [ ] Create theme provider
  - **File:** `packages/mobile/src/theme/ThemeProvider.tsx`
  - **Features:**
    - Light/dark mode support
    - Theme switching
  - **Estimated Time:** 2 hours
  - **Owner:** Frontend Engineer

## Design Tasks

### 1.7 Wireframes & Prototypes

- [ ] Create wireframes for LO screens
  - **Screens:**
    - Deal Pipeline (Kanban)
    - Deal Pipeline (List)
    - Deal Detail
    - Add Note
    - Upload Document
    - Profile
  - **Estimated Time:** 8 hours
  - **Owner:** Designer

- [ ] Create wireframes for Collections screens
  - **Screens:**
    - Delinquent Loans List
    - Loan Detail
    - Log Collection Call
    - Profile
  - **Estimated Time:** 6 hours
  - **Owner:** Designer

- [ ] Create interactive prototype
  - **Tool:** Figma
  - **Estimated Time:** 4 hours
  - **Owner:** Designer

- [ ] Conduct design review with stakeholders
  - **Estimated Time:** 2 hours
  - **Owner:** Designer

## QA Tasks

### 1.8 Test Planning

- [ ] Create test plan document
  - **Coverage:** Unit tests, integration tests, E2E tests
  - **Estimated Time:** 4 hours
  - **Owner:** QA Engineer

- [ ] Set up testing infrastructure
  - **Tools:** Jest, React Native Testing Library, Detox (E2E)
  - **Estimated Time:** 4 hours
  - **Owner:** QA Engineer

- [ ] Create device testing matrix
  - **Devices:** iPhone 12/14/15, Samsung Galaxy S21/S23, Pixel 6/7
  - **OS Versions:** iOS 14+, Android 11+
  - **Estimated Time:** 2 hours
  - **Owner:** QA Engineer

## Sprint 1 Summary

| Category | Hours | Owner |
|---|---|---|
| **Engineering** | 56 | Lead + Frontend |
| **Design** | 20 | Designer |
| **QA** | 10 | QA Engineer |
| **Total** | 86 | All |

**Sprint 1 Deliverables:**
- ✅ React Native project scaffold
- ✅ Monorepo structure with shared packages
- ✅ SQLite offline database
- ✅ Offline sync engine
- ✅ tRPC API client
- ✅ Zustand state management
- ✅ Navigation structure
- ✅ Design system + component library
- ✅ Wireframes + prototypes
- ✅ Test infrastructure

**Sprint 1 Review:** Week 2 Friday (April 26)

---

# SPRINT 2: Loan Officer Core Features (Week 3–4)

**Sprint Goal:** Build core LO workflows (deal pipeline, deal detail, notes)  
**Deliverables:** Deal pipeline, deal detail, add note functionality  
**Team Allocation:** 2 engineers (frontend + lead), 1 designer, 1 QA

## Engineering Tasks

### 2.1 Deal Pipeline Screen

- [ ] Implement Kanban board view
  - **File:** `packages/mobile/src/screens/LoanOfficer/DealPipeline/KanbanView.tsx`
  - **Features:**
    - Horizontal scrolling between stages
    - Deal cards with borrower name, amount, LTV
    - Tap to open deal detail
    - Drag-and-drop to move deals (optional for MVP)
    - Pull-to-refresh
  - **API:** `trpc.deals.getDeals({ filter, sort, limit, offset })`
  - **Estimated Time:** 8 hours
  - **Owner:** Frontend Engineer

- [ ] Implement List view
  - **File:** `packages/mobile/src/screens/LoanOfficer/DealPipeline/ListView.tsx`
  - **Features:**
    - Filterable list (status, LO, stage, borrower name)
    - Sort options (date, amount, LTV)
    - Infinite scroll pagination
    - Pull-to-refresh
  - **API:** `trpc.deals.getDeals({ filter, sort, limit, offset })`
  - **Estimated Time:** 6 hours
  - **Owner:** Frontend Engineer

- [ ] Create toggle between Kanban/List
  - **File:** `packages/mobile/src/screens/LoanOfficer/DealPipeline/index.tsx`
  - **Features:**
    - Toggle button in header
    - Persist user preference
  - **Estimated Time:** 2 hours
  - **Owner:** Frontend Engineer

- [ ] Implement deal filtering
  - **File:** `packages/mobile/src/components/DealFilter.tsx`
  - **Filters:**
    - Status (Application, Processing, Underwriting, etc.)
    - Loan Officer (assigned to me, all)
    - Borrower name (search)
    - Loan amount range
  - **Estimated Time:** 4 hours
  - **Owner:** Frontend Engineer

### 2.2 Deal Detail Screen

- [ ] Create deal detail layout
  - **File:** `packages/mobile/src/screens/LoanOfficer/DealDetail/index.tsx`
  - **Sections:**
    - Header: borrower name, property address, loan amount, LTV
    - Tabs: Overview, Conditions, Documents, Notes, Timeline
  - **Estimated Time:** 4 hours
  - **Owner:** Frontend Engineer

- [ ] Implement Overview tab
  - **File:** `packages/mobile/src/screens/LoanOfficer/DealDetail/OverviewTab.tsx`
  - **Content:**
    - Borrower info: name, email, phone, company
    - Property: address, type, value, LTV, DSCR
    - Loan terms: amount, rate, term, payment type
    - Team: LO, underwriter, broker
  - **API:** `trpc.deals.getDeal({ dealId })`
  - **Estimated Time:** 4 hours
  - **Owner:** Frontend Engineer

- [ ] Implement Conditions tab
  - **File:** `packages/mobile/src/screens/LoanOfficer/DealDetail/ConditionsTab.tsx`
  - **Features:**
    - List of conditions (PTD, PTC, PTP)
    - Condition status (pending, satisfied, waived)
    - Tap to mark as satisfied
    - Add condition button
  - **API:** `trpc.deals.getConditions({ dealId })`
  - **API:** `trpc.deals.updateCondition({ conditionId, satisfied })`
  - **Estimated Time:** 4 hours
  - **Owner:** Frontend Engineer

- [ ] Implement Documents tab
  - **File:** `packages/mobile/src/screens/LoanOfficer/DealDetail/DocumentsTab.tsx`
  - **Features:**
    - List of documents with status
    - Tap to view document (PDF viewer)
    - Upload button
    - Document type selector
  - **API:** `trpc.deals.getDocuments({ dealId })`
  - **Estimated Time:** 4 hours
  - **Owner:** Frontend Engineer

- [ ] Implement Notes tab
  - **File:** `packages/mobile/src/screens/LoanOfficer/DealDetail/NotesTab.tsx`
  - **Features:**
    - List of notes with timestamps
    - Tap to expand note
    - Add note button
  - **API:** `trpc.deals.getNotes({ dealId })`
  - **Estimated Time:** 3 hours
  - **Owner:** Frontend Engineer

- [ ] Implement Timeline tab
  - **File:** `packages/mobile/src/screens/LoanOfficer/DealDetail/TimelineTab.tsx`
  - **Features:**
    - Chronological activity log
    - Event types: status change, condition update, document upload, note added
  - **API:** `trpc.deals.getTimeline({ dealId })`
  - **Estimated Time:** 3 hours
  - **Owner:** Frontend Engineer

### 2.3 Add Note with Photo

- [ ] Create add note modal
  - **File:** `packages/mobile/src/screens/LoanOfficer/DealDetail/AddNoteModal.tsx`
  - **Features:**
    - Text input for note
    - Camera button to capture photo
    - Photo preview
    - Submit button
  - **Estimated Time:** 4 hours
  - **Owner:** Frontend Engineer

- [ ] Implement camera integration
  - **File:** `packages/mobile/src/hooks/useCamera.ts`
  - **Features:**
    - Launch camera
    - Capture photo
    - Compress image
    - Return base64
  - **Package:** `expo-camera`
  - **Estimated Time:** 4 hours
  - **Owner:** Mobile Engineer

- [ ] Create photo upload handler
  - **File:** `packages/mobile/src/services/uploadService.ts`
  - **Features:**
    - Upload to S3 via backend
    - Progress tracking
    - Error handling
    - Offline queue
  - **API:** `trpc.deals.uploadDocument({ dealId, file, type })`
  - **Estimated Time:** 4 hours
  - **Owner:** Lead Engineer

- [ ] Implement note submission
  - **File:** `packages/mobile/src/hooks/useMutations.ts`
  - **Mutation:** `addNote({ dealId, text, photoUrl })`
  - **Features:**
    - Offline queue if no internet
    - Auto-sync when online
  - **API:** `trpc.deals.addNote({ dealId, text, photoUrl })`
  - **Estimated Time:** 3 hours
  - **Owner:** Frontend Engineer

### 2.4 Offline Sync

- [ ] Implement offline queue for notes
  - **File:** `packages/mobile/src/sync/offlineQueue.ts`
  - **Features:**
    - Queue note mutations
    - Persist to SQLite
    - Sync on network reconnect
  - **Estimated Time:** 4 hours
  - **Owner:** Lead Engineer

- [ ] Create network status listener
  - **File:** `packages/mobile/src/hooks/useNetworkStatus.ts`
  - **Features:**
    - Detect online/offline
    - Trigger sync on reconnect
  - **Package:** `expo-network`
  - **Estimated Time:** 2 hours
  - **Owner:** Mobile Engineer

- [ ] Implement sync status indicator
  - **File:** `packages/mobile/src/components/SyncStatus.tsx`
  - **Features:**
    - Show sync status (syncing, synced, error)
    - Retry button on error
  - **Estimated Time:** 2 hours
  - **Owner:** Frontend Engineer

## Design Tasks

### 2.5 UI Implementation

- [ ] Design deal pipeline cards
  - **Figma:** Deal card component
  - **Estimated Time:** 3 hours
  - **Owner:** Designer

- [ ] Design deal detail screens
  - **Figma:** All tabs
  - **Estimated Time:** 4 hours
  - **Owner:** Designer

- [ ] Design add note modal
  - **Figma:** Modal with camera integration
  - **Estimated Time:** 2 hours
  - **Owner:** Designer

- [ ] Implement UI in React Native
  - **Estimated Time:** 8 hours
  - **Owner:** Frontend Engineer

## QA Tasks

### 2.6 Testing

- [ ] Write unit tests for API hooks
  - **File:** `packages/mobile/src/hooks/__tests__/useApi.test.ts`
  - **Coverage:** 80%+
  - **Estimated Time:** 4 hours
  - **Owner:** QA Engineer

- [ ] Write integration tests for deal pipeline
  - **File:** `packages/mobile/src/screens/__tests__/DealPipeline.test.tsx`
  - **Scenarios:**
    - Load deals
    - Filter deals
    - Switch views
    - Offline behavior
  - **Estimated Time:** 6 hours
  - **Owner:** QA Engineer

- [ ] Manual testing on devices
  - **Devices:** iPhone 12, Samsung Galaxy S21
  - **Scenarios:**
    - Navigate pipeline
    - Open deal detail
    - Add note with photo
    - Offline behavior
  - **Estimated Time:** 4 hours
  - **Owner:** QA Engineer

## Sprint 2 Summary

| Category | Hours | Owner |
|---|---|---|
| **Engineering** | 64 | Lead + Frontend + Mobile |
| **Design** | 17 | Designer |
| **QA** | 14 | QA Engineer |
| **Total** | 95 | All |

**Sprint 2 Deliverables:**
- ✅ Deal pipeline (Kanban + List views)
- ✅ Deal detail with tabs
- ✅ Add note with photo
- ✅ Offline sync for notes
- ✅ Network status detection
- ✅ Unit + integration tests

**Sprint 2 Review:** Week 4 Friday (May 10)

---

# SPRINT 3: Upload Documents & Conditions (Week 5–6)

**Sprint Goal:** Complete LO workflows (upload documents, mark conditions)  
**Deliverables:** Document upload, condition management, deal status updates  
**Team Allocation:** 2 engineers, 1 designer, 1 QA

## Engineering Tasks

### 3.1 Document Upload

- [ ] Create document upload modal
  - **File:** `packages/mobile/src/screens/LoanOfficer/DealDetail/UploadDocumentModal.tsx`
  - **Features:**
    - Document type selector
    - File picker (camera, gallery, files)
    - Upload progress
    - Success/error handling
  - **Estimated Time:** 6 hours
  - **Owner:** Frontend Engineer

- [ ] Implement file picker
  - **File:** `packages/mobile/src/hooks/useFilePicker.ts`
  - **Features:**
    - Camera
    - Photo library
    - File picker
  - **Package:** `expo-document-picker`, `expo-camera`, `expo-image-picker`
  - **Estimated Time:** 4 hours
  - **Owner:** Mobile Engineer

- [ ] Create S3 upload handler
  - **File:** `packages/mobile/src/services/s3UploadService.ts`
  - **Features:**
    - Get presigned URL from backend
    - Upload to S3
    - Progress tracking
    - Retry on failure
  - **API:** `trpc.deals.getUploadUrl({ dealId, documentType })`
  - **Estimated Time:** 6 hours
  - **Owner:** Lead Engineer

- [ ] Implement document upload mutation
  - **File:** `packages/mobile/src/hooks/useMutations.ts`
  - **Mutation:** `uploadDocument({ dealId, file, type })`
  - **Features:**
    - Offline queue
    - Auto-sync when online
  - **API:** `trpc.deals.uploadDocument({ dealId, file, type })`
  - **Estimated Time:** 4 hours
  - **Owner:** Frontend Engineer

### 3.2 Condition Management

- [ ] Create mark condition satisfied modal
  - **File:** `packages/mobile/src/screens/LoanOfficer/DealDetail/MarkConditionModal.tsx`
  - **Features:**
    - Condition details
    - Notes input
    - Submit button
  - **Estimated Time:** 3 hours
  - **Owner:** Frontend Engineer

- [ ] Implement condition update mutation
  - **File:** `packages/mobile/src/hooks/useMutations.ts`
  - **Mutation:** `updateCondition({ conditionId, satisfied, notes })`
  - **Features:**
    - Offline queue
    - Optimistic update
  - **API:** `trpc.deals.updateCondition({ conditionId, satisfied, notes })`
  - **Estimated Time:** 3 hours
  - **Owner:** Frontend Engineer

- [ ] Create add condition modal
  - **File:** `packages/mobile/src/screens/LoanOfficer/DealDetail/AddConditionModal.tsx`
  - **Features:**
    - Condition type selector
    - Description input
    - Submit button
  - **Estimated Time:** 3 hours
  - **Owner:** Frontend Engineer

- [ ] Implement add condition mutation
  - **File:** `packages/mobile/src/hooks/useMutations.ts`
  - **Mutation:** `addCondition({ dealId, type, description })`
  - **API:** `trpc.deals.addCondition({ dealId, type, description })`
  - **Estimated Time:** 2 hours
  - **Owner:** Frontend Engineer

### 3.3 Deal Status Updates

- [ ] Create deal status update modal
  - **File:** `packages/mobile/src/screens/LoanOfficer/DealDetail/UpdateStatusModal.tsx`
  - **Features:**
    - Status selector (Application, Processing, Underwriting, etc.)
    - Notes input
    - Submit button
  - **Estimated Time:** 3 hours
  - **Owner:** Frontend Engineer

- [ ] Implement status update mutation
  - **File:** `packages/mobile/src/hooks/useMutations.ts`
  - **Mutation:** `updateDealStatus({ dealId, status, notes })`
  - **API:** `trpc.deals.updateStatus({ dealId, status, notes })`
  - **Estimated Time:** 2 hours
  - **Owner:** Frontend Engineer

### 3.4 PDF Viewer

- [ ] Integrate PDF viewer
  - **File:** `packages/mobile/src/components/PDFViewer.tsx`
  - **Package:** `react-native-pdf` or `expo-pdf`
  - **Features:**
    - Display PDF
    - Zoom/pan
    - Page navigation
  - **Estimated Time:** 4 hours
  - **Owner:** Mobile Engineer

- [ ] Create document detail screen
  - **File:** `packages/mobile/src/screens/LoanOfficer/DocumentDetail.tsx`
  - **Features:**
    - PDF viewer
    - Document info
    - Download button
  - **Estimated Time:** 3 hours
  - **Owner:** Frontend Engineer

### 3.5 Offline Sync Enhancement

- [ ] Implement offline queue for documents
  - **File:** `packages/mobile/src/sync/offlineQueue.ts`
  - **Features:**
    - Queue document uploads
    - Persist metadata to SQLite
    - Sync on network reconnect
  - **Estimated Time:** 4 hours
  - **Owner:** Lead Engineer

- [ ] Create sync conflict resolution
  - **File:** `packages/mobile/src/sync/conflictResolver.ts`
  - **Features:**
    - Last-write-wins strategy
    - Log conflicts
    - User notification
  - **Estimated Time:** 3 hours
  - **Owner:** Lead Engineer

## Design Tasks

### 3.6 UI Implementation

- [ ] Design upload document modal
  - **Figma:** Modal with file picker
  - **Estimated Time:** 2 hours
  - **Owner:** Designer

- [ ] Design condition management screens
  - **Figma:** Mark satisfied, add condition modals
  - **Estimated Time:** 2 hours
  - **Owner:** Designer

- [ ] Implement UI in React Native
  - **Estimated Time:** 6 hours
  - **Owner:** Frontend Engineer

## QA Tasks

### 3.7 Testing

- [ ] Write tests for document upload
  - **File:** `packages/mobile/src/services/__tests__/s3UploadService.test.ts`
  - **Scenarios:**
    - Successful upload
    - Network error
    - Offline queue
  - **Estimated Time:** 4 hours
  - **Owner:** QA Engineer

- [ ] Write tests for condition updates
  - **File:** `packages/mobile/src/hooks/__tests__/useMutations.test.ts`
  - **Scenarios:**
    - Mark satisfied
    - Add condition
    - Offline behavior
  - **Estimated Time:** 4 hours
  - **Owner:** QA Engineer

- [ ] Manual testing on devices
  - **Devices:** iPhone 12, Samsung Galaxy S21
  - **Scenarios:**
    - Upload documents
    - Mark conditions
    - Update deal status
    - Offline behavior
  - **Estimated Time:** 4 hours
  - **Owner:** QA Engineer

## Sprint 3 Summary

| Category | Hours | Owner |
|---|---|---|
| **Engineering** | 52 | Lead + Frontend + Mobile |
| **Design** | 10 | Designer |
| **QA** | 12 | QA Engineer |
| **Total** | 74 | All |

**Sprint 3 Deliverables:**
- ✅ Document upload with file picker
- ✅ S3 integration
- ✅ Condition management (mark satisfied, add)
- ✅ Deal status updates
- ✅ PDF viewer
- ✅ Offline sync for documents
- ✅ Comprehensive tests

**Sprint 3 Review:** Week 6 Friday (May 24)

---

# SPRINT 4: Collections Agent Features (Week 7–8)

**Sprint Goal:** Build collections agent workflows (delinquent loans, call logging)  
**Deliverables:** Delinquent loans list, loan detail, call logging  
**Team Allocation:** 2 engineers, 1 designer, 1 QA

## Engineering Tasks

### 4.1 Delinquent Loans List

- [ ] Create delinquent loans screen
  - **File:** `packages/mobile/src/screens/CollectionAgent/DelinquentLoans/index.tsx`
  - **Features:**
    - List of delinquent loans
    - Filter by DPD tier (30/60/90+)
    - Sort by: DPD, balance, last contact
    - Infinite scroll pagination
    - Pull-to-refresh
  - **API:** `trpc.servicing.getDelinquentLoans({ filter, sort, limit, offset })`
  - **Estimated Time:** 6 hours
  - **Owner:** Frontend Engineer

- [ ] Create loan card component
  - **File:** `packages/mobile/src/components/LoanCard.tsx`
  - **Content:**
    - Borrower name
    - Phone number
    - Balance
    - DPD (Days Past Due)
    - Last payment date
    - Status badge
  - **Estimated Time:** 3 hours
  - **Owner:** Frontend Engineer

- [ ] Implement filtering
  - **File:** `packages/mobile/src/components/LoanFilter.tsx`
  - **Filters:**
    - DPD tier (30, 60, 90+)
    - Assigned agent (me, all)
    - Status (contacted, promised, paid, etc.)
  - **Estimated Time:** 3 hours
  - **Owner:** Frontend Engineer

### 4.2 Loan Detail for Collections

- [ ] Create loan detail screen
  - **File:** `packages/mobile/src/screens/CollectionAgent/LoanDetail/index.tsx`
  - **Sections:**
    - Header: borrower name, phone, balance, DPD
    - Tabs: Overview, Payment History, Collection Notes, Timeline
  - **Estimated Time:** 4 hours
  - **Owner:** Frontend Engineer

- [ ] Implement Overview tab
  - **File:** `packages/mobile/src/screens/CollectionAgent/LoanDetail/OverviewTab.tsx`
  - **Content:**
    - Borrower info: name, email, phone, address
    - Loan info: amount, rate, term, payment type
    - Current status: balance, DPD, last payment
    - Payment arrangement (if exists)
  - **API:** `trpc.servicing.getLoan({ loanId })`
  - **Estimated Time:** 3 hours
  - **Owner:** Frontend Engineer

- [ ] Implement Payment History tab
  - **File:** `packages/mobile/src/screens/CollectionAgent/LoanDetail/PaymentHistoryTab.tsx`
  - **Features:**
    - List of last 12 payments
    - Payment date, amount, method
    - Tap to view details
  - **API:** `trpc.servicing.getPaymentHistory({ loanId, limit: 12 })`
  - **Estimated Time:** 3 hours
  - **Owner:** Frontend Engineer

- [ ] Implement Collection Notes tab
  - **File:** `packages/mobile/src/screens/CollectionAgent/LoanDetail/CollectionNotesTab.tsx`
  - **Features:**
    - List of collection notes
    - Note type (call, email, sms, visit)
    - Timestamp and agent
    - Tap to expand
    - Add note button
  - **API:** `trpc.servicing.getCollectionNotes({ loanId })`
  - **Estimated Time:** 3 hours
  - **Owner:** Frontend Engineer

- [ ] Implement Timeline tab
  - **File:** `packages/mobile/src/screens/CollectionAgent/LoanDetail/TimelineTab.tsx`
  - **Features:**
    - Chronological activity log
    - Event types: payment, call, arrangement, status change
  - **API:** `trpc.servicing.getTimeline({ loanId })`
  - **Estimated Time:** 2 hours
  - **Owner:** Frontend Engineer

### 4.3 Collection Call Logging

- [ ] Create log call modal
  - **File:** `packages/mobile/src/screens/CollectionAgent/LoanDetail/LogCallModal.tsx`
  - **Features:**
    - Call outcome selector (Contacted, Not Contacted, Left Message, Promised, Paid, Dispute)
    - Notes input
    - Payment arrangement fields (if promised)
    - Next follow-up date
    - Submit button
  - **Estimated Time:** 6 hours
  - **Owner:** Frontend Engineer

- [ ] Implement call logging mutation
  - **File:** `packages/mobile/src/hooks/useMutations.ts`
  - **Mutation:** `logCollectionCall({ loanId, outcome, notes, arrangement })`
  - **Features:**
    - Offline queue
    - Optimistic update
  - **API:** `trpc.servicing.logCollectionCall({ loanId, outcome, notes, arrangement })`
  - **Estimated Time:** 4 hours
  - **Owner:** Frontend Engineer

- [ ] Create payment arrangement form
  - **File:** `packages/mobile/src/components/PaymentArrangementForm.tsx`
  - **Fields:**
    - Amount
    - Date
    - Method (ACH, check, wire)
  - **Estimated Time:** 3 hours
  - **Owner:** Frontend Engineer

### 4.4 Collection Status Updates

- [ ] Create update status modal
  - **File:** `packages/mobile/src/screens/CollectionAgent/LoanDetail/UpdateStatusModal.tsx`
  - **Features:**
    - Status selector (current, contacted, promised, paid, etc.)
    - Notes input
    - Submit button
  - **Estimated Time:** 2 hours
  - **Owner:** Frontend Engineer

- [ ] Implement status update mutation
  - **File:** `packages/mobile/src/hooks/useMutations.ts`
  - **Mutation:** `updateCollectionStatus({ loanId, status, notes })`
  - **API:** `trpc.servicing.updateCollectionStatus({ loanId, status, notes })`
  - **Estimated Time:** 2 hours
  - **Owner:** Frontend Engineer

### 4.5 Navigation for Collections

- [ ] Update root navigator
  - **File:** `packages/mobile/src/navigation/RootNavigator.tsx`
  - **Add:** CollectionAgentTabs with DelinquentLoans, LoanDetail, Profile
  - **Estimated Time:** 2 hours
  - **Owner:** Frontend Engineer

- [ ] Implement user role detection
  - **File:** `packages/mobile/src/hooks/useUserRole.ts`
  - **Features:**
    - Detect user role (LO, collector, underwriter)
    - Route to appropriate tab stack
  - **Estimated Time:** 2 hours
  - **Owner:** Frontend Engineer

## Design Tasks

### 4.6 UI Implementation

- [ ] Design delinquent loans list
  - **Figma:** List view with filters
  - **Estimated Time:** 2 hours
  - **Owner:** Designer

- [ ] Design loan detail screens
  - **Figma:** All tabs
  - **Estimated Time:** 3 hours
  - **Owner:** Designer

- [ ] Design call logging modal
  - **Figma:** Modal with form
  - **Estimated Time:** 2 hours
  - **Owner:** Designer

- [ ] Implement UI in React Native
  - **Estimated Time:** 8 hours
  - **Owner:** Frontend Engineer

## QA Tasks

### 4.7 Testing

- [ ] Write tests for delinquent loans
  - **File:** `packages/mobile/src/screens/__tests__/DelinquentLoans.test.tsx`
  - **Scenarios:**
    - Load loans
    - Filter loans
    - Offline behavior
  - **Estimated Time:** 4 hours
  - **Owner:** QA Engineer

- [ ] Write tests for call logging
  - **File:** `packages/mobile/src/services/__tests__/collectionService.test.ts`
  - **Scenarios:**
    - Log call
    - Record arrangement
    - Offline queue
  - **Estimated Time:** 4 hours
  - **Owner:** QA Engineer

- [ ] Manual testing on devices
  - **Devices:** iPhone 12, Samsung Galaxy S21
  - **Scenarios:**
    - View delinquent loans
    - Open loan detail
    - Log collection call
    - Update status
    - Offline behavior
  - **Estimated Time:** 4 hours
  - **Owner:** QA Engineer

## Sprint 4 Summary

| Category | Hours | Owner |
|---|---|---|
| **Engineering** | 48 | Lead + Frontend |
| **Design** | 15 | Designer |
| **QA** | 12 | QA Engineer |
| **Total** | 75 | All |

**Sprint 4 Deliverables:**
- ✅ Delinquent loans list with filtering
- ✅ Loan detail with tabs
- ✅ Collection call logging
- ✅ Payment arrangement recording
- ✅ Collection status updates
- ✅ Role-based navigation
- ✅ Comprehensive tests

**Sprint 4 Review:** Week 8 Friday (June 7)

---

# SPRINT 5: Push Notifications & Offline Enhancements (Week 9–10)

**Sprint Goal:** Implement push notifications and enhance offline capabilities  
**Deliverables:** Push notifications, offline data sync, background sync  
**Team Allocation:** 2 engineers, 1 QA

## Engineering Tasks

### 5.1 Push Notifications Setup

- [ ] Configure Firebase Cloud Messaging (FCM)
  - **File:** `packages/mobile/src/notifications/fcmSetup.ts`
  - **Features:**
    - Initialize FCM
    - Get device token
    - Store token on backend
  - **Package:** `expo-notifications`
  - **Estimated Time:** 3 hours
  - **Owner:** Mobile Engineer

- [ ] Create notification handler
  - **File:** `packages/mobile/src/notifications/notificationHandler.ts`
  - **Features:**
    - Handle foreground notifications
    - Handle background notifications
    - Navigate to relevant screen
  - **Estimated Time:** 4 hours
  - **Owner:** Mobile Engineer

- [ ] Implement notification permissions
  - **File:** `packages/mobile/src/hooks/useNotificationPermissions.ts`
  - **Features:**
    - Request permissions
    - Handle denied permissions
    - Persist preference
  - **Estimated Time:** 2 hours
  - **Owner:** Mobile Engineer

### 5.2 Notification Types

- [ ] Create notification for condition satisfied
  - **Type:** `condition_satisfied`
  - **Content:** "Condition XYZ has been satisfied on deal ABC"
  - **Action:** Navigate to deal detail
  - **Estimated Time:** 2 hours
  - **Owner:** Frontend Engineer

- [ ] Create notification for document uploaded
  - **Type:** `document_uploaded`
  - **Content:** "New document uploaded: XYZ"
  - **Action:** Navigate to deal detail
  - **Estimated Time:** 2 hours
  - **Owner:** Frontend Engineer

- [ ] Create notification for payment received
  - **Type:** `payment_received`
  - **Content:** "Payment received on loan ABC: $XYZ"
  - **Action:** Navigate to loan detail
  - **Estimated Time:** 2 hours
  - **Owner:** Frontend Engineer

- [ ] Create notification for deal status change
  - **Type:** `deal_status_changed`
  - **Content:** "Deal ABC moved to Underwriting"
  - **Action:** Navigate to deal detail
  - **Estimated Time:** 2 hours
  - **Owner:** Frontend Engineer

### 5.3 Offline Data Sync

- [ ] Implement background sync
  - **File:** `packages/mobile/src/sync/backgroundSync.ts`
  - **Features:**
    - Sync when app backgrounded
    - Sync on network reconnect
    - Retry with exponential backoff
  - **Estimated Time:** 4 hours
  - **Owner:** Lead Engineer

- [ ] Create sync status UI
  - **File:** `packages/mobile/src/components/SyncStatus.tsx`
  - **Features:**
    - Show sync status (syncing, synced, error)
    - Show pending items count
    - Retry button
  - **Estimated Time:** 3 hours
  - **Owner:** Frontend Engineer

- [ ] Implement incremental sync
  - **File:** `packages/mobile/src/sync/incrementalSync.ts`
  - **Features:**
    - Only sync changed data
    - Track last sync timestamp
    - Efficient bandwidth usage
  - **Estimated Time:** 4 hours
  - **Owner:** Lead Engineer

### 5.4 Local Data Caching

- [ ] Implement SQLite caching
  - **File:** `packages/mobile/src/db/cache.ts`
  - **Features:**
    - Cache deals
    - Cache loans
    - Cache user data
    - Expiration policy
  - **Estimated Time:** 4 hours
  - **Owner:** Lead Engineer

- [ ] Create cache invalidation
  - **File:** `packages/mobile/src/sync/cacheInvalidation.ts`
  - **Features:**
    - Invalidate on mutation
    - Refresh on app resume
    - Manual refresh
  - **Estimated Time:** 3 hours
  - **Owner:** Lead Engineer

## QA Tasks

### 5.5 Testing

- [ ] Write tests for push notifications
  - **File:** `packages/mobile/src/notifications/__tests__/notificationHandler.test.ts`
  - **Scenarios:**
    - Receive notification
    - Handle notification tap
    - Navigate to screen
  - **Estimated Time:** 4 hours
  - **Owner:** QA Engineer

- [ ] Write tests for offline sync
  - **File:** `packages/mobile/src/sync/__tests__/backgroundSync.test.ts`
  - **Scenarios:**
    - Sync on reconnect
    - Retry on failure
    - Conflict resolution
  - **Estimated Time:** 4 hours
  - **Owner:** QA Engineer

- [ ] Manual testing on devices
  - **Devices:** iPhone 12, Samsung Galaxy S21
  - **Scenarios:**
    - Receive push notifications
    - Sync data in background
    - Offline behavior
    - Network reconnect
  - **Estimated Time:** 4 hours
  - **Owner:** QA Engineer

## Sprint 5 Summary

| Category | Hours | Owner |
|---|---|---|
| **Engineering** | 39 | Lead + Mobile + Frontend |
| **QA** | 12 | QA Engineer |
| **Total** | 51 | All |

**Sprint 5 Deliverables:**
- ✅ Firebase Cloud Messaging setup
- ✅ Push notifications for key events
- ✅ Notification permissions handling
- ✅ Background sync
- ✅ Incremental sync
- ✅ Local data caching
- ✅ Comprehensive tests

**Sprint 5 Review:** Week 10 Friday (June 21)

---

# SPRINT 6: Testing, Polish & Release (Week 11–12)

**Sprint Goal:** Complete testing, polish UI, and prepare for release  
**Deliverables:** Production-ready app, app store submission, beta launch  
**Team Allocation:** All hands

## Engineering Tasks

### 6.1 Performance Optimization

- [ ] Profile app performance
  - **Tools:** React DevTools, Flipper
  - **Metrics:** Memory, CPU, battery, network
  - **Estimated Time:** 4 hours
  - **Owner:** Lead Engineer

- [ ] Optimize bundle size
  - **Target:** <50MB APK, <50MB IPA
  - **Techniques:** Code splitting, lazy loading, tree-shaking
  - **Estimated Time:** 4 hours
  - **Owner:** Lead Engineer

- [ ] Optimize database queries
  - **Tools:** SQLite profiler
  - **Techniques:** Indexes, query optimization
  - **Estimated Time:** 3 hours
  - **Owner:** Lead Engineer

- [ ] Implement code splitting
  - **File:** `packages/mobile/src/navigation/lazy.tsx`
  - **Features:**
    - Lazy load screens
    - Reduce initial load time
  - **Estimated Time:** 3 hours
  - **Owner:** Frontend Engineer

### 6.2 Bug Fixes & Polish

- [ ] Fix reported bugs
  - **Source:** Internal testing, QA reports
  - **Estimated Time:** 8 hours
  - **Owner:** Frontend Engineer + Mobile Engineer

- [ ] Polish UI/UX
  - **Tasks:**
    - Smooth animations
    - Consistent spacing
    - Proper error states
    - Loading states
  - **Estimated Time:** 6 hours
  - **Owner:** Designer + Frontend Engineer

- [ ] Improve accessibility
  - **WCAG 2.1 AA compliance**
  - **Tasks:**
    - Color contrast
    - Touch targets (48px minimum)
    - Screen reader support
  - **Estimated Time:** 4 hours
  - **Owner:** Frontend Engineer

### 6.3 Security Hardening

- [ ] Implement secure storage
  - **File:** `packages/mobile/src/auth/secureStorage.ts`
  - **Features:**
    - Encrypt tokens
    - Secure device storage
  - **Package:** `expo-secure-store`
  - **Estimated Time:** 3 hours
  - **Owner:** Mobile Engineer

- [ ] Add SSL pinning
  - **File:** `packages/mobile/src/api/sslPinning.ts`
  - **Features:**
    - Pin backend certificate
    - Prevent MITM attacks
  - **Estimated Time:** 2 hours
  - **Owner:** Mobile Engineer

- [ ] Implement app signing
  - **iOS:** Provisioning profiles, certificates
  - **Android:** Keystore, signing key
  - **Estimated Time:** 2 hours
  - **Owner:** Mobile Engineer

## QA Tasks

### 6.4 Comprehensive Testing

- [ ] Run full regression test suite
  - **Coverage:** All features (LO + Collections)
  - **Devices:** iPhone 12/14/15, Samsung Galaxy S21/S23, Pixel 6/7
  - **OS Versions:** iOS 14+, Android 11+
  - **Estimated Time:** 12 hours
  - **Owner:** QA Engineer

- [ ] Performance testing
  - **Scenarios:**
    - Load 1000+ deals
    - Sync large files
    - Offline to online transition
  - **Metrics:** Memory, CPU, battery, network
  - **Estimated Time:** 4 hours
  - **Owner:** QA Engineer

- [ ] Security testing
  - **Scenarios:**
    - Token expiration
    - Network interception
    - Offline data access
  - **Estimated Time:** 4 hours
  - **Owner:** QA Engineer

- [ ] User acceptance testing (UAT)
  - **Participants:** Real LOs, collectors
  - **Scenarios:** Real workflows
  - **Feedback:** Usability, performance, bugs
  - **Estimated Time:** 8 hours
  - **Owner:** QA Engineer + Product

### 6.5 Documentation

- [ ] Create user guide
  - **File:** `docs/USER_GUIDE.md`
  - **Sections:**
    - Installation
    - Getting started
    - Features overview
    - Troubleshooting
  - **Estimated Time:** 4 hours
  - **Owner:** Product Manager

- [ ] Create developer documentation
  - **File:** `docs/DEVELOPER_GUIDE.md`
  - **Sections:**
    - Setup
    - Architecture
    - API integration
    - Offline sync
    - Testing
  - **Estimated Time:** 4 hours
  - **Owner:** Lead Engineer

- [ ] Create release notes
  - **File:** `RELEASE_NOTES.md`
  - **Sections:**
    - Features
    - Bug fixes
    - Known issues
    - Future roadmap
  - **Estimated Time:** 2 hours
  - **Owner:** Product Manager

## Release Tasks

### 6.6 App Store Submission

- [ ] Prepare iOS build
  - **Tasks:**
    - Create provisioning profiles
    - Sign app
    - Create IPA
    - Test on physical device
  - **Estimated Time:** 4 hours
  - **Owner:** Mobile Engineer

- [ ] Submit to Apple App Store
  - **Tasks:**
    - Create app listing
    - Add screenshots
    - Write description
    - Submit for review
  - **Estimated Time:** 2 hours
  - **Owner:** Product Manager

- [ ] Prepare Android build
  - **Tasks:**
    - Create keystore
    - Sign app
    - Create APK/AAB
    - Test on physical device
  - **Estimated Time:** 4 hours
  - **Owner:** Mobile Engineer

- [ ] Submit to Google Play Store
  - **Tasks:**
    - Create app listing
    - Add screenshots
    - Write description
    - Submit for review
  - **Estimated Time:** 2 hours
  - **Owner:** Product Manager

### 6.7 Beta Launch

- [ ] Set up TestFlight (iOS)
  - **Tasks:**
    - Create test group
    - Invite beta testers
    - Set up feedback collection
  - **Estimated Time:** 2 hours
  - **Owner:** Product Manager

- [ ] Set up Play Store beta (Android)
  - **Tasks:**
    - Create closed beta track
    - Invite beta testers
    - Set up feedback collection
  - **Estimated Time:** 2 hours
  - **Owner:** Product Manager

- [ ] Create beta feedback form
  - **Tool:** Google Forms or Typeform
  - **Questions:**
    - Feature feedback
    - Bug reports
    - Performance issues
    - Usability suggestions
  - **Estimated Time:** 2 hours
  - **Owner:** Product Manager

- [ ] Monitor beta feedback
  - **Tasks:**
    - Collect feedback
    - Prioritize issues
    - Create hotfix plan
  - **Estimated Time:** 4 hours
  - **Owner:** Product Manager + Lead Engineer

## Sprint 6 Summary

| Category | Hours | Owner |
|---|---|---|
| **Engineering** | 39 | Lead + Frontend + Mobile |
| **QA** | 28 | QA Engineer |
| **Product/Release** | 24 | Product Manager + Mobile Engineer |
| **Total** | 91 | All |

**Sprint 6 Deliverables:**
- ✅ Performance optimized app
- ✅ Security hardened
- ✅ Full regression testing passed
- ✅ UAT completed with real users
- ✅ iOS app submitted to App Store
- ✅ Android app submitted to Play Store
- ✅ Beta launch on TestFlight + Play Store
- ✅ User + developer documentation
- ✅ Release notes

**Sprint 6 Review:** Week 12 Friday (July 4)

---

## Project Summary

### Timeline
| Sprint | Duration | Focus | Deliverables |
|---|---|---|---|
| **1** | Week 1–2 | Setup & Architecture | Project scaffold, design system, API client |
| **2** | Week 3–4 | LO Core Features | Deal pipeline, detail, notes |
| **3** | Week 5–6 | LO Workflows | Documents, conditions, status |
| **4** | Week 7–8 | Collections Features | Delinquent loans, call logging |
| **5** | Week 9–10 | Notifications & Sync | Push notifications, offline sync |
| **6** | Week 11–12 | Testing & Release | Optimization, testing, app store submission |

### Resource Allocation
- **Total Engineering Hours:** 238 hours (3 engineers × 12 weeks ÷ 1.5 = ~53 hours/week)
- **Total Design Hours:** 62 hours (1 designer × 12 weeks ÷ 1.5 = ~14 hours/week)
- **Total QA Hours:** 82 hours (1 QA × 12 weeks ÷ 1.5 = ~18 hours/week)
- **Total Project Hours:** 382 hours (~$150K–$250K depending on team location)

### Key Milestones
- ✅ Week 2: Project scaffold & design system ready
- ✅ Week 4: LO core features (deal pipeline, detail, notes)
- ✅ Week 6: LO workflows complete (documents, conditions)
- ✅ Week 8: Collections features complete (delinquent loans, call logging)
- ✅ Week 10: Push notifications & offline sync
- ✅ Week 12: Beta launch on app stores

### Success Metrics (Post-Launch)
- ✅ 50%+ LO adoption within 3 months
- ✅ 30%+ reduction in deal cycle time
- ✅ 20%+ increase in collection contact rate
- ✅ <2% crash rate in production
- ✅ 4.5+ star rating on app stores
- ✅ <100ms average response time
- ✅ <50MB app size

### Risk Mitigation
| Risk | Mitigation |
|---|---|
| **Scope creep** | Fixed sprint scope, change control process |
| **Performance issues** | Weekly profiling, optimization in Sprint 6 |
| **Offline sync bugs** | Comprehensive testing, conflict resolution strategy |
| **App store rejection** | Early submission, compliance review in Sprint 5 |
| **User adoption** | Beta testing with real users, feedback loop |

---

## Next Steps

1. **Week 1 Monday (April 15):** Kick-off meeting with team
2. **Week 1 Tuesday:** Set up development environment
3. **Week 1 Wednesday:** Design review with stakeholders
4. **Week 2 Friday:** Sprint 1 review + Sprint 2 planning
5. **Weekly:** Sprint standups (Monday, Wednesday, Friday)
6. **Bi-weekly:** Sprint reviews + planning
7. **Week 12 Friday:** Beta launch celebration 🎉

---

**Prepared by:** Manus AI Agent  
**Date:** April 8, 2026  
**Status:** Ready for Execution
