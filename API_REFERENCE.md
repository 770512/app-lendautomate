# Mortgage Automator - API Reference

**Version:** 1.0.0  
**Last Updated:** March 4, 2026

---

## 📋 Table of Contents

1. [Authentication](#authentication)
2. [Lead Management](#lead-management)
3. [Deal Origination](#deal-origination)
4. [Loan Servicing](#loan-servicing)
5. [Fund Management](#fund-management)
6. [Approval Performance Suite](#approval-performance-suite)
7. [Error Handling](#error-handling)
8. [Rate Limiting](#rate-limiting)

---

## 🔐 Authentication

All API requests require authentication via JWT token in the Authorization header.

### Login

**Endpoint:** `POST /api/trpc/auth.login`

**Request:**
```json
{
  "email": "user@example.com",
  "password": "secure_password"
}
```

**Response:**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "name": "John Doe",
    "email": "user@example.com",
    "role": "loan_officer",
    "tenantId": 1
  }
}
```

**Status Codes:**
- `200` - Success
- `401` - Invalid credentials
- `400` - Validation error

---

### Refresh Token

**Endpoint:** `POST /api/trpc/auth.refreshToken`

**Request:**
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Response:**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Status Codes:**
- `200` - Success
- `401` - Invalid or expired token

---

### Get Current User

**Endpoint:** `GET /api/trpc/auth.me`

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Response:**
```json
{
  "id": 1,
  "name": "John Doe",
  "email": "user@example.com",
  "role": "loan_officer",
  "tenantId": 1
}
```

**Status Codes:**
- `200` - Success
- `401` - Unauthorized

---

### Logout

**Endpoint:** `POST /api/trpc/auth.logout`

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Response:**
```json
{
  "success": true
}
```

---

## 📋 Lead Management

### Create Lead

**Endpoint:** `POST /api/trpc/leads.create`

**Request:**
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "phone": "555-1234",
  "loanAmount": 500000,
  "propertyValue": 650000,
  "loanType": "Bridge",
  "source": "referral",
  "priority": "high"
}
```

**Response:**
```json
{
  "id": 123,
  "tenantId": 1,
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "phone": "555-1234",
  "loanAmount": 500000,
  "propertyValue": 650000,
  "ltv": 76.92,
  "loanType": "Bridge",
  "status": "new",
  "source": "referral",
  "priority": "high",
  "createdAt": "2026-03-04T10:30:00Z",
  "updatedAt": "2026-03-04T10:30:00Z"
}
```

**Status Codes:**
- `200` - Success
- `400` - Validation error
- `401` - Unauthorized

---

### List Leads

**Endpoint:** `GET /api/trpc/leads.list`

**Query Parameters:**
```
?status=qualified
&assignedTo=5
&loanType=Bridge
&priority=high
&limit=50
&offset=0
&sortBy=createdAt
&sortOrder=desc
```

**Response:**
```json
{
  "leads": [
    {
      "id": 123,
      "firstName": "John",
      "lastName": "Doe",
      "loanAmount": 500000,
      "propertyValue": 650000,
      "ltv": 76.92,
      "status": "qualified",
      "priority": "high",
      "createdAt": "2026-03-04T10:30:00Z"
    }
  ],
  "total": 150,
  "limit": 50,
  "offset": 0
}
```

---

### Get Lead Details

**Endpoint:** `GET /api/trpc/leads.get`

**Query Parameters:**
```
?leadId=123
```

**Response:**
```json
{
  "id": 123,
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "phone": "555-1234",
  "loanAmount": 500000,
  "propertyValue": 650000,
  "ltv": 76.92,
  "loanType": "Bridge",
  "status": "qualified",
  "source": "referral",
  "priority": "high",
  "assignedTo": 5,
  "assignedToName": "Jane Smith",
  "activities": [
    {
      "id": 1,
      "type": "call",
      "description": "Initial consultation",
      "createdAt": "2026-03-04T10:30:00Z",
      "createdBy": "Jane Smith"
    }
  ],
  "notes": [
    {
      "id": 1,
      "content": "Strong credit profile",
      "isPinned": true,
      "createdAt": "2026-03-04T10:30:00Z",
      "createdBy": "Jane Smith"
    }
  ],
  "createdAt": "2026-03-04T10:30:00Z",
  "updatedAt": "2026-03-04T10:30:00Z"
}
```

---

### Update Lead Status

**Endpoint:** `POST /api/trpc/leads.updateStatus`

**Request:**
```json
{
  "leadId": 123,
  "status": "approved"
}
```

**Response:**
```json
{
  "id": 123,
  "status": "approved",
  "updatedAt": "2026-03-04T11:00:00Z"
}
```

**Valid Statuses:**
- `new` - Newly created lead
- `qualified` - Lead qualified for loan
- `approved` - Loan approved
- `rejected` - Lead rejected
- `converted` - Converted to deal

---

### Convert Lead to Deal

**Endpoint:** `POST /api/trpc/leads.convertToDeal`

**Request:**
```json
{
  "leadId": 123
}
```

**Response:**
```json
{
  "dealId": 456,
  "loanNumber": "LN-2026-001-5A3B",
  "status": "intake",
  "createdAt": "2026-03-04T11:00:00Z"
}
```

---

## 💼 Deal Origination

### Create Deal

**Endpoint:** `POST /api/trpc/deals.create`

**Request:**
```json
{
  "leadId": 123,
  "productType": "Bridge",
  "loanAmount": 500000,
  "interestRate": 8.5,
  "loanTerm": 24,
  "borrowerName": "John Doe",
  "propertyAddress": "123 Main St, City, State 12345"
}
```

**Response:**
```json
{
  "id": 456,
  "loanNumber": "LN-2026-001-5A3B",
  "leadId": 123,
  "productType": "Bridge",
  "loanAmount": 500000,
  "interestRate": 8.5,
  "loanTerm": 24,
  "status": "intake",
  "stage": "intake",
  "createdAt": "2026-03-04T11:00:00Z"
}
```

---

### List Deals

**Endpoint:** `GET /api/trpc/deals.list`

**Query Parameters:**
```
?stage=underwriting
?status=active
?assignedLo=5
?limit=50
?offset=0
```

**Response:**
```json
{
  "deals": [
    {
      "id": 456,
      "loanNumber": "LN-2026-001-5A3B",
      "borrowerName": "John Doe",
      "loanAmount": 500000,
      "interestRate": 8.5,
      "stage": "underwriting",
      "status": "active",
      "createdAt": "2026-03-04T11:00:00Z"
    }
  ],
  "total": 45,
  "limit": 50,
  "offset": 0,
  "pipeline": {
    "intake": 5,
    "underwriting": 15,
    "approval": 20,
    "funding": 5
  }
}
```

---

### Get Deal Workspace

**Endpoint:** `GET /api/trpc/deals.get`

**Query Parameters:**
```
?dealId=456
```

**Response:**
```json
{
  "id": 456,
  "loanNumber": "LN-2026-001-5A3B",
  "leadId": 123,
  "borrowerName": "John Doe",
  "propertyAddress": "123 Main St, City, State 12345",
  "loanAmount": 500000,
  "interestRate": 8.5,
  "loanTerm": 24,
  "status": "active",
  "stage": "underwriting",
  "assignedLo": 5,
  "assignedUw": 6,
  "conditions": [
    {
      "id": 1,
      "type": "PTD",
      "title": "Appraisal",
      "description": "Property appraisal required",
      "status": "pending",
      "dueDate": "2026-03-15T00:00:00Z"
    }
  ],
  "documents": [
    {
      "id": 1,
      "name": "Pay Stubs",
      "type": "income_verification",
      "status": "pending",
      "uploadedAt": "2026-03-04T11:00:00Z"
    }
  ],
  "timeline": [
    {
      "id": 1,
      "eventType": "created",
      "description": "Deal created from lead",
      "createdAt": "2026-03-04T11:00:00Z",
      "createdBy": "Jane Smith"
    }
  ],
  "notes": [
    {
      "id": 1,
      "content": "Strong credit profile",
      "isPinned": true,
      "createdAt": "2026-03-04T11:00:00Z"
    }
  ],
  "createdAt": "2026-03-04T11:00:00Z",
  "updatedAt": "2026-03-04T11:00:00Z"
}
```

---

### Update Deal Stage

**Endpoint:** `POST /api/trpc/deals.updateStage`

**Request:**
```json
{
  "dealId": 456,
  "stage": "approval"
}
```

**Response:**
```json
{
  "id": 456,
  "stage": "approval",
  "updatedAt": "2026-03-04T12:00:00Z"
}
```

**Valid Stages:**
- `intake` - Initial intake
- `underwriting` - Underwriting review
- `approval` - Approval decision
- `funding` - Funding stage
- `funded` - Deal funded

---

### Add Condition

**Endpoint:** `POST /api/trpc/deals.addCondition`

**Request:**
```json
{
  "dealId": 456,
  "type": "PTD",
  "title": "Appraisal",
  "description": "Property appraisal required",
  "dueDate": "2026-03-15T00:00:00Z"
}
```

**Response:**
```json
{
  "id": 1,
  "dealId": 456,
  "type": "PTD",
  "title": "Appraisal",
  "description": "Property appraisal required",
  "status": "pending",
  "dueDate": "2026-03-15T00:00:00Z",
  "createdAt": "2026-03-04T12:00:00Z"
}
```

---

### Update Document Status

**Endpoint:** `POST /api/trpc/deals.updateDocument`

**Request:**
```json
{
  "documentId": 1,
  "status": "approved"
}
```

**Response:**
```json
{
  "id": 1,
  "status": "approved",
  "reviewedAt": "2026-03-04T12:00:00Z",
  "reviewedBy": "Jane Smith"
}
```

**Valid Statuses:**
- `pending` - Pending upload
- `received` - Document received
- `approved` - Document approved
- `rejected` - Document rejected
- `waived` - Condition waived

---

## 💰 Loan Servicing

### Activate Loan

**Endpoint:** `POST /api/trpc/servicing.activateLoan`

**Request:**
```json
{
  "dealId": 456
}
```

**Response:**
```json
{
  "id": 789,
  "loanNumber": "LN-2026-001-5A3B",
  "dealId": 456,
  "principalAmount": 500000,
  "interestRate": 8.5,
  "loanTerm": 24,
  "status": "active",
  "fundedDate": "2026-03-04T00:00:00Z",
  "maturityDate": "2028-03-04T00:00:00Z",
  "nextPaymentDate": "2026-04-04T00:00:00Z",
  "createdAt": "2026-03-04T12:00:00Z"
}
```

---

### Get Loan Details

**Endpoint:** `GET /api/trpc/servicing.getLoan`

**Query Parameters:**
```
?loanId=789
```

**Response:**
```json
{
  "id": 789,
  "loanNumber": "LN-2026-001-5A3B",
  "dealId": 456,
  "borrowerName": "John Doe",
  "principalAmount": 500000,
  "interestRate": 8.5,
  "loanTerm": 24,
  "status": "active",
  "fundedDate": "2026-03-04T00:00:00Z",
  "maturityDate": "2028-03-04T00:00:00Z",
  "nextPaymentDate": "2026-04-04T00:00:00Z",
  "nextPaymentAmount": 18750,
  "principalBalance": 500000,
  "interestAccrued": 3541.67,
  "totalBalance": 503541.67,
  "paymentHistory": [
    {
      "date": "2026-03-04T00:00:00Z",
      "amount": 18750,
      "principalPaid": 15208.33,
      "interestPaid": 3541.67
    }
  ],
  "createdAt": "2026-03-04T12:00:00Z"
}
```

---

### Get Amortization Schedule

**Endpoint:** `GET /api/trpc/servicing.getSchedule`

**Query Parameters:**
```
?loanId=789
```

**Response:**
```json
{
  "loanId": 789,
  "schedule": [
    {
      "period": 1,
      "dueDate": "2026-04-04T00:00:00Z",
      "principalDue": 15208.33,
      "interestDue": 3541.67,
      "totalDue": 18750,
      "principalBalance": 484791.67,
      "status": "pending",
      "paidDate": null,
      "paidAmount": null
    },
    {
      "period": 2,
      "dueDate": "2026-05-04T00:00:00Z",
      "principalDue": 15208.33,
      "interestDue": 3541.67,
      "totalDue": 18750,
      "principalBalance": 469583.34,
      "status": "pending",
      "paidDate": null,
      "paidAmount": null
    }
  ],
  "totalPayments": 24,
  "totalInterest": 450000,
  "totalPayable": 950000
}
```

---

### Post Payment

**Endpoint:** `POST /api/trpc/servicing.postPayment`

**Request:**
```json
{
  "loanId": 789,
  "amount": 18750,
  "paymentDate": "2026-04-04T00:00:00Z",
  "paymentMethod": "ACH",
  "referenceNumber": "ACH-123456",
  "notes": "Regular payment"
}
```

**Response:**
```json
{
  "id": 1,
  "loanId": 789,
  "amount": 18750,
  "paymentDate": "2026-04-04T00:00:00Z",
  "paymentMethod": "ACH",
  "referenceNumber": "ACH-123456",
  "allocatedPrincipal": 15208.33,
  "allocatedInterest": 3541.67,
  "allocatedFees": 0,
  "status": "posted",
  "createdAt": "2026-03-04T12:00:00Z"
}
```

---

### Get Payoff Quote

**Endpoint:** `GET /api/trpc/servicing.getPayoffQuote`

**Query Parameters:**
```
?loanId=789
&asOfDate=2026-06-04T00:00:00Z
```

**Response:**
```json
{
  "loanId": 789,
  "asOfDate": "2026-06-04T00:00:00Z",
  "principalBalance": 469583.34,
  "accruedInterest": 7083.34,
  "unpaidFees": 0,
  "payoffAmount": 476666.68,
  "perDiem": 47.22,
  "effectiveDate": "2026-06-05T00:00:00Z"
}
```

---

## 📊 Approval Performance Suite

### Get Leaderboards

**Endpoint:** `GET /api/trpc/performanceAnalytics.getLeaderboards`

**Query Parameters:**
```
?metric=bonus_earned
?period=monthly
?limit=10
```

**Response:**
```json
{
  "metric": "bonus_earned",
  "period": "monthly",
  "leaderboard": [
    {
      "rank": 1,
      "officerId": 5,
      "officerName": "Jane Smith",
      "value": 15000,
      "trend": "up",
      "badge": "top_performer"
    },
    {
      "rank": 2,
      "officerId": 6,
      "officerName": "Bob Johnson",
      "value": 12500,
      "trend": "stable",
      "badge": null
    }
  ]
}
```

---

### Get Training Recommendations

**Endpoint:** `GET /api/trpc/trainingRecommendations.getRecommendations`

**Query Parameters:**
```
?officerId=5
```

**Response:**
```json
{
  "officerId": 5,
  "recommendations": [
    {
      "id": "speed_improvement",
      "title": "Approval Speed Optimization",
      "description": "Improve approval turnaround time",
      "weaknessArea": "approval_speed",
      "currentScore": 65,
      "targetScore": 85,
      "estimatedDuration": "4 weeks",
      "priority": "high",
      "resources": [
        {
          "type": "video",
          "title": "Fast-Track Underwriting",
          "url": "https://training.example.com/fast-track"
        }
      ]
    }
  ]
}
```

---

### Create Bonus Dispute

**Endpoint:** `POST /api/trpc/bonusDisputes.createDispute`

**Request:**
```json
{
  "officerId": 5,
  "bonusAmount": 5000,
  "reason": "Calculation error in quality score",
  "details": "Quality score should be 92, not 85"
}
```

**Response:**
```json
{
  "id": 1,
  "officerId": 5,
  "bonusAmount": 5000,
  "reason": "Calculation error in quality score",
  "status": "pending_review",
  "createdAt": "2026-03-04T12:00:00Z"
}
```

---

### Get Mentorship Matches

**Endpoint:** `GET /api/trpc/mentorshipProgram.getMentorshipMatches`

**Query Parameters:**
```
?menteeId=5
```

**Response:**
```json
{
  "menteeId": 5,
  "matches": [
    {
      "mentorId": 6,
      "mentorName": "Bob Johnson",
      "matchScore": 0.92,
      "reason": "Similar loan types and high performance",
      "strengths": ["approval_speed", "quality_score"],
      "mentorMetrics": {
        "approvalSpeed": 2.5,
        "qualityScore": 94,
        "bonusEarned": 15000
      }
    }
  ]
}
```

---

### Create Payroll Batch

**Endpoint:** `POST /api/trpc/bonusPayoutAutomation.createPayrollBatch`

**Request:**
```json
{
  "batchDate": "2026-03-04T00:00:00Z"
}
```

**Response:**
```json
{
  "id": 789,
  "batchDate": "2026-03-04T00:00:00Z",
  "status": "draft",
  "totalAmount": 0,
  "itemCount": 0,
  "createdAt": "2026-03-04T12:00:00Z"
}
```

---

### Add Bonus Item

**Endpoint:** `POST /api/trpc/bonusPayoutAutomation.addBonusItem`

**Request:**
```json
{
  "batchId": 789,
  "officerId": 5,
  "bonusAmount": 5000
}
```

**Response:**
```json
{
  "id": 1,
  "batchId": 789,
  "officerId": 5,
  "officerName": "Jane Smith",
  "bonusAmount": 5000,
  "federalTax": 1100,
  "ficaTax": 382.50,
  "stateTax": 250,
  "totalTax": 1732.50,
  "netAmount": 3267.50,
  "status": "pending",
  "createdAt": "2026-03-04T12:00:00Z"
}
```

---

### Process Batch

**Endpoint:** `POST /api/trpc/bonusPayoutAutomation.processBatch`

**Request:**
```json
{
  "batchId": 789
}
```

**Response:**
```json
{
  "id": 789,
  "status": "processed",
  "totalAmount": 15000,
  "totalTax": 5197.50,
  "totalNet": 9802.50,
  "itemCount": 3,
  "processedAt": "2026-03-04T12:00:00Z"
}
```

---

## ⚠️ Error Handling

All errors follow this format:

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Invalid credentials",
    "details": {
      "field": "email"
    }
  }
}
```

### Common Error Codes

| Code | Status | Description |
|------|--------|-------------|
| `UNAUTHORIZED` | 401 | Missing or invalid authentication |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `CONFLICT` | 409 | Resource already exists |
| `VALIDATION_ERROR` | 400 | Invalid input data |
| `INTERNAL_ERROR` | 500 | Server error |

---

## 🚦 Rate Limiting

API requests are rate limited to:
- **1000 requests per minute** per user
- **10000 requests per hour** per tenant

Rate limit headers:
```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1646397600
```

---

## 📞 Support

For API issues or questions:
1. Check the documentation above
2. Review error messages and codes
3. Contact support@example.com

---

**Last Updated:** March 4, 2026  
**Version:** 1.0.0
