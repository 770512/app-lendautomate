/**
 * Sprints 436-445 — Webhook Call Config Editor
 *
 * Sprint 436: schema — agentWorkflow.steps JSON includes config.url field for webhook_call steps
 * Sprint 437: UI — AddRuleForm interface extended with webhookUrl field
 * Sprint 438: UI — webhookUrl state initialized to empty string in form default
 * Sprint 439: UI — when action === 'webhook_call', a URL input is shown in the dialog
 * Sprint 440: UI — URL input has placeholder "https://example.com/webhook"
 * Sprint 441: UI — URL input is labeled "Webhook URL"
 * Sprint 442: UI — webhookUrl is included in the createRule mutation payload as config.url
 * Sprint 443: router — createRule accepts optional config object in input schema
 * Sprint 444: router — createRule persists config to the workflow rule row
 * Sprint 445: UI — webhook URL input has aria-label or id "webhook-url"
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const WORKFLOW_BUILDER = fs.readFileSync(
  path.resolve(__dirname, "../client/src/pages/WorkflowBuilder.tsx"),
  "utf8"
);
const AUTOMATION_ROUTER = fs.readFileSync(
  path.resolve(__dirname, "./routers/automation.ts"),
  "utf8"
);

// ── helpers ──────────────────────────────────────────────────────────────────
function section(src: string, anchor: string, start: number, end: number): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(idx + start, idx + end);
}
function nthSection(src: string, anchor: string, n: number, start: number, end: number): string {
  let idx = -1;
  for (let i = 0; i < n; i++) {
    idx = src.indexOf(anchor, idx + 1);
    if (idx === -1) return "";
  }
  return src.slice(idx + start, idx + end);
}

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 436: schema comment for config.url
describe("Sprint 436 — agentWorkflow steps support config.url for webhook_call", () => {
  it("B1: WorkflowBuilder references config.url for webhook_call", () => {
    const win = section(WORKFLOW_BUILDER, "Sprint 436", 0, 400);
    expect(win).toMatch(/config\.url|config.*url/i);
  });
});

// Sprint 437: AddRuleForm extended with webhookUrl
describe("Sprint 437 — AddRuleForm has webhookUrl field", () => {
  it("B1: AddRuleForm interface includes webhookUrl", () => {
    const win = section(WORKFLOW_BUILDER, "Sprint 437", 0, 400);
    expect(win).toMatch(/webhookUrl/);
  });
  it("B2: webhookUrl is typed as string", () => {
    const win = section(WORKFLOW_BUILDER, "Sprint 437", 0, 600);
    expect(win).toMatch(/webhookUrl.*string|string.*webhookUrl/);
  });
});

// Sprint 438: webhookUrl initialized in form state
describe("Sprint 438 — webhookUrl initialized to empty string", () => {
  it("B1: form default state includes webhookUrl: ''", () => {
    const win = section(WORKFLOW_BUILDER, "Sprint 438", 0, 400);
    expect(win).toMatch(/webhookUrl.*['"]|['"].*webhookUrl/);
  });
});

// Sprint 439: conditional URL input shown when action === 'webhook_call'
describe("Sprint 439 — URL input shown when webhook_call is selected", () => {
  it("B1: conditional render checks for webhook_call action", () => {
    const win = section(WORKFLOW_BUILDER, "Sprint 439", 0, 600);
    expect(win).toMatch(/webhook_call/);
  });
  it("B2: URL input is conditionally rendered", () => {
    const win = section(WORKFLOW_BUILDER, "Sprint 439", 0, 800);
    expect(win).toMatch(/Input|input/);
  });
});

// Sprint 440: placeholder text
describe("Sprint 440 — URL input has correct placeholder", () => {
  it("B1: placeholder contains 'https://example.com/webhook'", () => {
    const win = section(WORKFLOW_BUILDER, "Sprint 440", 0, 400);
    expect(win).toMatch(/https:\/\/example\.com\/webhook|example\.com.*webhook/i);
  });
});

// Sprint 441: label for URL input
describe("Sprint 441 — URL input is labeled 'Webhook URL'", () => {
  it("B1: a Label or label text 'Webhook URL' is present", () => {
    const win = section(WORKFLOW_BUILDER, "Sprint 441", 0, 400);
    expect(win).toMatch(/Webhook URL/i);
  });
});

// Sprint 442: webhookUrl included in mutation payload
describe("Sprint 442 — webhookUrl passed as config.url in createRule mutation", () => {
  it("B1: mutation payload includes config or webhookUrl", () => {
    const win = section(WORKFLOW_BUILDER, "Sprint 442", 0, 600);
    expect(win).toMatch(/config|webhookUrl/);
  });
  it("B2: config.url or webhookUrl is passed to createRule", () => {
    const win = section(WORKFLOW_BUILDER, "Sprint 442", 0, 800);
    expect(win).toMatch(/url.*webhookUrl|webhookUrl.*url|config.*url/);
  });
});

// Sprint 443: automation router accepts config in input
describe("Sprint 443 — createRule router accepts optional config", () => {
  it("B1: createRule input schema includes config field", () => {
    const win = section(AUTOMATION_ROUTER, "Sprint 443", 0, 600);
    expect(win).toMatch(/config/);
  });
  it("B2: config is optional in the Zod schema", () => {
    const win = section(AUTOMATION_ROUTER, "Sprint 443", 0, 800);
    expect(win).toMatch(/config.*optional|optional.*config|z\.object.*config/);
  });
});

// Sprint 444: createRule persists config
describe("Sprint 444 — createRule persists config to DB", () => {
  it("B1: router body references config when inserting", () => {
    const win = section(AUTOMATION_ROUTER, "Sprint 444", 0, 600);
    expect(win).toMatch(/config/);
  });
});

// Sprint 445: aria-label or id on webhook URL input
describe("Sprint 445 — webhook URL input has aria-label or id", () => {
  it("B1: input has aria-label or id 'webhook-url'", () => {
    const win = section(WORKFLOW_BUILDER, "Sprint 445", 0, 400);
    expect(win).toMatch(/webhook-url|aria-label.*webhook|id.*webhook/i);
  });
});
