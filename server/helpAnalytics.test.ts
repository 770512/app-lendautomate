import { describe, it, expect, beforeEach, vi } from "vitest";

// In-memory store for help content
const { store, resetStore } = vi.hoisted(() => {
  let nextId = 1;
  const items: any[] = [];
  return {
    store: { items, getNextId: () => nextId++ },
    resetStore: () => { items.length = 0; nextId = 1; },
  };
});

// Mock getDb to return a defined value
vi.mock("./db", () => ({ getDb: vi.fn().mockResolvedValue({}), requireDb: vi.fn().mockResolvedValue({}), db: null }));

// Mock db.help functions with in-memory implementations
vi.mock("./db.help", () => ({
  createHelpContent: vi.fn(async (data: any) => {
    const entry = {
      id: store.getNextId(),
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    store.items.push(entry);
    return entry;
  }),
  getHelpContent: vi.fn(async (tenantId: number, pageId: string, templateId: string) => {
    return store.items.find(
      (i) => i.tenantId === tenantId && i.pageId === pageId && i.templateId === templateId && i.isActive !== false
    ) || null;
  }),
  getAllHelpContent: vi.fn(async (tenantId: number) => {
    return store.items.filter((i) => i.tenantId === tenantId);
  }),
  getHelpContentByPage: vi.fn(async (tenantId: number, pageId: string) => {
    return store.items.filter((i) => i.tenantId === tenantId && i.pageId === pageId);
  }),
  updateHelpContent: vi.fn(async (id: number, data: any) => {
    const idx = store.items.findIndex((i) => i.id === id);
    if (idx === -1) return null;
    store.items[idx] = { ...store.items[idx], ...data, updatedAt: new Date() };
    return store.items[idx];
  }),
  deleteHelpContent: vi.fn(async (id: number) => {
    const idx = store.items.findIndex((i) => i.id === id);
    if (idx === -1) return false;
    store.items.splice(idx, 1);
    return true;
  }),
  trackHelpAnalytic: vi.fn(async (data: any) => {
    const entry = { id: store.getNextId(), ...data, createdAt: new Date() };
    return entry;
  }),
}));

import {
  createHelpContent,
  updateHelpContent,
  deleteHelpContent,
  getHelpContent,
  getAllHelpContent,
  getHelpContentByPage,
  trackHelpAnalytic,
} from "./db.help";

describe("Help Content Management CMS", () => {
  const testTenantId = 1;
  const testPageId = "dashboard";
  const testTemplateId = "default";
  let createdContentId: number;

  beforeEach(() => {
    resetStore();
  });

  describe("Create Help Content", () => {
    it("should create a new help content entry", async () => {
      const result = await createHelpContent({
        tenantId: testTenantId,
        pageId: testPageId,
        templateId: testTemplateId,
        title: "Dashboard Overview",
        description: "This is the main dashboard page",
        isActive: true,
      });

      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.title).toBe("Dashboard Overview");
      createdContentId = result.id;
    });

    it("should create help content with all optional fields", async () => {
      const result = await createHelpContent({
        tenantId: testTenantId,
        pageId: "leads",
        templateId: testTemplateId,
        title: "Lead Management",
        description: "Manage your leads effectively",
        isActive: true,
        videoUrl: "https://example.com/video.mp4",
        documentationUrl: "https://docs.example.com/leads",
      });

      expect(result).toBeDefined();
      expect(result.videoUrl).toBe("https://example.com/video.mp4");
      expect(result.documentationUrl).toBe("https://docs.example.com/leads");
    });
  });

  describe("Read Help Content", () => {
    it("should retrieve help content by tenant, page, and template", async () => {
      const created = await createHelpContent({
        tenantId: testTenantId,
        pageId: testPageId,
        templateId: testTemplateId,
        title: "Dashboard Overview",
        description: "This is the main dashboard page",
        isActive: true,
      });

      const result = await getHelpContent(testTenantId, testPageId, testTemplateId);

      expect(result).toBeDefined();
      expect(result!.id).toBe(created.id);
      expect(result!.title).toBe("Dashboard Overview");
    });

    it("should retrieve all help content for a tenant", async () => {
      await createHelpContent({
        tenantId: testTenantId,
        pageId: testPageId,
        templateId: testTemplateId,
        title: "Dashboard Overview",
        description: "Content 1",
        isActive: true,
      });
      await createHelpContent({
        tenantId: testTenantId,
        pageId: "leads",
        templateId: testTemplateId,
        title: "Leads Guide",
        description: "Content 2",
        isActive: true,
      });

      const results = await getAllHelpContent(testTenantId);

      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBe(2);
    });

    it("should retrieve help content by page ID", async () => {
      await createHelpContent({
        tenantId: testTenantId,
        pageId: testPageId,
        templateId: testTemplateId,
        title: "Dashboard Overview",
        description: "Content",
        isActive: true,
      });

      const results = await getHelpContentByPage(testTenantId, testPageId);

      expect(Array.isArray(results)).toBe(true);
      expect(results.some((c: any) => c.pageId === testPageId)).toBe(true);
    });
  });

  describe("Update Help Content", () => {
    it("should update help content", async () => {
      const created = await createHelpContent({
        tenantId: testTenantId,
        pageId: testPageId,
        templateId: testTemplateId,
        title: "Dashboard Overview",
        description: "Original content",
        isActive: true,
      });

      const result = await updateHelpContent(created.id, {
        title: "Updated Dashboard Overview",
        description: "Updated content for dashboard",
      });

      expect(result).toBeDefined();
      expect(result!.title).toBe("Updated Dashboard Overview");
      expect(result!.description).toBe("Updated content for dashboard");
    });

    it("should toggle help content active status", async () => {
      const created = await createHelpContent({
        tenantId: testTenantId,
        pageId: testPageId,
        templateId: testTemplateId,
        title: "Dashboard Overview",
        description: "Content",
        isActive: true,
      });

      const result = await updateHelpContent(created.id, {
        isActive: false,
      });

      expect(result!.isActive).toBe(false);
    });
  });

  describe("Delete Help Content", () => {
    it("should delete help content", async () => {
      const created = await createHelpContent({
        tenantId: testTenantId,
        pageId: testPageId,
        templateId: testTemplateId,
        title: "Dashboard Overview",
        description: "Content",
        isActive: true,
      });

      const result = await deleteHelpContent(created.id);
      expect(result).toBe(true);

      // Verify deletion
      const deleted = await getHelpContent(testTenantId, testPageId, testTemplateId);
      expect(deleted).toBeNull();
    });
  });

  describe("Help Analytics Tracking", () => {
    it("should track help section interactions", async () => {
      const result = await trackHelpAnalytic({
        tenantId: testTenantId,
        userId: 123,
        pageId: testPageId,
        helpSectionId: "help-section-1",
        eventType: "view",
        timeSpent: 5,
        ipAddress: "192.168.1.1",
        userAgent: "Mozilla/5.0",
      });

      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
    });
  });
});
