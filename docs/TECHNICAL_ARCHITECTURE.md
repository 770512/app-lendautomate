# LendAutomate v1.0 - Technical Architecture Document

**Document Version:** 1.0  
**Release Date:** March 2, 2026  
**Status:** Final  
**Prepared By:** Engineering Team

---

## Executive Summary

This document describes the technical architecture of LendAutomate v1.0, including system components, data flow, technology stack, and design patterns used throughout the application.

---

## 1. System Architecture Overview

### 1.1 High-Level Architecture
```
┌─────────────────────────────────────────────────────────────┐
│                        Client Layer                          │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  React 19 + TypeScript + Tailwind CSS               │   │
│  │  - Pages (Lead, Deal, Fund, Investor, Admin)        │   │
│  │  - Components (UI, Forms, Charts)                   │   │
│  │  - Hooks (useAuth, useQuery, useMutation)           │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            ↓ HTTP/HTTPS
┌─────────────────────────────────────────────────────────────┐
│                      API Layer (tRPC)                        │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Express.js + tRPC 11 + TypeScript                  │   │
│  │  - Auth Router (login, register, logout)            │   │
│  │  - Lead Router (CRUD, search, filter)               │   │
│  │  - Deal Router (CRUD, pipeline, tracking)           │   │
│  │  - Fund Router (CRUD, performance, analytics)       │   │
│  │  - Investor Router (portfolio, notifications)       │   │
│  │  - Admin Router (users, roles, settings)            │   │
│  │  - Email Router (campaigns, analytics)              │   │
│  │  - Webhook Router (Resend, SendGrid)                │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│                    Business Logic Layer                      │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  - Authentication & Authorization                   │   │
│  │  - Permission Checking                              │   │
│  │  - Data Validation                                  │   │
│  │  - Business Rules & Workflows                       │   │
│  │  - Notification Logic                               │   │
│  │  - Email Campaign Management                        │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│                    Data Access Layer                         │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Drizzle ORM + MySQL/TiDB                           │   │
│  │  - Query Builders                                   │   │
│  │  - Type-Safe Queries                                │   │
│  │  - Connection Pooling                               │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│                    Data Storage Layer                        │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  MySQL/TiDB Database                                │   │
│  │  - Users, Tenants, Roles, Permissions               │   │
│  │  - Leads, Deals, Underwriting                       │   │
│  │  - Funds, Investors, Performance                    │   │
│  │  - Notifications, Email Campaigns                   │   │
│  │  - Audit Logs                                       │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 1.2 External Services
```
┌─────────────────────────────────────────────────────────────┐
│                   External Services                          │
│  ┌──────────────────┐  ┌──────────────────┐                │
│  │  Resend / SendGrid│  │  AWS S3          │                │
│  │  Email Delivery   │  │  File Storage    │                │
│  └──────────────────┘  └──────────────────┘                │
│  ┌──────────────────┐  ┌──────────────────┐                │
│  │  Google Maps     │  │  Node-Cron       │                │
│  │  Location Data   │  │  Scheduled Jobs  │                │
│  └──────────────────┘  └──────────────────┘                │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Technology Stack

### 2.1 Frontend Stack
| Component | Technology | Version | Purpose |
|-----------|-----------|---------|---------|
| Framework | React | 19 | UI rendering |
| Language | TypeScript | 5.x | Type safety |
| Styling | Tailwind CSS | 4 | Utility-first CSS |
| Routing | Wouter | Latest | Client-side routing |
| API Client | tRPC | 11 | Type-safe API calls |
| Forms | React Hook Form | Latest | Form management |
| UI Components | shadcn/ui | Latest | Reusable components |
| Charts | Recharts | Latest | Data visualization |
| Build Tool | Vite | Latest | Fast build tool |

### 2.2 Backend Stack
| Component | Technology | Version | Purpose |
|-----------|-----------|---------|---------|
| Runtime | Node.js | 22.x | JavaScript runtime |
| Language | TypeScript | 5.x | Type safety |
| Framework | Express.js | 4 | HTTP server |
| RPC | tRPC | 11 | Type-safe procedures |
| ORM | Drizzle | 0.44.x | Database access |
| Validation | Zod | Latest | Input validation |
| Auth | JWT + bcrypt | Latest | Authentication |
| Email | Resend/SendGrid | Latest | Email delivery |
| Scheduler | Node-Cron | Latest | Scheduled jobs |
| Testing | Vitest | 2.x | Unit testing |

### 2.3 Database Stack
| Component | Technology | Version | Purpose |
|-----------|-----------|---------|---------|
| Database | MySQL/TiDB | 8.0+ | Relational database |
| Migration | Drizzle Kit | 0.20.x | Schema management |
| Backup | Native Backup | - | Data protection |

### 2.4 Infrastructure Stack
| Component | Technology | Purpose |
|-----------|-----------|---------|
| Hosting | Manus Platform | Application hosting |
| Storage | AWS S3 | File storage |
| Email | Resend/SendGrid | Transactional email |
| Monitoring | Built-in | Error tracking |
| CDN | Manus CDN | Static asset delivery |

---

## 3. Project Structure

### 3.1 Directory Layout
```
mortgage-automator/
├── client/                          # Frontend application
│   ├── src/
│   │   ├── pages/                  # Page components
│   │   │   ├── Home.tsx
│   │   │   ├── LeadManagement.tsx
│   │   │   ├── DealOrigination.tsx
│   │   │   ├── Underwriting.tsx
│   │   │   ├── FundManagement.tsx
│   │   │   ├── InvestorPortal.tsx
│   │   │   ├── AdminDashboard.tsx
│   │   │   ├── EmailAnalytics.tsx
│   │   │   └── AuditLogs.tsx
│   │   ├── components/              # Reusable components
│   │   │   ├── ui/                 # shadcn/ui components
│   │   │   ├── DashboardLayout.tsx
│   │   │   ├── ProtectedRoute.tsx
│   │   │   └── ...
│   │   ├── contexts/               # React contexts
│   │   │   └── AuthContext.tsx
│   │   ├── hooks/                  # Custom hooks
│   │   │   ├── useAuth.ts
│   │   │   └── ...
│   │   ├── lib/                    # Utilities
│   │   │   ├── trpc.ts            # tRPC client setup
│   │   │   └── ...
│   │   ├── App.tsx                # Main app component
│   │   ├── main.tsx               # Entry point
│   │   └── index.css              # Global styles
│   ├── public/                     # Static assets
│   └── index.html                 # HTML template
├── server/                          # Backend application
│   ├── routers/                    # tRPC routers
│   │   ├── auth.ts
│   │   ├── leads.ts
│   │   ├── deals.ts
│   │   ├── underwriting.ts
│   │   ├── funds.ts
│   │   ├── investors.ts
│   │   ├── admin.ts
│   │   ├── emailAnalytics.ts
│   │   ├── emailDelivery.ts
│   │   ├── lenderPush.ts
│   │   └── investorPortal.ts
│   ├── _core/                     # Core infrastructure
│   │   ├── index.ts              # Server entry point
│   │   ├── context.ts            # tRPC context
│   │   ├── auth.ts               # Auth logic
│   │   ├── env.ts                # Environment variables
│   │   ├── llm.ts                # LLM integration
│   │   ├── imageGeneration.ts    # Image generation
│   │   ├── voiceTranscription.ts # Voice transcription
│   │   ├── notification.ts       # Notification system
│   │   ├── map.ts                # Maps integration
│   │   ├── lenderDigestEmail.ts  # Email digest logic
│   │   ├── webhookHandler.ts     # Webhook handling
│   │   └── oauth.ts              # OAuth integration
│   ├── db/                        # Database helpers
│   │   ├── users.ts
│   │   ├── leads.ts
│   │   ├── deals.ts
│   │   ├── funds.ts
│   │   ├── notifications.ts
│   │   ├── emailDelivery.ts
│   │   └── ...
│   ├── routers.ts                # Router aggregation
│   ├── webhooks.ts               # Webhook endpoints
│   ├── *.test.ts                 # Unit tests
│   └── *-cron.ts                 # Scheduled jobs
├── drizzle/                        # Database schema
│   ├── schema.ts                 # All table definitions
│   ├── migrations/               # Migration files
│   └── ...sql files
├── shared/                         # Shared code
│   ├── constants.ts
│   └── types.ts
├── storage/                        # S3 helpers
│   └── index.ts
├── docs/                           # Documentation
│   ├── PRODUCT_SPECIFICATION.md
│   ├── BUSINESS_REQUIREMENTS.md
│   ├── FUNCTIONAL_REQUIREMENTS.md
│   ├── TECHNICAL_ARCHITECTURE.md
│   ├── API_DOCUMENTATION.md
│   ├── USER_GUIDE.md
│   ├── DEPLOYMENT_GUIDE.md
│   └── CHANGELOG.md
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
└── drizzle.config.ts
```

---

## 4. Data Flow Architecture

### 4.1 Request/Response Flow
```
1. Frontend Component
   ↓
2. React Hook (useQuery/useMutation)
   ↓
3. tRPC Client Call
   ↓
4. HTTP POST to /api/trpc/[router].[procedure]
   ↓
5. Express Middleware
   - CORS validation
   - Body parsing
   - Request logging
   ↓
6. tRPC Router
   - Input validation (Zod)
   - Procedure execution
   ↓
7. Auth Middleware
   - JWT verification
   - User context extraction
   ↓
8. Permission Middleware
   - Permission checking
   - Tenant isolation
   ↓
9. Business Logic
   - Data validation
   - Business rules
   - Workflow execution
   ↓
10. Database Access (Drizzle ORM)
    - Query building
    - Parameter binding
    - Execution
    ↓
11. Database (MySQL/TiDB)
    - Query execution
    - Result return
    ↓
12. Response Processing
    - SuperJSON serialization
    - Type transformation
    ↓
13. HTTP Response
    ↓
14. tRPC Client
    - Response deserialization
    - Type validation
    ↓
15. React State Update
    ↓
16. Component Re-render
```

### 4.2 Multi-Tenant Data Isolation
```
Request
  ↓
Extract JWT Token
  ↓
Verify Token & Extract User
  ↓
Get Tenant ID from User
  ↓
Inject Tenant ID into Context
  ↓
All Database Queries
  ↓
WHERE tenant_id = context.tenantId
  ↓
Only user's tenant data returned
```

### 4.3 Permission Checking Flow
```
Request
  ↓
Extract User from Context
  ↓
Get User Roles
  ↓
Get Role Permissions
  ↓
Check Required Permission
  ↓
If Permission Denied
  → Throw TRPCError (FORBIDDEN)
  ↓
If Permission Granted
  → Continue to Business Logic
```

---

## 5. Database Schema Design

### 5.1 Core Tables
The database consists of 50+ tables organized into logical groups:

**Authentication & Authorization:**
- users (id, email, password_hash, name, status, tenant_id)
- tenants (id, name, subdomain, status, branding_json)
- roles (id, tenant_id, name, code, description, is_system)
- permissions (id, name, code, module, action)
- user_roles (user_id, role_id, tenant_id, scope_type, scope_id)
- refresh_tokens (id, user_id, token_hash, expires_at)

**Lead Management:**
- leads (id, tenant_id, borrower_info_json, loan_request_json, status, assigned_to)
- lead_activities (id, lead_id, user_id, type, description, created_at)
- lead_notes (id, lead_id, user_id, content, is_pinned, created_at)

**Deal Management:**
- deals (id, tenant_id, lead_id, borrower_info_json, loan_details_json, status)
- deal_documents (id, deal_id, file_key, file_name, file_size, mime_type)
- deal_conditions (id, deal_id, type, description, status, deadline)
- deal_approvals (id, deal_id, underwriter_id, status, comments, approved_at)

**Fund Management:**
- funds (id, tenant_id, name, target_amount, status, manager_id)
- fund_investors (id, fund_id, investor_id, commitment_amount, status)
- fund_deals (id, fund_id, deal_id, allocation_amount)
- fund_performance (id, fund_id, irr, moic, distributions, updated_at)

**Notification System:**
- notifications (id, tenant_id, user_id, type, title, content, is_read)
- investor_fund_notification_prefs (id, investor_id, fund_id, frequency, sound_enabled)
- lender_notification_digest_prefs (id, lender_id, frequency, last_sent_at)

**Email Management:**
- email_campaigns (id, tenant_id, campaign_type, subject, sent_count, bounce_count)
- email_delivery_events (id, campaign_id, recipient_email, event_type, timestamp)

**Audit & Compliance:**
- audit_logs (id, tenant_id, user_id, entity_type, entity_id, action, before, after, ip)

### 5.2 Indexing Strategy
Critical indexes for performance:

```sql
-- User lookups
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_tenant_id ON users(tenant_id);

-- Lead queries
CREATE INDEX idx_leads_tenant_id ON leads(tenant_id);
CREATE INDEX idx_leads_status ON leads(status);
CREATE INDEX idx_leads_assigned_to ON leads(assigned_to);

-- Deal queries
CREATE INDEX idx_deals_tenant_id ON deals(tenant_id);
CREATE INDEX idx_deals_status ON deals(status);
CREATE INDEX idx_deals_lead_id ON deals(lead_id);

-- Fund queries
CREATE INDEX idx_funds_tenant_id ON funds(tenant_id);
CREATE INDEX idx_fund_investors_fund_id ON fund_investors(fund_id);

-- Notification queries
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_is_read ON notifications(is_read);

-- Email queries
CREATE INDEX idx_email_campaigns_tenant_id ON email_campaigns(tenant_id);
CREATE INDEX idx_email_delivery_campaign_id ON email_delivery_events(campaign_id);

-- Audit queries
CREATE INDEX idx_audit_logs_tenant_id ON audit_logs(tenant_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);
```

---

## 6. API Architecture

### 6.1 tRPC Router Structure
```typescript
export const appRouter = router({
  auth: authRouter,          // Login, register, logout
  users: usersRouter,        // User management
  roles: rolesRouter,        // Role management
  permissions: permissionsRouter,
  tenants: tenantsRouter,    // Tenant management
  leads: leadsRouter,        // Lead management
  deals: dealsRouter,        // Deal origination
  underwriting: underwritingRouter,
  funds: fundsRouter,        // Fund management
  investors: investorsRouter, // Investor portal
  notifications: notificationsRouter,
  emailAnalytics: emailAnalyticsRouter,
  emailDelivery: emailDeliveryRouter,
  lenderPush: lenderPushRouter,
  investorPortal: investorPortalRouter,
  system: systemRouter,      // System operations
});
```

### 6.2 Procedure Pattern
```typescript
// Example tRPC procedure
export const leads = router({
  list: protectedProcedure
    .input(z.object({
      page: z.number().default(0),
      limit: z.number().default(25),
      status: z.string().optional(),
      search: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      // 1. Permission check (implicit via protectedProcedure)
      // 2. Tenant isolation (ctx.user.tenantId)
      // 3. Input validation (Zod)
      // 4. Business logic
      // 5. Database query
      // 6. Response transformation
    }),
});
```

### 6.3 Error Handling
```typescript
// Standard error responses
throw new TRPCError({
  code: 'UNAUTHORIZED',     // Not authenticated
  message: 'User not authenticated',
});

throw new TRPCError({
  code: 'FORBIDDEN',        // Authenticated but not authorized
  message: 'User does not have permission',
});

throw new TRPCError({
  code: 'BAD_REQUEST',      // Invalid input
  message: 'Invalid email format',
});

throw new TRPCError({
  code: 'NOT_FOUND',        // Resource not found
  message: 'Lead not found',
});

throw new TRPCError({
  code: 'INTERNAL_SERVER_ERROR',
  message: 'Unexpected error occurred',
});
```

---

## 7. Authentication & Authorization

### 7.1 JWT Token Structure
```json
{
  "sub": "user_id",
  "email": "user@example.com",
  "tenantId": "tenant_id",
  "roles": ["loan_officer", "underwriter"],
  "iat": 1234567890,
  "exp": 1234571490
}
```

### 7.2 Permission Model
```
User → Roles → Permissions
       ↓
    Scope (global, team, branch, fund)

Example:
User John → Role: Loan Officer → Permissions: [create_lead, view_lead, update_lead]
           → Scope: Team A

Result: John can create/view/update leads only for Team A
```

### 7.3 Protected Procedure
```typescript
export const protectedProcedure = baseProcedure
  .use(({ ctx, next }) => {
    if (!ctx.user) {
      throw new TRPCError({ code: 'UNAUTHORIZED' });
    }
    return next({ ctx });
  });
```

---

## 8. Notification System Architecture

### 8.1 Push Notification Flow
```
Event Triggered (Deal Status Change)
  ↓
Create Notification Record
  ↓
Check User Notification Preferences
  ↓
If Real-time Enabled
  → Send WebSocket Message (future)
  ↓
Add to Notification Center
  ↓
User sees notification in UI
```

### 8.2 Email Notification Flow
```
Event Triggered
  ↓
Check User Email Preferences
  ↓
If Immediate Email
  → Send Email Immediately via Resend/SendGrid
  ↓
If Digest Email
  → Add to digest queue
  → Cron job sends digest at configured time
  ↓
Track Email Delivery via Webhooks
  ↓
Update Campaign Metrics
```

### 8.3 Digest Email Cron Job
```
Every Hour (or configured interval)
  ↓
Find Users with Digest Preference
  ↓
Collect Unread Notifications
  ↓
Group by Type (Deal Updates, Fund Alerts, etc.)
  ↓
Generate HTML Email
  ↓
Send via Resend/SendGrid
  ↓
Record Campaign in email_campaigns table
  ↓
Wait for Webhook Events (open, click, bounce)
```

---

## 9. Email Campaign Architecture

### 9.1 Campaign Lifecycle
```
1. Campaign Creation
   - Name, Type, Subject, Recipients
   - Template selection or custom HTML
   
2. Campaign Scheduling
   - Send immediately or schedule for later
   - Create record in email_campaigns table
   
3. Email Sending
   - Send via Resend or SendGrid API
   - Track sent count
   - Record email_delivery_events with "sent" status
   
4. Delivery Tracking
   - Webhook receives delivery event
   - Update email_delivery_events table
   - Update campaign metrics
   
5. Engagement Tracking
   - Webhook receives open event
   - Webhook receives click event
   - Update campaign metrics
   
6. Analytics
   - Calculate bounce rate, open rate, click rate
   - Display in analytics dashboard
   - Export to CSV
```

### 9.2 Webhook Integration
```
Resend/SendGrid → POST /api/webhooks/[service]
  ↓
Verify Signature (HMAC)
  ↓
Parse Event Payload
  ↓
Map Event Type (sent, delivered, opened, clicked, bounced, etc.)
  ↓
Record in email_delivery_events
  ↓
Update email_campaigns metrics
  ↓
Return 200 OK
```

---

## 10. Scheduled Jobs

### 10.1 Cron Jobs
```typescript
// Digest Email Job (hourly)
nodeCron.schedule('0 * * * *', async () => {
  await sendLenderNotificationDigests();
});

// Access Log Purge (daily)
nodeCron.schedule('0 2 * * *', async () => {
  await purgeOldAccessLogs();
});

// Session Cleanup (daily)
nodeCron.schedule('0 3 * * *', async () => {
  await cleanupExpiredSessions();
});
```

### 10.2 Error Handling in Cron Jobs
```typescript
try {
  await sendLenderNotificationDigests();
} catch (error) {
  console.error('Error in sendLenderNotificationDigests:', error);
  // Send alert to admin
  // Retry logic (exponential backoff)
}
```

---

## 11. Security Architecture

### 11.1 Authentication Flow
```
1. User enters email/password
2. Frontend sends to /api/trpc/auth.login
3. Backend verifies password with bcrypt
4. Generate JWT token (24-hour expiration)
5. Generate refresh token (30-day expiration)
6. Store refresh token in database
7. Return tokens to frontend
8. Frontend stores in localStorage
9. Frontend includes JWT in Authorization header
10. Backend verifies JWT on each request
```

### 11.2 Token Refresh Flow
```
Access Token Expires
  ↓
Frontend detects 401 response
  ↓
Frontend sends refresh token to /api/trpc/auth.refreshToken
  ↓
Backend verifies refresh token
  ↓
Backend generates new access token
  ↓
Frontend stores new access token
  ↓
Frontend retries original request
```

### 11.3 Password Security
```
User Password
  ↓
Hash with bcrypt (salt rounds: 10)
  ↓
Store hash in database (never store plain password)
  ↓
On login, compare input with stored hash
  ↓
bcrypt.compare(inputPassword, storedHash)
```

---

## 12. Performance Optimization

### 12.1 Database Query Optimization
- **Indexes:** Strategic indexes on frequently queried columns
- **Pagination:** Limit result sets to 25-100 items per page
- **Lazy Loading:** Load related data only when needed
- **Query Caching:** Cache frequently accessed data (future)

### 12.2 Frontend Optimization
- **Code Splitting:** Separate chunks for each route
- **Lazy Loading:** Load components on demand
- **Image Optimization:** Compress and resize images
- **Minification:** Compress CSS, JS, and HTML
- **Tree Shaking:** Remove unused code from bundles

### 12.3 API Optimization
- **Response Compression:** GZIP compression for responses
- **Pagination:** Limit data transfer for large result sets
- **Selective Fields:** Return only required fields
- **Caching:** Browser caching for static assets

---

## 13. Deployment Architecture

### 13.1 Development Environment
```
Local Machine
  ↓
npm run dev
  ↓
Vite Dev Server (http://localhost:5173)
  ↓
Express Server (http://localhost:3000)
  ↓
Local MySQL Database
```

### 13.2 Production Environment
```
GitHub Repository
  ↓
Push to main branch
  ↓
CI/CD Pipeline
  ↓
Run Tests
  ↓
Build Frontend (Vite)
  ↓
Build Backend (esbuild)
  ↓
Deploy to Manus Platform
  ↓
Production Server
  ↓
MySQL/TiDB Database
  ↓
AWS S3 Storage
  ↓
Resend/SendGrid Email
```

---

## 14. Monitoring & Logging

### 14.1 Application Logging
- **Dev Server Logs:** Startup, HMR, Express warnings
- **Browser Console Logs:** Client-side errors and logs
- **Network Logs:** HTTP requests with status and duration
- **Session Replay:** User interaction events

### 14.2 Error Tracking
- **Unhandled Errors:** Caught and logged
- **API Errors:** tRPC error responses
- **Database Errors:** Query failures
- **External Service Errors:** Resend, SendGrid, S3

### 14.3 Performance Monitoring
- **Page Load Time:** Track initial load and navigation
- **API Response Time:** Track procedure execution time
- **Database Query Time:** Track query duration
- **Error Rate:** Track percentage of failed requests

---

## 15. Document Control

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | Mar 2, 2026 | Engineering Team | Initial release |

---

**End of Technical Architecture Document**
