# Mortgage Automator - REST API Documentation

**API Version:** 1.0  
**Base URL:** `https://api.lendautomate.com/v1`  
**Authentication:** Bearer Token (JWT)  
**Content-Type:** `application/json`  
**Rate Limit:** 1000 requests/hour per API key

---

## Table of Contents

1. [Authentication](#authentication)
2. [API Overview](#api-overview)
3. [Core Endpoints](#core-endpoints)
4. [Deal Management](#deal-management)
5. [Loan Servicing](#loan-servicing)
6. [Lead Management](#lead-management)
7. [Investor Relations](#investor-relations)
8. [Collections](#collections)
9. [Compliance & Reporting](#compliance--reporting)
10. [Error Handling](#error-handling)
11. [Webhooks](#webhooks)
12. [Code Examples](#code-examples)

---

## Authentication

### Getting an API Key

1. Login to platform as Admin
2. Go to **Admin Settings** → **API Keys**
3. Click **"Generate New API Key"**
4. Name your key (e.g., "Salesforce Integration")
5. Copy the key (shown only once)
6. Store securely in your application

### Using API Key

Include your API key in the `Authorization` header of every request:

```bash
Authorization: Bearer YOUR_API_KEY_HERE
```

### Example Request

```bash
curl -X GET https://api.lendautomate.com/v1/deals \
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \
  -H "Content-Type: application/json"
```

### Token Expiration & Rotation

- API keys do not expire
- Revoke keys anytime from Admin Settings
- Rotate keys quarterly for security
- Each key can be scoped to specific endpoints (optional)

---

## API Overview

### Request Format

All requests must include:
- **Method:** GET, POST, PUT, DELETE
- **URL:** `https://api.lendautomate.com/v1/{resource}`
- **Headers:** 
  - `Authorization: Bearer {token}`
  - `Content-Type: application/json`
- **Body:** JSON payload (for POST/PUT)

### Response Format

All responses return JSON:

```json
{
  "success": true,
  "data": { /* resource data */ },
  "meta": {
    "timestamp": "2026-04-03T12:00:00Z",
    "requestId": "req_123abc"
  }
}
```

### Pagination

List endpoints support pagination:

```bash
GET /deals?page=1&limit=50&sort=-createdAt
```

**Query Parameters:**
- `page` - Page number (default: 1)
- `limit` - Records per page (default: 20, max: 100)
- `sort` - Sort field (prefix with `-` for descending)
- `filter` - JSON filter object (URL-encoded)

**Response includes:**
```json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 250,
    "pages": 5
  }
}
```

---

## Core Endpoints

### Health Check

**GET** `/health`

Check API availability and status.

```bash
curl -X GET https://api.lendautomate.com/v1/health
```

**Response:**
```json
{
  "success": true,
  "data": {
    "status": "operational",
    "version": "1.0.0",
    "timestamp": "2026-04-03T12:00:00Z"
  }
}
```

### Get Current User

**GET** `/auth/me`

Get authenticated user information.

```bash
curl -X GET https://api.lendautomate.com/v1/auth/me \
  -H "Authorization: Bearer YOUR_API_KEY_HERE"
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "email": "user@example.com",
    "name": "John Doe",
    "role": "admin",
    "tenant": {
      "id": 1,
      "name": "Vivek Ghai Capital",
      "subdomain": "vivekghai"
    }
  }
}
```

### Get Tenant Info

**GET** `/tenant`

Get current tenant configuration and settings.

```bash
curl -X GET https://api.lendautomate.com/v1/tenant \
  -H "Authorization: Bearer YOUR_API_KEY_HERE"
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "Vivek Ghai Capital",
    "subdomain": "vivekghai",
    "status": "active",
    "country": "AU",
    "currency": "AUD",
    "logoUrl": "https://...",
    "primaryColor": "#1e3a5f",
    "secondaryColor": "#0d9488",
    "features": {
      "deals": true,
      "loans": true,
      "funds": true,
      "collections": true,
      "automation": true
    }
  }
}
```

---

## Deal Management

### List Deals

**GET** `/deals`

Retrieve all deals with optional filtering and pagination.

```bash
curl -X GET "https://api.lendautomate.com/v1/deals?page=1&limit=20&status=active" \
  -H "Authorization: Bearer YOUR_API_KEY_HERE"
```

**Query Parameters:**
- `page` - Page number
- `limit` - Records per page
- `status` - Filter by status (application, processing, underwriting, approved, conditional, clear_to_close, closing, funded)
- `stage` - Filter by stage
- `borrowerName` - Search by borrower name
- `loanNumber` - Search by loan number
- `productType` - Filter by product (bridge_loan, construction, fix_and_flip, rehab)
- `minAmount` - Minimum loan amount
- `maxAmount` - Maximum loan amount
- `sort` - Sort field (-createdAt, createdAt, loanAmount, etc.)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "loanNumber": "APP-001",
      "status": "funded",
      "stage": "funded",
      "borrower": {
        "firstName": "James",
        "lastName": "Thornton",
        "email": "j.thornton@example.com",
        "phone": "(310) 555-1001",
        "company": "Thornton Properties"
      },
      "property": {
        "address": "1420 Sunset Blvd",
        "city": "Los Angeles",
        "state": "CA",
        "zip": "90028",
        "type": "sfr",
        "value": 900000
      },
      "loan": {
        "amount": 650000,
        "rate": 9.5,
        "term": 12,
        "paymentType": "interest_only",
        "originationFee": 13000
      },
      "team": {
        "loanOfficer": "Michael Torres",
        "underwriter": "Sarah Nguyen"
      },
      "dates": {
        "createdAt": "2026-02-15T10:30:00Z",
        "fundedAt": "2026-03-15T14:20:00Z",
        "maturityDate": "2027-03-15"
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 45,
    "pages": 3
  }
}
```

### Get Deal Details

**GET** `/deals/{dealId}`

Retrieve complete details for a specific deal.

```bash
curl -X GET https://api.lendautomate.com/v1/deals/1 \
  -H "Authorization: Bearer YOUR_API_KEY_HERE"
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "loanNumber": "APP-001",
    "status": "funded",
    "borrower": { /* ... */ },
    "property": { /* ... */ },
    "loan": { /* ... */ },
    "conditions": [
      {
        "id": 1,
        "type": "ptd",
        "title": "Appraisal",
        "description": "Property appraisal required",
        "status": "satisfied",
        "dueDate": "2026-03-01",
        "satisfiedAt": "2026-02-28"
      }
    ],
    "documents": [
      {
        "id": 1,
        "name": "Promissory Note",
        "type": "note",
        "status": "approved",
        "uploadedAt": "2026-03-10",
        "approvedAt": "2026-03-12"
      }
    ],
    "timeline": [
      {
        "id": 1,
        "event": "Deal Created",
        "status": "application",
        "timestamp": "2026-02-15T10:30:00Z",
        "user": "Michael Torres"
      }
    ],
    "notes": [
      {
        "id": 1,
        "content": "Excellent credit profile",
        "author": "Sarah Nguyen",
        "createdAt": "2026-02-20T09:15:00Z"
      }
    ]
  }
}
```

### Create Deal

**POST** `/deals`

Create a new deal.

```bash
curl -X POST https://api.lendautomate.com/v1/deals \
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "borrowerFirstName": "James",
    "borrowerLastName": "Thornton",
    "borrowerEmail": "j.thornton@example.com",
    "borrowerPhone": "(310) 555-1001",
    "propertyAddress": "1420 Sunset Blvd",
    "propertyCity": "Los Angeles",
    "propertyState": "CA",
    "propertyZip": "90028",
    "propertyType": "sfr",
    "propertyValue": "900000",
    "productType": "bridge_loan",
    "loanAmount": "650000",
    "interestRate": "9.5",
    "termMonths": 12,
    "ltv": "72.2",
    "originationFee": "13000",
    "paymentType": "interest_only"
  }'
```

**Request Body:**
```json
{
  "borrowerFirstName": "string (required)",
  "borrowerLastName": "string (required)",
  "borrowerEmail": "string (email, optional)",
  "borrowerPhone": "string (optional)",
  "borrowerCompany": "string (optional)",
  "propertyAddress": "string (optional)",
  "propertyCity": "string (optional)",
  "propertyState": "string (optional)",
  "propertyZip": "string (optional)",
  "propertyType": "string (optional)",
  "propertyValue": "string (optional)",
  "productType": "string (required: bridge_loan, construction, fix_and_flip, rehab)",
  "loanPurpose": "string (optional)",
  "loanAmount": "string (required)",
  "interestRate": "string (optional)",
  "termMonths": "number (optional)",
  "ltv": "string (optional)",
  "originationFee": "string (optional)",
  "paymentType": "enum (optional: interest_only, amortizing, balloon)",
  "assignedLO": "number (optional, user ID)",
  "assignedUW": "number (optional, user ID)"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 46,
    "loanNumber": "APP-DEMO-046",
    "status": "application",
    "borrower": { /* ... */ }
  }
}
```

### Update Deal

**PUT** `/deals/{dealId}`

Update an existing deal.

```bash
curl -X PUT https://api.lendautomate.com/v1/deals/1 \
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "interestRate": "9.75",
    "termMonths": 18
  }'
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "loanNumber": "APP-001",
    "status": "application",
    "loan": {
      "rate": 9.75,
      "term": 18
    }
  }
}
```

### Update Deal Status

**PATCH** `/deals/{dealId}/status`

Advance deal to next stage.

```bash
curl -X PATCH https://api.lendautomate.com/v1/deals/1/status \
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "newStatus": "underwriting"
  }'
```

**Request Body:**
```json
{
  "newStatus": "string (required: processing, underwriting, approved, conditional, clear_to_close, closing, funded)"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "status": "underwriting",
    "previousStatus": "application",
    "changedAt": "2026-04-03T12:00:00Z",
    "changedBy": "Sarah Nguyen"
  }
}
```

### Add Deal Condition

**POST** `/deals/{dealId}/conditions`

Add a new condition to a deal.

```bash
curl -X POST https://api.lendautomate.com/v1/deals/1/conditions \
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "ptd",
    "title": "Appraisal",
    "description": "Property appraisal required",
    "dueDate": "2026-03-01"
  }'
```

**Request Body:**
```json
{
  "type": "enum (required: ptd, ptc, ptp)",
  "title": "string (required)",
  "description": "string (optional)",
  "dueDate": "string (optional, ISO 8601)",
  "priority": "enum (optional: low, medium, high)"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "dealId": 1,
    "type": "ptd",
    "title": "Appraisal",
    "status": "pending",
    "createdAt": "2026-04-03T12:00:00Z"
  }
}
```

### List Deal Documents

**GET** `/deals/{dealId}/documents`

Get all documents for a deal.

```bash
curl -X GET https://api.lendautomate.com/v1/deals/1/documents \
  -H "Authorization: Bearer YOUR_API_KEY_HERE"
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "Promissory Note",
      "type": "note",
      "status": "approved",
      "uploadedAt": "2026-03-10T14:30:00Z",
      "approvedAt": "2026-03-12T09:00:00Z",
      "approvedBy": "Sarah Nguyen",
      "url": "https://storage.lendautomate.com/docs/..."
    }
  ]
}
```

---

## Loan Servicing

### List Loans

**GET** `/loans`

Retrieve all loans with optional filtering.

```bash
curl -X GET "https://api.lendautomate.com/v1/loans?status=active&page=1&limit=20" \
  -H "Authorization: Bearer YOUR_API_KEY_HERE"
```

**Query Parameters:**
- `status` - Filter by status (active, delinquent, maturing, paid_off)
- `daysDelinquent` - Filter by delinquency (0, 1-30, 31-60, 60+)
- `borrowerName` - Search by borrower name
- `loanNumber` - Search by loan number
- `minAmount` - Minimum loan amount
- `maxAmount` - Maximum loan amount

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "loanNumber": "LN-2026-001",
      "status": "active",
      "borrower": {
        "firstName": "James",
        "lastName": "Thornton",
        "email": "j.thornton@example.com"
      },
      "loan": {
        "originalAmount": 650000,
        "currentBalance": 640000,
        "rate": 9.5,
        "term": 12,
        "paymentType": "interest_only"
      },
      "payment": {
        "nextPaymentDate": "2026-04-15",
        "nextPaymentAmount": 5125,
        "daysDelinquent": 0
      },
      "dates": {
        "fundedAt": "2026-03-15T14:20:00Z",
        "maturityDate": "2027-03-15"
      }
    }
  ],
  "pagination": { /* ... */ }
}
```

### Get Loan Details

**GET** `/loans/{loanId}`

Retrieve complete loan information.

```bash
curl -X GET https://api.lendautomate.com/v1/loans/1 \
  -H "Authorization: Bearer YOUR_API_KEY_HERE"
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "loanNumber": "LN-2026-001",
    "status": "active",
    "borrower": { /* ... */ },
    "loan": {
      "originalAmount": 650000,
      "currentBalance": 640000,
      "rate": 9.5,
      "term": 12,
      "paymentType": "interest_only",
      "originationFee": 13000
    },
    "payments": [
      {
        "id": 1,
        "date": "2026-03-15",
        "amount": 5125,
        "type": "interest",
        "status": "applied",
        "method": "ach"
      }
    ],
    "modifications": [
      {
        "id": 1,
        "type": "rate_reduction",
        "status": "approved",
        "requestedAt": "2026-03-01",
        "approvedAt": "2026-03-05"
      }
    ]
  }
}
```

### Record Payment

**POST** `/loans/{loanId}/payments`

Record a payment against a loan.

```bash
curl -X POST https://api.lendautomate.com/v1/loans/1/payments \
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 5125,
    "date": "2026-04-15",
    "method": "ach",
    "reference": "ACH-12345"
  }'
```

**Request Body:**
```json
{
  "amount": "number (required)",
  "date": "string (required, ISO 8601)",
  "method": "enum (required: ach, wire, check, cash)",
  "reference": "string (optional)",
  "notes": "string (optional)"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "loanId": 1,
    "amount": 5125,
    "date": "2026-04-15",
    "status": "applied",
    "method": "ach",
    "appliedAt": "2026-04-15T09:30:00Z"
  }
}
```

### Get Payment History

**GET** `/loans/{loanId}/payments`

Retrieve all payments for a loan.

```bash
curl -X GET https://api.lendautomate.com/v1/loans/1/payments \
  -H "Authorization: Bearer YOUR_API_KEY_HERE"
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "date": "2026-03-15",
      "amount": 5125,
      "type": "interest",
      "status": "applied",
      "method": "ach"
    }
  ]
}
```

### Create Loan Modification

**POST** `/loans/{loanId}/modifications`

Request a loan modification.

```bash
curl -X POST https://api.lendautomate.com/v1/loans/1/modifications \
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "rate_reduction",
    "newRate": 9.0,
    "reason": "Market rate adjustment"
  }'
```

**Request Body:**
```json
{
  "type": "enum (required: rate_reduction, term_extension, payment_plan)",
  "newRate": "number (optional, for rate_reduction)",
  "newTerm": "number (optional, for term_extension)",
  "reason": "string (optional)"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "loanId": 1,
    "type": "rate_reduction",
    "status": "pending",
    "newRate": 9.0,
    "requestedAt": "2026-04-03T12:00:00Z"
  }
}
```

---

## Lead Management

### List Leads

**GET** `/leads`

Retrieve all leads.

```bash
curl -X GET "https://api.lendautomate.com/v1/leads?status=qualified&page=1&limit=20" \
  -H "Authorization: Bearer YOUR_API_KEY_HERE"
```

**Query Parameters:**
- `status` - Filter by status (new, qualified, contacted, proposal_sent, negotiating, converted, lost)
- `source` - Filter by source (website, referral, broker, direct)
- `score` - Filter by score (min-max, e.g., "700-850")

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "firstName": "Michael",
      "lastName": "Torres",
      "email": "m.torres@example.com",
      "phone": "(310) 555-0101",
      "status": "qualified",
      "score": 85,
      "source": "referral",
      "property": {
        "address": "1420 Sunset Blvd",
        "city": "Los Angeles",
        "state": "CA",
        "value": 900000
      },
      "loan": {
        "amount": 650000,
        "purpose": "purchase"
      },
      "createdAt": "2026-02-15T10:30:00Z"
    }
  ]
}
```

### Get Lead Details

**GET** `/leads/{leadId}`

Retrieve complete lead information.

```bash
curl -X GET https://api.lendautomate.com/v1/leads/1 \
  -H "Authorization: Bearer YOUR_API_KEY_HERE"
```

### Create Lead

**POST** `/leads`

Create a new lead.

```bash
curl -X POST https://api.lendautomate.com/v1/leads \
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Michael",
    "lastName": "Torres",
    "email": "m.torres@example.com",
    "phone": "(310) 555-0101",
    "propertyAddress": "1420 Sunset Blvd",
    "propertyCity": "Los Angeles",
    "propertyState": "CA",
    "propertyValue": "900000",
    "loanAmount": "650000",
    "loanPurpose": "purchase",
    "source": "referral"
  }'
```

### Convert Lead to Deal

**POST** `/leads/{leadId}/convert`

Convert a qualified lead to a deal.

```bash
curl -X POST https://api.lendautomate.com/v1/leads/1/convert \
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "productType": "bridge_loan",
    "assignedLO": 100
  }'
```

---

## Investor Relations

### List Funds

**GET** `/funds`

Retrieve all funds.

```bash
curl -X GET "https://api.lendautomate.com/v1/funds?status=active" \
  -H "Authorization: Bearer YOUR_API_KEY_HERE"
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "Vivek Ghai Fund I",
      "status": "active",
      "totalCapital": 10000000,
      "deployedCapital": 8500000,
      "investors": 25,
      "performance": {
        "netReturn": 12.5,
        "irr": 14.2
      }
    }
  ]
}
```

### List Capital Calls

**GET** `/capital-calls`

Retrieve all capital calls.

```bash
curl -X GET "https://api.lendautomate.com/v1/capital-calls?status=pending" \
  -H "Authorization: Bearer YOUR_API_KEY_HERE"
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "fundId": 1,
      "amount": 500000,
      "dueDate": "2026-04-30",
      "status": "pending",
      "responses": {
        "committed": 450000,
        "pending": 50000
      },
      "createdAt": "2026-04-01T10:00:00Z"
    }
  ]
}
```

### Create Capital Call

**POST** `/capital-calls`

Create a new capital call.

```bash
curl -X POST https://api.lendautomate.com/v1/capital-calls \
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "fundId": 1,
    "amount": 500000,
    "dueDate": "2026-04-30",
    "reason": "Deployment for new deal"
  }'
```

### Record Capital Call Response

**POST** `/capital-calls/{callId}/responses`

Record investor response to capital call.

```bash
curl -X POST https://api.lendautomate.com/v1/capital-calls/1/responses \
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "investorId": 10,
    "amount": 50000,
    "status": "committed"
  }'
```

---

## Collections

### List Collections Cases

**GET** `/collections`

Retrieve all collections cases.

```bash
curl -X GET "https://api.lendautomate.com/v1/collections?status=open" \
  -H "Authorization: Bearer YOUR_API_KEY_HERE"
```

**Query Parameters:**
- `status` - Filter by status (open, resolved, escalated)
- `daysDelinquent` - Filter by delinquency level

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "loanId": 1,
      "borrower": {
        "name": "James Thornton",
        "email": "j.thornton@example.com"
      },
      "loan": {
        "loanNumber": "LN-2026-001",
        "balance": 640000,
        "daysDelinquent": 45
      },
      "status": "open",
      "assignedAgent": "David Patel",
      "createdAt": "2026-03-20T10:00:00Z"
    }
  ]
}
```

### Get Collections Case Details

**GET** `/collections/{caseId}`

Retrieve complete case information.

```bash
curl -X GET https://api.lendautomate.com/v1/collections/1 \
  -H "Authorization: Bearer YOUR_API_KEY_HERE"
```

### Log Collection Activity

**POST** `/collections/{caseId}/activities`

Record collection activity (call, email, etc.).

```bash
curl -X POST https://api.lendautomate.com/v1/collections/1/activities \
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "call",
    "outcome": "promised_payment",
    "notes": "Borrower promised payment by April 15",
    "nextActionDate": "2026-04-15"
  }'
```

### Create Payment Plan

**POST** `/collections/{caseId}/payment-plans`

Create a payment plan for delinquent account.

```bash
curl -X POST https://api.lendautomate.com/v1/collections/1/payment-plans \
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "monthlyAmount": 10000,
    "startDate": "2026-04-15",
    "duration": 6,
    "reason": "Temporary hardship"
  }'
```

---

## Compliance & Reporting

### Generate HMDA Report

**POST** `/reports/hmda`

Generate HMDA LAR export.

```bash
curl -X POST https://api.lendautomate.com/v1/reports/hmda \
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "year": 2025,
    "format": "csv"
  }'
```

**Request Body:**
```json
{
  "year": "number (required)",
  "format": "enum (required: csv, json)"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "reportId": "hmda_2025_001",
    "year": 2025,
    "recordCount": 250,
    "downloadUrl": "https://storage.lendautomate.com/reports/hmda_2025_001.csv",
    "expiresAt": "2026-05-03T12:00:00Z"
  }
}
```

### Get Audit Logs

**GET** `/audit-logs`

Retrieve audit log entries.

```bash
curl -X GET "https://api.lendautomate.com/v1/audit-logs?action=deal_created&page=1&limit=50" \
  -H "Authorization: Bearer YOUR_API_KEY_HERE"
```

**Query Parameters:**
- `action` - Filter by action (deal_created, deal_updated, payment_recorded, etc.)
- `userId` - Filter by user
- `startDate` - Filter by date range start (ISO 8601)
- `endDate` - Filter by date range end (ISO 8601)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "action": "deal_created",
      "user": {
        "id": 100,
        "name": "Michael Torres",
        "email": "m.torres@example.com"
      },
      "resource": {
        "type": "deal",
        "id": 1,
        "name": "APP-001"
      },
      "changes": {
        "status": "application"
      },
      "timestamp": "2026-02-15T10:30:00Z"
    }
  ]
}
```

---

## Error Handling

### Error Response Format

All errors return JSON with appropriate HTTP status code:

```json
{
  "success": false,
  "error": {
    "code": "INVALID_REQUEST",
    "message": "Missing required field: loanAmount",
    "details": {
      "field": "loanAmount",
      "reason": "required"
    }
  }
}
```

### HTTP Status Codes

| Code | Meaning | Example |
|------|---------|---------|
| 200 | Success | Request completed successfully |
| 201 | Created | Resource created successfully |
| 400 | Bad Request | Invalid input or missing fields |
| 401 | Unauthorized | Invalid or missing API key |
| 403 | Forbidden | User lacks permission for resource |
| 404 | Not Found | Resource does not exist |
| 409 | Conflict | Resource already exists or invalid state |
| 422 | Unprocessable Entity | Validation error |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Server Error | Internal server error |

### Common Error Codes

| Code | Description | Solution |
|------|-------------|----------|
| `INVALID_API_KEY` | API key is invalid or revoked | Verify API key in Admin Settings |
| `UNAUTHORIZED` | User not authenticated | Include valid Authorization header |
| `FORBIDDEN` | User lacks permission | Request elevated permissions from admin |
| `NOT_FOUND` | Resource does not exist | Verify resource ID is correct |
| `VALIDATION_ERROR` | Input validation failed | Check request body matches schema |
| `DUPLICATE_RESOURCE` | Resource already exists | Use different identifier |
| `INVALID_STATE_TRANSITION` | Cannot transition to requested state | Check current state and allowed transitions |
| `RATE_LIMIT_EXCEEDED` | Too many requests | Wait before retrying |

### Error Example

```bash
curl -X GET https://api.lendautomate.com/v1/deals/999 \
  -H "Authorization: Bearer YOUR_API_KEY_HERE"
```

**Response (404):**
```json
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "Deal with ID 999 not found",
    "requestId": "req_abc123"
  }
}
```

---

## Webhooks

### Webhook Events

The platform can send webhooks for important events:

- `deal.created` - New deal created
- `deal.updated` - Deal updated
- `deal.status_changed` - Deal status changed
- `loan.created` - New loan created
- `payment.recorded` - Payment recorded
- `capital_call.created` - Capital call created
- `capital_call.response` - Investor responds to capital call
- `collection.case_created` - Collection case created
- `collection.activity_logged` - Collection activity logged

### Configuring Webhooks

1. Go to **Admin Settings** → **Integrations** → **Webhooks**
2. Click **"Add Webhook"**
3. Enter webhook URL
4. Select events to subscribe to
5. Save

### Webhook Payload

```json
{
  "event": "deal.created",
  "timestamp": "2026-04-03T12:00:00Z",
  "data": {
    "id": 1,
    "loanNumber": "APP-001",
    "borrower": {
      "firstName": "James",
      "lastName": "Thornton"
    }
  },
  "signature": "sha256=abc123..."
}
```

### Verifying Webhook Signature

All webhooks include a `signature` header. Verify it:

```javascript
const crypto = require('crypto');

function verifyWebhookSignature(payload, signature, secret) {
  const hash = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(payload))
    .digest('hex');
  return hash === signature;
}
```

---

## Code Examples

### Python Example

```python
import requests
import json

BASE_URL = "https://api.lendautomate.com/v1"
API_KEY = "YOUR_API_KEY_HERE"

headers = {
    "Authorization": f"Bearer {API_KEY}",
    "Content-Type": "application/json"
}

# Get all deals
response = requests.get(
    f"{BASE_URL}/deals",
    headers=headers,
    params={"page": 1, "limit": 20}
)

if response.status_code == 200:
    deals = response.json()["data"]
    for deal in deals:
        print(f"Deal: {deal['loanNumber']} - {deal['borrower']['firstName']} {deal['borrower']['lastName']}")
else:
    print(f"Error: {response.status_code}")
    print(response.json())

# Create a new deal
deal_data = {
    "borrowerFirstName": "John",
    "borrowerLastName": "Doe",
    "borrowerEmail": "john@example.com",
    "propertyAddress": "123 Main St",
    "propertyCity": "San Francisco",
    "propertyState": "CA",
    "propertyZip": "94105",
    "propertyType": "sfr",
    "propertyValue": "1000000",
    "productType": "bridge_loan",
    "loanAmount": "750000",
    "interestRate": "9.5",
    "termMonths": 12
}

response = requests.post(
    f"{BASE_URL}/deals",
    headers=headers,
    json=deal_data
)

if response.status_code == 201:
    new_deal = response.json()["data"]
    print(f"Created deal: {new_deal['loanNumber']}")
else:
    print(f"Error: {response.status_code}")
    print(response.json())
```

### JavaScript/Node.js Example

```javascript
const axios = require('axios');

const BASE_URL = 'https://api.lendautomate.com/v1';
const API_KEY = 'YOUR_API_KEY_HERE';

const client = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Authorization': `Bearer ${API_KEY}`,
    'Content-Type': 'application/json'
  }
});

// Get all deals
async function getDeals() {
  try {
    const response = await client.get('/deals', {
      params: { page: 1, limit: 20 }
    });
    
    const deals = response.data.data;
    deals.forEach(deal => {
      console.log(`Deal: ${deal.loanNumber} - ${deal.borrower.firstName} ${deal.borrower.lastName}`);
    });
  } catch (error) {
    console.error(`Error: ${error.response.status}`);
    console.error(error.response.data);
  }
}

// Create a new deal
async function createDeal() {
  try {
    const dealData = {
      borrowerFirstName: 'John',
      borrowerLastName: 'Doe',
      borrowerEmail: 'john@example.com',
      propertyAddress: '123 Main St',
      propertyCity: 'San Francisco',
      propertyState: 'CA',
      propertyZip: '94105',
      propertyType: 'sfr',
      propertyValue: '1000000',
      productType: 'bridge_loan',
      loanAmount: '750000',
      interestRate: '9.5',
      termMonths: 12
    };
    
    const response = await client.post('/deals', dealData);
    const newDeal = response.data.data;
    console.log(`Created deal: ${newDeal.loanNumber}`);
  } catch (error) {
    console.error(`Error: ${error.response.status}`);
    console.error(error.response.data);
  }
}

// Record a payment
async function recordPayment(loanId) {
  try {
    const paymentData = {
      amount: 5125,
      date: '2026-04-15',
      method: 'ach',
      reference: 'ACH-12345'
    };
    
    const response = await client.post(`/loans/${loanId}/payments`, paymentData);
    const payment = response.data.data;
    console.log(`Recorded payment: $${payment.amount} on ${payment.date}`);
  } catch (error) {
    console.error(`Error: ${error.response.status}`);
    console.error(error.response.data);
  }
}

// Run examples
getDeals();
createDeal();
recordPayment(1);
```

### cURL Examples

```bash
# Get all deals
curl -X GET "https://api.lendautomate.com/v1/deals?page=1&limit=20" \
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \
  -H "Content-Type: application/json"

# Create a new deal
curl -X POST https://api.lendautomate.com/v1/deals \
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "borrowerFirstName": "John",
    "borrowerLastName": "Doe",
    "borrowerEmail": "john@example.com",
    "propertyAddress": "123 Main St",
    "propertyCity": "San Francisco",
    "propertyState": "CA",
    "propertyZip": "94105",
    "propertyType": "sfr",
    "propertyValue": "1000000",
    "productType": "bridge_loan",
    "loanAmount": "750000",
    "interestRate": "9.5",
    "termMonths": 12
  }'

# Get loan details
curl -X GET https://api.lendautomate.com/v1/loans/1 \
  -H "Authorization: Bearer YOUR_API_KEY_HERE"

# Record a payment
curl -X POST https://api.lendautomate.com/v1/loans/1/payments \
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 5125,
    "date": "2026-04-15",
    "method": "ach",
    "reference": "ACH-12345"
  }'
```

---

## Rate Limiting

The API enforces rate limits to ensure fair usage:

- **Limit:** 1000 requests per hour per API key
- **Headers:** Response includes rate limit info
  - `X-RateLimit-Limit: 1000`
  - `X-RateLimit-Remaining: 950`
  - `X-RateLimit-Reset: 1712145600`

When rate limit is exceeded, the API returns `429 Too Many Requests`.

---

## Support & Documentation

### Getting Help

- **API Documentation:** https://docs.lendautomate.com/api
- **Support Email:** api-support@lendautomate.com
- **Slack Channel:** #api-integrations
- **GitHub:** https://github.com/lendautomate/api-examples

### SDKs & Libraries

- **Python:** `pip install lendautomate-sdk`
- **Node.js:** `npm install lendautomate-sdk`
- **Go:** `go get github.com/lendautomate/sdk-go`

---

## Changelog

### Version 1.0 (April 3, 2026)
- Initial API release
- Deal management endpoints
- Loan servicing endpoints
- Lead management endpoints
- Investor relations endpoints
- Collections endpoints
- Compliance & reporting endpoints
- Webhook support

---

**Last Updated:** April 3, 2026  
**API Version:** 1.0  
**Status:** Production Ready
