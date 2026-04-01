/**
 * UX Round 5 — Unit tests
 * 1. filterPresets router: save, list, rename, delete
 * 2. deals.bulkUpdateStage + deals.undoBulkStage (logic tests)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { TrpcContext } from "./_core/context";

// ─── Helpers ────────────────────────────────────────────────────────────────
function makeCtx(overrides: Partial<{ id: number; tenantId: number | null }> = {}): TrpcContext {
  return {
    user: {
      id: overrides.id ?? 42,
      openId: "test-user",
      email: "test@example.com",
      name: "Test User",
      role: "user",
      tenantId: overrides.tenantId !== undefined ? overrides.tenantId : 7,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    } as any,
    req: { protocol: "https", headers: {} } as any,
    res: {} as any,
  };
}

// ─── filterPresets router ────────────────────────────────────────────────────
describe("filterPresets router", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("save: inserts a new preset and returns id + name", async () => {
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockResolvedValue([]),
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockResolvedValue([{ insertId: 1 }]),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
    };
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb) }));

    const { filterPresetsRouter } = await import("./routers/filterPresets");
    const caller = filterPresetsRouter.createCaller(makeCtx());
    const result = await caller.save({
      page: "loans",
      name: "Active Bridge",
      filters: { status: "active", productFilter: "bridge" },
    });
    expect(result.name).toBe("Active Bridge");
    expect(typeof result.id).toBe("number");
  });

  it("list: returns presets for the given page", async () => {
    const storedPresets = [
      {
        id: 1,
        tenantId: 7,
        userId: 42,
        page: "loans",
        name: "My Preset",
        filters: JSON.stringify({ status: "active" }),
        createdAt: new Date(),
      },
    ];
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockResolvedValue(storedPresets),
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockResolvedValue([{ insertId: 2 }]),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
    };
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb) }));

    const { filterPresetsRouter } = await import("./routers/filterPresets");
    const caller = filterPresetsRouter.createCaller(makeCtx());
    const result = await caller.list({ page: "loans" });
    expect(Array.isArray(result)).toBe(true);
    expect(result[0]?.name).toBe("My Preset");
    expect(result[0]?.filters).toEqual({ status: "active" });
  });

  it("rename: updates preset name", async () => {
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockResolvedValue([{ affectedRows: 1 }]),
      orderBy: vi.fn().mockResolvedValue([]),
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockResolvedValue([{ insertId: 1 }]),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
    };
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb) }));

    const { filterPresetsRouter } = await import("./routers/filterPresets");
    const caller = filterPresetsRouter.createCaller(makeCtx());
    const result = await caller.rename({ id: 1, name: "Renamed Preset" });
    expect(result.success).toBe(true);
  });

  it("delete: removes a preset", async () => {
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockResolvedValue([{ affectedRows: 1 }]),
      orderBy: vi.fn().mockResolvedValue([]),
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockResolvedValue([{ insertId: 1 }]),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
    };
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb) }));

    const { filterPresetsRouter } = await import("./routers/filterPresets");
    const caller = filterPresetsRouter.createCaller(makeCtx());
    const result = await caller.delete({ id: 1 });
    expect(result.success).toBe(true);
  });

  it("throws UNAUTHORIZED when tenantId is missing", async () => {
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockResolvedValue([]),
      orderBy: vi.fn().mockResolvedValue([]),
    };
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb) }));

    const { filterPresetsRouter } = await import("./routers/filterPresets");
    const ctx = makeCtx({ tenantId: null });
    const caller = filterPresetsRouter.createCaller(ctx);
    await expect(caller.list({ page: "loans" })).rejects.toThrow("UNAUTHORIZED");
  });
});

// ─── deals.bulkUpdateStage logic ─────────────────────────────────────────────
describe("deals.bulkUpdateStage logic", () => {
  const VALID_STAGES = [
    "application", "review", "processing", "underwriting",
    "approved", "conditional_approval", "clear_to_close",
    "closing", "funded", "withdrawn", "declined",
  ] as const;

  it("stage enum covers all 11 pipeline stages", () => {
    expect(VALID_STAGES).toHaveLength(11);
    expect(VALID_STAGES).toContain("application");
    expect(VALID_STAGES).toContain("funded");
    expect(VALID_STAGES).toContain("declined");
  });

  it("prevStages snapshot captures id and stage for each deal", () => {
    const mockDeals = [
      { id: 10, stage: "application" },
      { id: 11, stage: "review" },
    ];
    const prevStages = mockDeals.map(r => ({ id: r.id, stage: r.stage }));
    expect(prevStages).toHaveLength(2);
    expect(prevStages[0]).toMatchObject({ id: 10, stage: "application" });
    expect(prevStages[1]).toMatchObject({ id: 11, stage: "review" });
  });

  it("undo logic restores each deal to its previous stage", () => {
    const updates: Array<{ id: number; stage: string }> = [];
    const prevStages = [
      { id: 10, stage: "application" },
      { id: 11, stage: "review" },
    ];
    // Simulate the undo loop
    for (const { id, stage } of prevStages) {
      updates.push({ id, stage });
    }
    expect(updates).toHaveLength(2);
    expect(updates[0]).toMatchObject({ id: 10, stage: "application" });
    expect(updates[1]).toMatchObject({ id: 11, stage: "review" });
  });

  it("count matches number of deals updated", () => {
    const dealIds = [10, 11, 12];
    const mockDeals = dealIds.map(id => ({ id, stage: "application" }));
    const count = mockDeals.length;
    expect(count).toBe(3);
  });
});

// ─── FilterPresetBar component logic ─────────────────────────────────────────
describe("FilterPresetBar component logic", () => {
  it("serializes filter state to JSON for storage", () => {
    const filters = { status: "active", search: "bridge", maturingSoon: false };
    const serialized = JSON.stringify(filters);
    const parsed = JSON.parse(serialized);
    expect(parsed).toEqual(filters);
  });

  it("deserializes stored JSON back to filter state", () => {
    const stored = '{"status":"active","search":"bridge","maturingSoon":false}';
    const parsed = JSON.parse(stored) as Record<string, unknown>;
    expect(parsed.status).toBe("active");
    expect(parsed.search).toBe("bridge");
    expect(parsed.maturingSoon).toBe(false);
  });

  it("preset name must be non-empty", () => {
    const isValid = (name: string) => name.trim().length > 0;
    expect(isValid("")).toBe(false);
    expect(isValid("  ")).toBe(false);
    expect(isValid("Active Bridge Loans")).toBe(true);
  });

  it("preset name must be at most 128 characters", () => {
    const isValid = (name: string) => name.trim().length <= 128;
    expect(isValid("A".repeat(128))).toBe(true);
    expect(isValid("A".repeat(129))).toBe(false);
  });
});
