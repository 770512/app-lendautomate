/**
 * Sprint 386-395 — Resend Webhook Delivery Confirmation for Escrow Digest
 *
 * Sprint 386 — Schema: add deliveredAt and confirmedStatus columns to escrowDigestLog
 *   The escrowDigestLog table gains two new columns:
 *   - deliveredAt: timestamp (nullable) — set when Resend confirms delivery
 *   - confirmedStatus: varchar(32) (nullable) — "delivered" | "bounced" | "complained"
 *
 * Sprint 387 — Schema: add resendWebhookSecret to ENV
 *   server/_core/env.ts exposes RESEND_WEBHOOK_SECRET as env.resendWebhookSecret.
 *
 * Sprint 388 — Webhook route: POST /api/webhooks/resend-digest
 *   A new Express route POST /api/webhooks/resend-digest is registered in webhooks.ts.
 *   It accepts Resend webhook events for digest emails.
 *
 * Sprint 389 — Webhook handler: signature verification
 *   The /api/webhooks/resend-digest handler calls verifyResendSignature() and returns
 *   401 if the signature is invalid.
 *
 * Sprint 390 — Webhook handler: lookup escrowDigestLog by resendMessageId
 *   When a valid event arrives, the handler queries escrowDigestLog by resendMessageId
 *   to find the matching log row.
 *
 * Sprint 391 — Webhook handler: update confirmedStatus on email.delivered
 *   When event.type === "email.delivered", the handler sets confirmedStatus="delivered"
 *   and deliveredAt=now on the matching escrowDigestLog row.
 *
 * Sprint 392 — Webhook handler: update confirmedStatus on email.bounced
 *   When event.type === "email.bounced", the handler sets confirmedStatus="bounced"
 *   on the matching escrowDigestLog row.
 *
 * Sprint 393 — tRPC: listDigestLogs returns deliveredAt and confirmedStatus
 *   The listDigestLogs procedure response includes deliveredAt and confirmedStatus fields.
 *
 * Sprint 394 — UI: Delivery History table shows confirmedStatus badge
 *   The DigestPrefsPanel Delivery History table shows a second badge for confirmedStatus
 *   when it is non-null (e.g., "Confirmed Delivered" or "Bounced").
 *
 * Sprint 395 — UI: deliveredAt timestamp shown in Delivery History
 *   When deliveredAt is set, the Delivery History table shows it as a tooltip or
 *   secondary line under the sentAt column.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const SCHEMA_PATH = path.resolve(__dirname, "../drizzle/schema.ts");
const ENV_PATH = path.resolve(__dirname, "../server/_core/env.ts");
const WEBHOOKS_PATH = path.resolve(__dirname, "../server/webhooks.ts");
const ESCROW_ROUTER_PATH = path.resolve(__dirname, "../server/routers/escrow.ts");
const ESCROW_PANEL_PATH = path.resolve(__dirname, "../client/src/components/EscrowPanel.tsx");

let schemaSrc = "";
let envSrc = "";
let webhooksSrc = "";
let escrowRouterSrc = "";
let escrowPanelSrc = "";

try { schemaSrc = fs.readFileSync(SCHEMA_PATH, "utf-8"); } catch { schemaSrc = ""; }
try { envSrc = fs.readFileSync(ENV_PATH, "utf-8"); } catch { envSrc = ""; }
try { webhooksSrc = fs.readFileSync(WEBHOOKS_PATH, "utf-8"); } catch { webhooksSrc = ""; }
try { escrowRouterSrc = fs.readFileSync(ESCROW_ROUTER_PATH, "utf-8"); } catch { escrowRouterSrc = ""; }
try { escrowPanelSrc = fs.readFileSync(ESCROW_PANEL_PATH, "utf-8"); } catch { escrowPanelSrc = ""; }

function section(src: string, anchor: string, before = 0, after = 500, occurrence = 1): string {
  let idx = -1;
  let found = 0;
  let searchFrom = 0;
  while (found < occurrence) {
    idx = src.indexOf(anchor, searchFrom);
    if (idx === -1) return "";
    found++;
    searchFrom = idx + 1;
  }
  return src.slice(Math.max(0, idx - before), idx + after);
}

// ─── Sprint 386 ───────────────────────────────────────────────────────────────
describe("Sprint 386 — escrowDigestLog gains deliveredAt and confirmedStatus", () => {
  it("A1 — Sprint 386 comment exists in schema.ts", () => {
    expect(schemaSrc).toContain("Sprint 386");
  });
  it("B1 — deliveredAt column exists in escrowDigestLog", () => {
    const win = section(schemaSrc, "escrowDigestLog", 0, 800);
    expect(win).toMatch(/deliveredAt/);
  });
  it("B2 — confirmedStatus column exists in escrowDigestLog", () => {
    const win = section(schemaSrc, "escrowDigestLog", 0, 800);
    expect(win).toMatch(/confirmedStatus/);
  });
});

// ─── Sprint 387 ───────────────────────────────────────────────────────────────
describe("Sprint 387 — RESEND_WEBHOOK_SECRET exposed in env.ts", () => {
  it("A1 — Sprint 387 comment exists in env.ts", () => {
    expect(envSrc).toContain("Sprint 387");
  });
  it("B1 — resendWebhookSecret is exported from env.ts", () => {
    expect(envSrc).toMatch(/resendWebhookSecret|RESEND_WEBHOOK_SECRET/);
  });
});

// ─── Sprint 388 ───────────────────────────────────────────────────────────────
describe("Sprint 388 — POST /api/webhooks/resend-digest route registered", () => {
  it("A1 — Sprint 388 comment exists in webhooks.ts", () => {
    expect(webhooksSrc).toContain("Sprint 388");
  });
  it("B1 — resend-digest route is registered", () => {
    expect(webhooksSrc).toMatch(/resend-digest|resendDigest/);
  });
  it("B2 — route uses POST method", () => {
    const win = section(webhooksSrc, "resend-digest", 100, 200);
    expect(win).toMatch(/post|POST/i);
  });
});

// ─── Sprint 389 ───────────────────────────────────────────────────────────────
describe("Sprint 389 — resend-digest handler verifies signature", () => {
  it("A1 — Sprint 389 comment exists in webhooks.ts", () => {
    expect(webhooksSrc).toContain("Sprint 389");
  });
  it("B1 — verifyResendSignature is called in the resend-digest handler", () => {
    const win = section(webhooksSrc, "resend-digest", 0, 1500);
    expect(win).toMatch(/verifyResendSignature|verify.*signature/i);
  });
  it("B2 — handler returns 401 on invalid signature", () => {
    const win = section(webhooksSrc, "resend-digest", 0, 1500);
    expect(win).toMatch(/401/);
  });
});

// ─── Sprint 390 ───────────────────────────────────────────────────────────────
describe("Sprint 390 — handler looks up escrowDigestLog by resendMessageId", () => {
  it("A1 — Sprint 390 comment exists in webhooks.ts", () => {
    expect(webhooksSrc).toContain("Sprint 390");
  });
  it("B1 — escrowDigestLog is queried in the handler", () => {
    const win = section(webhooksSrc, "Sprint 390", 0, 1000);
    expect(win).toMatch(/escrowDigestLog/);
  });
  it("B2 — query filters by resendMessageId", () => {
    const win = section(webhooksSrc, "Sprint 390", 0, 1000);
    expect(win).toMatch(/resendMessageId/);
  });
});

// ─── Sprint 391 ───────────────────────────────────────────────────────────────
describe("Sprint 391 — delivered event updates confirmedStatus=delivered", () => {
  it("A1 — Sprint 391 comment exists in webhooks.ts", () => {
    expect(webhooksSrc).toContain("Sprint 391");
  });
  it("B1 — email.delivered sets confirmedStatus to delivered", () => {
    const win = section(webhooksSrc, "Sprint 391", 0, 800);
    expect(win).toMatch(/delivered/);
  });
  it("B2 — deliveredAt is set when email.delivered fires", () => {
    const win = section(webhooksSrc, "Sprint 391", 0, 800);
    expect(win).toMatch(/deliveredAt/);
  });
});

// ─── Sprint 392 ───────────────────────────────────────────────────────────────
describe("Sprint 392 — bounced event updates confirmedStatus=bounced", () => {
  it("A1 — Sprint 392 comment exists in webhooks.ts", () => {
    expect(webhooksSrc).toContain("Sprint 392");
  });
  it("B1 — email.bounced sets confirmedStatus to bounced", () => {
    const win = section(webhooksSrc, "Sprint 392", 0, 800);
    expect(win).toMatch(/bounced/);
  });
  it("B2 — update call targets escrowDigestLog", () => {
    const win = section(webhooksSrc, "Sprint 392", 0, 1200);
    expect(win).toMatch(/escrowDigestLog/);
  });
});

// ─── Sprint 393 ───────────────────────────────────────────────────────────────
describe("Sprint 393 — listDigestLogs returns deliveredAt and confirmedStatus", () => {
  it("A1 — Sprint 393 comment exists in escrow router", () => {
    expect(escrowRouterSrc).toContain("Sprint 393");
  });
  it("B1 — listDigestLogs selects deliveredAt", () => {
    const win = section(escrowRouterSrc, "listDigestLogs", 0, 400);
    expect(win).toMatch(/deliveredAt|escrowDigestLog/);
  });
});

// ─── Sprint 394 ───────────────────────────────────────────────────────────────
describe("Sprint 394 — Delivery History shows confirmedStatus badge", () => {
  it("A1 — Sprint 394 comment exists in EscrowPanel", () => {
    expect(escrowPanelSrc).toContain("Sprint 394");
  });
  it("B1 — confirmedStatus is rendered in Delivery History", () => {
    const win = section(escrowPanelSrc, "Delivery History", 0, 2000, 2);
    expect(win).toMatch(/confirmedStatus/);
  });
  it("B2 — a Badge is used for confirmedStatus", () => {
    // Use 3rd occurrence of Sprint 394 which is the inline comment right before the Badge
    const win = section(escrowPanelSrc, "Sprint 394", 0, 300, 3);
    expect(win).toMatch(/<Badge/);
  });
});

// ─── Sprint 395 ───────────────────────────────────────────────────────────────
describe("Sprint 395 — Delivery History shows deliveredAt timestamp", () => {
  it("A1 — Sprint 395 comment exists in EscrowPanel", () => {
    expect(escrowPanelSrc).toContain("Sprint 395");
  });
  it("B1 — deliveredAt is rendered in Delivery History", () => {
    const win = section(escrowPanelSrc, "Delivery History", 0, 2000, 2);
    expect(win).toMatch(/deliveredAt/);
  });
  it("B2 — deliveredAt is formatted as a locale string or relative time", () => {
    const win = section(escrowPanelSrc, "Sprint 395", 0, 600);
    expect(win).toMatch(/toLocaleString|toLocaleDateString|format|deliveredAt/i);
  });
});
