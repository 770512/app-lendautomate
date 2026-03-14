import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

// ─── Infrastructure tests ─────────────────────────────────────────────────────

describe("Pre-deploy lint hook", () => {
  it("package.json has lint:dead-code in predeploy script", () => {
    const pkg = JSON.parse(readFileSync(resolve(__dirname, "../package.json"), "utf-8"));
    const predeploy: string = pkg.scripts?.predeploy ?? pkg.scripts?.["pre-deploy"] ?? "";
    expect(predeploy).toContain("lint:dead-code");
  });
});

describe("GitHub Actions CI workflow", () => {
  it("ci.yml exists and runs pnpm test", () => {
    const ciPath = resolve(__dirname, "../.github/workflows/ci.yml");
    const content = readFileSync(ciPath, "utf-8");
    expect(content).toContain("pnpm test");
    expect(content).toContain("pull_request");
  });

  it("ci.yml runs lint:dead-code", () => {
    const ciPath = resolve(__dirname, "../.github/workflows/ci.yml");
    const content = readFileSync(ciPath, "utf-8");
    expect(content).toContain("lint:dead-code");
  });
});

describe("Cron schedule correctness", () => {
  it("lender-digest-cron uses hourly schedule (not every-second)", () => {
    const content = readFileSync(
      resolve(__dirname, "lender-digest-cron.ts"),
      "utf-8"
    );
    // Should NOT have "* * * * * *" (every second)
    expect(content).not.toMatch(/cron\.schedule\s*\(\s*["']\*\s+\*\s+\*\s+\*\s+\*\s+\*["']/);
    // Should use a reasonable schedule (hourly or less frequent)
    expect(content).toMatch(/cron\.schedule/);
    // Hourly schedule: "0 0 * * * *" is correct
    expect(content).toMatch(/cron\.schedule\s*\(\s*["']0\s+0\s+\*\s+\*\s+\*\s+\*["']/);
  });

  it("audit-log-export-cron uses hourly check schedule", () => {
    const content = readFileSync(
      resolve(__dirname, "audit-log-export-cron.ts"),
      "utf-8"
    );
    expect(content).toMatch(/cron\.schedule/);
    // Should check hourly to support per-tenant cadence
    expect(content).toMatch(/0\s+0\s+\*\s+\*\s+\*\s+\*/);
  });
});

describe("AI Router file structure", () => {
  it("ai.ts router exists and exports aiRouter", () => {
    const content = readFileSync(
      resolve(__dirname, "routers/ai.ts"),
      "utf-8"
    );
    expect(content).toContain("export const aiRouter");
    expect(content).toContain("getScores");
    expect(content).toContain("refreshScores");
  });

  it("ai router is registered in appRouter", () => {
    const content = readFileSync(
      resolve(__dirname, "routers.ts"),
      "utf-8"
    );
    expect(content).toContain("import { aiRouter }");
    expect(content).toContain("ai: aiRouter");
  });

  it("ai router uses dealDocuments (not documents) for doc count", () => {
    const content = readFileSync(
      resolve(__dirname, "routers/ai.ts"),
      "utf-8"
    );
    expect(content).toContain("dealDocuments");
    expect(content).not.toContain("from(documents)");
  });
});

describe("Schema cleanup", () => {
  it("schema.ts no longer contains orphaned model tables", () => {
    const content = readFileSync(
      resolve(__dirname, "../drizzle/schema.ts"),
      "utf-8"
    );
    expect(content).not.toContain("copilotUsageAnalytics");
    expect(content).not.toContain("modelConfigurations");
    expect(content).not.toContain("modelScores");
    expect(content).not.toContain("modelMetrics");
    expect(content).not.toContain("modelComparisons");
    expect(content).not.toContain("alertLogs");
    expect(content).not.toContain("alertNotifications");
    expect(content).not.toContain("alertSuppressions");
  });

  it("schema.ts has bulk_statement_jobs table", () => {
    const content = readFileSync(
      resolve(__dirname, "../drizzle/schema.ts"),
      "utf-8"
    );
    expect(content).toContain("bulkStatementJobs");
  });
});

describe("Dead code lint script", () => {
  it("lint-dead-code.mjs script exists", () => {
    const content = readFileSync(
      resolve(__dirname, "../scripts/lint-dead-code.mjs"),
      "utf-8"
    );
    expect(content).toContain("pages");
    expect(content).toContain("App.tsx");
    expect(content).toContain("routers.ts");
  });
});
