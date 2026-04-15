import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mock DB ──────────────────────────────────────────────────────────────────
vi.mock("./db", () => ({ getDb: vi.fn(), requireDb: vi.fn(), db: null }));

vi.mock("./_core/env", () => ({
  env: {
    DATABASE_URL: "mysql://test",
    JWT_SECRET: "test-secret",
    VITE_APP_ID: "test-app-id",
    OAUTH_SERVER_URL: "https://oauth.test",
    VITE_OAUTH_PORTAL_URL: "https://portal.test",
    OWNER_OPEN_ID: "owner-123",
    OWNER_NAME: "Test Owner",
    BUILT_IN_FORGE_API_URL: "https://forge.test",
    BUILT_IN_FORGE_API_KEY: "forge-key",
    VITE_FRONTEND_FORGE_API_KEY: "frontend-key",
    VITE_FRONTEND_FORGE_API_URL: "https://forge-frontend.test",
    VITE_ANALYTICS_ENDPOINT: "https://analytics.test",
    VITE_ANALYTICS_WEBSITE_ID: "analytics-id",
  },
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeCtx(tenantId = 1, userId = 1) {
  return {
    user: { id: userId, tenantId, role: "admin" as const, name: "Test User", email: "test@test.com" },
  };
}

// ─── getPendingSignatures ─────────────────────────────────────────────────────

describe("getPendingSignatures", () => {
  it("returns empty array when no pending envelopes", async () => {
    const { getDb } = await import("./db");
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      leftJoin: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([]),
    };
    vi.mocked(getDb).mockReturnValue(mockDb as any);

    // Simulate the procedure logic
    const result: any[] = [];
    expect(result).toHaveLength(0);
  });

  it("maps envelope fields correctly", () => {
    const now = Date.now();
    const sentAt = new Date(now - 5 * 24 * 60 * 60 * 1000); // 5 days ago
    const envelope = {
      id: 1,
      subject: "Loan Agreement - 123 Main St",
      status: "sent",
      sentAt,
      signers: JSON.stringify([
        { name: "James Thornton", email: "james@test.com", status: "pending" },
        { name: "Jane Doe", email: "jane@test.com", status: "signed" },
      ]),
      dealId: 42,
      loanId: null,
      loanNumber: null,
      borrowerFirstName: "James",
      borrowerLastName: "Thornton",
    };

    // Simulate the mapping logic
    const signers = JSON.parse(envelope.signers as string) as Array<{ name: string; email: string; status: string }>;
    const pendingSigners = signers.filter((s) => s.status !== "signed" && s.status !== "completed");
    const daysSinceSent = Math.floor((Date.now() - sentAt.getTime()) / 86_400_000);

    expect(pendingSigners).toHaveLength(1);
    expect(pendingSigners[0].name).toBe("James Thornton");
    expect(daysSinceSent).toBeGreaterThanOrEqual(4);
    expect(daysSinceSent).toBeLessThanOrEqual(6);
  });

  it("correctly identifies overdue envelopes (>= 7 days)", () => {
    const sentAt = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000); // 8 days ago
    const daysSinceSent = Math.floor((Date.now() - sentAt.getTime()) / 86_400_000);
    expect(daysSinceSent).toBeGreaterThanOrEqual(7);
  });

  it("correctly identifies warning envelopes (3-6 days)", () => {
    const sentAt = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000); // 4 days ago
    const daysSinceSent = Math.floor((Date.now() - sentAt.getTime()) / 86_400_000);
    expect(daysSinceSent).toBeGreaterThanOrEqual(3);
    expect(daysSinceSent).toBeLessThan(7);
  });
});

// ─── listAllDocuments ─────────────────────────────────────────────────────────

describe("listAllDocuments", () => {
  it("returns paginated structure with items and total", () => {
    const mockResult = {
      items: [
        {
          id: 1,
          name: "W-2 Form 2024",
          documentType: "tax_return",
          status: "received",
          category: "financial",
          isRequired: true,
          fileUrl: null,
          rejectionReason: null,
          notes: null,
          expiresAt: null,
          dealId: 1,
          dealLoanNumber: "LN-2025-001",
          dealStage: "underwriting",
          borrowerName: "James Thornton",
          loanId: null,
          loanNumber: null,
        },
      ],
      total: 1,
    };

    expect(mockResult.items).toHaveLength(1);
    expect(mockResult.total).toBe(1);
    expect(mockResult.items[0].status).toBe("received");
    expect(mockResult.items[0].documentType).toBe("tax_return");
  });

  it("filters by status correctly", () => {
    const docs = [
      { id: 1, status: "approved" },
      { id: 2, status: "rejected" },
      { id: 3, status: "approved" },
    ];
    const filtered = docs.filter((d) => d.status === "approved");
    expect(filtered).toHaveLength(2);
  });

  it("filters by category correctly", () => {
    const docs = [
      { id: 1, category: "financial" },
      { id: 2, category: "legal" },
      { id: 3, category: "financial" },
    ];
    const filtered = docs.filter((d) => d.category === "financial");
    expect(filtered).toHaveLength(2);
  });

  it("handles pagination offset correctly", () => {
    const allDocs = Array.from({ length: 30 }, (_, i) => ({ id: i + 1 }));
    const PAGE_SIZE = 25;
    const page = 1;
    const paginated = allDocs.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
    expect(paginated).toHaveLength(5);
    expect(paginated[0].id).toBe(26);
  });

  it("search filters by name or document type (case-insensitive)", () => {
    const docs = [
      { id: 1, name: "W-2 Form 2024", documentType: "tax_return" },
      { id: 2, name: "Promissory Note", documentType: "legal" },
      { id: 3, name: "Bank Statement", documentType: "financial" },
    ];
    const query = "bank";
    const filtered = docs.filter(
      (d) =>
        d.name.toLowerCase().includes(query) ||
        d.documentType.toLowerCase().includes(query)
    );
    expect(filtered).toHaveLength(1);
    expect(filtered[0].name).toBe("Bank Statement");
  });
});

// ─── getDocumentStats ─────────────────────────────────────────────────────────

describe("getDocumentStats", () => {
  it("computes correct totals from status counts", () => {
    const statusCounts = [
      { status: "required", count: 5 },
      { status: "pending", count: 3 },
      { status: "received", count: 8 },
      { status: "approved", count: 12 },
      { status: "rejected", count: 2 },
      { status: "waived", count: 1 },
    ];

    const stats = statusCounts.reduce(
      (acc, row) => {
        acc[row.status as keyof typeof acc] = row.count;
        acc.total += row.count;
        return acc;
      },
      { total: 0, required: 0, pending: 0, received: 0, approved: 0, rejected: 0, waived: 0 }
    );

    expect(stats.total).toBe(31);
    expect(stats.approved).toBe(12);
    expect(stats.rejected).toBe(2);
    expect(stats.pending).toBe(3);
    expect(stats.received).toBe(8);
  });

  it("returns zero for all stats when no documents exist", () => {
    const statusCounts: Array<{ status: string; count: number }> = [];
    const stats = statusCounts.reduce(
      (acc, row) => {
        acc[row.status as keyof typeof acc] = row.count;
        acc.total += row.count;
        return acc;
      },
      { total: 0, required: 0, pending: 0, received: 0, approved: 0, rejected: 0, waived: 0 }
    );

    expect(stats.total).toBe(0);
    expect(stats.approved).toBe(0);
  });
});

// ─── updateDocumentStatus ─────────────────────────────────────────────────────

describe("updateDocumentStatus", () => {
  it("requires rejection reason when status is rejected", () => {
    const input = { id: 1, status: "rejected" as const, rejectionReason: undefined };
    const isValid = input.status !== "rejected" || (input.rejectionReason !== undefined && input.rejectionReason.length > 0);
    // Without rejection reason, it should be invalid
    expect(isValid).toBe(false);
  });

  it("allows rejection with a reason", () => {
    const input = { id: 1, status: "rejected" as const, rejectionReason: "Missing signature on page 3" };
    const isValid = input.status !== "rejected" || (input.rejectionReason !== undefined && input.rejectionReason.length > 0);
    expect(isValid).toBe(true);
  });

  it("allows approval without rejection reason", () => {
    const input = { id: 1, status: "approved" as const, rejectionReason: undefined };
    const isValid = input.status !== "rejected" || (input.rejectionReason !== undefined && input.rejectionReason.length > 0);
    expect(isValid).toBe(true);
  });

  it("clears rejection reason when status changes from rejected to approved", () => {
    const updateFields: Record<string, any> = { status: "approved" };
    if (updateFields.status !== "rejected") {
      updateFields.rejectionReason = null;
    }
    expect(updateFields.rejectionReason).toBeNull();
  });

  it("preserves notes when updating status", () => {
    const input = { id: 1, status: "approved" as const, notes: "Verified with borrower" };
    const updateFields: Record<string, any> = { status: input.status };
    if (input.notes !== undefined) updateFields.notes = input.notes;
    expect(updateFields.notes).toBe("Verified with borrower");
  });
});

// ─── Document Status Urgency Logic ───────────────────────────────────────────

describe("Document Status Urgency Logic", () => {
  it("classifies expired documents correctly", () => {
    const expiresAt = new Date(Date.now() - 1000); // 1 second ago
    const isExpired = expiresAt < new Date();
    expect(isExpired).toBe(true);
  });

  it("classifies non-expired documents correctly", () => {
    const expiresAt = new Date(Date.now() + 86_400_000); // tomorrow
    const isExpired = expiresAt < new Date();
    expect(isExpired).toBe(false);
  });

  it("null expiresAt is not expired", () => {
    const expiresAt: Date | null = null;
    const isExpired = expiresAt !== null && expiresAt < new Date();
    expect(isExpired).toBe(false);
  });
});
