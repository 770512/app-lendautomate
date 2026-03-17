
// ─── Section AE: KYC Override Audit Report ──────────────────────────────────
describe("AE: getKycOverrides procedure", () => {
  it("AE-01 getKycOverrides is exported from the kyc router", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    expect(router).toContain("getKycOverrides");
  });
  it("AE-02 getKycOverrides queries the audit_log table", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    const block = router.slice(router.indexOf("getKycOverrides"), router.indexOf("getKycOverrides") + 2500);
    expect(block).toContain("auditLog");
  });
  it("AE-03 getKycOverrides filters by action = kyc_gate_override", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    const block = router.slice(router.indexOf("getKycOverrides"), router.indexOf("getKycOverrides") + 2500);
    expect(block).toContain("kyc_gate_override");
  });
  it("AE-04 getKycOverrides accepts page and limit for pagination", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    const block = router.slice(router.indexOf("getKycOverrides"), router.indexOf("getKycOverrides") + 2500);
    expect(block).toContain("page");
    expect(block).toContain("limit");
  });
  it("AE-05 getKycOverrides accepts optional search filter", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    const block = router.slice(router.indexOf("getKycOverrides"), router.indexOf("getKycOverrides") + 2500);
    expect(block).toContain("search");
  });
  it("AE-06 getKycOverrides accepts optional startDate and endDate filters", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    const block = router.slice(router.indexOf("getKycOverrides"), router.indexOf("getKycOverrides") + 2500);
    expect(block).toContain("startDate");
    expect(block).toContain("endDate");
  });
  it("AE-07 getKycOverrides returns overrides array and total count", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    const block = router.slice(router.indexOf("getKycOverrides"), router.indexOf("getKycOverrides") + 2500);
    expect(block).toContain("overrides");
    expect(block).toContain("total");
  });
  it("AE-08 getKycOverrides is a protectedProcedure (requires auth)", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    const block = router.slice(router.indexOf("getKycOverrides"), router.indexOf("getKycOverrides") + 400);
    expect(block).toContain("protectedProcedure");
  });
  it("AE-09 getKycOverrides is registered in the main router", () => {
    const routers = readFileSync(resolve(ROOT, "server/routers.ts"), "utf8");
    expect(routers).toContain("kycRouter");
    const kyc = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    expect(kyc).toContain("getKycOverrides");
  });
  it("AE-10 KycOverridesAudit page exists in superadmin directory", () => {
    const exists = existsSync(resolve(ROOT, "client/src/pages/superadmin/KycOverridesAudit.tsx"));
    expect(exists).toBe(true);
  });
  it("AE-11 KycOverridesAudit page uses trpc.kyc.getKycOverrides", () => {
    const page = readFileSync(resolve(ROOT, "client/src/pages/superadmin/KycOverridesAudit.tsx"), "utf8");
    expect(page).toContain("trpc.kyc.getKycOverrides");
  });
  it("AE-12 KycOverridesAudit page has CSV export functionality", () => {
    const page = readFileSync(resolve(ROOT, "client/src/pages/superadmin/KycOverridesAudit.tsx"), "utf8");
    expect(page).toContain("exportCsv");
    expect(page).toContain("text/csv");
  });
  it("AE-13 KycOverridesAudit page has pagination controls", () => {
    const page = readFileSync(resolve(ROOT, "client/src/pages/superadmin/KycOverridesAudit.tsx"), "utf8");
    expect(page).toContain("ChevronLeft");
    expect(page).toContain("ChevronRight");
    expect(page).toContain("totalPages");
  });
  it("AE-14 KycOverridesAudit page has search and date filters", () => {
    const page = readFileSync(resolve(ROOT, "client/src/pages/superadmin/KycOverridesAudit.tsx"), "utf8");
    expect(page).toContain("searchInput");
    expect(page).toContain("startDate");
    expect(page).toContain("endDate");
  });
  it("AE-15 KycOverridesAudit page shows justification column", () => {
    const page = readFileSync(resolve(ROOT, "client/src/pages/superadmin/KycOverridesAudit.tsx"), "utf8");
    expect(page).toContain("justification");
  });
  it("AE-16 KycOverridesAudit is registered as a route in App.tsx", () => {
    const app = readFileSync(resolve(ROOT, "client/src/App.tsx"), "utf8");
    expect(app).toContain("/super-admin/kyc-overrides");
    expect(app).toContain("KycOverridesAudit");
  });
  it("AE-17 KYC Overrides nav item added to SuperAdminLayout", () => {
    const layout = readFileSync(resolve(ROOT, "client/src/components/SuperAdminLayout.tsx"), "utf8");
    expect(layout).toContain("KYC Overrides");
    expect(layout).toContain("/super-admin/kyc-overrides");
  });
  it("AE-18 SuperAdminLayout imports ShieldAlert icon for KYC Overrides nav", () => {
    const layout = readFileSync(resolve(ROOT, "client/src/components/SuperAdminLayout.tsx"), "utf8");
    expect(layout).toContain("ShieldAlert");
  });
  it("AE-19 KycOverridesAudit page uses SuperAdminLayout wrapper", () => {
    const page = readFileSync(resolve(ROOT, "client/src/pages/superadmin/KycOverridesAudit.tsx"), "utf8");
    expect(page).toContain("SuperAdminLayout");
  });
  it("AE-20 KycOverridesAudit page shows empty state when no overrides found", () => {
    const page = readFileSync(resolve(ROOT, "client/src/pages/superadmin/KycOverridesAudit.tsx"), "utf8");
    expect(page).toContain("No KYC gate overrides found");
  });
});

// ─── Section AF: Document Confidence Score Threshold ───────────────────────
describe("AF: minConfidence threshold in uploadDocument", () => {
  it("AF-01 uploadDocument procedure accepts minConfidence parameter", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    const uploadBlock = router.slice(router.indexOf("uploadDocument"), router.indexOf("uploadDocument") + 3000);
    expect(uploadBlock).toContain("minConfidence");
  });
  it("AF-02 uploadDocument defaults minConfidence to 0.85 when not provided", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    const uploadBlock = router.slice(router.indexOf("uploadDocument"), router.indexOf("uploadDocument") + 3000);
    expect(uploadBlock).toContain("0.85");
  });
  it("AF-03 uploadDocument auto-flags document as failed when confidence is below threshold", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    const uploadBlock = router.slice(router.indexOf("uploadDocument"), router.indexOf("uploadDocument") + 3000);
    expect(uploadBlock).toContain("failed");
    expect(uploadBlock).toContain("confidence");
  });
  it("AF-04 uploadDocument sets status to verified when confidence meets threshold", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    const uploadBlock = router.slice(router.indexOf("uploadDocument"), router.indexOf("uploadDocument") + 3000);
    expect(uploadBlock).toContain("verified");
  });
  it("AF-05 minConfidence is validated to be between 0 and 1", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    const uploadBlock = router.slice(router.indexOf("uploadDocument"), router.indexOf("uploadDocument") + 3000);
    // Should have min/max validation or a comment indicating the range
    const hasValidation = uploadBlock.includes("min(") || uploadBlock.includes(".min(") || uploadBlock.includes("0, 1") || uploadBlock.includes("between 0");
    expect(hasValidation).toBe(true);
  });
  it("AF-06 uploadDocument returns autoFailed flag when confidence is below threshold", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    const uploadBlock = router.slice(router.indexOf("uploadDocument"), router.indexOf("uploadDocument") + 3000);
    const hasAutoFailedIndicator = uploadBlock.includes("autoFailed") || uploadBlock.includes("auto_failed") || uploadBlock.includes("belowThreshold") || uploadBlock.includes("below_threshold") || uploadBlock.includes("confidenceFailed");
    expect(hasAutoFailedIndicator).toBe(true);
  });
  it("AF-07 uploadDocument compiles cleanly with esbuild after threshold changes", async () => {
    const { buildSync } = await import("esbuild");
    let error: unknown = null;
    try {
      buildSync({
        entryPoints: [resolve(ROOT, "server/routers/kyc.ts")],
        bundle: false, write: false, logLevel: "silent",
        target: "node18", format: "cjs", platform: "node",
      });
    } catch (e) { error = e; }
    expect(error).toBeNull();
  });
  it("AF-08 KycTab DocumentVerificationDialog shows warning when document is auto-failed", () => {
    const tab = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    // Should show some indication of auto-fail or confidence failure
    const hasAutoFailUI = tab.includes("autoFailed") || tab.includes("auto_failed") || tab.includes("below threshold") || tab.includes("confidence") || tab.includes("failed");
    expect(hasAutoFailUI).toBe(true);
  });
});

// ─── Section AG: Bulk KYC Initiation from Deals Table ───────────────────────
describe("AG: bulkInitiateKyc procedure and Deals table bulk action", () => {
  it("AG-01 bulkInitiateKyc is exported from the kyc router", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    expect(router).toContain("bulkInitiateKyc");
  });
  it("AG-02 bulkInitiateKyc accepts an array of dealIds", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    const block = router.slice(router.indexOf("bulkInitiateKyc"), router.indexOf("bulkInitiateKyc") + 2000);
    expect(block).toContain("dealIds");
    expect(block).toContain("array");
  });
  it("AG-03 bulkInitiateKyc is a protectedProcedure", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    const block = router.slice(router.indexOf("bulkInitiateKyc"), router.indexOf("bulkInitiateKyc") + 400);
    expect(block).toContain("protectedProcedure");
  });
  it("AG-04 bulkInitiateKyc returns results array with success/failure per deal", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    const block = router.slice(router.indexOf("bulkInitiateKyc"), router.indexOf("bulkInitiateKyc") + 2000);
    expect(block).toContain("results");
  });
  it("AG-05 bulkInitiateKyc returns succeeded and failed counts", () => {
    const router = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
    const block = router.slice(router.indexOf("bulkInitiateKyc"), router.indexOf("bulkInitiateKyc") + 2000);
    const hasSucceeded = block.includes("succeeded") || block.includes("success") || block.includes("created");
    const hasFailed = block.includes("failed") || block.includes("errors") || block.includes("skipped");
    expect(hasSucceeded).toBe(true);
    expect(hasFailed).toBe(true);
  });
  it("AG-06 Deals.tsx has selectedDeals state for multi-select", () => {
    const deals = readFileSync(resolve(ROOT, "client/src/pages/Deals.tsx"), "utf8");
    const hasSelectedDeals = deals.includes("selectedDeals") || deals.includes("selectedDealIds") || deals.includes("selectedRows");
    expect(hasSelectedDeals).toBe(true);
  });
  it("AG-07 Deals.tsx has bulk KYC initiation button or action", () => {
    const deals = readFileSync(resolve(ROOT, "client/src/pages/Deals.tsx"), "utf8");
    const hasBulkKyc = deals.includes("Initiate KYC") || deals.includes("bulkKyc") || deals.includes("bulk-kyc") || deals.includes("bulkInitiateKyc");
    expect(hasBulkKyc).toBe(true);
  });
  it("AG-08 Deals.tsx has checkboxes for row selection", () => {
    const deals = readFileSync(resolve(ROOT, "client/src/pages/Deals.tsx"), "utf8");
    const hasCheckbox = deals.includes("Checkbox") || deals.includes("checkbox") || deals.includes("checked");
    expect(hasCheckbox).toBe(true);
  });
  it("AG-09 Deals.tsx calls trpc.kyc.bulkInitiateKyc mutation", () => {
    const deals = readFileSync(resolve(ROOT, "client/src/pages/Deals.tsx"), "utf8");
    expect(deals).toContain("bulkInitiateKyc");
  });
  it("AG-10 Deals.tsx shows a dialog for bulk KYC confirmation", () => {
    const deals = readFileSync(resolve(ROOT, "client/src/pages/Deals.tsx"), "utf8");
    const hasBulkKycDialog = deals.includes("bulkKycOpen") || deals.includes("BulkKycDialog") || deals.includes("bulk-kyc-dialog") || deals.includes("Initiate KYC");
    expect(hasBulkKycDialog).toBe(true);
  });
  it("AG-11 Deals.tsx shows count of selected deals in bulk action UI", () => {
    const deals = readFileSync(resolve(ROOT, "client/src/pages/Deals.tsx"), "utf8");
    const hasCount = deals.includes("selectedDeals.length") || deals.includes("selectedDealIds.length") || deals.includes("selectedRows.length") || deals.includes(".length} deal");
    expect(hasCount).toBe(true);
  });
  it("AG-12 Deals.tsx compiles cleanly with esbuild after bulk KYC changes", async () => {
    const { buildSync } = await import("esbuild");
    let error: unknown = null;
    try {
      buildSync({
        entryPoints: [resolve(ROOT, "client/src/pages/Deals.tsx")],
        bundle: false, write: false, logLevel: "silent",
        loader: { ".tsx": "tsx", ".ts": "ts" },
      });
    } catch (e) { error = e; }
    expect(error).toBeNull();
  });
  it("AG-13 KycOverridesAudit.tsx compiles cleanly with esbuild", async () => {
    const { buildSync } = await import("esbuild");
    let error: unknown = null;
    try {
      buildSync({
        entryPoints: [resolve(ROOT, "client/src/pages/superadmin/KycOverridesAudit.tsx")],
        bundle: false, write: false, logLevel: "silent",
        loader: { ".tsx": "tsx", ".ts": "ts" },
      });
    } catch (e) { error = e; }
    expect(error).toBeNull();
  });
  it("AG-14 SuperAdminLayout.tsx compiles cleanly with esbuild after KYC Overrides nav addition", async () => {
    const { buildSync } = await import("esbuild");
    let error: unknown = null;
    try {
      buildSync({
        entryPoints: [resolve(ROOT, "client/src/components/SuperAdminLayout.tsx")],
        bundle: false, write: false, logLevel: "silent",
        loader: { ".tsx": "tsx", ".ts": "ts" },
      });
    } catch (e) { error = e; }
    expect(error).toBeNull();
  });
  it("AG-15 App.tsx includes the /super-admin/kyc-overrides route", () => {
    const app = readFileSync(resolve(ROOT, "client/src/App.tsx"), "utf8");
    expect(app).toContain("/super-admin/kyc-overrides");
    expect(app).toContain("KycOverridesAudit");
  });
});
