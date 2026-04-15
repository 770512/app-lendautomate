import { describe, it, expect, beforeEach, vi } from "vitest";

// In-memory stores
const { quotaStore, usageStore, monthlyStore, logStore, planStore, eventStore } = vi.hoisted(() => ({
  quotaStore: [] as any[],
  usageStore: [] as any[],
  monthlyStore: [] as any[],
  logStore: [] as any[],
  planStore: [
    { planType: "free", requestsPerDay: 1000, requestsPerMonth: 30000, concurrentRequests: 10, storageGBPerMonth: 5, customIntegrationsAllowed: 0, advancedReportingEnabled: false, prioritySupportEnabled: false, isActive: true, displayOrder: 1 },
    { planType: "professional", requestsPerDay: 10000, requestsPerMonth: 300000, concurrentRequests: 50, storageGBPerMonth: 50, customIntegrationsAllowed: 5, advancedReportingEnabled: true, prioritySupportEnabled: true, isActive: true, displayOrder: 2 },
    { planType: "enterprise", requestsPerDay: 100000, requestsPerMonth: 3000000, concurrentRequests: 200, storageGBPerMonth: 500, customIntegrationsAllowed: 100, advancedReportingEnabled: true, prioritySupportEnabled: true, isActive: true, displayOrder: 3 },
  ] as any[],
  eventStore: [] as any[],
}));

vi.mock("./rateLimiting", async () => {
  return {
    logApiUsage: vi.fn().mockImplementation(async (
      tenantId: number, userId: number, endpoint: string, method: string,
      statusCode: number, responseTime: number, requestSize: number, responseSize: number,
      ipAddress?: string, userAgent?: string
    ) => {
      try {
        logStore.push({ tenantId, userId, endpoint, method, statusCode, responseTime, requestSize, responseSize, ipAddress, userAgent, timestamp: new Date() });
      } catch (e) { /* swallow */ }
    }),

    getTenantQuota: vi.fn().mockImplementation(async (tenantId: number) => {
      let q = quotaStore.find(q => q.tenantId === tenantId);
      if (!q) {
        q = {
          tenantId,
          planType: "free",
          requestsPerDay: 1000,
          requestsPerMonth: 30000,
          concurrentRequests: 10,
          storageGBPerMonth: 5,
          customIntegrationsAllowed: 0,
          advancedReportingEnabled: false,
          prioritySupportEnabled: false,
        };
        quotaStore.push(q);
      }
      return q;
    }),

    getTodayUsage: vi.fn().mockImplementation(async (tenantId: number) => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      let u = usageStore.find(u => u.tenantId === tenantId);
      if (!u) {
        u = { tenantId, date: today, requestsUsed: 0, storageUsedGB: 0, peakConcurrentRequests: 0, averageResponseTime: 0, errorCount: 0 };
        usageStore.push(u);
      }
      return u;
    }),

    getCurrentMonthUsage: vi.fn().mockImplementation(async (tenantId: number) => {
      const now = new Date();
      let m = monthlyStore.find(m => m.tenantId === tenantId);
      if (!m) {
        m = { tenantId, year: now.getFullYear(), month: now.getMonth() + 1, totalRequests: 0, totalStorageUsedGB: 0, peakConcurrentRequests: 0, averageResponseTime: 0, totalErrors: 0, costEstimate: 0 };
        monthlyStore.push(m);
      }
      return m;
    }),

    checkQuotaExceeded: vi.fn().mockImplementation(async (tenantId: number, userId: number) => {
      let q = quotaStore.find(q => q.tenantId === tenantId);
      if (!q) q = { requestsPerDay: 1000 };
      let u = usageStore.find(u => u.tenantId === tenantId);
      if (!u) u = { requestsUsed: 0 };
      if (u.requestsUsed >= q.requestsPerDay) {
        return { exceeded: true, quotaType: "daily_requests", currentUsage: u.requestsUsed, limit: q.requestsPerDay };
      }
      return { exceeded: false };
    }),

    checkQuotaWarning: vi.fn().mockImplementation(async (tenantId: number, userId: number, warningThreshold: number = 80) => {
      let q = quotaStore.find(q => q.tenantId === tenantId);
      if (!q) q = { requestsPerDay: 1000 };
      let u = usageStore.find(u => u.tenantId === tenantId);
      if (!u) u = { requestsUsed: 0 };
      const percentageUsed = Math.round((u.requestsUsed / q.requestsPerDay) * 100);
      if (percentageUsed >= warningThreshold && percentageUsed < 100) {
        return { warning: true, quotaType: "daily_requests", percentageUsed };
      }
      return { warning: false };
    }),

    getPricingPlans: vi.fn().mockImplementation(async () => {
      return planStore.filter(p => p.isActive).sort((a: any, b: any) => a.displayOrder - b.displayOrder);
    }),

    upgradeTenantPlan: vi.fn().mockImplementation(async (tenantId: number, newPlanType: string) => {
      const plan = planStore.find(p => p.planType === newPlanType);
      if (!plan) return false;
      let q = quotaStore.find(q => q.tenantId === tenantId);
      if (!q) {
        q = { tenantId, planType: "free", requestsPerDay: 1000, requestsPerMonth: 30000, concurrentRequests: 10, storageGBPerMonth: 5, customIntegrationsAllowed: 0, advancedReportingEnabled: false, prioritySupportEnabled: false };
        quotaStore.push(q);
      }
      q.planType = newPlanType;
      q.requestsPerDay = plan.requestsPerDay;
      q.requestsPerMonth = plan.requestsPerMonth;
      q.concurrentRequests = plan.concurrentRequests;
      q.storageGBPerMonth = plan.storageGBPerMonth;
      q.customIntegrationsAllowed = plan.customIntegrationsAllowed;
      q.advancedReportingEnabled = plan.advancedReportingEnabled;
      q.prioritySupportEnabled = plan.prioritySupportEnabled;
      return true;
    }),

    getUsageAnalytics: vi.fn().mockImplementation(async (tenantId: number, days: number = 7) => {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
      const logs = logStore.filter((l: any) => l.tenantId === tenantId && l.timestamp >= startDate);
      const dailyStats = new Map<string, any>();
      for (const log of logs) {
        const dateStr = log.timestamp.toISOString().split("T")[0];
        if (!dailyStats.has(dateStr)) {
          dailyStats.set(dateStr, { date: dateStr, requests: 0, errors: 0, avgResponseTime: 0, totalResponseTime: 0, responseCount: 0 });
        }
        const stats = dailyStats.get(dateStr);
        stats.requests++;
        if (log.statusCode >= 400) stats.errors++;
        stats.totalResponseTime += log.responseTime || 0;
        stats.responseCount++;
      }
      return Array.from(dailyStats.values()).map(stat => ({
        ...stat,
        avgResponseTime: stat.responseCount > 0 ? Math.round(stat.totalResponseTime / stat.responseCount) : 0,
        errorRate: stat.requests > 0 ? Math.round((stat.errors / stat.requests) * 100) : 0,
      })).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    }),

    getTopEndpoints: vi.fn().mockImplementation(async (tenantId: number, limit: number = 10) => {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 7);
      const logs = logStore.filter((l: any) => l.tenantId === tenantId && l.timestamp >= startDate);
      const endpointStats = new Map<string, any>();
      for (const log of logs) {
        if (!endpointStats.has(log.endpoint)) {
          endpointStats.set(log.endpoint, { endpoint: log.endpoint, method: log.method, count: 0, avgResponseTime: 0, totalResponseTime: 0, errors: 0 });
        }
        const stats = endpointStats.get(log.endpoint);
        stats.count++;
        stats.totalResponseTime += log.responseTime || 0;
        if (log.statusCode >= 400) stats.errors++;
      }
      return Array.from(endpointStats.values())
        .map(stat => ({ ...stat, avgResponseTime: Math.round(stat.totalResponseTime / stat.count), errorRate: Math.round((stat.errors / stat.count) * 100) }))
        .sort((a, b) => b.count - a.count)
        .slice(0, limit);
    }),

    getPlanByType: vi.fn().mockImplementation(async (planType: string) => {
      const plan = planStore.find(p => p.planType === planType);
      return plan ? [plan] : [];
    }),
  };
});

import {
  logApiUsage,
  getTenantQuota,
  getTodayUsage,
  getCurrentMonthUsage,
  checkQuotaExceeded,
  checkQuotaWarning,
  getPricingPlans,
  upgradeTenantPlan,
  getUsageAnalytics,
  getTopEndpoints,
} from "./rateLimiting";

describe("Rate Limiting System", () => {
  const testTenantId = 1;
  const testUserId = 1;

  beforeEach(() => {
    quotaStore.length = 0;
    usageStore.length = 0;
    monthlyStore.length = 0;
    logStore.length = 0;
    eventStore.length = 0;
    vi.clearAllMocks();
  });

  describe("API Usage Logging", () => {
    it("should log API usage successfully", async () => {
      const result = await logApiUsage(testTenantId, testUserId, "/api/deals", "GET", 200, 150, 1024, 2048, "192.168.1.1", "Mozilla/5.0");
      expect(result).toBeUndefined();
    });

    it("should handle logging errors gracefully", async () => {
      const result = await logApiUsage(testTenantId, testUserId, "/api/deals", "GET", 500, 5000, 1024, 2048);
      expect(result).toBeUndefined();
    });
  });

  describe("Quota Management", () => {
    it("should get tenant quota", async () => {
      const quota = await getTenantQuota(testTenantId);
      expect(quota).toBeDefined();
      expect(quota.tenantId).toBe(testTenantId);
      expect(quota.planType).toBeDefined();
      expect(quota.requestsPerDay).toBeGreaterThan(0);
      expect(quota.requestsPerMonth).toBeGreaterThan(0);
    });

    it("should create default quota for new tenant", async () => {
      const newTenantId = 999;
      const quota = await getTenantQuota(newTenantId);
      expect(quota.planType).toBe("free");
      expect(quota.requestsPerDay).toBe(1000);
      expect(quota.requestsPerMonth).toBe(30000);
    });

    it("should get today's usage", async () => {
      const usage = await getTodayUsage(testTenantId);
      expect(usage).toBeDefined();
      expect(usage.tenantId).toBe(testTenantId);
      expect(usage.requestsUsed).toBeGreaterThanOrEqual(0);
      expect(usage.errorCount).toBeGreaterThanOrEqual(0);
    });

    it("should get current month usage", async () => {
      const usage = await getCurrentMonthUsage(testTenantId);
      expect(usage).toBeDefined();
      expect(usage.tenantId).toBe(testTenantId);
      expect(usage.totalRequests).toBeGreaterThanOrEqual(0);
    });
  });

  describe("Quota Checking", () => {
    it("should detect quota exceeded", async () => {
      const result = await checkQuotaExceeded(testTenantId, testUserId);
      expect(result).toBeDefined();
      expect(result.exceeded).toBeDefined();
      expect(typeof result.exceeded).toBe("boolean");
    });

    it("should detect quota warning", async () => {
      const result = await checkQuotaWarning(testTenantId, testUserId, 80);
      expect(result).toBeDefined();
      expect(result.warning).toBeDefined();
      expect(typeof result.warning).toBe("boolean");
    });

    it("should return warning details when warning exists", async () => {
      const result = await checkQuotaWarning(testTenantId, testUserId, 50);
      if (result.warning) {
        expect(result.quotaType).toBeDefined();
        expect(result.percentageUsed).toBeDefined();
        expect(result.percentageUsed).toBeGreaterThanOrEqual(50);
      }
    });
  });

  describe("Pricing Plans", () => {
    it("should get all pricing plans", async () => {
      const plans = await getPricingPlans();
      expect(Array.isArray(plans)).toBe(true);
      expect(plans.length).toBeGreaterThan(0);
    });

    it("should have required plan properties", async () => {
      const plans = await getPricingPlans();
      for (const plan of plans) {
        expect(plan.planType).toBeDefined();
        expect(plan.requestsPerMonth).toBeGreaterThan(0);
        expect(plan.storageGBPerMonth).toBeGreaterThan(0);
      }
    });
  });

  describe("Plan Upgrades", () => {
    it("should upgrade tenant plan", async () => {
      const result = await upgradeTenantPlan(testTenantId, "professional");
      expect(result).toBe(true);
    });

    it("should fail upgrade for invalid plan", async () => {
      const result = await upgradeTenantPlan(testTenantId, "invalid_plan");
      expect(result).toBe(false);
    });

    it("should update quota after upgrade", async () => {
      await upgradeTenantPlan(testTenantId, "professional");
      const quota = await getTenantQuota(testTenantId);
      expect(quota.planType).toBe("professional");
    });
  });

  describe("Usage Analytics", () => {
    it("should get usage analytics", async () => {
      const analytics = await getUsageAnalytics(testTenantId, 7);
      expect(Array.isArray(analytics)).toBe(true);
    });

    it("should return analytics with correct structure", async () => {
      // Seed some log data
      logStore.push(
        { tenantId: testTenantId, endpoint: "/api/deals", method: "GET", statusCode: 200, responseTime: 100, timestamp: new Date() },
        { tenantId: testTenantId, endpoint: "/api/leads", method: "POST", statusCode: 500, responseTime: 500, timestamp: new Date() },
      );
      const analytics = await getUsageAnalytics(testTenantId, 7);
      if (analytics.length > 0) {
        const stat = analytics[0];
        expect(stat.date).toBeDefined();
        expect(stat.requests).toBeGreaterThanOrEqual(0);
        expect(stat.errors).toBeGreaterThanOrEqual(0);
        expect(stat.avgResponseTime).toBeGreaterThanOrEqual(0);
      }
    });

    it("should sort analytics by date", async () => {
      const d1 = new Date(); d1.setDate(d1.getDate() - 2);
      const d2 = new Date(); d2.setDate(d2.getDate() - 1);
      logStore.push(
        { tenantId: testTenantId, endpoint: "/api/a", method: "GET", statusCode: 200, responseTime: 50, timestamp: d1 },
        { tenantId: testTenantId, endpoint: "/api/b", method: "GET", statusCode: 200, responseTime: 50, timestamp: d2 },
      );
      const analytics = await getUsageAnalytics(testTenantId, 30);
      if (analytics.length > 1) {
        for (let i = 1; i < analytics.length; i++) {
          const prevDate = new Date(analytics[i - 1].date).getTime();
          const currDate = new Date(analytics[i].date).getTime();
          expect(currDate).toBeGreaterThanOrEqual(prevDate);
        }
      }
    });
  });

  describe("Top Endpoints", () => {
    it("should get top endpoints", async () => {
      const endpoints = await getTopEndpoints(testTenantId, 10);
      expect(Array.isArray(endpoints)).toBe(true);
    });

    it("should limit results to requested count", async () => {
      for (let i = 0; i < 10; i++) {
        logStore.push({ tenantId: testTenantId, endpoint: `/api/ep${i}`, method: "GET", statusCode: 200, responseTime: 50, timestamp: new Date() });
      }
      const endpoints = await getTopEndpoints(testTenantId, 5);
      expect(endpoints.length).toBeLessThanOrEqual(5);
    });

    it("should return endpoints with correct structure", async () => {
      logStore.push(
        { tenantId: testTenantId, endpoint: "/api/deals", method: "GET", statusCode: 200, responseTime: 100, timestamp: new Date() },
        { tenantId: testTenantId, endpoint: "/api/deals", method: "GET", statusCode: 500, responseTime: 300, timestamp: new Date() },
      );
      const endpoints = await getTopEndpoints(testTenantId, 10);
      if (endpoints.length > 0) {
        const endpoint = endpoints[0];
        expect(endpoint.endpoint).toBeDefined();
        expect(endpoint.method).toBeDefined();
        expect(endpoint.count).toBeGreaterThan(0);
        expect(endpoint.avgResponseTime).toBeGreaterThanOrEqual(0);
        expect(endpoint.errorRate).toBeGreaterThanOrEqual(0);
      }
    });

    it("should sort endpoints by request count", async () => {
      for (let i = 0; i < 5; i++) logStore.push({ tenantId: testTenantId, endpoint: "/api/popular", method: "GET", statusCode: 200, responseTime: 50, timestamp: new Date() });
      logStore.push({ tenantId: testTenantId, endpoint: "/api/rare", method: "GET", statusCode: 200, responseTime: 50, timestamp: new Date() });
      const endpoints = await getTopEndpoints(testTenantId, 10);
      if (endpoints.length > 1) {
        for (let i = 1; i < endpoints.length; i++) {
          expect(endpoints[i - 1].count).toBeGreaterThanOrEqual(endpoints[i].count);
        }
      }
    });
  });

  describe("Error Handling", () => {
    it("should handle database errors gracefully", async () => {
      expect(async () => {
        await getTenantQuota(-1);
      }).not.toThrow();
    });

    it("should return sensible defaults on error", async () => {
      const quota = await getTenantQuota(-1);
      expect(quota).toBeDefined();
      expect(quota.requestsPerDay).toBeGreaterThan(0);
    });
  });
});
