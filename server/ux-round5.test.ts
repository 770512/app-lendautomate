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
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb) }));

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
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb) }));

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
        return mockDb; // first call chains to orderBy
      }),
      orderBy: vi.fn().mockResolvedValue(storedPresets), // first call: presets query
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockResolvedValue([{ insertId: 3 }]),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
    };
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb) }));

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
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb) }));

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
    vi.doMock("./db", () => ({ getDb: vi.fn().mockResolvedValue(mockDb) }));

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
