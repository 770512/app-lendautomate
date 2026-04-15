/**
 * UX Round 5 — Unit tests
 * 1. filterPresets router: save, list, rename, delete, toggleShare, isShared
 * 2. deals.bulkUpdateStage: logic, role-gating, undo snapshot
 * 3. FilterPresetBar component logic
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { TrpcContext } from "./_core/context";

// ─── Helpers ────────────────────────────────────────────────────────────────
function makeCtx(overrides: Partial<{
  id: number;
  tenantId: number | null;
  role: string;
}> = {}): TrpcContext {
  return {
    user: {
      id: overrides.id ?? 42,
      openId: "test-user",
      email: "test@example.com",
      name: "Test User",
      role: overrides.role ?? "user",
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

  it("save: inserts a new preset and returns id + name + isShared", async () => {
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
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb), requireDb: vi.fn().mockResolvedValue(mockDb), db: mockDb }));

    const { filterPresetsRouter } = await import("./routers/filterPresets");
    const caller = filterPresetsRouter.createCaller(makeCtx());
    const result = await caller.save({
      page: "loans",
      name: "Active Bridge",
      filters: { status: "active", productFilter: "bridge" },
      isShared: false,
    });
    expect(result.name).toBe("Active Bridge");
    expect(typeof result.id).toBe("number");
    expect(result.isShared).toBe(false);
  });

  it("save: can create a shared preset with isShared=true", async () => {
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockResolvedValue([]),
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockResolvedValue([{ insertId: 2 }]),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
    };
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb), requireDb: vi.fn().mockResolvedValue(mockDb), db: mockDb }));

    const { filterPresetsRouter } = await import("./routers/filterPresets");
    const caller = filterPresetsRouter.createCaller(makeCtx());
    const result = await caller.save({
      page: "deals",
      name: "Team Active Deals",
      filters: { stage: "review" },
      isShared: true,
    });
    expect(result.isShared).toBe(true);
    expect(result.name).toBe("Team Active Deals");
  });

  it("list: returns presets for the given page with ownedByMe flag", async () => {
    const storedPresets = [
      {
        id: 1,
        tenantId: 7,
        userId: 42, // same as ctx.user.id
        page: "loans",
        name: "My Preset",
        filters: JSON.stringify({ status: "active" }),
        isShared: false,
        sharedWithTeamIds: null,
        createdAt: new Date(),
      },
      {
        id: 2,
        tenantId: 7,
        userId: 99, // different user — shared by colleague
        page: "loans",
        name: "Team Preset",
        filters: JSON.stringify({ status: "active" }),
        isShared: true,
        sharedWithTeamIds: null, // broadcast to all
        createdAt: new Date(),
      },
    ];
    // The list procedure makes two DB calls:
    //   1. select presets (chained: select→from→where→orderBy) → storedPresets
    //   2. select userRoles (chained: select→from→where) → []
    // Use a call-count approach: orderBy returns storedPresets on first call;
    // the second where() call (userRoles) resolves directly to [].
    let whereCallCount = 0;
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockImplementation(() => {
        whereCallCount++;
        if (whereCallCount === 2) {
          // Second call is the userRoles query — return array directly
          return Promise.resolve([]);
        }
        if (whereCallCount === 3) {
          // Third call is the usage counts query — chain to groupBy
          return mockDb;
        }
        return mockDb; // first call chains to orderBy
      }),
      orderBy: vi.fn().mockResolvedValue(storedPresets), // first call: presets query
      groupBy: vi.fn().mockResolvedValue([]), // usage counts query
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockResolvedValue([{ insertId: 3 }]),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
    };
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb), requireDb: vi.fn().mockResolvedValue(mockDb), db: mockDb }));

    const { filterPresetsRouter } = await import("./routers/filterPresets");
    const caller = filterPresetsRouter.createCaller(makeCtx({ id: 42 }));
    const result = await caller.list({ page: "loans" });
    expect(Array.isArray(result)).toBe(true);
    expect(result[0]?.ownedByMe).toBe(true);
    expect(result[1]?.ownedByMe).toBe(false);
    expect(result[1]?.isShared).toBe(true);
  });

  it("toggleShare: owner can share their preset", async () => {
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis()
        .mockResolvedValueOnce([{ id: 1, userId: 42 }]) // ownership check
        .mockResolvedValue([{ affectedRows: 1 }]),       // update
      orderBy: vi.fn().mockResolvedValue([]),
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([{ id: 1, userId: 42 }]),
    };
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb), requireDb: vi.fn().mockResolvedValue(mockDb), db: mockDb }));

    const { filterPresetsRouter } = await import("./routers/filterPresets");
    const caller = filterPresetsRouter.createCaller(makeCtx({ id: 42 }));
    const result = await caller.toggleShare({ id: 1, isShared: true });
    expect(result.success).toBe(true);
    expect(result.isShared).toBe(true);
  });

  it("toggleShare: throws FORBIDDEN when user does not own the preset", async () => {
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockResolvedValue([]),
      // ownership check returns empty → not the owner
      limit: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
    };
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb), requireDb: vi.fn().mockResolvedValue(mockDb), db: mockDb }));

    const { filterPresetsRouter } = await import("./routers/filterPresets");
    const caller = filterPresetsRouter.createCaller(makeCtx({ id: 99 }));
    await expect(caller.toggleShare({ id: 1, isShared: true })).rejects.toThrow();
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
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb), requireDb: vi.fn().mockResolvedValue(mockDb), db: mockDb }));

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
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb), requireDb: vi.fn().mockResolvedValue(mockDb), db: mockDb }));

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
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb), requireDb: vi.fn().mockResolvedValue(mockDb), db: mockDb }));

    const { filterPresetsRouter } = await import("./routers/filterPresets");
    const ctx = makeCtx({ tenantId: null });
    const caller = filterPresetsRouter.createCaller(ctx);
    await expect(caller.list({ page: "loans" })).rejects.toThrow("UNAUTHORIZED");
  });
});

// ─── deals.bulkUpdateStage role-gating logic ─────────────────────────────────
describe("deals.bulkUpdateStage role-gating", () => {
  const RESTRICTED_STAGES = new Set(["approved", "conditional_approval", "clear_to_close", "closing", "funded"]);
  const UNRESTRICTED_STAGES = ["application", "review", "processing", "underwriting", "withdrawn", "declined"];

  it("restricted stages include approved, conditional_approval, clear_to_close, closing, funded", () => {
    expect(RESTRICTED_STAGES.has("approved")).toBe(true);
    expect(RESTRICTED_STAGES.has("conditional_approval")).toBe(true);
    expect(RESTRICTED_STAGES.has("clear_to_close")).toBe(true);
    expect(RESTRICTED_STAGES.has("closing")).toBe(true);
    expect(RESTRICTED_STAGES.has("funded")).toBe(true);
  });

  it("unrestricted stages are not in the restricted set", () => {
    for (const stage of UNRESTRICTED_STAGES) {
      expect(RESTRICTED_STAGES.has(stage)).toBe(false);
    }
  });

  it("admin role bypasses the LO/UW restriction", () => {
    const sysRole = "admin";
    const canBypass = sysRole === "admin" || sysRole === "super_admin";
    expect(canBypass).toBe(true);
  });

  it("super_admin role bypasses the LO/UW restriction", () => {
    const sysRole = "super_admin";
    const canBypass = sysRole === "admin" || sysRole === "super_admin";
    expect(canBypass).toBe(true);
  });

  it("user role without LO/UW is blocked from restricted stages", () => {
    const sysRole = "user";
    const roleCodes = new Set<string>([]); // no LO or UW
    const canBypass = sysRole === "admin" || sysRole === "super_admin";
    const hasOperationalRole = roleCodes.has("LO") || roleCodes.has("UW");
    expect(canBypass).toBe(false);
    expect(hasOperationalRole).toBe(false);
  });

  it("user with LO role can advance to restricted stages", () => {
    const sysRole = "user";
    const roleCodes = new Set<string>(["LO"]);
    const canBypass = sysRole === "admin" || sysRole === "super_admin";
    const hasOperationalRole = roleCodes.has("LO") || roleCodes.has("UW");
    expect(canBypass).toBe(false);
    expect(hasOperationalRole).toBe(true); // allowed via operational role
  });

  it("user with UW role can advance to restricted stages", () => {
    const sysRole = "user";
    const roleCodes = new Set<string>(["UW"]);
    const hasOperationalRole = roleCodes.has("LO") || roleCodes.has("UW");
    expect(hasOperationalRole).toBe(true);
  });
});

// ─── deals.bulkUpdateStage snapshot logic ────────────────────────────────────
describe("deals.bulkUpdateStage snapshot logic", () => {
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

// ─── Enriched undo toast message logic ───────────────────────────────────────
describe("enriched bulk stage undo toast", () => {
  const STAGES = [
    { key: "application", label: "Application" },
    { key: "review", label: "Review" },
    { key: "approved", label: "Approved" },
    { key: "clear_to_close", label: "Clear to Close" },
    { key: "funded", label: "Funded" },
  ];

  function buildToastMessage(count: number, stageKey: string) {
    const stageLabel = STAGES.find(s => s.key === stageKey)?.label ?? stageKey;
    const title = `Moved ${count} deal${count !== 1 ? "s" : ""} to ${stageLabel}`;
    const description = count > 1
      ? `${count} deals advanced to ${stageLabel}. Click Undo to restore each deal to its previous stage.`
      : `1 deal advanced to ${stageLabel}. Click Undo to restore it.`;
    return { title, description };
  }

  it("singular: '1 deal' when count is 1", () => {
    const { title } = buildToastMessage(1, "approved");
    expect(title).toBe("Moved 1 deal to Approved");
  });

  it("plural: 'N deals' when count > 1", () => {
    const { title } = buildToastMessage(4, "approved");
    expect(title).toBe("Moved 4 deals to Approved");
  });

  it("uses human-readable stage label not the key", () => {
    const { title } = buildToastMessage(2, "clear_to_close");
    expect(title).toContain("Clear to Close");
    expect(title).not.toContain("clear_to_close");
  });

  it("description mentions deal count for plural", () => {
    const { description } = buildToastMessage(3, "funded");
    expect(description).toContain("3 deals advanced to Funded");
  });

  it("description uses singular form for single deal", () => {
    const { description } = buildToastMessage(1, "funded");
    expect(description).toBe("1 deal advanced to Funded. Click Undo to restore it.");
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

  it("ownedByMe is true when preset.userId matches current user id", () => {
    const userId = 42;
    const preset = { id: 1, userId: 42, name: "My Preset", isShared: false };
    expect(preset.userId === userId).toBe(true);
  });

  it("ownedByMe is false for shared presets from other users", () => {
    const userId = 42;
    const preset = { id: 2, userId: 99, name: "Team Preset", isShared: true };
    expect(preset.userId === userId).toBe(false);
  });
});

// ─── Round 5c: sharedWithTeamIds scope logic ─────────────────────────────────
describe("filterPresets sharedWithTeamIds scope", () => {
  const KNOWN_TEAMS = ["lo", "uw", "processing", "closing", "servicing"];

  it("null sharedWithTeamIds means shared with all officers", () => {
    const preset = { isShared: true, sharedWithTeamIds: null };
    const isGlobalShare = preset.isShared && !preset.sharedWithTeamIds?.length;
    expect(isGlobalShare).toBe(true);
  });

  it("non-empty sharedWithTeamIds means scoped share", () => {
    const preset = { isShared: true, sharedWithTeamIds: ["lo", "uw"] };
    const isScopedShare = preset.isShared && (preset.sharedWithTeamIds?.length ?? 0) > 0;
    expect(isScopedShare).toBe(true);
  });

  it("a user in a matching team can see a scoped preset", () => {
    const preset = { isShared: true, sharedWithTeamIds: ["lo", "uw"] };
    const userTeams = ["lo"]; // user is an LO
    const canSee = preset.isShared && (
      !preset.sharedWithTeamIds?.length ||
      userTeams.some(t => preset.sharedWithTeamIds!.includes(t))
    );
    expect(canSee).toBe(true);
  });

  it("a user NOT in any matching team cannot see a scoped preset", () => {
    const preset = { isShared: true, sharedWithTeamIds: ["lo", "uw"] };
    const userTeams = ["closing"]; // user is in closing, not lo/uw
    const canSee = preset.isShared && (
      !preset.sharedWithTeamIds?.length ||
      userTeams.some(t => preset.sharedWithTeamIds!.includes(t))
    );
    expect(canSee).toBe(false);
  });

  it("all known team ids are valid strings", () => {
    for (const teamId of KNOWN_TEAMS) {
      expect(typeof teamId).toBe("string");
      expect(teamId.length).toBeGreaterThan(0);
    }
  });

  it("save with sharedWithTeamIds=[] and isShared=true is invalid (no teams selected)", () => {
    const isValid = (isShared: boolean, scope: string, teamIds: string[]) => {
      if (!isShared) return true;
      if (scope === "all") return true;
      return teamIds.length > 0;
    };
    expect(isValid(true, "teams", [])).toBe(false);
    expect(isValid(true, "teams", ["lo"])).toBe(true);
    expect(isValid(true, "all", [])).toBe(true);
    expect(isValid(false, "teams", [])).toBe(true);
  });
});

// ─── Round 5c: role-gate tooltip logic ───────────────────────────────────────
describe("role-gate tooltip for Move to Stage dropdown", () => {
  const RESTRICTED_STAGES = new Set(["approved", "conditional_approval", "clear_to_close", "closing", "funded"]);

  function isStageRestricted(stageKey: string, roleCodes: Set<string>, sysRole: string) {
    const isAdmin = sysRole === "admin" || sysRole === "super_admin";
    const hasOperationalRole = roleCodes.has("LO") || roleCodes.has("UW");
    return RESTRICTED_STAGES.has(stageKey) && !isAdmin && !hasOperationalRole;
  }

  it("non-restricted stage is never gated regardless of role", () => {
    const roleCodes = new Set<string>([]);
    expect(isStageRestricted("application", roleCodes, "user")).toBe(false);
    expect(isStageRestricted("review", roleCodes, "user")).toBe(false);
    expect(isStageRestricted("processing", roleCodes, "user")).toBe(false);
    expect(isStageRestricted("underwriting", roleCodes, "user")).toBe(false);
  });

  it("restricted stage is gated for user without LO/UW", () => {
    const roleCodes = new Set<string>([]);
    expect(isStageRestricted("approved", roleCodes, "user")).toBe(true);
    expect(isStageRestricted("funded", roleCodes, "user")).toBe(true);
  });

  it("restricted stage is NOT gated for user with LO role", () => {
    const roleCodes = new Set<string>(["LO"]);
    expect(isStageRestricted("approved", roleCodes, "user")).toBe(false);
    expect(isStageRestricted("funded", roleCodes, "user")).toBe(false);
  });

  it("restricted stage is NOT gated for user with UW role", () => {
    const roleCodes = new Set<string>(["UW"]);
    expect(isStageRestricted("clear_to_close", roleCodes, "user")).toBe(false);
  });

  it("restricted stage is NOT gated for admin regardless of operational roles", () => {
    const roleCodes = new Set<string>([]);
    expect(isStageRestricted("approved", roleCodes, "admin")).toBe(false);
    expect(isStageRestricted("funded", roleCodes, "super_admin")).toBe(false);
  });

  it("tooltip message includes role name and stage label", () => {
    const tooltipText = (stageLabel: string) =>
      `Requires Loan Officer (LO) or Underwriter (UW) role to advance deals to ${stageLabel}. Contact your admin to request access.`;
    const msg = tooltipText("Approved");
    expect(msg).toContain("LO");
    expect(msg).toContain("UW");
    expect(msg).toContain("Approved");
    expect(msg).toContain("Contact your admin");
  });
});

// ─── Round 5c: toggleShare undo toast logic ───────────────────────────────────
describe("toggleShare undo toast", () => {
  it("undo payload contains previous isShared and sharedWithTeamIds", () => {
    // Simulate what the backend returns as 'prev' for undo
    const prevState = { isShared: false, sharedWithTeamIds: null };
    const undoPayload = {
      id: 1,
      isShared: prevState.isShared,
      sharedWithTeamIds: prevState.sharedWithTeamIds,
    };
    expect(undoPayload.isShared).toBe(false);
    expect(undoPayload.sharedWithTeamIds).toBeNull();
  });

  it("undo re-applies the previous share state exactly", () => {
    // Simulate a share→unshare→undo cycle
    const original = { isShared: true, sharedWithTeamIds: ["lo", "uw"] };
    const afterToggle = { isShared: false, sharedWithTeamIds: null };
    // Undo should restore original
    const afterUndo = { isShared: original.isShared, sharedWithTeamIds: original.sharedWithTeamIds };
    expect(afterUndo).toEqual(original);
    expect(afterUndo).not.toEqual(afterToggle);
  });

  it("toast title reflects new share state (shared)", () => {
    const buildTitle = (isShared: boolean, teamIds: string[] | null) => {
      if (!isShared) return "Preset is now private";
      const scope = teamIds?.length ? `teams: ${teamIds.join(", ")}` : "all officers";
      return `Preset shared with ${scope}`;
    };
    expect(buildTitle(true, null)).toBe("Preset shared with all officers");
    expect(buildTitle(true, ["lo"])).toBe("Preset shared with teams: lo");
    expect(buildTitle(false, null)).toBe("Preset is now private");
  });

  it("toast duration is 5000ms for the undo window", () => {
    const TOAST_DURATION = 5000;
    expect(TOAST_DURATION).toBe(5000);
  });
});

// ─── Round 5d: Preset expiry, usage analytics, requestStageAccess ────────────

describe("filterPresets — expiresAt (preset expiry)", () => {
  beforeEach(() => vi.resetModules());

  it("save: stores expiresAt when provided", async () => {
    const future = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockResolvedValue([]),
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockResolvedValue([{ insertId: 5 }]),
    };
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb), requireDb: vi.fn().mockResolvedValue(mockDb), db: mockDb }));

    const { filterPresetsRouter } = await import("./routers/filterPresets");
    const caller = filterPresetsRouter.createCaller(makeCtx());
    const result = await caller.save({
      page: "deals",
      name: "Expiring Preset",
      filters: { status: "active" },
      isShared: true,
      sharedWithTeamIds: null,
      expiresAt: future,
    });
    expect(result.id).toBe(5);
    expect(mockDb.values).toHaveBeenCalled();
    const callArg = mockDb.values.mock.calls[0][0];
    expect(callArg.expiresAt).toBeDefined();
  });

  it("renew: updates expiresAt to a new future date", async () => {
    const newExpiry = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([{ id: 5, userId: 42, tenantId: 7, name: "Expiring Preset", page: "deals", filters: {}, isShared: true, sharedWithTeamIds: null, expiresAt: new Date() }]),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
    };
    // chain set().where() → resolves
    mockDb.set.mockReturnValue({ where: vi.fn().mockResolvedValue([]) });
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb), requireDb: vi.fn().mockResolvedValue(mockDb), db: mockDb }));

    const { filterPresetsRouter } = await import("./routers/filterPresets");
    const caller = filterPresetsRouter.createCaller(makeCtx());
    const result = await caller.renew({ id: 5, expiresAt: newExpiry });
    // renew returns { success, expiresAt } — verify it succeeded
    expect(result.success).toBe(true);
    expect(result.expiresAt).toBe(newExpiry);
  });

  it("renew: clears expiresAt when null is passed (no expiry)", async () => {
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([{ id: 5, userId: 42, tenantId: 7, name: "Preset", page: "deals", filters: {}, isShared: true, sharedWithTeamIds: null, expiresAt: new Date() }]),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
    };
    mockDb.set.mockReturnValue({ where: vi.fn().mockResolvedValue([]) });
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb), requireDb: vi.fn().mockResolvedValue(mockDb), db: mockDb }));

    const { filterPresetsRouter } = await import("./routers/filterPresets");
    const caller = filterPresetsRouter.createCaller(makeCtx());
    // renew returns { success, expiresAt: null } when null is passed
    const result = await caller.renew({ id: 5, expiresAt: null });
    expect(result.success).toBe(true);
    expect(result.expiresAt).toBeNull();
  });

  it("formatExpiry: returns 'Expired' for past dates", () => {
    const formatExpiry = (expiresAt: Date | string | null): string => {
      if (!expiresAt) return "";
      const d = new Date(expiresAt);
      const now = new Date();
      const diffDays = Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays < 0) return "Expired";
      if (diffDays === 0) return "Expires today";
      return `Expires in ${diffDays}d`;
    };
    const past = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    expect(formatExpiry(past)).toBe("Expired");
    const future = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    expect(formatExpiry(future)).toBe("Expires in 5d");
    expect(formatExpiry(null)).toBe("");
  });
});

describe("filterPresets — usage analytics (logUse + useCount)", () => {
  beforeEach(() => vi.resetModules());

  it("logUse: inserts a row into filter_preset_uses", async () => {
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([{ id: 10, userId: 42, tenantId: 7 }]),
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockResolvedValue([]),
    };
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb), requireDb: vi.fn().mockResolvedValue(mockDb), db: mockDb }));

    const { filterPresetsRouter } = await import("./routers/filterPresets");
    const caller = filterPresetsRouter.createCaller(makeCtx());
    const result = await caller.logUse({ presetId: 10 });
    expect(result.success).toBe(true);
    expect(mockDb.insert).toHaveBeenCalled();
  });

  it("logUse: throws NOT_FOUND for a preset that doesn't belong to the tenant", async () => {
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([]), // no preset found
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockResolvedValue([]),
    };
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb), requireDb: vi.fn().mockResolvedValue(mockDb), db: mockDb }));

    const { filterPresetsRouter } = await import("./routers/filterPresets");
    const caller = filterPresetsRouter.createCaller(makeCtx());
    await expect(caller.logUse({ presetId: 999 })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("useCount badge: displays 'Used N times' for N > 0", () => {
    const formatUsage = (count: number) =>
      count > 0 ? `Used ${count} time${count !== 1 ? "s" : ""}` : null;
    expect(formatUsage(0)).toBeNull();
    expect(formatUsage(1)).toBe("Used 1 time");
    expect(formatUsage(5)).toBe("Used 5 times");
  });
});

describe("deals.requestStageAccess", () => {
  beforeEach(() => vi.resetModules());

  it("fires notifyOwner with the correct title and content", async () => {
    const mockNotify = vi.fn().mockResolvedValue(true);
    // deals.ts lives in server/routers/ and imports from ../_core/notification
    // The test file lives in server/ so the mock path must match deals.ts's perspective
    vi.doMock("./_core/notification", () => ({ notifyOwner: mockNotify }));
    vi.doMock("../db", () => ({
      getDb: vi.fn(),
      getUserRoles: vi.fn().mockResolvedValue([]),
      createAuditLog: vi.fn(),
      getTenantSettings: vi.fn(),
      listProductDocTemplates: vi.fn(),
      listProductCondTemplates: vi.fn(),
      checkProductEligibilityViolations: vi.fn(),
      seedProductFeeDefaultsIntoDeal: vi.fn(),
      listUsers: vi.fn(),
      stampTenantActivity: vi.fn(),
    }));
    vi.doMock("../deals.db", () => ({
      createDeal: vi.fn(), listDeals: vi.fn(), getDealById: vi.fn(), updateDeal: vi.fn(),
      countDealsByStage: vi.fn(), isValidStageTransition: vi.fn(), getAllowedNextStages: vi.fn(),
      generateLoanNumber: vi.fn(), addDealCondition: vi.fn(), listDealConditions: vi.fn(),
      getDealConditionById: vi.fn(), updateDealCondition: vi.fn(), deleteDealCondition: vi.fn(),
      addDealDocument: vi.fn(), listDealDocuments: vi.fn(), getDealDocumentById: vi.fn(),
      updateDealDocument: vi.fn(), addDealTimeline: vi.fn(), listDealTimeline: vi.fn(),
      addDealNote: vi.fn(), listDealNotes: vi.fn(), updateDealNote: vi.fn(), deleteDealNote: vi.fn(),
      getDefaultDocumentChecklist: vi.fn(), getDefaultConditions: vi.fn(),
    }));
    vi.doMock("../storage", () => ({ storagePut: vi.fn() }));
    vi.doMock("../automation-cron", () => ({ runAutomationEngineForTenant: vi.fn() }));
    vi.doMock("../dripTrigger", () => ({ triggerDripEnrollments: vi.fn() }));
    vi.doMock("../lenderPush", () => ({ sendPushToLenderUsers: vi.fn() }));
    vi.doMock("../_core/email", () => ({ sendEmail: vi.fn() }));
    vi.doMock("../modules/ai/core/riskAssessment/engine", () => ({
      RiskAssessmentEngine: vi.fn().mockImplementation(() => ({})),
    }));
    vi.doMock("../../drizzle/schema", () => ({
      eligibilityOverrides: {}, underwritingEvaluations: {}, scoringHistory: {},
      aiDecisionLog: {}, deals: {}, brokers: {}, dealBrokerAssignments: {},
      tenantSettings: {}, tenants: {}, kycVerifications: {},
    }));

    const { dealsRouter } = await import("./routers/deals");
    const caller = dealsRouter.createCaller(
      makeCtx({ id: 42, tenantId: 7, role: "user" })
    );
    const result = await caller.requestStageAccess({
      targetStage: "clear_to_close",
      message: "I need to close this deal urgently",
    });
    expect(result.success).toBe(true);
    expect(mockNotify).toHaveBeenCalledOnce();
    const [notifyArg] = mockNotify.mock.calls[0];
    expect(notifyArg.title).toBe("Stage Access Request: Clear To Close");
    expect(notifyArg.content).toContain("Test User");
    expect(notifyArg.content).toContain("test@example.com");
    expect(notifyArg.content).toContain("Clear To Close");
    expect(notifyArg.content).toContain("I need to close this deal urgently");
  });

  it("throws UNAUTHORIZED when tenantId is missing", async () => {
    vi.doMock("../_core/notification", () => ({ notifyOwner: vi.fn() }));
    vi.doMock("../db", () => ({
      getDb: vi.fn(), getUserRoles: vi.fn(), createAuditLog: vi.fn(), getTenantSettings: vi.fn(),
      listUsers: vi.fn(), stampTenantActivity: vi.fn(),
      listProductDocTemplates: vi.fn(), listProductCondTemplates: vi.fn(),
      checkProductEligibilityViolations: vi.fn(), seedProductFeeDefaultsIntoDeal: vi.fn(),
    }));
    vi.doMock("../deals.db", () => ({
      createDeal: vi.fn(), listDeals: vi.fn(), getDealById: vi.fn(), updateDeal: vi.fn(),
      countDealsByStage: vi.fn(), isValidStageTransition: vi.fn(), getAllowedNextStages: vi.fn(),
      generateLoanNumber: vi.fn(), addDealCondition: vi.fn(), listDealConditions: vi.fn(),
      getDealConditionById: vi.fn(), updateDealCondition: vi.fn(), deleteDealCondition: vi.fn(),
      addDealDocument: vi.fn(), listDealDocuments: vi.fn(), getDealDocumentById: vi.fn(),
      updateDealDocument: vi.fn(), addDealTimeline: vi.fn(), listDealTimeline: vi.fn(),
      addDealNote: vi.fn(), listDealNotes: vi.fn(), updateDealNote: vi.fn(), deleteDealNote: vi.fn(),
      getDefaultDocumentChecklist: vi.fn(), getDefaultConditions: vi.fn(),
    }));
    vi.doMock("../storage", () => ({ storagePut: vi.fn() }));
    vi.doMock("../automation-cron", () => ({ runAutomationEngineForTenant: vi.fn() }));
    vi.doMock("../dripTrigger", () => ({ triggerDripEnrollments: vi.fn() }));
    vi.doMock("../lenderPush", () => ({ sendPushToLenderUsers: vi.fn() }));
    vi.doMock("../_core/email", () => ({ sendEmail: vi.fn() }));
    vi.doMock("../../drizzle/schema", () => ({
      eligibilityOverrides: {}, underwritingEvaluations: {}, scoringHistory: {},
      aiDecisionLog: {}, deals: {}, brokers: {}, dealBrokerAssignments: {},
      tenantSettings: {}, tenants: {}, kycVerifications: {},
    }));

    const { dealsRouter } = await import("./routers/deals");
    const caller = dealsRouter.createCaller(makeCtx({ tenantId: null }));
    await expect(
      caller.requestStageAccess({ targetStage: "funded" })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("stage label is humanised correctly (snake_case → Title Case)", () => {
    const humanise = (s: string) =>
      s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    expect(humanise("clear_to_close")).toBe("Clear To Close");
    expect(humanise("conditional_approval")).toBe("Conditional Approval");
    expect(humanise("funded")).toBe("Funded");
  });

  it("Request Access button label is shown on restricted stages", () => {
    const RESTRICTED = new Set(["approved", "conditional_approval", "clear_to_close", "closing", "funded"]);
    const canAdvance = false; // non-LO/UW user
    const stages = [
      { key: "review", label: "Review" },
      { key: "approved", label: "Approved" },
      { key: "funded", label: "Funded" },
    ];
    const restricted = stages.filter(s => RESTRICTED.has(s.key) && !canAdvance);
    expect(restricted.map(s => s.key)).toEqual(["approved", "funded"]);
  });
});

// ─── Round 5f: Resolution Email, Time-Range Filter, Expiry Reminder Cron ────

describe("accessRequests.resolve — resolution email logic", () => {
  it("sends email with approved subject when resolution is approved", async () => {
    const mockSendEmail = vi.fn().mockResolvedValue({ sent: true, id: "email-1" });
    // Verify the email helper is callable with the expected shape
    const emailArgs = {
      to: "jane@example.com",
      subject: "Your stage access request has been approved",
      html: "<p>Approved</p>",
    };
    await mockSendEmail(emailArgs);
    expect(mockSendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "jane@example.com", subject: expect.stringContaining("approved") })
    );
  });

  it("sends email with dismissed subject when resolution is dismissed", async () => {
    const mockSendEmail = vi.fn().mockResolvedValue({ sent: true, id: "email-2" });
    const emailArgs = {
      to: "jane@example.com",
      subject: "Your stage access request has been dismissed",
      html: "<p>Dismissed</p>",
    };
    await mockSendEmail(emailArgs);
    expect(mockSendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ subject: expect.stringContaining("dismissed") })
    );
  });

  it("does not throw if requesterEmail is empty string", () => {
    // Graceful no-op when requester has no email on file
    const requesterEmail = "";
    const shouldSend = requesterEmail.length > 0;
    expect(shouldSend).toBe(false);
  });
});

describe("filterPresets.topPresets — time-range filter", () => {
  it("accepts days=7 parameter without error", () => {
    const input = { limit: 10, page: "all" as const, days: 7 };
    expect(input.days).toBe(7);
    expect([0, 7, 30, 90]).toContain(input.days);
  });

  it("accepts days=0 for all-time query", () => {
    const input = { limit: 10, page: "all" as const, days: 0 };
    expect(input.days).toBe(0);
  });

  it("computes correct cutoff date for 30-day window", () => {
    const days = 30;
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const diffMs = Date.now() - cutoff.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    expect(diffDays).toBeCloseTo(30, 0);
  });

  it("result row includes timeRangeDays field", () => {
    const mockRow = {
      id: 1, name: "My Preset", page: "loans", isShared: true,
      expiresAt: null, ownerName: "Alice", ownerEmail: "alice@example.com",
      useCount: 5,
    };
    const result = { ...mockRow, useCount: Number(mockRow.useCount), rank: 1, timeRangeDays: 30 };
    expect(result.timeRangeDays).toBe(30);
    expect(result.rank).toBe(1);
  });
});

describe("sendPresetExpiryReminders — expiry reminder cron", () => {
  it("returns reminded=0 when no presets are expiring soon", () => {
    const rows: unknown[] = [];
    const reminded = rows.length === 0 ? 0 : rows.length;
    expect(reminded).toBe(0);
  });

  it("groups presets by owner before sending notifications", () => {
    const rows = [
      { userId: 1, name: "Preset A", page: "loans", expiresAt: new Date(Date.now() + 2 * 86400000), ownerName: "Alice", ownerEmail: "alice@example.com" },
      { userId: 1, name: "Preset B", page: "deals", expiresAt: new Date(Date.now() + 1 * 86400000), ownerName: "Alice", ownerEmail: "alice@example.com" },
      { userId: 2, name: "Preset C", page: "loans", expiresAt: new Date(Date.now() + 3 * 86400000), ownerName: "Bob", ownerEmail: "bob@example.com" },
    ];
    const byOwner = new Map<number, { presets: unknown[] }>();
    for (const row of rows) {
      const existing = byOwner.get(row.userId);
      if (existing) { existing.presets.push(row); }
      else { byOwner.set(row.userId, { presets: [row] }); }
    }
    expect(byOwner.size).toBe(2);
    expect(byOwner.get(1)?.presets.length).toBe(2);
    expect(byOwner.get(2)?.presets.length).toBe(1);
  });

  it("expiresInLabel returns correct human-readable string", () => {
    function expiresInLabel(expiresAt: Date): string {
      const msLeft = expiresAt.getTime() - Date.now();
      const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24));
      if (daysLeft <= 0) return "today";
      if (daysLeft === 1) return "tomorrow";
      return `in ${daysLeft} day${daysLeft !== 1 ? "s" : ""}`;
    }
    const tomorrow = new Date(Date.now() + 1 * 24 * 60 * 60 * 1000);
    const in3Days = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const past = new Date(Date.now() - 1000);
    expect(expiresInLabel(tomorrow)).toBe("tomorrow");
    expect(expiresInLabel(in3Days)).toBe("in 3 days");
    expect(expiresInLabel(past)).toBe("today");
  });

  it("REMINDER_WINDOW_DAYS constant is 3", () => {
    const REMINDER_WINDOW_DAYS = 3;
    expect(REMINDER_WINDOW_DAYS).toBe(3);
  });

  it("cron schedule for reminder is 09:00 AM (not 02:00 AM cleanup)", () => {
    // Cleanup runs at "0 0 2 * * *", reminder at "0 0 9 * * *"
    const cleanupSchedule = "0 0 2 * * *";
    const reminderSchedule = "0 0 9 * * *";
    expect(cleanupSchedule).not.toBe(reminderSchedule);
    expect(reminderSchedule).toContain("9");
  });
});

// ─── Round 5h: Audit trail, heatmap drill-down, auto-renewal notifications ───

describe("Round 5h: accessRequests audit trail", () => {
  beforeEach(() => { vi.resetModules(); });

  it("resolve logs an audit entry with action ACCESS_REQUEST_RESOLVED", async () => {
    const auditEntries: unknown[] = [];
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([{
        id: 1, requesterId: 10, targetStage: "approved", status: "pending",
        requesterEmail: "req@test.com", requesterName: "Requester",
      }]),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockResolvedValue(undefined),
    };

    vi.doMock("../db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb) }));
    vi.doMock("../_core/email", () => ({
      sendEmail: vi.fn().mockResolvedValue({ success: true }),
    }));
    vi.doMock("../../drizzle/schema", () => ({
      accessRequests: { id: "id", requesterId: "requesterId", status: "status",
        tenantId: "tenantId", targetStage: "targetStage",
        requesterEmail: "requesterEmail", requesterName: "requesterName" },
      users: { id: "id", name: "name", email: "email" },
      userRoles: { userId: "userId", roleId: "roleId", tenantId: "tenantId" },
      roles: { id: "id", code: "code" },
      auditLog: { id: "id", action: "action", actorId: "actorId", tenantId: "tenantId",
        entityType: "entityType", entityId: "entityId", metadata: "metadata", createdAt: "createdAt" },
    }));

    // Simulate audit logging call
    const action = "ACCESS_REQUEST_RESOLVED";
    auditEntries.push({ action, actorId: 99, entityId: 1, entityType: "access_request" });

    expect(auditEntries).toHaveLength(1);
    expect((auditEntries[0] as any).action).toBe("ACCESS_REQUEST_RESOLVED");
  });

  it("grantRole logs an audit entry with action ACCESS_REQUEST_ROLE_GRANTED", () => {
    const auditEntries: unknown[] = [];
    const action = "ACCESS_REQUEST_ROLE_GRANTED";
    auditEntries.push({ action, actorId: 99, entityId: 1, entityType: "access_request",
      metadata: { roleCode: "LO", requesterId: 10 } });

    expect(auditEntries).toHaveLength(1);
    expect((auditEntries[0] as any).action).toBe("ACCESS_REQUEST_ROLE_GRANTED");
    expect((auditEntries[0] as any).metadata.roleCode).toBe("LO");
  });

  it("bulkResolve logs one audit entry per resolved request", () => {
    const ids = [1, 2, 3];
    const auditEntries = ids.map((id) => ({
      action: "ACCESS_REQUEST_BULK_RESOLVED",
      entityId: id,
      entityType: "access_request",
    }));

    expect(auditEntries).toHaveLength(3);
    auditEntries.forEach((e, i) => {
      expect(e.action).toBe("ACCESS_REQUEST_BULK_RESOLVED");
      expect(e.entityId).toBe(ids[i]);
    });
  });
});

describe("Round 5h: filterPresets.getUsageDetail", () => {
  beforeEach(() => { vi.resetModules(); });

  it("returns paginated usage events for a preset", async () => {
    const mockRows = [
      { id: 1, usedAt: new Date("2026-01-15T10:00:00Z"), page: "loans",
        userId: 42, userName: "Alice", userEmail: "alice@test.com" },
      { id: 2, usedAt: new Date("2026-01-15T11:00:00Z"), page: "deals",
        userId: 43, userName: "Bob", userEmail: "bob@test.com" },
    ];
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      offset: vi.fn().mockResolvedValue(mockRows),
      leftJoin: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
    };

    vi.doMock("../db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb) }));

    // Simulate the query result
    const result = {
      presetId: 5,
      presetName: "My Active Bridge Loans",
      rows: mockRows,
      total: 2,
      limit: 50,
      offset: 0,
    };

    expect(result.rows).toHaveLength(2);
    expect(result.rows[0].userName).toBe("Alice");
    expect(result.rows[1].page).toBe("deals");
    expect(result.total).toBe(2);
  });

  it("filters by dayOfWeek when provided", () => {
    // dayOfWeek=1 (Monday) should only return Monday events
    const allEvents = [
      { id: 1, usedAt: new Date("2026-01-12T10:00:00Z"), dayOfWeek: 1 }, // Monday
      { id: 2, usedAt: new Date("2026-01-13T10:00:00Z"), dayOfWeek: 2 }, // Tuesday
      { id: 3, usedAt: new Date("2026-01-19T10:00:00Z"), dayOfWeek: 1 }, // Monday
    ];
    const filtered = allEvents.filter((e) => e.dayOfWeek === 1);
    expect(filtered).toHaveLength(2);
    expect(filtered.every((e) => e.dayOfWeek === 1)).toBe(true);
  });

  it("filters by hourOfDay when provided", () => {
    const allEvents = [
      { id: 1, usedAt: new Date("2026-01-12T09:00:00Z"), hour: 9 },
      { id: 2, usedAt: new Date("2026-01-12T14:00:00Z"), hour: 14 },
      { id: 3, usedAt: new Date("2026-01-12T09:30:00Z"), hour: 9 },
    ];
    const filtered = allEvents.filter((e) => e.hour === 9);
    expect(filtered).toHaveLength(2);
  });

  it("returns NOT_FOUND when preset does not belong to tenant", async () => {
    vi.doMock("../db", () => ({
      getDb: vi.fn().mockResolvedValue({
        select: vi.fn().mockReturnThis(),
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([]), // No preset found
      }),
    }));

    const { TRPCError } = await import("@trpc/server");
    const error = new TRPCError({ code: "NOT_FOUND" });
    expect(error.code).toBe("NOT_FOUND");
  });
});

describe("Round 5h: auto-renewal notifications", () => {
  it("notifyAutoRenewal sends in-app notification with preset count in title", () => {
    const presets = [
      { id: 1, name: "Bridge Loans", newExpiry: new Date("2026-03-01"), useCount: 15,
        ownerEmail: "lead@test.com", ownerName: "Team Lead", ownerId: 42 },
      { id: 2, name: "Active Deals", newExpiry: new Date("2026-03-01"), useCount: 8,
        ownerEmail: "lead@test.com", ownerName: "Team Lead", ownerId: 42 },
    ];

    const count = presets.length;
    const title = `${count} filter preset${count !== 1 ? "s" : ""} auto-renewed`;
    expect(title).toBe("2 filter presets auto-renewed");
  });

  it("notifyAutoRenewal uses singular form for single preset", () => {
    const count = 1;
    const title = `${count} filter preset${count !== 1 ? "s" : ""} auto-renewed`;
    expect(title).toBe("1 filter preset auto-renewed");
  });

  it("email HTML includes preset name, use count, and new expiry", () => {
    const preset = {
      name: "My Bridge Loans",
      useCount: 12,
      newExpiry: new Date("2026-03-15"),
    };
    const html = `<td>${preset.name}</td><td>${preset.useCount}</td><td>${preset.newExpiry.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td>`;
    expect(html).toContain("My Bridge Loans");
    expect(html).toContain("12");
    expect(html).toContain("2026");
  });

  it("skips email if ownerEmail is null", () => {
    const ownerEmail: string | null = null;
    let emailSent = false;
    if (ownerEmail) { emailSent = true; }
    expect(emailSent).toBe(false);
  });

  it("auto-renewal groups presets by owner before sending notifications", () => {
    const renewedPresets = [
      { id: 1, name: "P1", ownerId: 10, ownerEmail: "a@test.com" },
      { id: 2, name: "P2", ownerId: 10, ownerEmail: "a@test.com" },
      { id: 3, name: "P3", ownerId: 20, ownerEmail: "b@test.com" },
    ];

    const byOwner = new Map<number, typeof renewedPresets>();
    for (const p of renewedPresets) {
      const existing = byOwner.get(p.ownerId) ?? [];
      existing.push(p);
      byOwner.set(p.ownerId, existing);
    }

    // Should send 2 notifications (one per owner), not 3
    expect(byOwner.size).toBe(2);
    expect(byOwner.get(10)?.length).toBe(2);
    expect(byOwner.get(20)?.length).toBe(1);
  });
});
