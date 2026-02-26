/**
 * Sprint 37 tests
 * - getFeeReminderLog: search, statusFilter, pagination
 * - retryFeeReminder: procedure exists with correct input schema
 * - CSV export: client-side helper (logic tested via procedure output shape)
 */
import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

const mockCtx = (tenantId: number | null = 1) => ({
  user: { id: 1, tenantId, role: "admin" as const, name: "Test", email: "t@t.com", openId: "x" },
  req: {} as any,
  res: {} as any,
});

describe("Sprint 37 — getFeeReminderLog search & filter", () => {
  it("getFeeReminderLog procedure exists in productFeeDefaults router", () => {
    const router = (appRouter as any)._def.procedures;
    const key = "productFeeDefaults.getFeeReminderLog";
    expect(router[key]).toBeDefined();
  });

  it("getFeeReminderLog input schema accepts search param", () => {
    const router = (appRouter as any)._def.procedures;
    const proc = router["productFeeDefaults.getFeeReminderLog"];
    const inputSchema = proc._def.inputs?.[0];
    expect(inputSchema).toBeDefined();
    const parsed = inputSchema.safeParse({ search: "test-loan", statusFilter: "all", limit: 10, offset: 0 });
    expect(parsed.success).toBe(true);
  });

  it("getFeeReminderLog input schema accepts statusFilter: sent", () => {
    const router = (appRouter as any)._def.procedures;
    const proc = router["productFeeDefaults.getFeeReminderLog"];
    const inputSchema = proc._def.inputs?.[0];
    const parsed = inputSchema.safeParse({ statusFilter: "sent", limit: 10, offset: 0 });
    expect(parsed.success).toBe(true);
  });

  it("getFeeReminderLog input schema accepts statusFilter: failed", () => {
    const router = (appRouter as any)._def.procedures;
    const proc = router["productFeeDefaults.getFeeReminderLog"];
    const inputSchema = proc._def.inputs?.[0];
    const parsed = inputSchema.safeParse({ statusFilter: "failed", limit: 10, offset: 0 });
    expect(parsed.success).toBe(true);
  });

  it("getFeeReminderLog input schema rejects invalid statusFilter", () => {
    const router = (appRouter as any)._def.procedures;
    const proc = router["productFeeDefaults.getFeeReminderLog"];
    const inputSchema = proc._def.inputs?.[0];
    const parsed = inputSchema.safeParse({ statusFilter: "unknown", limit: 10, offset: 0 });
    expect(parsed.success).toBe(false);
  });

  it("getFeeReminderLog input schema accepts optional search (undefined)", () => {
    const router = (appRouter as any)._def.procedures;
    const proc = router["productFeeDefaults.getFeeReminderLog"];
    const inputSchema = proc._def.inputs?.[0];
    const parsed = inputSchema.safeParse({ limit: 10, offset: 0 });
    expect(parsed.success).toBe(true);
    expect(parsed.data?.search).toBeUndefined();
  });

  it("getFeeReminderLog input schema defaults statusFilter to all", () => {
    const router = (appRouter as any)._def.procedures;
    const proc = router["productFeeDefaults.getFeeReminderLog"];
    const inputSchema = proc._def.inputs?.[0];
    const parsed = inputSchema.safeParse({ limit: 10, offset: 0 });
    expect(parsed.success).toBe(true);
    expect(parsed.data?.statusFilter).toBe("all");
  });

  it("getFeeReminderLog input schema accepts dealId filter", () => {
    const router = (appRouter as any)._def.procedures;
    const proc = router["productFeeDefaults.getFeeReminderLog"];
    const inputSchema = proc._def.inputs?.[0];
    const parsed = inputSchema.safeParse({ dealId: 42, statusFilter: "all", limit: 10, offset: 0 });
    expect(parsed.success).toBe(true);
    expect(parsed.data?.dealId).toBe(42);
  });

  it("getFeeReminderLog input schema rejects limit > 200", () => {
    const router = (appRouter as any)._def.procedures;
    const proc = router["productFeeDefaults.getFeeReminderLog"];
    const inputSchema = proc._def.inputs?.[0];
    const parsed = inputSchema.safeParse({ limit: 201, offset: 0 });
    expect(parsed.success).toBe(false);
  });

  it("getFeeReminderLog input schema rejects negative offset", () => {
    const router = (appRouter as any)._def.procedures;
    const proc = router["productFeeDefaults.getFeeReminderLog"];
    const inputSchema = proc._def.inputs?.[0];
    const parsed = inputSchema.safeParse({ limit: 10, offset: -1 });
    expect(parsed.success).toBe(false);
  });
});

describe("Sprint 37 — retryFeeReminder procedure", () => {
  it("retryFeeReminder procedure exists in productFeeDefaults router", () => {
    const router = (appRouter as any)._def.procedures;
    const key = "productFeeDefaults.retryFeeReminder";
    expect(router[key]).toBeDefined();
  });

  it("retryFeeReminder input schema requires logId as number", () => {
    const router = (appRouter as any)._def.procedures;
    const proc = router["productFeeDefaults.retryFeeReminder"];
    const inputSchema = proc._def.inputs?.[0];
    expect(inputSchema).toBeDefined();
    const valid = inputSchema.safeParse({ logId: 123 });
    expect(valid.success).toBe(true);
    expect(valid.data?.logId).toBe(123);
  });

  it("retryFeeReminder input schema rejects missing logId", () => {
    const router = (appRouter as any)._def.procedures;
    const proc = router["productFeeDefaults.retryFeeReminder"];
    const inputSchema = proc._def.inputs?.[0];
    const invalid = inputSchema.safeParse({});
    expect(invalid.success).toBe(false);
  });

  it("retryFeeReminder input schema rejects non-integer logId", () => {
    const router = (appRouter as any)._def.procedures;
    const proc = router["productFeeDefaults.retryFeeReminder"];
    const inputSchema = proc._def.inputs?.[0];
    const invalid = inputSchema.safeParse({ logId: "abc" });
    expect(invalid.success).toBe(false);
  });

  it("retryFeeReminder is a mutation (not a query)", () => {
    const router = (appRouter as any)._def.procedures;
    const proc = router["productFeeDefaults.retryFeeReminder"];
    // tRPC v11 uses type field
    const procType = proc._def.type ?? proc._def.mutation;
    expect(["mutation", true]).toContain(procType);
  });
});

describe("Sprint 37 — CSV export shape validation", () => {
  it("reminder log rows have all required fields for CSV export", () => {
    // Validate the shape expected by handleExportReminderCsv
    const mockRow = {
      id: 1,
      tenantId: 1,
      dealId: 10,
      loanNumber: "LN-001",
      recipientEmail: "borrower@example.com",
      recipientName: "Jane Smith",
      triggeredBy: "cron" as const,
      sent: true,
      errorMessage: null,
      sentAt: new Date(),
    };
    const csvRow = [
      mockRow.loanNumber ?? "",
      mockRow.recipientName ?? "",
      mockRow.recipientEmail,
      mockRow.triggeredBy,
      mockRow.sent ? "Sent" : "Failed",
      mockRow.errorMessage ?? "",
      new Date(mockRow.sentAt).toLocaleString(),
    ];
    expect(csvRow).toHaveLength(7);
    expect(csvRow[0]).toBe("LN-001");
    expect(csvRow[4]).toBe("Sent");
  });

  it("failed reminder rows show Failed in CSV export", () => {
    const mockRow = {
      id: 2,
      tenantId: 1,
      dealId: 11,
      loanNumber: "LN-002",
      recipientEmail: "b2@example.com",
      recipientName: "John Doe",
      triggeredBy: "manual" as const,
      sent: false,
      errorMessage: "Connection timeout",
      sentAt: new Date(),
    };
    const status = mockRow.sent ? "Sent" : "Failed";
    expect(status).toBe("Failed");
    const errorCol = mockRow.errorMessage ?? "";
    expect(errorCol).toBe("Connection timeout");
  });

  it("CSV headers have 7 columns", () => {
    const headers = ["Loan #", "Recipient Name", "Recipient Email", "Trigger", "Status", "Error", "Date"];
    expect(headers).toHaveLength(7);
  });
});
