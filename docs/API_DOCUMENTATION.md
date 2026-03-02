# LendAutomate v1.0 - API Documentation

**Document Version:** 1.0  
**Release Date:** March 2, 2026  
**Status:** Final  
**Prepared By:** Engineering Team

---

## Executive Summary

This document provides comprehensive API documentation for LendAutomate v1.0. All APIs are built using tRPC, a type-safe RPC framework that provides end-to-end type safety from backend to frontend.

---

## 1. API Overview

### 1.1 Base URL
```
Development: http://localhost:3000/api/trpc
Production: https://app.lendautomate.com/api/trpc
```

### 1.2 Authentication
All API requests (except login and register) require a JWT token in the Authorization header:

```
Authorization: Bearer <jwt_token>
```

### 1.3 Response Format
All responses follow the tRPC format:

**Success Response:**
```json
{
  "result": {
    "data": { /* response data */ }
  }
}
```

**Error Response:**
```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "User not authenticated"
  }
}
```

---

## 2. Authentication APIs

### 2.1 Login
**Procedure:** `auth.login`  
**Method:** POST  
**Authentication:** Not required

**Request:**
```typescript
{
  email: string;      // User email
  password: string;   // User password
}
```

**Response:**
```typescript
{
  accessToken: string;    // JWT access token (24-hour expiration)
  refreshToken: string;   // Refresh token (30-day expiration)
  user: {
    id: string;
    email: string;
    name: string;
    tenantId: string;
  };
}
```

**Example:**
```bash
curl -X POST http://localhost:3000/api/trpc/auth.login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123"
  }'
```

### 2.2 Register
**Procedure:** `auth.register`  
**Method:** POST  
**Authentication:** Not required

**Request:**
```typescript
{
  email: string;              // User email
  password: string;           // Password (min 8 chars)
  firstName: string;          // First name
  lastName: string;           // Last name
  tenantName?: string;        // Tenant name (for new tenant)
}
```

**Response:**
```typescript
{
  accessToken: string;
  refreshToken: string;
  user: { /* user object */ };
}
```

### 2.3 Logout
**Procedure:** `auth.logout`  
**Method:** POST  
**Authentication:** Required

**Request:** (empty)

**Response:**
```typescript
{
  success: boolean;
}
```

### 2.4 Get Current User
**Procedure:** `auth.me`  
**Method:** GET  
**Authentication:** Required

**Response:**
```typescript
{
  id: string;
  email: string;
  name: string;
  tenantId: string;
  role: string;
  permissions: string[];
}
```

### 2.5 Refresh Token
**Procedure:** `auth.refreshToken`  
**Method:** POST  
**Authentication:** Not required

**Request:**
```typescript
{
  refreshToken: string;
}
```

**Response:**
```typescript
{
  accessToken: string;
  refreshToken: string;
}
```

---

## 3. Lead Management APIs

### 3.1 Create Lead
**Procedure:** `leads.create`  
**Method:** POST  
**Authentication:** Required  
**Permission:** create_lead

**Request:**
```typescript
{
  borrowerName: string;
  borrowerEmail: string;
  borrowerPhone: string;
  loanAmount: number;
  loanType: "bridge" | "construction" | "rehab" | "commercial";
  propertyType: string;
  propertyAddress: string;
  source: string;
}
```

**Response:**
```typescript
{
  id: number;
  tenantId: string;
  borrowerName: string;
  status: "new" | "qualified" | "disqualified" | "converted";
  createdAt: Date;
}
```

### 3.2 List Leads
**Procedure:** `leads.list`  
**Method:** GET  
**Authentication:** Required  
**Permission:** view_lead

**Request:**
```typescript
{
  page?: number;              // Default: 0
  limit?: number;             // Default: 25
  status?: string;            // Filter by status
  search?: string;            // Search by name/email
  assignedTo?: string;        // Filter by assigned officer
}
```

**Response:**
```typescript
{
  items: Array<{
    id: number;
    borrowerName: string;
    loanAmount: number;
    status: string;
    assignedTo: string;
    createdAt: Date;
  }>;
  total: number;
  page: number;
  limit: number;
}
```

### 3.3 Get Lead Details
**Procedure:** `leads.get`  
**Method:** GET  
**Authentication:** Required  
**Permission:** view_lead

**Request:**
```typescript
{
  id: number;
}
```

**Response:**
```typescript
{
  id: number;
  borrowerName: string;
  borrowerEmail: string;
  borrowerPhone: string;
  loanAmount: number;
  loanType: string;
  propertyType: string;
  propertyAddress: string;
  status: string;
  assignedTo: string;
  activities: Array<{
    id: number;
    type: string;
    description: string;
    createdAt: Date;
  }>;
  notes: Array<{
    id: number;
    content: string;
    isPinned: boolean;
    createdAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}
```

### 3.4 Update Lead
**Procedure:** `leads.update`  
**Method:** POST  
**Authentication:** Required  
**Permission:** update_lead

**Request:**
```typescript
{
  id: number;
  borrowerName?: string;
  borrowerEmail?: string;
  borrowerPhone?: string;
  loanAmount?: number;
  // ... other fields
}
```

**Response:**
```typescript
{
  id: number;
  // ... updated lead object
}
```

### 3.5 Update Lead Status
**Procedure:** `leads.updateStatus`  
**Method:** POST  
**Authentication:** Required  
**Permission:** update_lead

**Request:**
```typescript
{
  id: number;
  status: "new" | "qualified" | "disqualified" | "converted";
}
```

**Response:**
```typescript
{
  id: number;
  status: string;
  updatedAt: Date;
}
```

### 3.6 Add Lead Note
**Procedure:** `leads.addNote`  
**Method:** POST  
**Authentication:** Required  
**Permission:** create_lead

**Request:**
```typescript
{
  leadId: number;
  content: string;
}
```

**Response:**
```typescript
{
  id: number;
  leadId: number;
  content: string;
  createdAt: Date;
}
```

### 3.7 Add Lead Activity
**Procedure:** `leads.addActivity`  
**Method:** POST  
**Authentication:** Required  
**Permission:** create_lead

**Request:**
```typescript
{
  leadId: number;
  type: "call" | "email" | "meeting" | "note";
  description: string;
}
```

**Response:**
```typescript
{
  id: number;
  leadId: number;
  type: string;
  description: string;
  createdAt: Date;
}
```

### 3.8 Convert Lead to Deal
**Procedure:** `leads.convertToDeal`  
**Method:** POST  
**Authentication:** Required  
**Permission:** create_deal

**Request:**
```typescript
{
  leadId: number;
  loanAmount: number;
  loanTerm: number;
  interestRate: number;
}
```

**Response:**
```typescript
{
  dealId: number;
  leadId: number;
  status: "submitted";
  createdAt: Date;
}
```

---

## 4. Deal Management APIs

### 4.1 Create Deal
**Procedure:** `deals.create`  
**Method:** POST  
**Authentication:** Required  
**Permission:** create_deal

**Request:**
```typescript
{
  borrowerName: string;
  borrowerEmail: string;
  loanAmount: number;
  loanType: "bridge" | "construction" | "rehab" | "commercial";
  loanTerm: number;
  interestRate: number;
  propertyAddress: string;
  propertyValue: number;
  ltv: number;
}
```

**Response:**
```typescript
{
  id: number;
  borrowerName: string;
  loanAmount: number;
  status: "submitted";
  createdAt: Date;
}
```

### 4.2 List Deals
**Procedure:** `deals.list`  
**Method:** GET  
**Authentication:** Required  
**Permission:** view_deal

**Request:**
```typescript
{
  page?: number;
  limit?: number;
  status?: string;
  loanType?: string;
  search?: string;
}
```

**Response:**
```typescript
{
  items: Array<{
    id: number;
    borrowerName: string;
    loanAmount: number;
    loanType: string;
    status: string;
    createdAt: Date;
  }>;
  total: number;
  page: number;
  limit: number;
}
```

### 4.3 Get Deal Details
**Procedure:** `deals.get`  
**Method:** GET  
**Authentication:** Required  
**Permission:** view_deal

**Request:**
```typescript
{
  id: number;
}
```

**Response:**
```typescript
{
  id: number;
  borrowerName: string;
  borrowerEmail: string;
  loanAmount: number;
  loanType: string;
  loanTerm: number;
  interestRate: number;
  propertyAddress: string;
  propertyValue: number;
  ltv: number;
  status: string;
  assignedTo: string;
  documents: Array<{
    id: number;
    fileName: string;
    fileSize: number;
  }>;
  conditions: Array<{
    id: number;
    type: string;
    description: string;
    status: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}
```

### 4.4 Update Deal Status
**Procedure:** `deals.updateStatus`  
**Method:** POST  
**Authentication:** Required  
**Permission:** update_deal

**Request:**
```typescript
{
  id: number;
  status: "submitted" | "under_review" | "approved" | "funded" | "closed";
}
```

**Response:**
```typescript
{
  id: number;
  status: string;
  updatedAt: Date;
}
```

---

## 5. Fund Management APIs

### 5.1 Create Fund
**Procedure:** `funds.create`  
**Method:** POST  
**Authentication:** Required  
**Permission:** create_fund

**Request:**
```typescript
{
  name: string;
  targetAmount: number;
  description: string;
  managerId: string;
}
```

**Response:**
```typescript
{
  id: number;
  name: string;
  targetAmount: number;
  status: "formation";
  createdAt: Date;
}
```

### 5.2 List Funds
**Procedure:** `funds.list`  
**Method:** GET  
**Authentication:** Required  
**Permission:** view_fund

**Request:**
```typescript
{
  page?: number;
  limit?: number;
  status?: string;
}
```

**Response:**
```typescript
{
  items: Array<{
    id: number;
    name: string;
    targetAmount: number;
    deployedAmount: number;
    status: string;
    createdAt: Date;
  }>;
  total: number;
}
```

### 5.3 Get Fund Details
**Procedure:** `funds.get`  
**Method:** GET  
**Authentication:** Required  
**Permission:** view_fund

**Request:**
```typescript
{
  id: number;
}
```

**Response:**
```typescript
{
  id: number;
  name: string;
  targetAmount: number;
  deployedAmount: number;
  availableAmount: number;
  status: string;
  investors: Array<{
    id: string;
    name: string;
    commitment: number;
    funded: number;
  }>;
  deals: Array<{
    id: number;
    borrowerName: string;
    loanAmount: number;
  }>;
  performance: {
    irr: number;
    moic: number;
    distributions: number;
  };
}
```

### 5.4 Add Investor to Fund
**Procedure:** `funds.addInvestor`  
**Method:** POST  
**Authentication:** Required  
**Permission:** manage_fund

**Request:**
```typescript
{
  fundId: number;
  investorId: string;
  commitmentAmount: number;
}
```

**Response:**
```typescript
{
  id: number;
  fundId: number;
  investorId: string;
  commitmentAmount: number;
  status: "committed";
}
```

---

## 6. Investor Portal APIs

### 6.1 Get Investor Portfolio
**Procedure:** `investorPortal.getPortfolio`  
**Method:** GET  
**Authentication:** Required  
**Permission:** view_portfolio

**Response:**
```typescript
{
  totalCommitted: number;
  totalFunded: number;
  totalValue: number;
  totalReturn: number;
  funds: Array<{
    id: number;
    name: string;
    commitment: number;
    funded: number;
    currentValue: number;
    return: number;
    irr: number;
  }>;
}
```

### 6.2 Get Fund Details (Investor View)
**Procedure:** `investorPortal.getFundDetails`  
**Method:** GET  
**Authentication:** Required

**Request:**
```typescript
{
  fundId: number;
}
```

**Response:**
```typescript
{
  id: number;
  name: string;
  manager: string;
  commitment: number;
  funded: number;
  currentValue: number;
  return: number;
  irr: number;
  moic: number;
  distributions: number;
  deals: Array<{
    id: number;
    borrowerName: string;
    loanAmount: number;
    status: string;
  }>;
  documents: Array<{
    id: number;
    name: string;
    url: string;
  }>;
}
```

### 6.3 Snooze Fund Alerts
**Procedure:** `investorPortal.snoozeFundAlerts`  
**Method:** POST  
**Authentication:** Required

**Request:**
```typescript
{
  fundId: number;
  days: 7 | 30;
}
```

**Response:**
```typescript
{
  fundId: number;
  snoozedUntil: Date;
}
```

### 6.4 Snooze All Funds
**Procedure:** `investorPortal.snoozeAllFunds`  
**Method:** POST  
**Authentication:** Required

**Request:**
```typescript
{
  days: 7 | 30;
}
```

**Response:**
```typescript
{
  snoozedUntil: Date;
  fundCount: number;
}
```

---

## 7. Notification APIs

### 7.1 Get Notifications
**Procedure:** `notifications.list`  
**Method:** GET  
**Authentication:** Required

**Request:**
```typescript
{
  page?: number;
  limit?: number;
  unreadOnly?: boolean;
}
```

**Response:**
```typescript
{
  items: Array<{
    id: number;
    type: string;
    title: string;
    content: string;
    isRead: boolean;
    createdAt: Date;
  }>;
  total: number;
  unreadCount: number;
}
```

### 7.2 Mark Notification as Read
**Procedure:** `notifications.markAsRead`  
**Method:** POST  
**Authentication:** Required

**Request:**
```typescript
{
  id: number;
}
```

**Response:**
```typescript
{
  id: number;
  isRead: boolean;
}
```

### 7.3 Update Notification Preferences
**Procedure:** `notifications.updatePreferences`  
**Method:** POST  
**Authentication:** Required

**Request:**
```typescript
{
  fundId?: number;
  frequency: "realtime" | "daily" | "weekly" | "none";
  soundEnabled?: boolean;
}
```

**Response:**
```typescript
{
  fundId?: number;
  frequency: string;
  soundEnabled: boolean;
  updatedAt: Date;
}
```

---

## 8. Email Analytics APIs

### 8.1 Get Campaign Metrics
**Procedure:** `emailAnalytics.getSummaryStats`  
**Method:** GET  
**Authentication:** Required  
**Permission:** view_analytics

**Request:**
```typescript
{
  startDate?: Date;
  endDate?: Date;
}
```

**Response:**
```typescript
{
  totalSent: number;
  totalDelivered: number;
  bounceRate: number;
  openRate: number;
  clickRate: number;
}
```

### 8.2 List Campaigns
**Procedure:** `emailAnalytics.listCampaigns`  
**Method:** GET  
**Authentication:** Required

**Request:**
```typescript
{
  page?: number;
  limit?: number;
  campaignType?: string;
  startDate?: Date;
  endDate?: Date;
}
```

**Response:**
```typescript
{
  items: Array<{
    id: number;
    campaignType: string;
    subject: string;
    sentCount: number;
    bounceCount: number;
    bounceRate: number;
    openCount: number;
    openRate: number;
    clickCount: number;
    clickRate: number;
    createdAt: Date;
  }>;
  total: number;
}
```

### 8.3 Export Campaigns as CSV
**Procedure:** `emailAnalytics.exportCampaignsAsCSV`  
**Method:** GET  
**Authentication:** Required

**Request:**
```typescript
{
  campaignType?: string;
  startDate?: Date;
  endDate?: Date;
}
```

**Response:**
```
CSV formatted data with headers:
Campaign ID, Campaign Type, Subject, Sent, Delivered, Bounced, Bounce Rate %, ...
```

---

## 9. Webhook APIs

### 9.1 Resend Webhook
**Endpoint:** POST /api/webhooks/resend  
**Authentication:** HMAC Signature Verification

**Payload:**
```json
{
  "type": "email.sent|email.delivered|email.opened|email.clicked|email.bounced|email.complained|email.unsubscribed",
  "data": {
    "email": "recipient@example.com",
    "timestamp": "2026-03-02T10:00:00Z",
    "metadata": {
      "campaign_id": "123"
    }
  }
}
```

### 9.2 SendGrid Webhook
**Endpoint:** POST /api/webhooks/sendgrid  
**Authentication:** HMAC Signature Verification

**Payload:**
```json
[
  {
    "event": "sent|delivered|open|click|bounce|dropped|spamreport|unsubscribe",
    "email": "recipient@example.com",
    "timestamp": 1234567890,
    "sg_message_id": "message_id",
    "sg_event_id": "event_id"
  }
]
```

---

## 10. Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| UNAUTHORIZED | 401 | User not authenticated |
| FORBIDDEN | 403 | User not authorized |
| BAD_REQUEST | 400 | Invalid input |
| NOT_FOUND | 404 | Resource not found |
| CONFLICT | 409 | Resource already exists |
| INTERNAL_SERVER_ERROR | 500 | Server error |
| UNPROCESSABLE_CONTENT | 422 | Validation error |

---

## 11. Rate Limiting

API requests are rate-limited to prevent abuse:

- **Per User:** 1000 requests per hour
- **Per IP:** 10,000 requests per hour
- **Per Endpoint:** 100 requests per minute

Rate limit headers are included in responses:

```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1234567890
```

---

## 12. Pagination

List endpoints support pagination with the following parameters:

```typescript
{
  page: number;     // 0-indexed page number (default: 0)
  limit: number;    // Items per page (default: 25, max: 100)
}
```

Response includes pagination metadata:

```typescript
{
  items: Array<T>;
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}
```

---

## 13. Filtering & Sorting

List endpoints support filtering and sorting:

```typescript
// Filtering
{
  status: "active",
  type: "bridge",
  dateFrom: "2026-01-01",
  dateTo: "2026-03-01"
}

// Sorting
{
  sortBy: "createdAt",  // Field to sort by
  sortOrder: "desc"     // "asc" or "desc"
}
```

---

## 14. Document Control

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | Mar 2, 2026 | Engineering Team | Initial release |

---

**End of API Documentation**
