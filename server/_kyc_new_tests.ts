
// ─── Y: S3 real upload — uploadToS3 procedure ────────────────────────────────
describe("Y: S3 real upload — uploadToS3 procedure", () => {
  it("Y01 uploadToS3 procedure is defined in kyc router", () => {
    expect(kycRouter).toContain("uploadToS3:");
  });
  it("Y02 uploadToS3 accepts base64Data, fileName, mimeType, documentType", () => {
    const block = kycRouter.slice(kycRouter.indexOf("uploadToS3:"), kycRouter.indexOf("uploadToS3:") + 800);
    expect(block).toContain("base64Data");
    expect(block).toContain("fileName");
    expect(block).toContain("mimeType");
    expect(block).toContain("documentType");
  });
  it("Y03 uploadToS3 calls storagePut", () => {
    const block = kycRouter.slice(kycRouter.indexOf("uploadToS3:"), kycRouter.indexOf("uploadToS3:") + 1500);
    expect(block).toContain("storagePut");
  });
  it("Y04 uploadToS3 returns fileKey and fileUrl", () => {
    const block = kycRouter.slice(kycRouter.indexOf("uploadToS3:"), kycRouter.indexOf("uploadToS3:") + 1500);
    expect(block).toContain("fileKey");
    expect(block).toContain("fileUrl");
  });
  it("Y05 storagePut is imported in kyc.ts", () => {
    expect(kycRouter).toContain("storagePut");
    expect(kycRouter).toContain("../storage");
  });
  it("Y06 uploadToS3 uses Buffer.from with base64 encoding", () => {
    const block = kycRouter.slice(kycRouter.indexOf("uploadToS3:"), kycRouter.indexOf("uploadToS3:") + 1500);
    expect(block).toContain("Buffer.from");
    expect(block).toContain("base64");
  });
  it("Y07 uploadToS3 builds a kyc-specific S3 key path", () => {
    const block = kycRouter.slice(kycRouter.indexOf("uploadToS3:"), kycRouter.indexOf("uploadToS3:") + 1500);
    expect(block).toMatch(/kyc.*documents|kyc-documents|kyc\//);
  });
  it("Y08 DocumentVerificationDialog uses uploadToS3 mutation", () => {
    const kycTab = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    const dialogBlock = kycTab.slice(kycTab.indexOf("function DocumentVerificationDialog"), kycTab.indexOf("function DocumentVerificationDialog") + 4000);
    expect(dialogBlock).toContain("uploadToS3");
  });
  it("Y09 DocumentVerificationDialog passes fileKey and fileUrl to uploadDocument", () => {
    const kycTab = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    const dialogBlock = kycTab.slice(kycTab.indexOf("function DocumentVerificationDialog"), kycTab.indexOf("function DocumentVerificationDialog") + 4000);
    expect(dialogBlock).toContain("fileKey");
    expect(dialogBlock).toContain("fileUrl");
  });
  it("Y10 DocumentVerificationDialog shows upload progress state", () => {
    const kycTab = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    const dialogBlock = kycTab.slice(kycTab.indexOf("function DocumentVerificationDialog"), kycTab.indexOf("function DocumentVerificationDialog") + 4000);
    expect(dialogBlock).toMatch(/uploading|Uploading|isUploading/);
  });
});

// ─── Z: Document expiry — schema, cron, and badge ────────────────────────────
describe("Z: Document expiry — schema, cron, and badge", () => {
  it("Z01 kycDocuments schema has expiresAt column", () => {
    const schema = readFileSync(resolve(ROOT, "drizzle/schema.ts"), "utf8");
    const kycDocBlock = schema.slice(schema.indexOf("export const kycDocuments"), schema.indexOf("export const kycDocuments") + 2000);
    expect(kycDocBlock).toContain("expiresAt");
  });
  it("Z02 kycDocuments schema has idx_kyc_docs_expiresAt index", () => {
    const schema = readFileSync(resolve(ROOT, "drizzle/schema.ts"), "utf8");
    const kycDocBlock = schema.slice(schema.indexOf("export const kycDocuments"), schema.indexOf("export const kycDocuments") + 2000);
    expect(kycDocBlock).toContain("idx_kyc_docs_expiresAt");
  });
  it("Z03 kyc-doc-expiry-cron.ts exists", () => {
    const exists = existsSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"));
    expect(exists).toBe(true);
  });
  it("Z04 cron file exports runKycDocExpiryCheck function", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    expect(cron).toContain("export async function runKycDocExpiryCheck");
  });
  it("Z05 cron file exports startKycDocExpiryCron function", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    expect(cron).toContain("export function startKycDocExpiryCron");
  });
  it("Z06 cron job runs daily at 07:00", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    expect(cron).toContain("0 7 * * *");
  });
  it("Z07 cron queries documents with expiresAt in the past", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    expect(cron).toContain("lt(kycDocuments.expiresAt, now)");
  });
  it("Z08 cron filters only ID-bearing document types", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    expect(cron).toContain("id_front");
    expect(cron).toContain("passport");
    expect(cron).toContain("drivers_license");
  });
  it("Z09 cron sets verification status to expired", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    expect(cron).toContain("status: \"expired\"");
  });
  it("Z10 cron only flags active verifications (approved/in_progress/needs_review)", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    expect(cron).toContain("\"approved\"");
    expect(cron).toContain("\"in_progress\"");
    expect(cron).toContain("\"needs_review\"");
  });
  it("Z11 cron calls notifyOwner with expiry details", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    expect(cron).toContain("notifyOwner");
    expect(cron).toContain("expired");
  });
  it("Z12 cron returns processed, expired, errors summary", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    expect(cron).toContain("processed");
    expect(cron).toContain("expired");
    expect(cron).toContain("errors");
  });
  it("Z13 cron handles empty result gracefully (no expired docs)", () => {
    const cron = readFileSync(resolve(ROOT, "server/kyc-doc-expiry-cron.ts"), "utf8");
    expect(cron).toContain("No expired documents found");
  });
  it("Z14 startKycDocExpiryCron is registered in _core/index.ts", () => {
    const index = readFileSync(resolve(ROOT, "server/_core/index.ts"), "utf8");
    expect(index).toContain("startKycDocExpiryCron");
    expect(index).toContain("kyc-doc-expiry-cron");
  });
  it("Z15 cron file compiles cleanly with esbuild", async () => {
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
  it("Z16 DocumentListPanel shows AlertTriangle for expired documents", () => {
    const kycTab = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    expect(kycTab).toContain("AlertTriangle");
    expect(kycTab).toContain("Expired");
  });
  it("Z17 DocumentListPanel shows amber warning for documents expiring within 30 days", () => {
    const kycTab = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    expect(kycTab).toContain("daysLeft <= 30");
    expect(kycTab).toContain("amber");
  });
  it("Z18 DocumentListPanel shows red badge for already-expired documents", () => {
    const kycTab = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    expect(kycTab).toContain("daysLeft <= 0");
    expect(kycTab).toContain("text-red-600");
  });
  it("Z19 expiry badge shows tooltip with expiry date", () => {
    const kycTab = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    expect(kycTab).toContain("toLocaleDateString");
    expect(kycTab).toContain("Expires");
  });
  it("Z20 AlertTriangle is imported from lucide-react in KycTab", () => {
    const kycTab = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");
    const importLine = kycTab.slice(0, 500);
    expect(importLine).toContain("AlertTriangle");
  });
});

// ─── AA2: KYC gate on deal stage transitions ─────────────────────────────────
describe("AA2: KYC gate — block stage transitions past underwriting", () => {
  it("AA2-01 deals.ts imports kycVerifications from schema", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    expect(deals).toContain("kycVerifications");
    expect(deals).toContain("../../drizzle/schema");
  });
  it("AA2-02 KYC_GATED_STAGES includes approved, conditional_approval, clear_to_close, closing, funded", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 300);
    expect(gateBlock).toContain("approved");
    expect(gateBlock).toContain("conditional_approval");
    expect(gateBlock).toContain("clear_to_close");
    expect(gateBlock).toContain("closing");
    expect(gateBlock).toContain("funded");
  });
  it("AA2-03 gate checks status = approved", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 1200);
    expect(gateBlock).toContain("\"approved\"");
  });
  it("AA2-04 gate checks idVerified = true", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 1200);
    expect(gateBlock).toContain("idVerified");
    expect(gateBlock).toContain("true");
  });
  it("AA2-05 gate checks selfieVerified = true", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 1200);
    expect(gateBlock).toContain("selfieVerified");
    expect(gateBlock).toContain("true");
  });
  it("AA2-06 gate throws PRECONDITION_FAILED when no approved KYC found", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 1500);
    expect(gateBlock).toContain("PRECONDITION_FAILED");
  });
  it("AA2-07 error message mentions KYC tab", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 1500);
    expect(gateBlock).toContain("KYC tab");
  });
  it("AA2-08 gate is placed before the updateData block (pre-mutation guard)", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const kycGatePos = deals.indexOf("KYC_GATED_STAGES");
    const updateDataPos = deals.indexOf("const updateData: Record<string, unknown>");
    expect(kycGatePos).toBeLessThan(updateDataPos);
  });
  it("AA2-09 gate is placed after the stage transition validation", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const stageValidationPos = deals.indexOf("isValidStageTransition");
    const kycGatePos = deals.indexOf("KYC_GATED_STAGES");
    expect(kycGatePos).toBeGreaterThan(stageValidationPos);
  });
  it("AA2-10 gate uses tenantId for tenant isolation", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 1200);
    expect(gateBlock).toContain("tenantId");
  });
  it("AA2-11 gate uses dealId to scope the KYC lookup to the current deal", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 1200);
    expect(gateBlock).toContain("dealId");
  });
  it("AA2-12 gate uses .limit(1) for efficient single-record lookup", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 1200);
    expect(gateBlock).toContain(".limit(1)");
  });
  it("AA2-13 deals.ts compiles cleanly with esbuild after KYC gate addition", async () => {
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
  it("AA2-14 gate does not block application, processing, or underwriting stages", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 300);
    // These stages should NOT be in the gated list
    expect(gateBlock).not.toContain("\"application\"");
    expect(gateBlock).not.toContain("\"processing\"");
    expect(gateBlock).not.toContain("\"underwriting\"");
  });
  it("AA2-15 gate handles DB unavailability gracefully (skips gate if db is null)", () => {
    const deals = readFileSync(resolve(ROOT, "server/routers/deals.ts"), "utf8");
    const gateBlock = deals.slice(deals.indexOf("KYC_GATED_STAGES"), deals.indexOf("KYC_GATED_STAGES") + 1500);
    expect(gateBlock).toContain("if (db)");
  });
});
