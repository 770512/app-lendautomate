/**
 * Sprint 316-325 — Escrow Schedule: Email Digest
 *
 * Sprint 316 — Escrow schema: escrowDigestPrefs table
 *   A new `escrowDigestPrefs` table stores per-tenant digest preferences:
 *   tenantId, recipientEmail, digestDays (int, default 7), isEnabled (boolean),
 *   lastSentAt (timestamp), createdAt, updatedAt.
 *
 * Sprint 317 — Escrow router: getDigestPrefs procedure
 *   A `escrow.getDigestPrefs` protectedProcedure returns the digest preferences
 *   row for the current tenant, or null if not configured.
 *
 * Sprint 318 — Escrow router: saveDigestPrefs procedure
 *   A `escrow.saveDigestPrefs` protectedProcedure accepts { recipientEmail, digestDays,
 *   isEnabled } and upserts the escrowDigestPrefs row for the tenant.
 *
 * Sprint 319 — Escrow router: getUpcomingDisbursements helper
 *   A `escrow.getUpcomingDisbursements` protectedProcedure accepts { days?: number }
 *   and returns all escrowSchedule rows for the tenant whose nextRunAt is within
 *   the next N days and isActive is true.
 *
 * Sprint 320 — Escrow router: sendDigestEmail procedure
 *   A `escrow.sendDigestEmail` protectedProcedure builds an HTML digest email
 *   listing upcoming disbursements and sends it via Resend (RESEND_API_KEY).
 *   It updates lastSentAt on success.
 *
 * Sprint 321 — Escrow router: runScheduler updates lastSentAt
 *   The `escrow.runScheduler` procedure, after creating disbursements, checks
 *   escrowDigestPrefs and sends the digest email if isEnabled is true.
 *
 * Sprint 322 — Escrow UI: DigestPrefsPanel sub-component
 *   A `DigestPrefsPanel` sub-component in EscrowPanel.tsx renders a form with
 *   recipientEmail, digestDays, and isEnabled toggle, wired to saveDigestPrefs.
 *
 * Sprint 323 — Escrow UI: DigestPrefsPanel is shown in EscrowPanel
 *   The `EscrowPanel` renders a "Digest Settings" section that includes the
 *   `DigestPrefsPanel` component.
 *
 * Sprint 324 — Escrow UI: Send Digest Now button
 *   The `DigestPrefsPanel` includes a "Send Digest Now" button that calls
 *   `trpc.escrow.sendDigestEmail` and shows a loading spinner while in-flight.
 *
 * Sprint 325 — Escrow UI: upcoming disbursements count badge
 *   The `DigestPrefsPanel` shows a badge with the count of upcoming disbursements
 *   within the configured digestDays window, fetched via getUpcomingDisbursements.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const SCHEMA_PATH = path.resolve(__dirname, "../drizzle/schema.ts");
const ESCROW_ROUTER_PATH = path.resolve(__dirname, "../server/routers/escrow.ts");
const ESCROW_PANEL_PATH = path.resolve(__dirname, "../client/src/components/EscrowPanel.tsx");

let schemaSrc = "";
let escrowRouterSrc = "";
let escrowPanelSrc = "";

try { schemaSrc = fs.readFileSync(SCHEMA_PATH, "utf-8"); } catch { schemaSrc = ""; }
try { escrowRouterSrc = fs.readFileSync(ESCROW_ROUTER_PATH, "utf-8"); } catch { escrowRouterSrc = ""; }
try { escrowPanelSrc = fs.readFileSync(ESCROW_PANEL_PATH, "utf-8"); } catch { escrowPanelSrc = ""; }

function section(src: string, anchor: string, before = 0, after = 600): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - before), idx + anchor.length + after);
}

// ─── Sprint 316 ───────────────────────────────────────────────────────────────
describe("Sprint 316: escrowDigestPrefs schema table", () => {
  it("A1 — Sprint 316 comment exists in schema.ts", () => {
    expect(schemaSrc).toContain("Sprint 316");
  });
  it("A2 — escrowDigestPrefs table is defined", () => {
    expect(schemaSrc).toContain("escrowDigestPrefs");
  });
  it("A3 — escrowDigestPrefs has recipientEmail column", () => {
    const win = section(schemaSrc, "escrowDigestPrefs", 0, 700);
    expect(win).toContain("recipientEmail");
  });
  it("B1 — escrowDigestPrefs has digestDays column", () => {
    const win = section(schemaSrc, "escrowDigestPrefs", 0, 700);
    expect(win).toContain("digestDays");
  });
  it("B2 — escrowDigestPrefs has isEnabled column", () => {
    const win = section(schemaSrc, "escrowDigestPrefs", 0, 700);
    expect(win).toContain("isEnabled");
  });
  it("B3 — escrowDigestPrefs has lastSentAt column", () => {
    const win = section(schemaSrc, "escrowDigestPrefs", 0, 700);
    expect(win).toContain("lastSentAt");
  });
});

// ─── Sprint 317 ───────────────────────────────────────────────────────────────
describe("Sprint 317: escrow.getDigestPrefs procedure", () => {
  it("A1 — Sprint 317 comment exists in escrow router", () => {
    expect(escrowRouterSrc).toContain("Sprint 317");
  });
  it("A2 — getDigestPrefs procedure is defined", () => {
    expect(escrowRouterSrc).toContain("getDigestPrefs");
  });
  it("B1 — getDigestPrefs queries escrowDigestPrefs", () => {
    const win = section(escrowRouterSrc, "Sprint 317", 0, 800);
    expect(win).toContain("escrowDigestPrefs");
  });
});

// ─── Sprint 318 ───────────────────────────────────────────────────────────────
describe("Sprint 318: escrow.saveDigestPrefs procedure", () => {
  it("A1 — Sprint 318 comment exists in escrow router", () => {
    expect(escrowRouterSrc).toContain("Sprint 318");
  });
  it("A2 — saveDigestPrefs procedure is defined", () => {
    expect(escrowRouterSrc).toContain("saveDigestPrefs");
  });
  it("B1 — saveDigestPrefs accepts recipientEmail input", () => {
    const win = section(escrowRouterSrc, "saveDigestPrefs", 0, 600);
    expect(win).toContain("recipientEmail");
  });
  it("B2 — saveDigestPrefs accepts digestDays input", () => {
    const win = section(escrowRouterSrc, "saveDigestPrefs", 0, 600);
    expect(win).toContain("digestDays");
  });
});

// ─── Sprint 319 ───────────────────────────────────────────────────────────────
describe("Sprint 319: escrow.getUpcomingDisbursements procedure", () => {
  it("A1 — Sprint 319 comment exists in escrow router", () => {
    expect(escrowRouterSrc).toContain("Sprint 319");
  });
  it("A2 — getUpcomingDisbursements procedure is defined", () => {
    expect(escrowRouterSrc).toContain("getUpcomingDisbursements");
  });
  it("B1 — getUpcomingDisbursements queries escrowSchedule", () => {
    const win = section(escrowRouterSrc, "Sprint 319", 0, 1000);
    expect(win).toContain("escrowSchedule");
  });
  it("B2 — getUpcomingDisbursements filters by nextRunAt", () => {
    const win = section(escrowRouterSrc, "Sprint 319", 0, 1000);
    expect(win).toContain("nextRunAt");
  });
});

// ─── Sprint 320 ───────────────────────────────────────────────────────────────
describe("Sprint 320: escrow.sendDigestEmail procedure", () => {
  it("A1 — Sprint 320 comment exists in escrow router", () => {
    expect(escrowRouterSrc).toContain("Sprint 320");
  });
  it("A2 — sendDigestEmail procedure is defined", () => {
    expect(escrowRouterSrc).toContain("sendDigestEmail");
  });
  it("B1 — sendDigestEmail uses RESEND_API_KEY or Resend", () => {
    const win = section(escrowRouterSrc, "Sprint 320", 0, 1500);
    expect(win).toMatch(/RESEND_API_KEY|resend\.com|resend\.emails|Resend/i);
  });
  it("B2 — sendDigestEmail updates lastSentAt", () => {
    const win = section(escrowRouterSrc, "Sprint 320", 0, 1500);
    expect(win).toContain("lastSentAt");
  });
});

// ─── Sprint 321 ───────────────────────────────────────────────────────────────
describe("Sprint 321: runScheduler sends digest email when enabled", () => {
  it("A1 — Sprint 321 comment exists in escrow router", () => {
    expect(escrowRouterSrc).toContain("Sprint 321");
  });
  it("B1 — runScheduler checks escrowDigestPrefs isEnabled", () => {
    const win = section(escrowRouterSrc, "Sprint 321", 0, 1000);
    expect(win).toMatch(/isEnabled|digest.*enabled|enabled.*digest/i);
  });
});

// ─── Sprint 322 ───────────────────────────────────────────────────────────────
describe("Sprint 322: DigestPrefsPanel sub-component in EscrowPanel", () => {
  it("A1 — Sprint 322 comment exists in EscrowPanel", () => {
    expect(escrowPanelSrc).toContain("Sprint 322");
  });
  it("A2 — DigestPrefsPanel component is defined", () => {
    expect(escrowPanelSrc).toMatch(/function DigestPrefsPanel|const DigestPrefsPanel/);
  });
  it("B1 — DigestPrefsPanel calls trpc.escrow.saveDigestPrefs", () => {
    const win = section(escrowPanelSrc, "DigestPrefsPanel", 0, 22000);
    expect(win).toMatch(/saveDigestPrefs|trpc\.escrow\.saveDigestPrefs/);
  });
  it("B2 — DigestPrefsPanel has recipientEmail input", () => {
    const win = section(escrowPanelSrc, "DigestPrefsPanel", 0, 22000);
    expect(win).toContain("recipientEmail");
  });
});

// ─── Sprint 323 ───────────────────────────────────────────────────────────────
describe("Sprint 323: DigestPrefsPanel shown in EscrowPanel", () => {
  it("A1 — Sprint 323 comment exists in EscrowPanel", () => {
    expect(escrowPanelSrc).toContain("Sprint 323");
  });
  it("B1 — DigestPrefsPanel is rendered in EscrowPanel JSX", () => {
    const win = section(escrowPanelSrc, "Sprint 323", 0, 5000);
    expect(win).toMatch(/<DigestPrefsPanel/);
  });
});

// ─── Sprint 324 ───────────────────────────────────────────────────────────────
describe("Sprint 324: Send Digest Now button", () => {
  it("A1 — Sprint 324 comment exists in EscrowPanel", () => {
    expect(escrowPanelSrc).toContain("Sprint 324");
  });
  it("B1 — sendDigestEmail mutation is used in EscrowPanel", () => {
    const win = section(escrowPanelSrc, "Sprint 324", 0, 1000);
    expect(win).toMatch(/sendDigestEmail|trpc\.escrow\.sendDigestEmail/);
  });
  it("B2 — Send Digest Now button is rendered", () => {
    const win = section(escrowPanelSrc, "Sprint 324", 0, 1000);
    expect(win).toMatch(/Send Digest Now|Send.*Digest/i);
  });
});

// ─── Sprint 325 ───────────────────────────────────────────────────────────────
describe("Sprint 325: upcoming disbursements count badge", () => {
  it("A1 — Sprint 325 comment exists in EscrowPanel", () => {
    expect(escrowPanelSrc).toContain("Sprint 325");
  });
  it("B1 — getUpcomingDisbursements is called in EscrowPanel", () => {
    const win = section(escrowPanelSrc, "Sprint 325", 0, 1000);
    expect(win).toMatch(/getUpcomingDisbursements|trpc\.escrow\.getUpcomingDisbursements/);
  });
  it("B2 — a badge or count is rendered for upcoming disbursements", () => {
    const win = section(escrowPanelSrc, "Sprint 325", 0, 1000);
    expect(win).toMatch(/badge|Badge|count|length/i);
  });
});
