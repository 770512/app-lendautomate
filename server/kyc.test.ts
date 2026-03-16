/**
 * KYC / Identity Verification — Sprint 8 Test Suite
 *
 * Sections:
 *  A  – Schema: kycDocuments table structure and indexes
 *  B  – Schema: kycVerifications table structure
 *  C  – Router: uploadDocument — happy path (ID doc)
 *  D  – Router: uploadDocument — happy path (selfie / liveness)
 *  E  – Router: uploadDocument — tenant isolation
 *  F  – Router: uploadDocument — verification not found
 *  G  – Router: uploadDocument — all document types accepted
 *  H  – Router: uploadDocument — simulation determinism
 *  I  – Router: uploadDocument — idVerified flag updated on pass
 *  J  – Router: uploadDocument — selfieVerified flag updated on pass
 *  K  – Router: listDocuments — returns docs for verification
 *  L  – Router: listDocuments — tenant isolation
 *  M  – Router: listDocuments — ordered by createdAt desc
 *  N  – Router: deleteDocument — pending/review docs can be deleted
 *  O  – Router: deleteDocument — passed docs cannot be deleted
 *  P  – Router: deleteDocument — tenant isolation
 *  Q  – Router: existing procedures — initiate, list, get, updateStatus, getStats
 *  R  – UI: DocumentVerificationDialog component structure
 *  S  – UI: DocumentListPanel component structure
 *  T  – UI: DOC_TYPE_CONFIG completeness
 *  U  – UI: DOC_STATUS_CONFIG completeness
 *  V  – UI: VerificationCard includes document section
 *  W  – UI: KycTab imports and exports
 *  X  – TypeScript: KYC module files compile cleanly
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

const ROOT = resolve(__dirname, "..");
const schema = readFileSync(resolve(ROOT, "drizzle/schema.ts"), "utf8");
const kycRouter = readFileSync(resolve(ROOT, "server/routers/kyc.ts"), "utf8");
const kycTab = readFileSync(resolve(ROOT, "client/src/components/KycTab.tsx"), "utf8");

// ─── A: kycDocuments schema ───────────────────────────────────────────────────

describe("A: kycDocuments schema", () => {
  const block = (() => {
    const start = schema.indexOf("export const kycDocuments");
    const end = schema.indexOf("export type KycDocument");
    return schema.slice(start, end + 200);
  })();

  it("A01 table is defined", () => expect(block).toContain("kycDocuments"));
  it("A02 has id autoincrement PK", () => expect(block).toContain("autoincrement()"));
  it("A03 has tenantId column", () => expect(block).toContain('"tenantId"'));
  it("A04 has verificationId column", () => expect(block).toContain('"verificationId"'));
  it("A05 documentType enum includes id_front", () => expect(block).toContain("id_front"));
  it("A06 documentType enum includes id_back", () => expect(block).toContain("id_back"));
  it("A07 documentType enum includes passport", () => expect(block).toContain("passport"));
  it("A08 documentType enum includes drivers_license", () => expect(block).toContain("drivers_license"));
  it("A09 documentType enum includes selfie", () => expect(block).toContain("selfie"));
  it("A10 documentType enum includes liveness_video", () => expect(block).toContain("liveness_video"));
  it("A11 documentType enum includes proof_of_address", () => expect(block).toContain("proof_of_address"));
  it("A12 documentType enum includes other", () => expect(block).toContain("other"));
  it("A13 has fileKey column", () => expect(block).toContain('"fileKey"'));
  it("A14 has fileUrl column", () => expect(block).toContain('"fileUrl"'));
  it("A15 has status enum with passed/failed/review", () => {
    expect(block).toContain("passed");
    expect(block).toContain("failed");
    expect(block).toContain("review");
  });
  it("A16 has confidenceScore column", () => expect(block).toContain('"confidenceScore"'));
  it("A17 has extractedData column", () => expect(block).toContain('"extractedData"'));
  it("A18 has livenessScore column", () => expect(block).toContain('"livenessScore"'));
  it("A19 has livenessCheckId column", () => expect(block).toContain('"livenessCheckId"'));
  it("A20 has uploadedBy column", () => expect(block).toContain('"uploadedBy"'));
  it("A21 has reviewedBy column", () => expect(block).toContain('"reviewedBy"'));
  it("A22 has createdAt timestamp", () => expect(block).toContain('"createdAt"'));
  it("A23 has updatedAt with onUpdateNow", () => expect(block).toContain("onUpdateNow"));
  it("A24 has tenantId index", () => expect(block).toContain("idx_kyc_docs_tenantId"));
  it("A25 has verificationId index", () => expect(block).toContain("idx_kyc_docs_verificationId"));
  it("A26 has documentType index", () => expect(block).toContain("idx_kyc_docs_type"));
  it("A27 has status index", () => expect(block).toContain("idx_kyc_docs_status"));
  it("A28 exports KycDocument type", () => expect(schema).toContain("export type KycDocument"));
  it("A29 exports InsertKycDocument type", () => expect(schema).toContain("export type InsertKycDocument"));
});

// ─── B: kycVerifications schema ───────────────────────────────────────────────

describe("B: kycVerifications schema", () => {
  const block = (() => {
    const start = schema.indexOf("export const kycVerifications");
    const end = schema.indexOf("export type KycVerification");
    return schema.slice(start, end + 200);
  })();

  it("B01 table is defined", () => expect(block).toContain("kycVerifications"));
  it("B02 has idVerified boolean", () => expect(block).toContain('"idVerified"'));
  it("B03 has selfieVerified boolean", () => expect(block).toContain('"selfieVerified"'));
  it("B04 has addressVerified boolean", () => expect(block).toContain('"addressVerified"'));
  it("B05 has watchlistHit boolean", () => expect(block).toContain('"watchlistHit"'));
  it("B06 has status enum", () => expect(block).toContain("in_progress"));
  it("B07 has riskLevel enum", () => expect(block).toContain("riskLevel"));
  it("B08 exports KycVerification type", () => expect(schema).toContain("export type KycVerification"));
});

// ─── C: uploadDocument — ID document happy path ───────────────────────────────

describe("C: uploadDocument — ID document happy path", () => {
  const block = (() => {
    const start = kycRouter.indexOf("uploadDocument: protectedProcedure");
    const end = kycRouter.indexOf("listDocuments: protectedProcedure");
    return kycRouter.slice(start, end);
  })();

  it("C01 procedure is defined", () => expect(block).toContain("uploadDocument: protectedProcedure"));
  it("C02 validates verificationId as int", () => expect(block).toContain("verificationId: z.number().int()"));
  it("C03 validates documentType enum", () => expect(block).toContain("z.enum([\"id_front\""));
  it("C04 validates fileUrl as URL", () => expect(block).toContain("z.string().url()"));
  it("C05 validates fileKey as non-empty string", () => expect(block).toContain("z.string().min(1)"));
  it("C06 checks tenant ownership of verification", () => expect(block).toContain("eq(kycVerifications.tenantId, tenantId)"));
  it("C07 throws NOT_FOUND for missing verification", () => expect(block).toContain("\"NOT_FOUND\""));
  it("C08 inserts into kycDocuments", () => expect(block).toContain("db.insert(kycDocuments)"));
  it("C09 returns status", () => expect(block).toContain("status: sim.status"));
  it("C10 returns confidenceScore", () => expect(block).toContain("confidenceScore: sim.confidenceScore"));
  it("C11 returns extractedData parsed as JSON", () => expect(block).toContain("JSON.parse(sim.extractedData)"));
  it("C12 returns failureReason", () => expect(block).toContain("failureReason"));
  it("C13 returns inserted document id", () => expect(block).toContain("Number(result.insertId)"));
});

// ─── D: uploadDocument — selfie / liveness happy path ────────────────────────

describe("D: uploadDocument — selfie/liveness check", () => {
  const block = (() => {
    const start = kycRouter.indexOf("uploadDocument: protectedProcedure");
    const end = kycRouter.indexOf("listDocuments: protectedProcedure");
    return kycRouter.slice(start, end);
  })();

  it("D01 detects selfie document type", () => expect(block).toContain("documentType === \"selfie\""));
  it("D02 detects liveness_video document type", () => expect(block).toContain("documentType === \"liveness_video\""));
  it("D03 generates livenessCheckId for selfie", () => expect(block).toContain("lc_sim_"));
  it("D04 returns livenessScore for selfie", () => expect(block).toContain("livenessScore: sim.livenessScore"));
  it("D05 simulation includes liveness failure reason", () => expect(block).toContain("Liveness check failed"));
  it("D06 simulation includes liveness confidence threshold message", () => expect(block).toContain("Liveness confidence below threshold"));
});

// ─── E: uploadDocument — tenant isolation ────────────────────────────────────

describe("E: uploadDocument — tenant isolation", () => {
  const block = (() => {
    const start = kycRouter.indexOf("uploadDocument: protectedProcedure");
    const end = kycRouter.indexOf("listDocuments: protectedProcedure");
    return kycRouter.slice(start, end);
  })();

  it("E01 uses ctx.user.tenantId for tenant check", () => expect(block).toContain("ctx.user.tenantId ?? ctx.user.id"));
  it("E02 filters verification by tenantId", () => expect(block).toContain("eq(kycVerifications.tenantId, tenantId)"));
  it("E03 stores tenantId on inserted document", () => expect(block).toContain("tenantId,\n        verificationId:"));
});

// ─── F: uploadDocument — verification not found ───────────────────────────────

describe("F: uploadDocument — verification not found", () => {
  const block = (() => {
    const start = kycRouter.indexOf("uploadDocument: protectedProcedure");
    const end = kycRouter.indexOf("listDocuments: protectedProcedure");
    return kycRouter.slice(start, end);
  })();

  it("F01 throws NOT_FOUND when verification missing", () => expect(block).toContain("Verification not found"));
  it("F02 uses TRPCError NOT_FOUND code", () => {
    const errIdx = block.indexOf("Verification not found");
    const surrounding = block.slice(Math.max(0, errIdx - 100), errIdx + 50);
    expect(surrounding).toContain("NOT_FOUND");
  });
});

// ─── G: uploadDocument — all document types accepted ─────────────────────────

describe("G: uploadDocument — all document types", () => {
  const block = (() => {
    const start = kycRouter.indexOf("uploadDocument: protectedProcedure");
    const end = kycRouter.indexOf("listDocuments: protectedProcedure");
    return kycRouter.slice(start, end);
  })();

  const allTypes = ["id_front", "id_back", "passport", "drivers_license", "selfie", "liveness_video", "proof_of_address", "other"];
  allTypes.forEach((t) => {
    it(`G: accepts documentType "${t}"`, () => expect(block).toContain(`"${t}"`));
  });
});

// ─── H: uploadDocument — simulation determinism ───────────────────────────────

describe("H: uploadDocument — simulation determinism", () => {
  const block = (() => {
    const start = kycRouter.indexOf("uploadDocument: protectedProcedure");
    const end = kycRouter.indexOf("listDocuments: protectedProcedure");
    return kycRouter.slice(start, end);
  })();

  it("H01 uses seed based on fileKey and documentType length", () => expect(block).toContain("fileKey.length + input.documentType.length"));
  it("H02 seed is modulo 4 (4 simulation outcomes)", () => expect(block).toContain("% 4"));
  it("H03 simulation array has 4 entries", () => {
    const arrStart = block.indexOf("const simResults = [");
    const arrEnd = block.indexOf("];", arrStart);
    const arr = block.slice(arrStart, arrEnd);
    const entries = arr.split("{ status:").length - 1;
    expect(entries).toBe(4);
  });
  it("H04 simulation includes passed outcome", () => expect(block).toContain("\"passed\" as const"));
  it("H05 simulation includes review outcome", () => expect(block).toContain("\"review\" as const"));
  it("H06 simulation includes failed outcome", () => expect(block).toContain("\"failed\" as const"));
});

// ─── I: idVerified flag updated on ID doc pass ────────────────────────────────

describe("I: idVerified flag updated on pass", () => {
  const block = (() => {
    const start = kycRouter.indexOf("uploadDocument: protectedProcedure");
    const end = kycRouter.indexOf("listDocuments: protectedProcedure");
    return kycRouter.slice(start, end);
  })();

  it("I01 updates idVerified when non-selfie doc passes", () => expect(block).toContain("idVerified: true"));
  it("I02 only updates when status is passed", () => {
    const updateIdx = block.indexOf("idVerified: true");
    const surrounding = block.slice(Math.max(0, updateIdx - 200), updateIdx + 50);
    expect(surrounding).toContain("sim.status === \"passed\"");
    expect(surrounding).toContain("!isSelfie");
  });
  it("I03 updates the correct verification by id", () => {
    const updateIdx = block.indexOf("idVerified: true");
    const surrounding = block.slice(Math.max(0, updateIdx - 200), updateIdx + 100);
    expect(surrounding).toContain("eq(kycVerifications.id, input.verificationId)");
  });
});

// ─── J: selfieVerified flag updated on selfie pass ───────────────────────────

describe("J: selfieVerified flag updated on pass", () => {
  const block = (() => {
    const start = kycRouter.indexOf("uploadDocument: protectedProcedure");
    const end = kycRouter.indexOf("listDocuments: protectedProcedure");
    return kycRouter.slice(start, end);
  })();

  it("J01 updates selfieVerified when selfie passes", () => expect(block).toContain("selfieVerified: true"));
  it("J02 only updates when status is passed and isSelfie", () => {
    const updateIdx = block.indexOf("selfieVerified: true");
    const surrounding = block.slice(Math.max(0, updateIdx - 200), updateIdx + 50);
    expect(surrounding).toContain("isSelfie && sim.status === \"passed\"");
  });
});

// ─── K: listDocuments ─────────────────────────────────────────────────────────

describe("K: listDocuments procedure", () => {
  const block = (() => {
    const start = kycRouter.indexOf("listDocuments: protectedProcedure");
    const end = kycRouter.indexOf("deleteDocument: protectedProcedure");
    return kycRouter.slice(start, end);
  })();

  it("K01 procedure is defined", () => expect(block).toContain("listDocuments: protectedProcedure"));
  it("K02 validates verificationId", () => expect(block).toContain("verificationId: z.number().int()"));
  it("K03 checks tenant ownership of verification", () => expect(block).toContain("eq(kycVerifications.tenantId, tenantId)"));
  it("K04 throws NOT_FOUND for missing verification", () => expect(block).toContain("NOT_FOUND"));
  it("K05 queries kycDocuments table", () => expect(block).toContain("from(kycDocuments)"));
  it("K06 filters by verificationId", () => expect(block).toContain("eq(kycDocuments.verificationId, input.verificationId)"));
  it("K07 filters by tenantId", () => expect(block).toContain("eq(kycDocuments.tenantId, tenantId)"));
  it("K08 orders by createdAt desc", () => expect(block).toContain("desc(kycDocuments.createdAt)"));
  it("K09 parses extractedData JSON", () => expect(block).toContain("JSON.parse(d.extractedData)"));
});

// ─── L: listDocuments — tenant isolation ─────────────────────────────────────

describe("L: listDocuments — tenant isolation", () => {
  const block = (() => {
    const start = kycRouter.indexOf("listDocuments: protectedProcedure");
    const end = kycRouter.indexOf("deleteDocument: protectedProcedure");
    return kycRouter.slice(start, end);
  })();

  it("L01 filters kycDocuments by tenantId", () => expect(block).toContain("eq(kycDocuments.tenantId, tenantId)"));
  it("L02 verifies verification ownership before listing docs", () => {
    const verifyIdx = block.indexOf("eq(kycVerifications.tenantId, tenantId)");
    const listIdx = block.indexOf("from(kycDocuments)");
    expect(verifyIdx).toBeGreaterThan(-1);
    expect(listIdx).toBeGreaterThan(verifyIdx);
  });
});

// ─── M: listDocuments — ordering ─────────────────────────────────────────────

describe("M: listDocuments — ordering", () => {
  const block = (() => {
    const start = kycRouter.indexOf("listDocuments: protectedProcedure");
    const end = kycRouter.indexOf("deleteDocument: protectedProcedure");
    return kycRouter.slice(start, end);
  })();

  it("M01 orders by createdAt descending", () => expect(block).toContain("desc(kycDocuments.createdAt)"));
});

// ─── N: deleteDocument — allowed statuses ────────────────────────────────────

describe("N: deleteDocument — pending/review docs can be deleted", () => {
  const block = (() => {
    const start = kycRouter.indexOf("deleteDocument: protectedProcedure");
    const end = kycRouter.indexOf("// Stats for a deal or overall");
    return kycRouter.slice(start, end);
  })();

  it("N01 procedure is defined", () => expect(block).toContain("deleteDocument: protectedProcedure"));
  it("N02 validates documentId as int", () => expect(block).toContain("documentId: z.number().int()"));
  it("N03 queries kycDocuments by id and tenantId", () => {
    expect(block).toContain("eq(kycDocuments.id, input.documentId)");
    expect(block).toContain("eq(kycDocuments.tenantId, tenantId)");
  });
  it("N04 throws NOT_FOUND for missing doc", () => expect(block).toContain("NOT_FOUND"));
  it("N05 deletes document from kycDocuments", () => expect(block).toContain("db.delete(kycDocuments)"));
  it("N06 returns success: true", () => expect(block).toContain("success: true"));
});

// ─── O: deleteDocument — passed docs cannot be deleted ───────────────────────

describe("O: deleteDocument — passed docs blocked", () => {
  const block = (() => {
    const start = kycRouter.indexOf("deleteDocument: protectedProcedure");
    const end = kycRouter.indexOf("// Stats for a deal or overall");
    return kycRouter.slice(start, end);
  })();

  it("O01 throws BAD_REQUEST when doc is passed", () => expect(block).toContain("Cannot delete a passed document"));
  it("O02 checks doc.status === passed", () => expect(block).toContain("doc.status === \"passed\""));
  it("O03 uses BAD_REQUEST error code", () => {
    const errIdx = block.indexOf("Cannot delete a passed document");
    const surrounding = block.slice(Math.max(0, errIdx - 100), errIdx + 50);
    expect(surrounding).toContain("BAD_REQUEST");
  });
});

// ─── P: deleteDocument — tenant isolation ────────────────────────────────────

describe("P: deleteDocument — tenant isolation", () => {
  const block = (() => {
    const start = kycRouter.indexOf("deleteDocument: protectedProcedure");
    const end = kycRouter.indexOf("// Stats for a deal or overall");
    return kycRouter.slice(start, end);
  })();

  it("P01 filters by tenantId when fetching doc", () => expect(block).toContain("eq(kycDocuments.tenantId, tenantId)"));
  it("P02 throws NOT_FOUND if doc belongs to different tenant", () => expect(block).toContain("NOT_FOUND"));
});

// ─── Q: existing KYC procedures ───────────────────────────────────────────────

describe("Q: existing KYC procedures", () => {
  it("Q01 initiate procedure exists", () => expect(kycRouter).toContain("initiate: protectedProcedure"));
  it("Q02 list procedure exists", () => expect(kycRouter).toContain("list: protectedProcedure"));
  it("Q03 get procedure exists", () => expect(kycRouter).toContain("get: protectedProcedure"));
  it("Q04 updateStatus procedure exists", () => expect(kycRouter).toContain("updateStatus: protectedProcedure"));
  it("Q05 getStats procedure exists", () => expect(kycRouter).toContain("getStats: protectedProcedure"));
  it("Q06 uploadDocument procedure exists", () => expect(kycRouter).toContain("uploadDocument: protectedProcedure"));
  it("Q07 listDocuments procedure exists", () => expect(kycRouter).toContain("listDocuments: protectedProcedure"));
  it("Q08 deleteDocument procedure exists", () => expect(kycRouter).toContain("deleteDocument: protectedProcedure"));
  it("Q09 imports kycDocuments from schema", () => expect(kycRouter).toContain("kycDocuments"));
  it("Q10 imports kycVerifications from schema", () => expect(kycRouter).toContain("kycVerifications"));
});

// ─── R: DocumentVerificationDialog UI ────────────────────────────────────────

describe("R: DocumentVerificationDialog component", () => {
  const block = (() => {
    const start = kycTab.indexOf("function DocumentVerificationDialog");
    const end = kycTab.indexOf("function DocumentListPanel");
    return kycTab.slice(start, end);
  })();

  it("R01 component is defined", () => expect(block).toContain("function DocumentVerificationDialog"));
  it("R02 accepts verificationId prop", () => expect(block).toContain("verificationId: number"));
  it("R03 accepts onSuccess callback", () => expect(block).toContain("onSuccess: () => void"));
  it("R04 has select_type step", () => expect(block).toContain("select_type"));
  it("R05 has upload step", () => expect(block).toContain("\"upload\""));
  it("R06 has result step", () => expect(block).toContain("\"result\""));
  it("R07 uses trpc.kyc.uploadDocument.useMutation", () => expect(block).toContain("trpc.kyc.uploadDocument.useMutation"));
  it("R08 has file input with accept attribute", () => expect(block).toContain("accept=\"image/*,.pdf\""));
  it("R09 enforces 15 MB file size limit", () => expect(block).toContain("15 * 1024 * 1024"));
  it("R10 shows progress bar during upload", () => expect(block).toContain("Progress"));
  it("R11 shows confidence score in result", () => expect(block).toContain("confidenceScore"));
  it("R12 shows liveness score for selfie types", () => expect(block).toContain("livenessScore"));
  it("R13 shows extracted data table", () => expect(block).toContain("Extracted from Document"));
  it("R14 shows failure reason on failure", () => expect(block).toContain("failureReason"));
  it("R15 has Upload Another button in result step", () => expect(block).toContain("Upload Another"));
  it("R16 has Done button in result step", () => expect(block).toContain("Done"));
  it("R17 has Back button in upload step", () => expect(block).toContain("Back"));
  it("R18 has Continue button in select_type step", () => expect(block).toContain("Continue"));
  it("R19 uses DialogTrigger with Upload ID / Selfie label", () => expect(block).toContain("Upload ID / Selfie"));
  it("R20 uses Scan icon on trigger button", () => expect(block).toContain("Scan"));
});

// ─── S: DocumentListPanel UI ─────────────────────────────────────────────────

describe("S: DocumentListPanel component", () => {
  const block = (() => {
    const start = kycTab.indexOf("function DocumentListPanel");
    const end = kycTab.indexOf("// \u2500\u2500\u2500 Initiate Dialog");
    return kycTab.slice(start, end);
  })();

  it("S01 component is defined", () => expect(block).toContain("function DocumentListPanel"));
  it("S02 accepts verificationId prop", () => expect(block).toContain("verificationId: number"));
  it("S03 accepts onRefresh callback", () => expect(block).toContain("onRefresh: () => void"));
  it("S04 uses trpc.kyc.listDocuments.useQuery", () => expect(block).toContain("trpc.kyc.listDocuments.useQuery"));
  it("S05 uses trpc.kyc.deleteDocument.useMutation", () => expect(block).toContain("trpc.kyc.deleteDocument.useMutation"));
  it("S06 shows loading state", () => expect(block).toContain("isLoading"));
  it("S07 shows empty state message", () => expect(block).toContain("No documents uploaded yet"));
  it("S08 shows confidence score per document", () => expect(block).toContain("confidenceScore"));
  it("S09 shows status badge per document", () => expect(block).toContain("dsc.label"));
  it("S10 shows delete button for non-passed docs", () => expect(block).toContain("Trash2"));
  it("S11 delete button not shown for passed docs", () => expect(block).toContain("doc.status !== \"passed\""));
  it("S12 invalidates listDocuments query on delete success", () => expect(block).toContain("utils.kyc.listDocuments.invalidate"));
  it("S13 calls onRefresh after delete", () => expect(block).toContain("onRefresh()"));
});

// ─── T: DOC_TYPE_CONFIG completeness ─────────────────────────────────────────

describe("T: DOC_TYPE_CONFIG completeness", () => {
  const block = (() => {
    const start = kycTab.indexOf("const DOC_TYPE_CONFIG");
    const end = kycTab.indexOf("const DOC_STATUS_CONFIG");
    return kycTab.slice(start, end);
  })();

  const types = ["id_front", "id_back", "passport", "drivers_license", "selfie", "liveness_video", "proof_of_address", "other"];
  types.forEach((t) => {
    it(`T: DOC_TYPE_CONFIG has entry for "${t}"`, () => expect(block).toContain(`${t}:`));
  });

  it("T09 selfie has isSelfie: true", () => {
    const selfieEntry = block.slice(block.indexOf("selfie:"), block.indexOf("liveness_video:"));
    expect(selfieEntry).toContain("isSelfie: true");
  });
  it("T10 liveness_video has isSelfie: true", () => {
    const livenessEntry = block.slice(block.indexOf("liveness_video:"), block.indexOf("proof_of_address:"));
    expect(livenessEntry).toContain("isSelfie: true");
  });
  it("T11 id_front has isSelfie: false", () => {
    const idFrontEntry = block.slice(block.indexOf("id_front:"), block.indexOf("id_back:"));
    expect(idFrontEntry).toContain("isSelfie: false");
  });
});

// ─── U: DOC_STATUS_CONFIG completeness ───────────────────────────────────────

describe("U: DOC_STATUS_CONFIG completeness", () => {
  const block = (() => {
    const start = kycTab.indexOf("const DOC_STATUS_CONFIG");
    const end = kycTab.indexOf("// \u2500\u2500\u2500 Document Verification Dialog");
    return kycTab.slice(start, end);
  })();

  const statuses = ["pending", "processing", "passed", "failed", "review"];
  statuses.forEach((s) => {
    it(`U: DOC_STATUS_CONFIG has entry for "${s}"`, () => expect(block).toContain(`${s}:`));
  });
  it("U06 passed has emerald color", () => expect(block).toContain("emerald"));
  it("U07 failed has red color", () => expect(block).toContain("red"));
  it("U08 review has amber color", () => expect(block).toContain("amber"));
});

// ─── V: VerificationCard includes document section ───────────────────────────

describe("V: VerificationCard includes document section", () => {
  const block = (() => {
    const start = kycTab.indexOf("function VerificationCard");
    const end = kycTab.indexOf("// \u2500\u2500\u2500 Main KycTab");
    return kycTab.slice(start, end);
  })();

  it("V01 VerificationCard is defined", () => expect(block).toContain("function VerificationCard"));
  it("V02 includes DocumentVerificationDialog", () => expect(block).toContain("DocumentVerificationDialog"));
  it("V03 includes DocumentListPanel", () => expect(block).toContain("DocumentListPanel"));
  it("V04 shows Identity Documents section header", () => expect(block).toContain("Identity Documents"));
  it("V05 passes verificationId to DocumentVerificationDialog", () => expect(block).toContain("verificationId={v.id}"));
  it("V06 passes verificationId to DocumentListPanel", () => expect(block).toContain("verificationId={v.id}"));
  it("V07 passes onRefresh to DocumentListPanel", () => expect(block).toContain("onRefresh={onRefresh}"));
});

// ─── W: KycTab imports and exports ───────────────────────────────────────────

describe("W: KycTab imports and exports", () => {
  it("W01 imports useRef", () => expect(kycTab).toContain("useRef"));
  it("W02 imports Progress component", () => expect(kycTab).toContain("Progress"));
  it("W03 imports Upload icon", () => expect(kycTab).toContain("Upload"));
  it("W04 imports Camera icon", () => expect(kycTab).toContain("Camera"));
  it("W05 imports FileImage icon", () => expect(kycTab).toContain("FileImage"));
  it("W06 imports Trash2 icon", () => expect(kycTab).toContain("Trash2"));
  it("W07 imports ChevronRight icon", () => expect(kycTab).toContain("ChevronRight"));
  it("W08 imports Scan icon", () => expect(kycTab).toContain("Scan"));
  it("W09 exports KycTab", () => expect(kycTab).toContain("export function KycTab"));
});

// ─── X: TypeScript compilation ───────────────────────────────────────────────

describe("X: TypeScript — KYC module files compile cleanly", () => {
  it("X01 kyc.ts has no syntax errors (esbuild check)", async () => {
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

  it("X02 KycTab.tsx has no syntax errors (esbuild check)", async () => {
    const { buildSync } = await import("esbuild");
    let error: unknown = null;
    try {
      buildSync({
        entryPoints: [resolve(ROOT, "client/src/components/KycTab.tsx")],
        bundle: false, write: false, logLevel: "silent",
        target: "es2020", format: "esm", jsx: "automatic",
      });
    } catch (e) { error = e; }
    expect(error).toBeNull();
  });

  it("X03 DealDetail.tsx borrowerId cast is present", () => {
    const dealDetail = readFileSync(resolve(ROOT, "client/src/pages/DealDetail.tsx"), "utf8");
    expect(dealDetail).toContain("(deal as any).borrowerId");
  });

  it("X04 kycDocuments is imported in kyc.ts", () => {
    expect(kycRouter).toContain("kycDocuments } from \"../../drizzle/schema\"");
  });
});
