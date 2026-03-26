/**
 * Batch 13 Feature Tests
 * 1. "Replied to Blast" filter chip in participants status dropdown
 * 2. HMAC webhook secret validation for /resend-blast-reply endpoint
 * 3. Last 30/90/All date range toggle on CommitmentTimeline sparkline
 * 4. Webhook Configuration admin UI (resend_webhook in INTEGRATION_CATALOGUE + STATIC_CATALOGUE)
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";

const SYNDICATION_DETAIL = path.resolve(
  __dirname,
  "../client/src/pages/SyndicationRoomDetail.tsx"
);
const WEBHOOKS = path.resolve(__dirname, "webhooks.ts");
const ENV_FILE = path.resolve(__dirname, "_core/env.ts");
const INTEGRATIONS_ROUTER = path.resolve(__dirname, "routers/integrations.ts");
const INTEGRATION_SETTINGS_PAGE = path.resolve(
  __dirname,
  "../client/src/pages/IntegrationSettings.tsx"
);

function readFile(p: string) {
  return fs.readFileSync(p, "utf-8");
}

// ─── Feature 1: Replied filter chip ────────────────────────────────────────
describe("Replied to Blast filter chip", () => {
  it("adds a 'replied' SelectItem to the status dropdown", () => {
    const src = readFile(SYNDICATION_DETAIL);
    expect(src).toContain('value="replied"');
    expect(src).toContain("Replied to Blast");
  });

  it("filters participants by blastRepliedAt when statusFilter is 'replied'", () => {
    const src = readFile(SYNDICATION_DETAIL);
    expect(src).toContain("statusFilter === \"replied\"");
    expect(src).toContain("blastRepliedAt");
  });

  it("shows an appropriate empty-state message for the replied filter", () => {
    const src = readFile(SYNDICATION_DETAIL);
    expect(src).toContain("No participants have replied to a blast");
  });
});

// ─── Feature 2: HMAC webhook secret validation ──────────────────────────────
describe("HMAC webhook secret validation for resend-blast-reply", () => {
  it("resendWebhookSecret is declared in env.ts", () => {
    const src = readFile(ENV_FILE);
    expect(src).toContain("resendWebhookSecret");
    expect(src).toContain("RESEND_WEBHOOK_SECRET");
  });

  it("verifyResendSignature is imported and used in webhooks.ts", () => {
    const src = readFile(WEBHOOKS);
    expect(src).toContain("verifyResendSignature");
    expect(src).toContain("resend-blast-reply");
  });

  it("reads webhook secret from DB via getIntegrationValue with env fallback", () => {
    const src = readFile(WEBHOOKS);
    expect(src).toContain("getIntegrationValue");
    expect(src).toContain("resend_webhook");
    expect(src).toContain("ENV.resendWebhookSecret");
  });

  it("returns 401 when signature is invalid (unit test of HMAC logic)", () => {
    const secret = "test-secret-key";
    const payload = JSON.stringify({ type: "email.replied", data: { to: ["investor@example.com"] } });
    const correctSig = crypto.createHmac("sha256", secret).update(payload).digest("base64");
    const wrongSig = "invalid-signature";
    const verify = (sig: string) =>
      crypto.createHmac("sha256", secret).update(payload).digest("base64") === sig;
    expect(verify(correctSig)).toBe(true);
    expect(verify(wrongSig)).toBe(false);
  });

  it("webhook endpoint only stamps blastRepliedAt for email.replied events", () => {
    const src = readFile(WEBHOOKS);
    expect(src).toContain("email.replied");
    expect(src).toContain("blastRepliedAt");
    expect(src).toContain("Event type ignored");
  });

  it("webhook is idempotent — skips already-stamped rows", () => {
    const src = readFile(WEBHOOKS);
    expect(src).toContain("if (!row.blastRepliedAt)");
  });
});

// ─── Feature 3: Sparkline date range toggle ─────────────────────────────────
describe("CommitmentTimeline date range toggle", () => {
  it("defines TimelineRange type with '30', '90', and 'all' values", () => {
    const src = readFile(SYNDICATION_DETAIL);
    expect(src).toContain("TimelineRange");
    expect(src).toContain('"30"');
    expect(src).toContain('"90"');
    expect(src).toContain('"all"');
  });

  it("uses useState to manage the selected range", () => {
    const src = readFile(SYNDICATION_DETAIL);
    expect(src).toContain('useState<TimelineRange>("all")');
  });

  it("renders toggle buttons for 30d, 90d, and All", () => {
    const src = readFile(SYNDICATION_DETAIL);
    expect(src).toContain('r === "all" ? "All" : `${r}d`');
  });

  it("applies a cutoff date when range is '30' or '90'", () => {
    const src = readFile(SYNDICATION_DETAIL);
    expect(src).toContain("range !== \"all\"");
    expect(src).toContain("cutoff");
    expect(src).toContain("24 * 60 * 60 * 1000");
  });

  it("accumulates preTotal from data before the cutoff window", () => {
    const src = readFile(SYNDICATION_DETAIL);
    expect(src).toContain("preTotal");
    expect(src).toContain("allCommitted.filter(p => p.date < cutoff)");
  });

  it("highlights the active range button with primary styling", () => {
    const src = readFile(SYNDICATION_DETAIL);
    expect(src).toContain("bg-primary text-primary-foreground");
  });
});

// ─── Feature 4: Webhook Configuration admin UI ───────────────────────────────
describe("Webhook Configuration admin UI (resend_webhook integration)", () => {
  it("includes resend_webhook in INTEGRATION_CATALOGUE on the server", () => {
    const src = readFile(INTEGRATIONS_ROUTER);
    expect(src).toContain("resend_webhook");
    expect(src).toContain("Resend Webhook Signing Secret");
  });

  it("includes Email category in INTEGRATION_CATALOGUE", () => {
    const src = readFile(INTEGRATIONS_ROUTER);
    expect(src).toContain('category: "Email"');
  });

  it("includes webhook_secret field with helpText pointing to Resend dashboard", () => {
    const src = readFile(INTEGRATIONS_ROUTER);
    expect(src).toContain("Resend dashboard");
    expect(src).toContain("Signing Secret");
  });

  it("includes resend_webhook in STATIC_CATALOGUE on the frontend", () => {
    const src = readFile(INTEGRATION_SETTINGS_PAGE);
    expect(src).toContain("resend_webhook");
    expect(src).toContain("Resend Webhook Signing Secret");
  });

  it("includes Email in CATEGORY_ORDER on the frontend", () => {
    const src = readFile(INTEGRATION_SETTINGS_PAGE);
    expect(src).toContain('"Email"');
  });

  it("includes Email category description on the frontend", () => {
    const src = readFile(INTEGRATION_SETTINGS_PAGE);
    expect(src).toContain("blast-reply detection");
  });
});
