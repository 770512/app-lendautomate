/**
 * ux-round5m.test.ts
 *
 * Round 5M — Delivery Status, Export Retry, SLA Deep Link
 *
 * UX-54: deliveryStatus column on audit_log_export_runs, updated via Resend webhook
 * UX-55: Retry button for failed/cancelled export runs (getExportRunById tRPC procedure)
 * UX-56: Deep link to access request detail page in requester SLA breach email
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

// ─────────────────────────────────────────────────────────────────────────────
// UX-54: deliveryStatus column on audit_log_export_runs
// ─────────────────────────────────────────────────────────────────────────────

describe("UX-54: deliveryStatus column on audit_log_export_runs", () => {
  const schemaPath = path.resolve(__dirname, "../drizzle/schema.ts");
  const schemaSrc = fs.readFileSync(schemaPath, "utf-8");

  it("schema.ts defines deliveryStatus enum column on auditLogExportRuns", () => {
    expect(schemaSrc).toContain("deliveryStatus");
    expect(schemaSrc).toContain("\"pending\", \"delivered\", \"bounced\"");
  });

  it("schema.ts defines resendEmailId varchar column on auditLogExportRuns", () => {
    expect(schemaSrc).toContain("resendEmailId");
  });

  it("migration SQL contains ALTER TABLE for deliveryStatus", () => {
    const migrationDir = path.resolve(__dirname, "../drizzle");
    const sqlFiles = fs.readdirSync(migrationDir).filter((f) => f.endsWith(".sql"));
    const allSql = sqlFiles.map((f) => fs.readFileSync(path.join(migrationDir, f), "utf-8")).join("\n");
    expect(allSql).toContain("deliveryStatus");
    expect(allSql).toContain("resendEmailId");
  });

  it("Resend webhook handler imports auditLogExportRuns from schema", () => {
    const webhookSrc = fs.readFileSync(
      path.resolve(__dirname, "webhooks.ts"),
      "utf-8"
    );
    expect(webhookSrc).toContain("auditLogExportRuns");
  });

  it("Resend webhook handler updates deliveryStatus on email.delivered event", () => {
    const webhookSrc = fs.readFileSync(
      path.resolve(__dirname, "webhooks.ts"),
      "utf-8"
    );
    expect(webhookSrc).toContain("email.delivered");
    expect(webhookSrc).toContain("deliveryStatus");
    expect(webhookSrc).toContain("delivered");
  });

  it("Resend webhook handler updates deliveryStatus on email.bounced event", () => {
    const webhookSrc = fs.readFileSync(
      path.resolve(__dirname, "webhooks.ts"),
      "utf-8"
    );
    expect(webhookSrc).toContain("email.bounced");
    expect(webhookSrc).toContain("bounced");
  });

  it("Resend webhook handler uses resendEmailId to match export runs", () => {
    const webhookSrc = fs.readFileSync(
      path.resolve(__dirname, "webhooks.ts"),
      "utf-8"
    );
    expect(webhookSrc).toContain("resendEmailId");
    expect(webhookSrc).toContain("ExportRunDelivery");
  });

  it("listExportRuns procedure selects deliveryStatus and resendEmailId", () => {
    const routerSrc = fs.readFileSync(
      path.resolve(__dirname, "routers.ts"),
      "utf-8"
    );
    expect(routerSrc).toContain("deliveryStatus: auditLogExportRuns.deliveryStatus");
    expect(routerSrc).toContain("resendEmailId: auditLogExportRuns.resendEmailId");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// UX-55: Retry failed exports from the history table
// ─────────────────────────────────────────────────────────────────────────────

describe("UX-55: Retry failed exports from the history table", () => {
  it("routers.ts defines getExportRunById procedure", () => {
    const routerSrc = fs.readFileSync(
      path.resolve(__dirname, "routers.ts"),
      "utf-8"
    );
    expect(routerSrc).toContain("getExportRunById");
  });

  it("getExportRunById procedure enforces admin/super_admin role", () => {
    const routerSrc = fs.readFileSync(
      path.resolve(__dirname, "routers.ts"),
      "utf-8"
    );
    const idx = routerSrc.indexOf("getExportRunById");
    const snippet = routerSrc.slice(idx, idx + 400);
    expect(snippet).toContain("FORBIDDEN");
    expect(snippet).toContain("admin");
  });

  it("getExportRunById procedure checks tenantId ownership", () => {
    const routerSrc = fs.readFileSync(
      path.resolve(__dirname, "routers.ts"),
      "utf-8"
    );
    const idx = routerSrc.indexOf("getExportRunById");
    const snippet = routerSrc.slice(idx, idx + 900);
    expect(snippet).toContain("tenantId");
    expect(snippet).toContain("NOT_FOUND");
  });

  it("TenantConfig.tsx defines handleRetryExport function", () => {
    const uiSrc = fs.readFileSync(
      path.resolve(__dirname, "../client/src/pages/TenantConfig.tsx"),
      "utf-8"
    );
    expect(uiSrc).toContain("handleRetryExport");
  });

  it("TenantConfig.tsx renders Retry button for error/cancelled runs", () => {
    const uiSrc = fs.readFileSync(
      path.resolve(__dirname, "../client/src/pages/TenantConfig.tsx"),
      "utf-8"
    );
    expect(uiSrc).toContain("Retry");
    expect(uiSrc).toContain("run.status === \"error\"");
    expect(uiSrc).toContain("run.status === \"cancelled\"");
  });

  it("TenantConfig.tsx uses SSE endpoint for retry with same filter snapshot", () => {
    const uiSrc = fs.readFileSync(
      path.resolve(__dirname, "../client/src/pages/TenantConfig.tsx"),
      "utf-8"
    );
    expect(uiSrc).toContain("audit-log-export-progress");
    expect(uiSrc).toContain("filterEntityType");
    expect(uiSrc).toContain("filterAction");
  });

  it("TenantConfig.tsx shows delivery status badge in Export Run History table", () => {
    const uiSrc = fs.readFileSync(
      path.resolve(__dirname, "../client/src/pages/TenantConfig.tsx"),
      "utf-8"
    );
    expect(uiSrc).toContain("deliveryStatus");
    expect(uiSrc).toContain("Delivered");
    expect(uiSrc).toContain("Bounced");
    expect(uiSrc).toContain("Pending");
  });

  it("TenantConfig.tsx shows Delivery column header in Export Run History table", () => {
    const uiSrc = fs.readFileSync(
      path.resolve(__dirname, "../client/src/pages/TenantConfig.tsx"),
      "utf-8"
    );
    expect(uiSrc).toContain("Delivery");
  });

  it("TenantConfig.tsx imports RotateCcw icon for Retry button", () => {
    const uiSrc = fs.readFileSync(
      path.resolve(__dirname, "../client/src/pages/TenantConfig.tsx"),
      "utf-8"
    );
    expect(uiSrc).toContain("RotateCcw");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// UX-56: Deep link in SLA breach email to access request detail page
// ─────────────────────────────────────────────────────────────────────────────

describe("UX-56: Deep link in SLA breach requester email", () => {
  it("buildRequesterSlaEmailHtml accepts optional appUrl parameter", () => {
    const cronSrc = fs.readFileSync(
      path.resolve(__dirname, "access-request-sla-escalation-cron.ts"),
      "utf-8"
    );
    expect(cronSrc).toContain("appUrl");
  });

  it("buildRequesterSlaEmailHtml builds detailUrl from appUrl + requestId", () => {
    const cronSrc = fs.readFileSync(
      path.resolve(__dirname, "access-request-sla-escalation-cron.ts"),
      "utf-8"
    );
    expect(cronSrc).toContain("detailUrl");
    expect(cronSrc).toContain("/access-requests/");
  });

  it("buildRequesterSlaEmailHtml renders a CTA button linking to detailUrl", () => {
    const cronSrc = fs.readFileSync(
      path.resolve(__dirname, "access-request-sla-escalation-cron.ts"),
      "utf-8"
    );
    expect(cronSrc).toContain("View My Access Request");
    expect(cronSrc).toContain("href=\"${detailUrl}\"");
  });

  it("buildRequesterSlaEmailHtml includes a plain-text fallback link", () => {
    const cronSrc = fs.readFileSync(
      path.resolve(__dirname, "access-request-sla-escalation-cron.ts"),
      "utf-8"
    );
    expect(cronSrc).toContain("Or copy this link");
  });

  it("buildRequesterSlaEmailHtml falls back to APP_URL env var when appUrl not provided", () => {
    const cronSrc = fs.readFileSync(
      path.resolve(__dirname, "access-request-sla-escalation-cron.ts"),
      "utf-8"
    );
    expect(cronSrc).toContain("process.env.APP_URL");
  });

  it("buildRequesterSlaEmailHtml falls back to lendautomate.com as final default", () => {
    const cronSrc = fs.readFileSync(
      path.resolve(__dirname, "access-request-sla-escalation-cron.ts"),
      "utf-8"
    );
    expect(cronSrc).toContain("lendautomate.com");
  });

  it("buildRequesterSlaEmailHtml generates correct URL for a known requestId", async () => {
    // Import the function directly to test its output
    const { buildRequesterSlaEmailHtml } = await import("./access-request-sla-escalation-cron");
    const html = buildRequesterSlaEmailHtml({
      requesterName: "Alice",
      requestId: 42,
      targetStage: "underwriting",
      slaDays: 3,
      createdAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
      appUrl: "https://test.lendautomate.com",
    });
    expect(html).toContain("https://test.lendautomate.com/access-requests/42");
    expect(html).toContain("View My Access Request");
    expect(html).toContain("Alice");
  });

  it("buildRequesterSlaEmailHtml strips trailing slash from appUrl", async () => {
    const { buildRequesterSlaEmailHtml } = await import("./access-request-sla-escalation-cron");
    const html = buildRequesterSlaEmailHtml({
      requesterName: "Bob",
      requestId: 7,
      targetStage: "closing",
      slaDays: 5,
      createdAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
      appUrl: "https://app.example.com/",
    });
    // Should not have double slashes
    expect(html).not.toContain("//access-requests");
    expect(html).toContain("https://app.example.com/access-requests/7");
  });
});
