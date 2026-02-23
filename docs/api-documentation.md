# LendAutomate — API Documentation

**Version:** 2.0 | **Last Updated:** February 2026 | **Protocol:** tRPC v11 over HTTP

---

## Overview

LendAutomate exposes its backend functionality through a **tRPC** API. All procedures are available under the `/api/trpc` endpoint. The API uses **JSON** for request and response bodies, with **Superjson** serialization for rich types (Date objects are preserved end-to-end).

### Base URL

```
https://<your-domain>/api/trpc
```

### Authentication

Most procedures require authentication via a session cookie set by the Manus OAuth flow. The cookie is set automatically after a successful login at `/api/oauth/callback`.

- **Public procedures** — No authentication required
- **Protected procedures** — Require a valid session cookie (`ctx.user` is populated)
- **Admin procedures** — Require `ctx.user.role === "admin"`

### Calling Procedures

**Query (GET equivalent):**
```
GET /api/trpc/<namespace>.<procedure>?input=<JSON-encoded-input>
```

**Mutation (POST equivalent):**
```
POST /api/trpc/<namespace>.<procedure>
Content-Type: application/json

{ "json": <input-object> }
```

In the React frontend, procedures are called via the tRPC client:
```ts
// Query
const { data } = trpc.broker.listBrokers.useQuery({ page: 1, limit: 20 });

// Mutation
const mutation = trpc.broker.createBroker.useMutation();
await mutation.mutateAsync({ firstName: "Amanda", lastName: "Rivera", ... });
```

---

## Namespaces

| Namespace | Description |
|---|---|
| `auth` | Authentication — login, logout, current user |
| `users` | User management — invite, update, roles |
| `dashboard` | Dashboard KPIs and activity feed |
| `leads` | Lead intake and management |
| `deals` | Deal origination pipeline |
| `servicing` | Loan servicing — payments, delinquency, payoffs |
| `funds` | Fund management — capital calls, distributions |
| `borrower` | Borrower profiles |
| `broker` | Broker and brokerage management, commissions |
| `brokerPortal` | Broker portal — submissions, commissions, leaderboard |
| `reports` | Pipeline, portfolio, fund, and broker reports |
| `esign` | eSign envelope management |
| `creditBureau` | Credit bureau pull requests |
| `taxForms` | Investor tax form generation |
| `audit` | Audit log |
| `tenants` | Tenant configuration |
| `loanProducts` | Custom loan product management |
| `productTemplates` | Document and condition templates |
| `productEligibility` | Per-product eligibility rules |
| `feeConfig` | Fee configuration |
| `automation` | Workflow automation rules |
| `collections` | Collections management |
| `creditDecisioning` | Automated credit decisions |
| `ach` | ACH payment processing |
| `kyc` | KYC document management |
| `plaid` | Plaid bank account verification |
| `syndication` | Loan syndication |
| `superAdmin` | Super-admin tenant management |
| `system` | System notifications |

---

## Auth Namespace

### `auth.me` — Get Current User
**Type:** Query | **Auth:** Public

Returns the currently authenticated user, or `null` if not logged in.

**Response:**
```ts
{
  id: number;
  name: string;
  email: string;
  role: "admin" | "user";
  tenantId: number;
  tenantName: string;
} | null
```

### `auth.logout` — Log Out
**Type:** Mutation | **Auth:** Protected

Clears the session cookie and logs the user out.

**Response:** `{ success: true }`

---

## Dashboard Namespace

### `dashboard.getStats` — Portfolio Statistics
**Type:** Query | **Auth:** Protected

Returns aggregate statistics for the KPI cards.

**Response:**
```ts
{
  deals: {
    pipelineCount: number;
    fundedCount: number;
    stageCounts: { stage: string; count: number }[];
  };
  loans: {
    active: number;
    delinquent: number;
    total: number;
    totalPortfolio: number;
  };
  funds: {
    active: number;
    total: number;
    totalAUM: number;
    totalInvestors: number;
    totalCommitted: number;
  };
}
```

### `dashboard.getPendingSubmissions` — Pending Broker Submissions Count
**Type:** Query | **Auth:** Protected

Returns the count of broker portal submissions in `submitted` or `under_review` status.

**Response:** `{ count: number }`

### `dashboard.getRecentActivity` — Activity Feed
**Type:** Query | **Auth:** Protected

**Input:** `{ limit?: number }` (default: 12)

**Response:**
```ts
{
  type: "payment" | "deal_stage" | "capital_call" | "loan_activated";
  entityId: number;
  description: string;
  createdAt: Date;
}[]
```

### `dashboard.getLOWorkload` — Loan Officer Workload
**Type:** Query | **Auth:** Protected

Returns deal counts per loan officer for workload balancing.

### `dashboard.getPendingSignatures` — Pending eSign Count
**Type:** Query | **Auth:** Protected

Returns the count of eSign envelopes awaiting signatures.

---

## Leads Namespace

### `leads.list` — List Leads
**Type:** Query | **Auth:** Protected

**Input:**
```ts
{
  page?: number;       // default: 1
  limit?: number;      // default: 20
  search?: string;
  status?: "new" | "contacted" | "qualified" | "converted" | "disqualified";
  source?: string;
}
```

**Response:** `{ items: Lead[]; total: number; page: number; limit: number }`

### `leads.get` — Get Lead by ID
**Type:** Query | **Auth:** Protected | **Input:** `{ id: number }`

### `leads.create` — Create Lead
**Type:** Mutation | **Auth:** Protected

**Input:**
```ts
{
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  requestedAmount?: number;
  productType?: string;
  source?: string;
  notes?: string;
}
```

### `leads.update` — Update Lead
**Type:** Mutation | **Auth:** Protected | **Input:** `{ id: number; [fields] }`

### `leads.updateStatus` — Update Lead Status
**Type:** Mutation | **Auth:** Protected | **Input:** `{ id: number; status: string }`

### `leads.convertToDeal` — Convert Lead to Deal
**Type:** Mutation | **Auth:** Protected | **Input:** `{ id: number }`

**Response:** `{ dealId: number }`

---

## Deals Namespace

### `deals.list` — List Deals
**Type:** Query | **Auth:** Protected

**Input:**
```ts
{
  page?: number;
  limit?: number;
  search?: string;
  stage?: string;
  productType?: string;
  assignedUserId?: number;
}
```

### `deals.get` — Get Deal by ID
**Type:** Query | **Auth:** Protected | **Input:** `{ id: number }`

### `deals.create` — Create Deal
**Type:** Mutation | **Auth:** Protected

**Input:**
```ts
{
  borrowerFirstName: string;
  borrowerLastName: string;
  borrowerEmail?: string;
  borrowerPhone?: string;
  propertyAddress?: string;
  propertyCity?: string;
  propertyState?: string;
  propertyZip?: string;
  propertyType?: string;
  productType: string;
  loanPurpose?: string;
  loanAmount: number;
  interestRate?: number;
  termMonths?: number;
  ltv?: number;
  arv?: number;
  creditScore?: number;
  assignedUserId?: number;
  brokerId?: number;           // Assign broker at origination
  seedDefaults?: boolean;      // Auto-seed documents and conditions (default: true)
}
```

**Response:** `{ id: number; loanNumber: string }`

### `deals.update` — Update Deal
**Type:** Mutation | **Auth:** Protected | **Input:** `{ id: number; [fields] }`

### `deals.updateStage` — Advance Deal Stage
**Type:** Mutation | **Auth:** Protected | **Input:** `{ id: number; stage: string }`

When stage is set to `funded`, a Loan record is automatically created.

### `deals.delete` — Delete Deal
**Type:** Mutation | **Auth:** Admin | **Input:** `{ id: number }`

---

## Servicing Namespace

### `servicing.listLoans` — List Loans
**Type:** Query | **Auth:** Protected

**Input:** `{ page?, limit?, search?, status?, productType?, assignedUserId? }`

### `servicing.getLoan` — Get Loan by ID
**Type:** Query | **Auth:** Protected | **Input:** `{ id: number }`

### `servicing.recordPayment` — Record a Payment
**Type:** Mutation | **Auth:** Protected

**Input:**
```ts
{
  loanId: number;
  amount: number;
  paymentDate: Date;
  paymentType: "regular" | "partial" | "interest_only" | "payoff";
  notes?: string;
}
```

### `servicing.getMaturityAlerts` — Loans Maturing Soon
**Type:** Query | **Auth:** Protected | **Input:** `{ daysAhead: number }`

### `servicing.portfolioBreakdown` — Portfolio by Status
**Type:** Query | **Auth:** Protected

Returns loan counts and dollar amounts grouped by status for the portfolio donut chart.

---

## Broker Namespace

### `broker.listBrokers` — List Brokers
**Type:** Query | **Auth:** Protected

**Input:** `{ page?, limit?, search?, status?, brokerageId? }`

**Response:** `{ items: Broker[]; total: number }`

### `broker.getBroker` — Get Broker by ID
**Type:** Query | **Auth:** Protected | **Input:** `{ id: number }`

### `broker.createBroker` — Create Broker
**Type:** Mutation | **Auth:** Protected

**Input:**
```ts
{
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  nmlsId?: string;
  stateProvince?: string;
  brokerageId?: number;
  defaultFeeType?: "FLAT" | "PERCENT" | "POINTS";
  defaultFeeValue?: number;
  notes?: string;
}
```

### `broker.updateBroker` — Update Broker
**Type:** Mutation | **Auth:** Protected | **Input:** `{ id: number; [fields] }`

### `broker.deleteBroker` — Delete Broker
**Type:** Mutation | **Auth:** Admin | **Input:** `{ id: number }`

### `broker.assignBrokerToDeal` — Assign Broker to Deal
**Type:** Mutation | **Auth:** Protected

**Input:**
```ts
{
  dealId: number;
  brokerId: number;
  feeType: "FLAT" | "PERCENT" | "POINTS";
  feeValue: number;
  notes?: string;
}
```

### `broker.getDealBrokerAssignment` — Get Broker Assignment for a Deal
**Type:** Query | **Auth:** Protected | **Input:** `{ dealId: number }`

### `broker.removeBrokerFromDeal` — Remove Broker from Deal
**Type:** Mutation | **Auth:** Protected | **Input:** `{ dealId: number }`

### `broker.listCommissions` — List All Commissions
**Type:** Query | **Auth:** Protected

**Input:** `{ page?, limit?, brokerId?, status?, dateFrom?, dateTo? }`

### `broker.getBrokerCommissions` — Get Commissions for a Broker
**Type:** Query | **Auth:** Protected | **Input:** `{ brokerId: number; page?, limit? }`

### `broker.getMonthlyCommissions` — Monthly Commission Chart Data
**Type:** Query | **Auth:** Protected | **Input:** `{ brokerId: number }`

Returns 12 months of paid vs pending commission totals for the bar chart.

**Response:** `{ month: string; paid: number; pending: number }[]`

### `broker.markCommissionPaid` — Mark Commission as Paid
**Type:** Mutation | **Auth:** Protected | **Input:** `{ id: number; paidAt?: Date }`

### `broker.reverseCommission` — Reverse a Commission
**Type:** Mutation | **Auth:** Protected | **Input:** `{ id: number; reason: string }`

### `broker.getCommissionStats` — Commission Summary Statistics
**Type:** Query | **Auth:** Protected | **Input:** `{ brokerId: number }`

**Response:** `{ totalPaid: number; totalPending: number; totalReversed: number; count: number }`

### `broker.getTopBrokers` — Top Brokers by Volume
**Type:** Query | **Auth:** Protected | **Input:** `{ limit?: number; period?: "ytd" | "mtd" | "all" }`

### `broker.listBrokerages` — List Brokerages
**Type:** Query | **Auth:** Protected

### `broker.createBrokerage` — Create Brokerage
**Type:** Mutation | **Auth:** Protected | **Input:** `{ name: string; email?, phone?, address?, notes? }`

---

## Broker Portal Namespace

The broker portal procedures use a separate session mechanism (broker portal tokens, not user sessions). Portal-facing procedures validate the `brokerToken` passed in the request context.

### `brokerPortal.requestLogin` — Request Magic Link
**Type:** Mutation | **Auth:** Public

Sends a magic link to the broker's registered email address.

**Input:** `{ email: string }`

**Response:** `{ sent: boolean }`

### `brokerPortal.validateToken` — Validate Magic Link Token
**Type:** Mutation | **Auth:** Public

Validates a magic link token and creates a broker portal session.

**Input:** `{ token: string }`

**Response:** `{ sessionToken: string; brokerId: number; brokerName: string }`

### `brokerPortal.logout` — Broker Portal Logout
**Type:** Mutation | **Auth:** Public (broker session)

**Input:** `{ sessionToken: string }`

### `brokerPortal.getDashboard` — Broker Dashboard Data
**Type:** Query | **Auth:** Broker session

**Input:** `{ sessionToken: string }`

**Response:**
```ts
{
  broker: { id, firstName, lastName, email };
  stats: { totalSubmissions, approvedDeals, pendingCommissions, totalCommissionsPaid };
  recentSubmissions: Submission[];
}
```

### `brokerPortal.listSubmissions` — List Broker's Submissions
**Type:** Query | **Auth:** Broker session

**Input:** `{ sessionToken: string; page?, limit?, status? }`

**Response:** `{ items: Submission[]; total: number }`

### `brokerPortal.createSubmission` — Submit a Deal
**Type:** Mutation | **Auth:** Broker session

**Input:**
```ts
{
  sessionToken: string;
  borrowerFirstName: string;
  borrowerLastName: string;
  borrowerEmail?: string;
  borrowerPhone?: string;
  creditScore?: number;
  propertyAddress?: string;
  propertyCity?: string;
  propertyState?: string;
  propertyZip?: string;
  propertyType?: string;
  loanAmount?: number;
  loanPurpose?: string;
  productType?: string;
  ltv?: number;
  arv?: number;
  brokerNotes?: string;
}
```

### `brokerPortal.saveDraft` — Save Submission Draft
**Type:** Mutation | **Auth:** Broker session | **Input:** Same as `createSubmission` + `{ id?: number }` for updates

### `brokerPortal.listCommissions` — Broker Commission History
**Type:** Query | **Auth:** Broker session

**Input:** `{ sessionToken: string; dateFrom?: Date; dateTo?: Date }`

**Response:** `{ items: Commission[]; totalPaid: number; totalPending: number }`

### `brokerPortal.getCommissionStatementData` — Commission Statement Data
**Type:** Query | **Auth:** Broker session

**Input:** `{ sessionToken: string; dateFrom?: Date; dateTo?: Date }`

Used by the commission statement download endpoint to generate the HTML document.

### `brokerPortal.getLeaderboard` — Broker Leaderboard
**Type:** Query | **Auth:** Broker session

**Input:** `{ sessionToken: string; period?: "ytd" | "mtd" | "all" }`

**Response:** `{ rank: number; brokerId: number; brokerName: string; totalVolume: number; dealCount: number }[]`

### `brokerPortal.listAllSubmissions` — All Submissions (Admin)
**Type:** Query | **Auth:** Protected (internal users only)

**Input:** `{ page?, limit?, brokerId?, status? }`

Returns all broker portal submissions across all brokers for admin review.

### `brokerPortal.getSubmissionDetail` — Get Submission Detail (Admin)
**Type:** Query | **Auth:** Protected | **Input:** `{ id: number }`

### `brokerPortal.updateSubmissionStatus` — Update Submission Status (Admin)
**Type:** Mutation | **Auth:** Protected

Updates a submission's status and sends an email notification to the broker. When status is set to `converted`, a new Deal record is automatically created from the submission data.

**Input:**
```ts
{
  id: number;
  status: "submitted" | "under_review" | "approved" | "declined" | "converted";
  lenderNotes?: string;
}
```

**Response:** `{ success: boolean; dealId?: number }` — `dealId` is returned when a deal is auto-created on conversion.

---

## Commission Statement REST Endpoint

In addition to the tRPC API, a dedicated REST endpoint generates the commission statement HTML document for download.

### `GET /api/commission-statement`

**Auth:** Broker session token (query parameter)

**Query Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `token` | string | Broker portal session token |
| `from` | string | Start date in `YYYY-MM-DD` format (optional) |
| `to` | string | End date in `YYYY-MM-DD` format (optional) |

**Response:** `text/html` — A self-contained, print-ready HTML document with a "Print / Save as PDF" button.

**Example:**
```
GET /api/commission-statement?token=bp_abc123&from=2025-01-01&to=2025-12-31
```

---

## Funds Namespace

### `funds.list` — List Funds
**Type:** Query | **Auth:** Protected

### `funds.get` — Get Fund by ID
**Type:** Query | **Auth:** Protected | **Input:** `{ id: number }`

### `funds.create` — Create Fund
**Type:** Mutation | **Auth:** Protected

**Input:** `{ name, strategy, targetSize, managementFee, performanceFee, openDate, closeDate, ... }`

### `funds.issueCapitalCall` — Issue Capital Call
**Type:** Mutation | **Auth:** Protected | **Input:** `{ fundId, amount, dueDate, purpose }`

### `funds.recordDistribution` — Record Distribution
**Type:** Mutation | **Auth:** Protected | **Input:** `{ fundId, amount, distributionDate, type }`

### `funds.getUpcomingCapitalCalls` — Upcoming Capital Calls
**Type:** Query | **Auth:** Protected | **Input:** `{ daysAhead: number }`

---

## Reports Namespace

### `reports.getPipelineReport` — Pipeline Report
**Type:** Query | **Auth:** Protected | **Input:** `{ dateFrom?, dateTo?, stage?, productType? }`

### `reports.getPortfolioReport` — Portfolio Report
**Type:** Query | **Auth:** Protected

### `reports.getFundReport` — Fund Performance Report
**Type:** Query | **Auth:** Protected | **Input:** `{ fundId?: number; dateFrom?, dateTo? }`

### `reports.getBrokerReport` — Broker Performance Report
**Type:** Query | **Auth:** Protected | **Input:** `{ dateFrom?, dateTo? }`

Returns broker volume, commissions paid, and submission conversion rates.

---

## Error Handling

All tRPC errors follow the standard tRPC error format:

```json
{
  "error": {
    "message": "Human-readable error message",
    "code": "TRPC_ERROR_CODE",
    "data": {
      "code": "UNAUTHORIZED",
      "httpStatus": 401,
      "path": "broker.createBroker"
    }
  }
}
```

### Common Error Codes

| Code | HTTP Status | Description |
|---|---|---|
| `UNAUTHORIZED` | 401 | Not authenticated |
| `FORBIDDEN` | 403 | Authenticated but insufficient permissions |
| `NOT_FOUND` | 404 | Resource does not exist |
| `BAD_REQUEST` | 400 | Invalid input (Zod validation failed) |
| `CONFLICT` | 409 | Duplicate resource (e.g., duplicate email) |
| `INTERNAL_SERVER_ERROR` | 500 | Unexpected server error |

---

## Data Types

### Deal Stage Enum
`application` | `processing` | `underwriting` | `approved` | `conditional_approval` | `clear_to_close` | `closing` | `funded` | `withdrawn` | `declined`

### Broker Submission Status Enum
`draft` | `submitted` | `under_review` | `approved` | `declined` | `converted`

### Commission Type Enum
`FLAT` | `PERCENT` | `POINTS`

### Commission Status Enum
`PENDING` | `PAID` | `REVERSED`

### User Role Enum
`admin` | `user`

### Broker Status Enum
`active` | `inactive` | `suspended`

---

## Rate Limiting

The API does not currently enforce rate limits for authenticated internal users. The broker portal magic link endpoint (`brokerPortal.requestLogin`) is rate-limited to **5 requests per email address per hour** to prevent abuse.

---

## Changelog

### Version 2.0 (February 2026)
- Added `brokerPortal.updateSubmissionStatus` — auto-creates Deal on `converted` status
- Added `dashboard.getPendingSubmissions` — pending submissions count for KPI card
- Added `broker.getMonthlyCommissions` — 12-month chart data for Commission Ledger
- Added `GET /api/commission-statement` — print-ready HTML statement download
- Added `brokerPortal.getSubmissionDetail` — admin submission detail view
- Fixed empty Select.Item value in broker creation dialog

### Version 1.0 (January 2026)
- Initial release with full origination, servicing, fund management, and broker portal

---

*LendAutomate API Documentation — Version 2.0 — February 2026*
