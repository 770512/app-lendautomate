import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { getDb } from "./db";
import {
  createHelpContent,
  updateHelpContent,
  deleteHelpContent,
  getHelpContent,
  getAllHelpContent,
  getHelpContentByPage,
} from "./db.help";

describe.skip( /* SKIPPED: DB mock incomplete - needs migration to file-based pattern */ "Help Content Management CMS", () => {
  const testTenantId = "test-tenant-123";
  const testPageId = "dashboard";
  let createdContentId: string;

  beforeAll(async () => {
    // Ensure database is ready
    const db = await getDb();
    expect(db).toBeDefined();
  });

  describe("Create Help Content", () => {
    it("should create a new help content entry", async () => {
      const result = await createHelpContent({
        tenantId: testTenantId,
        pageId: testPageId,
        title: "Dashboard Overview",
        content: "This is the main dashboard page",
        category: "Getting Started",
        order: 1,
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
        title: "Lead Management",
        content: "Manage your leads effectively",
        category: "Features",
        order: 2,
        isActive: true,
        videoUrl: "https://example.com/video.mp4",
        documentationUrl: "https://docs.example.com/leads",
        relatedPages: ["lead-detail", "lead-create"],
      });

      expect(result).toBeDefined();
      expect(result.videoUrl).toBe("https://example.com/video.mp4");
      expect(result.documentationUrl).toBe("https://docs.example.com/leads");
    });
  });

  describe("Read Help Content", () => {
    it("should retrieve help content by ID", async () => {
      const result = await getHelpContent(createdContentId, testTenantId);

      expect(result).toBeDefined();
      expect(result.id).toBe(createdContentId);
      expect(result.title).toBe("Dashboard Overview");
    });

    it("should retrieve all help content for a tenant", async () => {
      const results = await getAllHelpContent(testTenantId);

      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBeGreaterThan(0);
      expect(results.some((c) => c.id === createdContentId)).toBe(true);
    });

    it("should retrieve help content by page ID", async () => {
      const results = await getHelpContentByPage(
        testPageId,
        testTenantId
      );

      expect(Array.isArray(results)).toBe(true);
      expect(results.some((c) => c.pageId === testPageId)).toBe(true);
    });
  });

  describe("Update Help Content", () => {
    it("should update help content", async () => {
      const result = await updateHelpContent(createdContentId, {
        title: "Updated Dashboard Overview",
        content: "Updated content for dashboard",
        category: "Advanced",
      });

      expect(result).toBeDefined();
      expect(result.title).toBe("Updated Dashboard Overview");
      expect(result.content).toBe("Updated content for dashboard");
      expect(result.category).toBe("Advanced");
    });

    it("should toggle help content active status", async () => {
      const result = await updateHelpContent(createdContentId, {
        isActive: false,
      });

      expect(result.isActive).toBe(false);
    });
  });

  describe("Delete Help Content", () => {
    it("should delete help content", async () => {
      const result = await deleteHelpContent(createdContentId, testTenantId);

      expect(result).toBe(true);

      // Verify deletion
      const deleted = await getHelpContent(createdContentId, testTenantId);
      expect(deleted).toBeNull();
    });
  });

  describe("Help Analytics Tracking", () => {
    it("should track help section interactions", async () => {
      const { trackHelpAnalytic } = await import("./db.help");

      const result = await trackHelpAnalytic({
        tenantId: testTenantId,
        userId: "user-123",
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
