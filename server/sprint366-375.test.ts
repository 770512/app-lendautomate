/**
 * Sprint 366-375: QB Nightly Refresh Scheduler wired into IntegrationSettings
 *
 * Sprint 366: Add "Scheduler" collapsible section inside QBIntegrationCard in IntegrationSettings.
 * Sprint 367: Import QBCacheSchedulerPanel into IntegrationSettings (no separate route needed).
 * Sprint 368: Show/hide scheduler section with a showScheduler boolean state toggle.
 * Sprint 369: "Nightly Cache Refresh" toggle button opens the scheduler section inline.
 * Sprint 370: Scheduler section renders QBCacheSchedulerPanel when showScheduler is true.
 * Sprint 371: Scheduler section is collapsed by default (showScheduler starts as false).
 * Sprint 372: Add Sprint 372 comment to QBCacheSchedulerPanel documenting inline embedding context.
 * Sprint 373: QBCacheSchedulerPanel accepts an optional `compact` prop for embedded use.
 * Sprint 374: When compact=true, hide the outer Card wrapper and render only the inner content.
 * Sprint 375: IntegrationSettings passes compact={true} to the embedded QBCacheSchedulerPanel.
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const integPath = path.resolve(
  __dirname,
  "../client/src/pages/IntegrationSettings.tsx"
);
const schedulerPath = path.resolve(
  __dirname,
  "../client/src/components/QBCacheSchedulerPanel.tsx"
);

/** Extract a window of text around the first (or nth) occurrence of `anchor`. */
function section(
  src: string,
  anchor: string,
  before = 0,
  after = 800,
  occurrence = 1
): string {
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

// ─── Sprint 366 ───────────────────────────────────────────────────────────────
describe("Sprint 366 — Scheduler section comment in QBIntegrationCard", () => {
  it("A1 — Sprint 366 comment exists in IntegrationSettings", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 366");
  });
  it("B1 — Sprint 366 comment is inside or near QBIntegrationCard", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    const win = section(src, "Sprint 366", 0, 600);
    expect(win).toMatch(/scheduler|Scheduler|nightly|Nightly/i);
  });
});

// ─── Sprint 367 ───────────────────────────────────────────────────────────────
describe("Sprint 367 — QBCacheSchedulerPanel imported in IntegrationSettings", () => {
  it("A1 — QBCacheSchedulerPanel is imported", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    expect(src).toMatch(/import.*QBCacheSchedulerPanel/);
  });
  it("B1 — import path points to components/QBCacheSchedulerPanel", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    expect(src).toMatch(
      /import.*QBCacheSchedulerPanel.*from.*components\/QBCacheSchedulerPanel/
    );
  });
});

// ─── Sprint 368 ───────────────────────────────────────────────────────────────
describe("Sprint 368 — showScheduler boolean state in QBIntegrationCard", () => {
  it("A1 — Sprint 368 comment exists in IntegrationSettings", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 368");
  });
  it("B1 — showScheduler state is declared", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    expect(src).toMatch(/showScheduler/);
  });
  it("B2 — showScheduler uses useState", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    const win = section(src, "showScheduler", 0, 200);
    expect(win).toMatch(/useState/);
  });
});

// ─── Sprint 369 ───────────────────────────────────────────────────────────────
describe("Sprint 369 — Toggle button to open scheduler section", () => {
  it("A1 — Sprint 369 comment exists in IntegrationSettings", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 369");
  });
  it("B1 — setShowScheduler is called in an onClick handler", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    expect(src).toMatch(/setShowScheduler/);
  });
  it("B2 — toggle button label mentions Nightly or Scheduler", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    const win = section(src, "Sprint 369", 0, 800);
    expect(win).toMatch(/Nightly|Scheduler|nightly cache|Cache Refresh/i);
  });
});

// ─── Sprint 370 ───────────────────────────────────────────────────────────────
describe("Sprint 370 — QBCacheSchedulerPanel rendered when showScheduler is true", () => {
  it("A1 — Sprint 370 comment exists in IntegrationSettings", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 370");
  });
  it("B1 — JSX renders <QBCacheSchedulerPanel inside showScheduler conditional", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    const win = section(src, "Sprint 370", 0, 600);
    expect(win).toMatch(/<QBCacheSchedulerPanel/);
  });
  it("B2 — showScheduler gates the panel render", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    const win = section(src, "showScheduler", 200, 800);
    expect(win).toMatch(/<QBCacheSchedulerPanel/);
  });
});

// ─── Sprint 371 ───────────────────────────────────────────────────────────────
describe("Sprint 371 — showScheduler defaults to false (collapsed)", () => {
  it("A1 — Sprint 371 comment exists in IntegrationSettings", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 371");
  });
  it("B1 — useState initialises showScheduler to false", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    const win = section(src, "showScheduler", 0, 300);
    expect(win).toMatch(/useState\s*\(\s*false\s*\)/);
  });
});

// ─── Sprint 372 ───────────────────────────────────────────────────────────────
describe("Sprint 372 — QBCacheSchedulerPanel documents inline embedding", () => {
  it("A1 — Sprint 372 comment exists in QBCacheSchedulerPanel", () => {
    const src = fs.existsSync(schedulerPath)
      ? fs.readFileSync(schedulerPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 372");
  });
  it("B1 — Sprint 372 comment mentions inline or embedded", () => {
    const src = fs.existsSync(schedulerPath)
      ? fs.readFileSync(schedulerPath, "utf-8")
      : "";
    const win = section(src, "Sprint 372", 0, 300);
    expect(win).toMatch(/inline|embedded|IntegrationSettings/i);
  });
});

// ─── Sprint 373 ───────────────────────────────────────────────────────────────
describe("Sprint 373 — QBCacheSchedulerPanel accepts optional compact prop", () => {
  it("A1 — Sprint 373 comment exists in QBCacheSchedulerPanel", () => {
    const src = fs.existsSync(schedulerPath)
      ? fs.readFileSync(schedulerPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 373");
  });
  it("B1 — compact prop is declared in the component props", () => {
    const src = fs.existsSync(schedulerPath)
      ? fs.readFileSync(schedulerPath, "utf-8")
      : "";
    expect(src).toMatch(/compact\??\s*:/);
  });
  it("B2 — compact prop has a boolean type", () => {
    const src = fs.existsSync(schedulerPath)
      ? fs.readFileSync(schedulerPath, "utf-8")
      : "";
    const win = section(src, "compact", 0, 100);
    expect(win).toMatch(/boolean/);
  });
});

// ─── Sprint 374 ───────────────────────────────────────────────────────────────
describe("Sprint 374 — compact=true hides outer Card wrapper", () => {
  it("A1 — Sprint 374 comment exists in QBCacheSchedulerPanel", () => {
    const src = fs.existsSync(schedulerPath)
      ? fs.readFileSync(schedulerPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 374");
  });
  it("B1 — compact prop gates the Card wrapper render", () => {
    const src = fs.existsSync(schedulerPath)
      ? fs.readFileSync(schedulerPath, "utf-8")
      : "";
    const win = section(src, "Sprint 374", 0, 600);
    expect(win).toMatch(/compact/);
  });
  it("B2 — when compact the inner content is rendered directly without Card", () => {
    const src = fs.existsSync(schedulerPath)
      ? fs.readFileSync(schedulerPath, "utf-8")
      : "";
    const win = section(src, "Sprint 374", 0, 800);
    expect(win).toMatch(/compact.*Card|Card.*compact|compact\s*\?|!\s*compact/);
  });
});

// ─── Sprint 375 ───────────────────────────────────────────────────────────────
describe("Sprint 375 — IntegrationSettings passes compact={true} to embedded panel", () => {
  it("A1 — Sprint 375 comment exists in IntegrationSettings", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 375");
  });
  it("B1 — QBCacheSchedulerPanel is rendered with compact prop", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    expect(src).toMatch(/<QBCacheSchedulerPanel[^>]*compact/);
  });
  it("B2 — compact value is true", () => {
    const src = fs.existsSync(integPath)
      ? fs.readFileSync(integPath, "utf-8")
      : "";
    expect(src).toMatch(/<QBCacheSchedulerPanel[^>]*compact=\{true\}/);
  });
});
