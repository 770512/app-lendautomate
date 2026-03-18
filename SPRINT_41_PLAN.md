# Sprint 41 — Audit Log Verification & Webhook Event Log UI
**Sprint Number:** 41  
**Priority:** P1  
**Estimated Effort:** Medium (3–4 days)  
**Dependencies:** None  
**Generated:** March 18, 2026

---

## Executive Summary

The original Sprint Plan listed Sprint 41 as containing seven tasks. A live codebase cross-reference performed immediately before this document was written reveals that **six of the seven tasks are already fully implemented**. The only genuine gap is a missing test suite for the webhook event log panel — all backend procedures, frontend UI, and the 90-day purge cron are production-ready. This sprint therefore has a narrow, well-defined scope: confirm the existing implementation is correct by running all relevant tests, write the missing webhook event log test suite, and close the sprint.

---

## Pre-Sprint Codebase Audit

The table below documents the confirmed state of each originally planned task, based on direct file inspection.

| Task | Planned File | Confirmed State |
|---|---|---|
| Run `audit-log-db-query.test.ts` and confirm 10/10 pass | `server/audit-log-db-query.test.ts` | **Already passing** — 10/10 green as of last run |
| Confirm `getAuditLogsForDateRange`, `countAuditLogs`, `exportAuditLogsToCSV` return real rows | `server/modules/notifications/audit/auditLog.db.ts` | **Already implemented** — all three functions use real Drizzle queries with `from(auditLog)`, `gte`/`lte` date filters, and `count()` |
| Add webhook event log panel to Integrations settings | `client/src/pages/IntegrationSettings.tsx` | **Already implemented** — `listWebhookEvents` query wired at line 246; table renders rows with provider badge, event type, status, timestamp, and retry button |
| Add `getWebhookEvents` tRPC procedure (paginated, per-provider filter) | `server/routers/integrations.ts` | **Already implemented** — `listWebhookEvents` at line 849 accepts `provider`, `eventType`, `limit`, `offset`; returns `{ rows, total }` |
| Add webhook event detail drawer (payload JSON, headers, response code) | `client/src/pages/IntegrationSettings.tsx` | **Already implemented** — `selectedEvent` state drives a drawer at line 641; renders `JSON.stringify(payload, null, 2)` with a clipboard copy button |
| Add 90-day prune cron for `webhook_events` table | `server/webhook-events-purge-cron.ts` | **Already implemented** — `purgeOldWebhookEvents(90)` runs daily at 03:30 AM; wired into `server/_core/index.ts` line 17 |
| Write tests for webhook event storage, retrieval, and prune logic | `server/webhook-events.test.ts` | **Missing** — no test file exists for this module |

---

## Sprint Scope

Given the audit above, Sprint 41 has a single deliverable: **write and pass the webhook event log test suite**. The tests must cover five behaviours: event storage (via `webhooks.ts`), paginated retrieval (via `listWebhookEvents`), per-provider filtering, retry mutation, and the 90-day purge logic.

---

## Task Breakdown

### Task 41-A — Run Full Audit Log Test Suite (Verification)

**Effort:** 30 minutes  
**Owner:** Backend  
**File:** `server/audit-log-db-query.test.ts`

Run `pnpm vitest run server/audit-log-db-query.test.ts` and confirm all 10 tests pass. This is a gate check, not new development. If any test fails, the root cause must be identified and fixed before proceeding to Task 41-B.

**Acceptance criteria:** `Test Files 1 passed (1) | Tests 10 passed (10)` in the vitest output.

---

### Task 41-B — Write Webhook Event Log Test Suite

**Effort:** 2–3 days  
**Owner:** Backend  
**File:** `server/webhook-events.test.ts` (new file)

This is the only new code in Sprint 41. The test suite must be written TDD-style: write the test first, confirm it fails against the current implementation if a gap exists, then fix the implementation. In practice, since the implementation is already in place, all tests should pass on first run — any failure indicates a real bug in the existing code.

The suite is divided into five `describe` blocks as follows.

#### Block 1 — `webhooks.ts` event storage

These tests verify that the `POST /api/webhooks/dropbox-sign` handler correctly inserts a row into `webhook_events` for both valid and invalid (HMAC-rejected) requests.

| Test case | Assertion |
|---|---|
| Valid HMAC request stores event with `signatureStatus = "verified"` | `db.select().from(webhookEvents).where(eq(...signatureStatus, "verified"))` returns 1 row |
| Invalid HMAC request stores event with `signatureStatus = "invalid"` | Row inserted with `signatureStatus = "invalid"` |
| Missing `X-Dropbox-Signature` header stores event with `signatureStatus = "missing"` | Row inserted with `signatureStatus = "missing"` |
| Stored row has correct `tenantId`, `provider = "dropbox_sign"`, and non-null `payload` | Field-level assertions on the inserted row |

#### Block 2 — `listWebhookEvents` procedure

These tests verify the tRPC procedure returns paginated results correctly.

| Test case | Assertion |
|---|---|
| Returns `{ rows: [], total: 0 }` when no events exist for tenant | Empty result shape |
| Returns all events for the tenant when no filters applied | `rows.length === N`, `total === N` |
| `provider` filter returns only matching rows | All returned rows have `provider === input.provider` |
| `eventType` filter returns only matching rows | All returned rows have `eventType === input.eventType` |
| `limit` and `offset` pagination works correctly | Page 2 returns the correct slice of rows |
| Events from a different tenant are not returned | Tenant isolation enforced |

#### Block 3 — `retryWebhookEvent` mutation

| Test case | Assertion |
|---|---|
| Retry increments `retryCount` by 1 | `retryCount` goes from 0 → 1 |
| Retry on event with `retryCount >= 5` throws `BAD_REQUEST` | `TRPCError` with code `BAD_REQUEST` |
| Retry on event belonging to a different tenant throws `NOT_FOUND` | `TRPCError` with code `NOT_FOUND` |
| Retry on `credit_score_alert` event inserts a new `creditReports` row | `db.select().from(creditReports)` returns 1 new row |

#### Block 4 — `purgeOldWebhookEvents` function

| Test case | Assertion |
|---|---|
| Rows older than 90 days are deleted | After purge, old rows are gone |
| Rows newer than 90 days are retained | After purge, recent rows remain |
| Returns `{ purged: N, cutoff: ISO string }` | Shape assertion |
| `purged = 0` when no old rows exist | No rows deleted, no error thrown |
| DB unavailable returns `{ purged: 0, cutoff: "" }` without throwing | Graceful degradation |

#### Block 5 — Integration: end-to-end event lifecycle

| Test case | Assertion |
|---|---|
| Webhook received → stored → listed → retried → purged after 91 days | Full lifecycle in a single test using in-memory mocks |

**Total test count:** 18 tests across 5 describe blocks.

**Implementation notes:**
- Use `vi.mock("../db")` to inject a Drizzle mock rather than hitting the real database.
- The `purgeOldWebhookEvents` tests should use `vi.setSystemTime()` to simulate the 90-day boundary.
- The `retryWebhookEvent` tests should use `createCallerFactory` from tRPC to call the procedure directly without an HTTP layer.
- All mock DB helpers must follow the `makeDb()` pattern established in `native-esign-reminder-cron.test.ts` — return a chainable object where `from()` is the terminal step for full-table queries and `where()` handles filtered queries.

---

### Task 41-C — Wire `startWebhookEventsPurgeCron` into `index.ts` (Verification)

**Effort:** 15 minutes  
**Owner:** Backend  
**File:** `server/_core/index.ts`

Confirm that `startWebhookEventsPurgeCron()` is imported and called in `server/_core/index.ts`. The grep output confirms it is already present at line 17. No code change is needed — this is a documentation checkpoint only.

**Acceptance criteria:** `grep -n "startWebhookEventsPurgeCron" server/_core/index.ts` returns at least one line.

---

### Task 41-D — Update `todo.md`

**Effort:** 5 minutes  
**Owner:** Any  
**File:** `todo.md`

Mark all Sprint 41 items as `[x]` in `todo.md` once the test suite passes.

---

## Sequencing

The tasks must be executed in the following order to avoid wasted effort.

```
41-A (run existing tests, gate check)
  └── 41-B (write new webhook event test suite)
        └── 41-C (verify purge cron wiring)
              └── 41-D (update todo.md)
                    └── Checkpoint save
```

Tasks 41-A and 41-C can be run in parallel since they are both read-only verification steps. Task 41-B is the only task that produces new code and must be completed before the sprint can be closed.

---

## Acceptance Criteria (Sprint-Level)

The sprint is complete when all of the following are true:

1. `pnpm vitest run server/audit-log-db-query.test.ts` reports **10/10 passing**.
2. `pnpm vitest run server/webhook-events.test.ts` reports **18/18 passing**.
3. `grep -n "startWebhookEventsPurgeCron" server/_core/index.ts` returns a result.
4. All Sprint 41 items in `todo.md` are marked `[x]`.
5. A checkpoint has been saved.

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Drizzle mock architecture for `retryWebhookEvent` is complex due to multi-table inserts | Medium | Low | Reuse the `makeDb()` pattern from `native-esign-reminder-cron.test.ts`; mock `creditReports.insert` separately |
| `vi.setSystemTime()` interacts poorly with `node-cron` scheduler in the purge tests | Low | Low | Call `purgeOldWebhookEvents()` directly (not via the cron scheduler) in tests |
| `audit-log-db-query.test.ts` fails due to a missing `countAuditLogs` export | Low | Medium | `countAuditLogs` is confirmed exported at line 665 of `auditLog.db.ts`; failure would indicate a regression introduced after the last passing run |

---

## Definition of Done

A sprint item is considered done when: (a) the test covering it passes in CI, (b) the relevant `todo.md` checkbox is marked `[x]`, and (c) the code has been included in a saved checkpoint. No item is done until all three conditions are met.

---

## Files Touched in This Sprint

| File | Change Type | Notes |
|---|---|---|
| `server/webhook-events.test.ts` | **New** | 18 tests across 5 describe blocks |
| `todo.md` | **Edit** | Mark Sprint 41 items complete |

All other files (`auditLog.db.ts`, `webhooks.ts`, `integrations.ts`, `IntegrationSettings.tsx`, `webhook-events-purge-cron.ts`, `_core/index.ts`) are **read-only** in this sprint — they are already correct and require no changes.
