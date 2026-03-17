
// ─── Section AB: Admin KYC Gate Bypass ───────────────────────────────────────

describe("AB: Admin KYC Gate Bypass (updateStage kycOverride)", () => {
  it("AB-01 updateStage input schema includes kycOverride boolean field", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const inputBlock = deals.slice(deals.indexOf("updateStage: protectedProcedure"), deals.indexOf("updateStage: protectedProcedure") + 600);
    expect(inputBlock).toContain("kycOverride");
    expect(inputBlock).toContain("z.boolean().optional()");
  });

  it("AB-02 updateStage input schema includes kycOverrideJustification with min(10) validation", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const inputBlock = deals.slice(deals.indexOf("updateStage: protectedProcedure"), deals.indexOf("updateStage: protectedProcedure") + 600);
    expect(inputBlock).toContain("kycOverrideJustification");
    expect(inputBlock).toContain("min(10)");
  });

  it("AB-03 override path checks role === admin before proceeding", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 2500);
    expect(gateBlock).toContain("kycOverride");
    expect(gateBlock).toContain("role !== \"admin\"");
    expect(gateBlock).toContain("FORBIDDEN");
  });

  it("AB-04 override path rejects short justification (< 10 chars)", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 2500);
    expect(gateBlock).toContain("kycOverrideJustification");
    expect(gateBlock).toContain("BAD_REQUEST");
    expect(gateBlock).toContain("10 characters");
  });

  it("AB-05 override path calls createAuditLog with action kyc_gate_override", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 2500);
    expect(gateBlock).toContain("createAuditLog");
    expect(gateBlock).toContain("kyc_gate_override");
  });

  it("AB-06 override path calls addDealTimeline with KYC Gate Override title", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 2500);
    expect(gateBlock).toContain("addDealTimeline");
    expect(gateBlock).toContain("KYC Gate Override");
  });

  it("AB-07 override path includes justification in timeline description", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 2500);
    expect(gateBlock).toContain("kycOverrideJustification");
    expect(gateBlock).toContain("Justification:");
  });

  it("AB-08 non-override path still enforces KYC check (approvedKyc query)", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 2500);
    // Both paths present: override branch and normal check branch
    expect(gateBlock).toContain("} else {");
    expect(gateBlock).toContain("approvedKyc");
    expect(gateBlock).toContain("PRECONDITION_FAILED");
  });

  it("AB-09 override metadata includes overriddenBy user ID", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 2500);
    expect(gateBlock).toContain("overriddenBy");
  });

  it("AB-10 deals.ts compiles cleanly with esbuild after override changes", async () => {
    const { buildSync } = await import("esbuild");
    let error: unknown = null;
    try {
      buildSync({
        entryPoints: [resolve(ROOT, "server/routers/deals.ts")],
        bundle: false, write: false, logLevel: "silent",
        target: "node18", format: "cjs", platform: "node",
      });
    } catch (e) { error = e; }
    expect(error).toBeNull();
  });
});

// ─── Section AC: Document Re-upload Flow ─────────────────────────────────────

describe("AC: Document Re-upload Flow (DocumentListPanel)", () => {
  it("AC-01 DocumentVerificationDialog accepts initialDocType prop", () => {
    const kyc = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    const dialogDef = kyc.slice(kyc.indexOf("function DocumentVerificationDialog"), kyc.indexOf("function DocumentVerificationDialog") + 300);
    expect(dialogDef).toContain("initialDocType");
    expect(dialogDef).toContain("string");
  });

  it("AC-02 DocumentVerificationDialog accepts triggerLabel prop", () => {
    const kyc = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    const dialogDef = kyc.slice(kyc.indexOf("function DocumentVerificationDialog"), kyc.indexOf("function DocumentVerificationDialog") + 400);
    expect(dialogDef).toContain("triggerLabel");
  });

  it("AC-03 DocumentVerificationDialog accepts triggerVariant prop", () => {
    const kyc = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    const dialogDef = kyc.slice(kyc.indexOf("function DocumentVerificationDialog"), kyc.indexOf("function DocumentVerificationDialog") + 400);
    expect(dialogDef).toContain("triggerVariant");
  });

  it("AC-04 handleOpenChange skips to upload step when initialDocType is set", () => {
    const kyc = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    const handleBlock = kyc.slice(kyc.indexOf("function handleOpenChange"), kyc.indexOf("function handleOpenChange") + 300);
    expect(handleBlock).toContain("initialDocType");
    expect(handleBlock).toContain("upload");
    expect(handleBlock).toContain("select_type");
  });

  it("AC-05 DocumentListPanel shows Re-upload button for failed documents", () => {
    const kyc = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    const listPanelBlock = kyc.slice(kyc.indexOf("function DocumentListPanel"), kyc.indexOf("function DocumentListPanel") + 3000);
    expect(listPanelBlock).toContain("Re-upload");
    expect(listPanelBlock).toContain("failed");
  });

  it("AC-06 Re-upload button passes doc.documentType as initialDocType", () => {
    const kyc = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    const listPanelBlock = kyc.slice(kyc.indexOf("function DocumentListPanel"), kyc.indexOf("function DocumentListPanel") + 3000);
    expect(listPanelBlock).toContain("initialDocType={doc.documentType}");
  });

  it("AC-07 Re-upload button uses ghost variant", () => {
    const kyc = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    const listPanelBlock = kyc.slice(kyc.indexOf("function DocumentListPanel"), kyc.indexOf("function DocumentListPanel") + 3000);
    expect(listPanelBlock).toContain("ghost");
  });

  it("AC-08 Re-upload button is only shown for failed status (not pending/processing/passed)", () => {
    const kyc = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    const listPanelBlock = kyc.slice(kyc.indexOf("function DocumentListPanel"), kyc.indexOf("function DocumentListPanel") + 3000);
    expect(listPanelBlock).toContain("doc.status === \"failed\"");
  });

  it("AC-09 Re-upload onSuccess invalidates listDocuments query", () => {
    const kyc = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    const listPanelBlock = kyc.slice(kyc.indexOf("function DocumentListPanel"), kyc.indexOf("function DocumentListPanel") + 3000);
    expect(listPanelBlock).toContain("listDocuments.invalidate");
  });

  it("AC-10 KycTab.tsx compiles cleanly with esbuild after re-upload changes", async () => {
    const { buildSync } = await import("esbuild");
    let error: unknown = null;
    try {
      buildSync({
        entryPoints: [resolve(ROOT, "client/src/components/KycTab.tsx")],
        bundle: false, write: false, logLevel: "silent",
        target: "node18", format: "esm", platform: "browser",
        jsx: "automatic",
      });
    } catch (e) { error = e; }
    expect(error).toBeNull();
  });
});

// ─── Section AD: Borrower Expiry Email Notifications ─────────────────────────

describe("AD: Borrower Expiry Email Notifications (30-day warning)", () => {
  it("AD-01 runKycDocExpiryWarnings is exported from kyc-doc-expiry-cron.ts", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    expect(cron).toContain("export async function runKycDocExpiryWarnings");
  });

  it("AD-02 warning function queries documents expiring within 30 days (gte + lte)", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    const warnBlock = cron.slice(cron.indexOf("export async function runKycDocExpiryWarnings"), cron.indexOf("export async function runKycDocExpiryCheck"));
    expect(warnBlock).toContain("gte");
    expect(warnBlock).toContain("lte");
    expect(warnBlock).toContain("in30Days");
  });

  it("AD-03 warning function only processes ID-bearing document types", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    const warnBlock = cron.slice(cron.indexOf("export async function runKycDocExpiryWarnings"), cron.indexOf("export async function runKycDocExpiryCheck"));
    expect(warnBlock).toContain("id_front");
    expect(warnBlock).toContain("passport");
    expect(warnBlock).toContain("drivers_license");
  });

  it("AD-04 warning function skips verifications without subjectEmail", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    const warnBlock = cron.slice(cron.indexOf("export async function runKycDocExpiryWarnings"), cron.indexOf("export async function runKycDocExpiryCheck"));
    expect(warnBlock).toContain("if (!v.subjectEmail) continue");
  });

  it("AD-05 warning function calls sendEmail for each subject with email", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    const warnBlock = cron.slice(cron.indexOf("export async function runKycDocExpiryWarnings"), cron.indexOf("export async function runKycDocExpiryCheck"));
    expect(warnBlock).toContain("sendEmail");
    expect(warnBlock).toContain("to: v.subjectEmail");
  });

  it("AD-06 warning email subject mentions expiring soon", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    const warnBlock = cron.slice(cron.indexOf("export async function runKycDocExpiryWarnings"), cron.indexOf("export async function runKycDocExpiryCheck"));
    expect(warnBlock).toContain("Expiring Soon");
  });

  it("AD-07 warning email HTML includes document type and expiry date", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    const warnBlock = cron.slice(cron.indexOf("export async function runKycDocExpiryWarnings"), cron.indexOf("export async function runKycDocExpiryCheck"));
    expect(warnBlock).toContain("expiresAt");
    expect(warnBlock).toContain("toLocaleDateString");
  });

  it("AD-08 warning email references deal ID when available", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    const warnBlock = cron.slice(cron.indexOf("export async function runKycDocExpiryWarnings"), cron.indexOf("export async function runKycDocExpiryCheck"));
    expect(warnBlock).toContain("v.dealId");
    expect(warnBlock).toContain("Deal #");
  });

  it("AD-09 warning function returns warned count and errors array", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    const warnBlock = cron.slice(cron.indexOf("export async function runKycDocExpiryWarnings"), cron.indexOf("export async function runKycDocExpiryCheck"));
    expect(warnBlock).toContain("warned");
    expect(warnBlock).toContain("errors");
    expect(warnBlock).toContain("return { warned");
  });

  it("AD-10 warning function handles DB unavailability gracefully", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    const warnBlock = cron.slice(cron.indexOf("export async function runKycDocExpiryWarnings"), cron.indexOf("export async function runKycDocExpiryCheck"));
    expect(warnBlock).toContain("DB unavailable");
  });

  it("AD-11 cron job runs both expiry check and warning in parallel", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    const cronBlock = cron.slice(cron.indexOf("export function startKycDocExpiryCron"), cron.length);
    expect(cronBlock).toContain("Promise.all");
    expect(cronBlock).toContain("runKycDocExpiryCheck");
    expect(cronBlock).toContain("runKycDocExpiryWarnings");
  });

  it("AD-12 sendEmail is imported in kyc-doc-expiry-cron.ts", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    expect(cron).toContain("import { sendEmail }");
  });

  it("AD-13 warning function uses isNotNull to filter out null expiresAt", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    const warnBlock = cron.slice(cron.indexOf("export async function runKycDocExpiryWarnings"), cron.indexOf("export async function runKycDocExpiryCheck"));
    expect(warnBlock).toContain("isNotNull");
  });

  it("AD-14 warning function only processes active verifications (approved/in_progress/needs_review)", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    const warnBlock = cron.slice(cron.indexOf("export async function runKycDocExpiryWarnings"), cron.indexOf("export async function runKycDocExpiryCheck"));
    expect(warnBlock).toContain("approved");
    expect(warnBlock).toContain("in_progress");
    expect(warnBlock).toContain("needs_review");
  });

  it("AD-15 kyc-doc-expiry-cron.ts compiles cleanly with esbuild after warning addition", async () => {
    const { buildSync } = await import("esbuild");
    let error: unknown = null;
    try {
      buildSync({
        entryPoints: [resolve(ROOT, "server/kyc-doc-expiry-cron.ts")],
        bundle: false, write: false, logLevel: "silent",
        target: "node18", format: "cjs", platform: "node",
      });
    } catch (e) { error = e; }
    expect(error).toBeNull();
  });
});
