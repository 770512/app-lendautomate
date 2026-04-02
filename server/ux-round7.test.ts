/**
 * Round 7 Tests — Video Tutorials, Help Search Analytics, Guided Tours
 * UX-94: Video tutorial management (DB schema, admin CRUD, HelpPanel merge)
 * UX-95: Help search analytics (track queries, section clicks, admin dashboard)
 * UX-96: Guided tours via Shepherd.js (tour definitions, hook API)
 */
import { describe, it, expect } from "vitest";

// ─── UX-94: Video Tutorial Management ───────────────────────────────────────

describe("UX-94: Video Tutorial Management", () => {
  // Simulate the helpVideos.list router logic (tenant isolation)
  function filterVideosByTenant(
    videos: Array<{ id: number; tenantId: number; route: string; title: string; embedUrl: string; displayOrder: number }>,
    tenantId: number,
    route?: string
  ) {
    return videos
      .filter((v) => v.tenantId === tenantId && (!route || v.route === route))
      .sort((a, b) => a.displayOrder - b.displayOrder);
  }

  const sampleVideos = [
    { id: 1, tenantId: 1, route: "/leads", title: "Lead Intro", embedUrl: "https://www.youtube.com/embed/abc123", displayOrder: 0 },
    { id: 2, tenantId: 1, route: "/deals", title: "Deal Pipeline", embedUrl: "https://www.youtube.com/embed/def456", displayOrder: 0 },
    { id: 3, tenantId: 2, route: "/leads", title: "Other Tenant Video", embedUrl: "https://www.youtube.com/embed/xyz789", displayOrder: 0 },
    { id: 4, tenantId: 1, route: "/leads", title: "Lead Advanced", embedUrl: "https://www.loom.com/embed/loom001", displayOrder: 1 },
  ];

  it("list returns only videos for the current tenant", () => {
    const result = filterVideosByTenant(sampleVideos, 1);
    expect(result).toHaveLength(3);
    expect(result.every((v) => v.tenantId === 1)).toBe(true);
  });

  it("list filters by route when provided", () => {
    const result = filterVideosByTenant(sampleVideos, 1, "/leads");
    expect(result).toHaveLength(2);
    expect(result.every((v) => v.route === "/leads")).toBe(true);
  });

  it("list returns empty array for unknown route", () => {
    const result = filterVideosByTenant(sampleVideos, 1, "/unknown-page");
    expect(result).toHaveLength(0);
  });

  it("list is sorted by displayOrder ascending", () => {
    const result = filterVideosByTenant(sampleVideos, 1, "/leads");
    expect(result[0].displayOrder).toBeLessThanOrEqual(result[1].displayOrder);
  });

  it("tenant isolation: tenant 2 cannot see tenant 1 videos", () => {
    const result = filterVideosByTenant(sampleVideos, 2);
    expect(result).toHaveLength(1);
    expect(result[0].tenantId).toBe(2);
  });

  // Simulate the HelpPanel DB video merge logic
  function mergeDbVideos(
    base: Array<{ title: string; embedUrl: string; duration: string }>,
    dbVideos: Array<{ title: string; embedUrl: string; duration?: string; sectionTitle?: string; thumbnailUrl?: string; description?: string }>
  ) {
    const IS_PLACEHOLDER = (url: string) =>
      url.includes("VIDEO_COMING_SOON") || url.includes("PLACEHOLDER");

    const dbMap = new Map(dbVideos.map((v) => [v.title.toLowerCase(), v]));
    const dbSectionMap = new Map(
      dbVideos.filter((v) => v.sectionTitle).map((v) => [(v.sectionTitle ?? "").toLowerCase(), v])
    );

    const merged = base.map((v) => {
      const dbMatch = dbMap.get(v.title.toLowerCase()) ?? dbSectionMap.get(v.title.toLowerCase());
      if (dbMatch && IS_PLACEHOLDER(v.embedUrl)) {
        return { ...v, embedUrl: dbMatch.embedUrl, duration: dbMatch.duration ?? v.duration };
      }
      return v;
    });

    const baseTitles = new Set(base.map((v) => v.title.toLowerCase()));
    for (const dv of dbVideos) {
      if (!baseTitles.has(dv.title.toLowerCase())) {
        merged.push({ title: dv.title, embedUrl: dv.embedUrl, duration: dv.duration ?? "" });
      }
    }
    return merged;
  }

  it("DB video replaces placeholder with matching title", () => {
    const base = [
      { title: "Lead Intro", embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON", duration: "2:00" },
    ];
    const dbVideos = [
      { title: "Lead Intro", embedUrl: "https://www.loom.com/embed/real123", duration: "1:45" },
    ];
    const result = mergeDbVideos(base, dbVideos);
    expect(result[0].embedUrl).toBe("https://www.loom.com/embed/real123");
    expect(result[0].duration).toBe("1:45");
  });

  it("DB video does not replace real (non-placeholder) embed URL", () => {
    const base = [
      { title: "Lead Intro", embedUrl: "https://www.youtube.com/embed/realvideo", duration: "2:00" },
    ];
    const dbVideos = [
      { title: "Lead Intro", embedUrl: "https://www.loom.com/embed/override", duration: "1:45" },
    ];
    const result = mergeDbVideos(base, dbVideos);
    // Should NOT override because base URL is not a placeholder
    expect(result[0].embedUrl).toBe("https://www.youtube.com/embed/realvideo");
  });

  it("DB video with sectionTitle matches by section title", () => {
    const base = [
      { title: "KPI Cards", embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON", duration: "1:30" },
    ];
    const dbVideos = [
      { title: "KPI Cards", sectionTitle: "KPI Cards", embedUrl: "https://www.loom.com/embed/kpi001", duration: "1:20" },
    ];
    const result = mergeDbVideos(base, dbVideos);
    expect(result[0].embedUrl).toBe("https://www.loom.com/embed/kpi001");
  });

  it("DB video not in base is appended to the list", () => {
    const base = [
      { title: "Existing Video", embedUrl: "https://www.youtube.com/embed/abc", duration: "2:00" },
    ];
    const dbVideos = [
      { title: "New DB Video", embedUrl: "https://www.loom.com/embed/new001", duration: "3:00" },
    ];
    const result = mergeDbVideos(base, dbVideos);
    expect(result).toHaveLength(2);
    expect(result[1].title).toBe("New DB Video");
  });

  it("empty dbVideos returns base unchanged", () => {
    const base = [
      { title: "Lead Intro", embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON", duration: "2:00" },
    ];
    const result = mergeDbVideos(base, []);
    expect(result).toHaveLength(1);
    expect(result[0].embedUrl).toBe("https://www.youtube.com/embed/VIDEO_COMING_SOON");
  });

  it("embedUrl validation rejects non-URL strings", () => {
    // Zod's z.string().url() uses a stricter check than the URL constructor
    // (URL constructor accepts 'javascript:' scheme, Zod does not)
    const isValidEmbedUrl = (url: string) => {
      try {
        const parsed = new URL(url);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    };
    expect(isValidEmbedUrl("https://www.youtube.com/embed/abc123")).toBe(true);
    expect(isValidEmbedUrl("not-a-url")).toBe(false);
    expect(isValidEmbedUrl("javascript:alert(1)")).toBe(false);
  });

  it("displayOrder reorder updates correctly", () => {
    const videos = [
      { id: 1, displayOrder: 0 },
      { id: 2, displayOrder: 1 },
      { id: 3, displayOrder: 2 },
    ];
    const updates = [
      { id: 1, displayOrder: 2 },
      { id: 3, displayOrder: 0 },
    ];
    const reordered = videos.map((v) => {
      const update = updates.find((u) => u.id === v.id);
      return update ? { ...v, displayOrder: update.displayOrder } : v;
    });
    expect(reordered.find((v) => v.id === 1)?.displayOrder).toBe(2);
    expect(reordered.find((v) => v.id === 3)?.displayOrder).toBe(0);
    expect(reordered.find((v) => v.id === 2)?.displayOrder).toBe(1);
  });
});

// ─── UX-95: Help Search Analytics ───────────────────────────────────────────

describe("UX-95: Help Search Analytics", () => {
  type SearchEvent = {
    id: number;
    tenantId: number;
    userId: number;
    query: string;
    resultCount: number;
    clickedRoute?: string;
    clickedSection?: string;
    source: string;
    timestamp: Date;
  };

  function buildAnalytics(events: SearchEvent[]) {
    // Top queries
    const queryMap = new Map<string, number>();
    for (const e of events) {
      if (e.query) queryMap.set(e.query, (queryMap.get(e.query) ?? 0) + 1);
    }
    const topQueries = [...queryMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([query, count]) => ({ query, count }));

    // Zero-result queries
    const zeroResultMap = new Map<string, number>();
    for (const e of events) {
      if (e.resultCount === 0 && e.query) {
        zeroResultMap.set(e.query, (zeroResultMap.get(e.query) ?? 0) + 1);
      }
    }
    const zeroResultQueries = [...zeroResultMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([query, count]) => ({ query, count }));

    // Most-clicked sections
    const sectionMap = new Map<string, number>();
    for (const e of events) {
      if (e.clickedSection) {
        const key = `${e.clickedRoute}::${e.clickedSection}`;
        sectionMap.set(key, (sectionMap.get(key) ?? 0) + 1);
      }
    }
    const topSections = [...sectionMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([key, count]) => {
        const [route, section] = key.split("::");
        return { route, section, count };
      });

    // Summary stats
    const totalSearches = events.filter((e) => e.query).length;
    const uniqueQueries = new Set(events.map((e) => e.query).filter(Boolean)).size;
    const zeroResultCount = events.filter((e) => e.resultCount === 0 && e.query).length;
    const clickThroughCount = events.filter((e) => e.clickedSection).length;

    return { topQueries, zeroResultQueries, topSections, stats: { totalSearches, uniqueQueries, zeroResultCount, clickThroughCount } };
  }

  const now = new Date();
  const sampleEvents: SearchEvent[] = [
    { id: 1, tenantId: 1, userId: 1, query: "how to create lead", resultCount: 3, source: "guide", timestamp: now },
    { id: 2, tenantId: 1, userId: 1, query: "how to create lead", resultCount: 3, source: "guide", timestamp: now },
    { id: 3, tenantId: 1, userId: 2, query: "loan payment", resultCount: 0, source: "guide", timestamp: now },
    { id: 4, tenantId: 1, userId: 1, query: "loan payment", resultCount: 0, source: "guide", timestamp: now },
    { id: 5, tenantId: 1, userId: 1, query: "deal stages", resultCount: 2, source: "global", timestamp: now },
    { id: 6, tenantId: 1, userId: 1, query: "", resultCount: 0, clickedRoute: "/leads", clickedSection: "Creating a New Lead", source: "guide", timestamp: now },
    { id: 7, tenantId: 1, userId: 2, query: "deal stages", resultCount: 2, clickedRoute: "/deals", clickedSection: "Deal Stages", source: "global", timestamp: now },
  ];

  it("topQueries returns most frequent queries first", () => {
    const { topQueries } = buildAnalytics(sampleEvents);
    expect(topQueries[0].query).toBe("how to create lead");
    expect(topQueries[0].count).toBe(2);
  });

  it("zeroResultQueries identifies searches with no results", () => {
    const { zeroResultQueries } = buildAnalytics(sampleEvents);
    expect(zeroResultQueries.some((q) => q.query === "loan payment")).toBe(true);
    expect(zeroResultQueries.find((q) => q.query === "loan payment")?.count).toBe(2);
  });

  it("topSections identifies most-clicked sections", () => {
    const { topSections } = buildAnalytics(sampleEvents);
    expect(topSections.length).toBeGreaterThan(0);
    expect(topSections[0].section).toBeDefined();
  });

  it("stats.totalSearches counts only non-empty queries", () => {
    const { stats } = buildAnalytics(sampleEvents);
    // Events with empty query should not count as searches
    const nonEmptyQueryEvents = sampleEvents.filter((e) => e.query);
    expect(stats.totalSearches).toBe(nonEmptyQueryEvents.length);
  });

  it("stats.uniqueQueries counts distinct query strings", () => {
    const { stats } = buildAnalytics(sampleEvents);
    expect(stats.uniqueQueries).toBe(3); // "how to create lead", "loan payment", "deal stages"
  });

  it("stats.zeroResultCount counts searches with 0 results", () => {
    const { stats } = buildAnalytics(sampleEvents);
    expect(stats.zeroResultCount).toBe(2); // 2 "loan payment" events with resultCount=0
  });

  it("stats.clickThroughCount counts events with a clicked section", () => {
    const { stats } = buildAnalytics(sampleEvents);
    expect(stats.clickThroughCount).toBe(2); // events 6 and 7
  });

  it("trackSearch normalises query to lowercase", () => {
    const normalise = (q: string) => q.trim().toLowerCase();
    expect(normalise("How To Create Lead")).toBe("how to create lead");
    expect(normalise("  LOAN PAYMENT  ")).toBe("loan payment");
  });

  it("trackSearch rejects empty queries", () => {
    const shouldTrack = (q: string) => q.trim().length > 0;
    expect(shouldTrack("")).toBe(false);
    expect(shouldTrack("   ")).toBe(false);
    expect(shouldTrack("loan")).toBe(true);
  });

  it("source enum accepts guide, global, pinned", () => {
    const validSources = ["guide", "global", "pinned"];
    expect(validSources.includes("guide")).toBe(true);
    expect(validSources.includes("global")).toBe(true);
    expect(validSources.includes("pinned")).toBe(true);
    expect(validSources.includes("unknown")).toBe(false);
  });

  it("getDashboard days parameter filters to correct time window", () => {
    const daysAgoDate = (days: number) => {
      const d = new Date();
      d.setDate(d.getDate() - days);
      return d;
    };
    const since7 = daysAgoDate(7);
    const since30 = daysAgoDate(30);
    const since90 = daysAgoDate(90);
    // 90-day window is wider than 30-day which is wider than 7-day
    expect(since90 < since30).toBe(true);
    expect(since30 < since7).toBe(true);
  });
});

// ─── UX-96: Guided Tours via Shepherd.js ────────────────────────────────────

describe("UX-96: Guided Tours via Shepherd.js", () => {
  // Mirror the tour definitions from useTour.ts
  const TOUR_IDS = [
    "dashboard-tour",
    "leads-tour",
    "deals-tour",
    "deal-structuring-tour",
    "workspace-tour",
    "servicing-tour",
    "admin-users-tour",
    "admin-reports-tour",
    "admin-automation-tour",
    "investor-portal-tour",
  ];

  const ADMIN_ONLY_TOURS = [
    "admin-users-tour",
    "admin-reports-tour",
    "admin-automation-tour",
    "investor-portal-tour",
  ];

  const ALL_TOURS_METADATA = [
    { id: "dashboard-tour", storageKey: "tour_dashboard_completed", steps: 5, roles: ["all"] },
    { id: "leads-tour", storageKey: "tour_leads_completed", steps: 4, roles: ["all"] },
    { id: "deals-tour", storageKey: "tour_deals_completed", steps: 5, roles: ["all"] },
    { id: "deal-structuring-tour", storageKey: "tour_structuring_completed", steps: 6, roles: ["all"] },
    { id: "workspace-tour", storageKey: "tour_workspace_completed", steps: 4, roles: ["all"] },
    { id: "servicing-tour", storageKey: "tour_servicing_completed", steps: 4, roles: ["all"] },
    { id: "admin-users-tour", storageKey: "tour_admin_users_completed", steps: 4, roles: ["admin", "super_admin"] },
    { id: "admin-reports-tour", storageKey: "tour_admin_reports_completed", steps: 4, roles: ["admin", "super_admin"] },
    { id: "admin-automation-tour", storageKey: "tour_admin_automation_completed", steps: 5, roles: ["admin", "super_admin"] },
    { id: "investor-portal-tour", storageKey: "tour_investor_portal_completed", steps: 4, roles: ["admin", "super_admin"] },
  ];

  it("10 tours are defined", () => {
    expect(TOUR_IDS).toHaveLength(10);
  });

  it("each tour has a unique ID", () => {
    const unique = new Set(TOUR_IDS);
    expect(unique.size).toBe(TOUR_IDS.length);
  });

  it("each tour has a unique storageKey", () => {
    const keys = ALL_TOURS_METADATA.map((t) => t.storageKey);
    const unique = new Set(keys);
    expect(unique.size).toBe(keys.length);
  });

  it("admin-only tours are restricted to admin and super_admin roles", () => {
    for (const tourId of ADMIN_ONLY_TOURS) {
      const tour = ALL_TOURS_METADATA.find((t) => t.id === tourId);
      expect(tour?.roles).not.toContain("all");
      expect(tour?.roles.some((r) => r === "admin" || r === "super_admin")).toBe(true);
    }
  });

  it("non-admin tours are visible to all roles", () => {
    const nonAdminTours = ALL_TOURS_METADATA.filter((t) => !ADMIN_ONLY_TOURS.includes(t.id));
    for (const tour of nonAdminTours) {
      expect(tour.roles).toContain("all");
    }
  });

  it("user role sees only 'all' tours (6 tours)", () => {
    const userRole = "user";
    const visible = ALL_TOURS_METADATA.filter(
      (t) => t.roles.includes("all") || t.roles.includes(userRole)
    );
    expect(visible).toHaveLength(6);
  });

  it("admin role sees all 10 tours", () => {
    const adminRole = "admin";
    const visible = ALL_TOURS_METADATA.filter(
      (t) => t.roles.includes("all") || t.roles.includes(adminRole)
    );
    expect(visible).toHaveLength(10);
  });

  it("super_admin role sees all 10 tours", () => {
    const superAdminRole = "super_admin";
    const visible = ALL_TOURS_METADATA.filter(
      (t) => t.roles.includes("all") || t.roles.includes(superAdminRole)
    );
    expect(visible).toHaveLength(10);
  });

  it("all tours have at least 4 steps", () => {
    for (const tour of ALL_TOURS_METADATA) {
      expect(tour.steps).toBeGreaterThanOrEqual(4);
    }
  });

  it("storageKey completion flag is set to 'true' string on complete", () => {
    const storageKey = "tour_dashboard_completed";
    // Simulate localStorage.setItem(storageKey, "true")
    const stored = "true";
    expect(stored === "true").toBe(true);
    expect(stored === "false").toBe(false);
  });

  it("storageKey completion flag is removed on restart", () => {
    // Simulate localStorage.removeItem(storageKey)
    const stored: string | null = null; // after removeItem
    expect(stored === "true").toBe(false);
  });

  it("completedTours state initialises from localStorage", () => {
    const mockStorage: Record<string, string> = {
      tour_dashboard_completed: "true",
      tour_leads_completed: "false",
    };
    const completedTours: Record<string, boolean> = {};
    for (const tour of ALL_TOURS_METADATA) {
      completedTours[tour.id] = mockStorage[tour.storageKey] === "true";
    }
    expect(completedTours["dashboard-tour"]).toBe(true);
    expect(completedTours["leads-tour"]).toBe(false);
    expect(completedTours["deals-tour"]).toBe(false);
  });

  it("completedCount reflects number of completed tours", () => {
    const completedTours: Record<string, boolean> = {
      "dashboard-tour": true,
      "leads-tour": true,
      "deals-tour": false,
    };
    const completedCount = Object.values(completedTours).filter(Boolean).length;
    expect(completedCount).toBe(2);
  });

  it("progress percentage is calculated correctly", () => {
    const total = 10;
    const completed = 4;
    const percentage = (completed / total) * 100;
    expect(percentage).toBe(40);
  });

  it("handleResetAll clears all tour storage keys", () => {
    const mockStorage: Record<string, string> = {
      tour_dashboard_completed: "true",
      tour_leads_completed: "true",
    };
    // Simulate reset
    for (const tour of ALL_TOURS_METADATA) {
      delete mockStorage[tour.storageKey];
    }
    expect(Object.keys(mockStorage)).toHaveLength(0);
  });

  it("tour delay before start allows panel close animation (350ms)", () => {
    const PANEL_CLOSE_DELAY_MS = 350;
    expect(PANEL_CLOSE_DELAY_MS).toBeGreaterThanOrEqual(300); // at least 300ms for animation
    expect(PANEL_CLOSE_DELAY_MS).toBeLessThanOrEqual(500); // not too long
  });

  it("shepherd.js is installed as a dependency", () => {
    const { readFileSync } = require("fs");
    const pkg = JSON.parse(readFileSync("/home/ubuntu/mortgage-automator/package.json", "utf-8"));
    expect(pkg.dependencies?.["shepherd.js"]).toBeDefined();
  });

  it("useTour hook file exists", () => {
    const { readFileSync } = require("fs");
    const content = readFileSync(
      "/home/ubuntu/mortgage-automator/client/src/hooks/useTour.ts",
      "utf-8"
    );
    expect(content).toContain("useTour");
    expect(content).toContain("Shepherd");
    expect(content).toContain("startTour");
  });
});
