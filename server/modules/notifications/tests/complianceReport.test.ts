/**
 * Compliance Report Builder Tests
 */

import { describe, it, expect, beforeEach } from "vitest";
import { createComplianceReportBuilder, ComplianceReportData } from "../reports/complianceReportBuilder";

describe("Compliance Report Builder", () => {
  let builder: ReturnType<typeof createComplianceReportBuilder>;

  beforeEach(() => {
    builder = createComplianceReportBuilder();
  });

  describe("Report Generation", () => {
    it("should generate compliance report", async () => {
      const report = await builder.generateReport();

      expect(report).toBeDefined();
      expect(report.reportId).toBeDefined();
      expect(report.month).toBeDefined();
      expect(report.year).toBeDefined();
      expect(report.generatedAt).toBeDefined();
    });

    it("should generate report for specific month", async () => {
      const report = await builder.generateReport({
        month: 0, // January
        year: 2026,
      });

      expect(report.month).toBe("January");
      expect(report.year).toBe(2026);
    });

    it("should include all required sections", async () => {
      const report = await builder.generateReport();

      expect(report.metrics).toBeDefined();
      expect(report.channels).toBeDefined();
      expect(report.preferences).toBeDefined();
      expect(report.alerts).toBeDefined();
      expect(report.trends).toBeDefined();
      expect(report.compliance).toBeDefined();
      expect(report.recommendations).toBeDefined();
    });
  });

  describe("Metrics", () => {
    it("should calculate delivery rate correctly", async () => {
      const report = await builder.generateReport();

      expect(report.metrics.deliveryRate).toBeGreaterThan(0);
      expect(report.metrics.deliveryRate).toBeLessThanOrEqual(100);
    });

    it("should have bounce rate", async () => {
      const report = await builder.generateReport();

      expect(report.metrics.bounceRate).toBeGreaterThanOrEqual(0);
      expect(report.metrics.bounceRate).toBeLessThanOrEqual(100);
    });

    it("should have complaint rate", async () => {
      const report = await builder.generateReport();

      expect(report.metrics.complaintRate).toBeGreaterThanOrEqual(0);
      expect(report.metrics.complaintRate).toBeLessThanOrEqual(100);
    });

    it("should have error rate", async () => {
      const report = await builder.generateReport();

      expect(report.metrics.errorRate).toBeGreaterThanOrEqual(0);
      expect(report.metrics.errorRate).toBeLessThanOrEqual(100);
    });

    it("should have total notifications sent", async () => {
      const report = await builder.generateReport();

      expect(report.metrics.totalNotificationsSent).toBeGreaterThan(0);
    });

    it("should have total notifications delivered", async () => {
      const report = await builder.generateReport();

      expect(report.metrics.totalNotificationsDelivered).toBeGreaterThan(0);
      expect(report.metrics.totalNotificationsDelivered).toBeLessThanOrEqual(
        report.metrics.totalNotificationsSent
      );
    });
  });

  describe("Channels", () => {
    it("should have in-app channel metrics", async () => {
      const report = await builder.generateReport();

      expect(report.channels.inApp).toBeDefined();
      expect(report.channels.inApp.sent).toBeGreaterThan(0);
      expect(report.channels.inApp.delivered).toBeGreaterThan(0);
    });

    it("should have email channel metrics", async () => {
      const report = await builder.generateReport();

      expect(report.channels.email).toBeDefined();
      expect(report.channels.email.sent).toBeGreaterThan(0);
      expect(report.channels.email.bounced).toBeGreaterThanOrEqual(0);
      expect(report.channels.email.complained).toBeGreaterThanOrEqual(0);
    });

    it("should have SMS channel metrics", async () => {
      const report = await builder.generateReport();

      expect(report.channels.sms).toBeDefined();
      expect(report.channels.sms.sent).toBeGreaterThanOrEqual(0);
    });

    it("should have push channel metrics", async () => {
      const report = await builder.generateReport();

      expect(report.channels.push).toBeDefined();
    });
  });

  describe("Preferences", () => {
    it("should have user preference data", async () => {
      const report = await builder.generateReport();

      expect(report.preferences.totalUsersWithPreferences).toBeGreaterThan(0);
      expect(report.preferences.usersWithEmailEnabled).toBeGreaterThanOrEqual(0);
      expect(report.preferences.usersWithSmsEnabled).toBeGreaterThanOrEqual(0);
      expect(report.preferences.preferencesChanged).toBeGreaterThanOrEqual(0);
    });
  });

  describe("Alerts", () => {
    it("should have alert metrics", async () => {
      const report = await builder.generateReport();

      expect(report.alerts.totalAlerts).toBeGreaterThanOrEqual(0);
      expect(report.alerts.acknowledgedAlerts).toBeGreaterThanOrEqual(0);
      expect(report.alerts.unacknowledgedAlerts).toBeGreaterThanOrEqual(0);
      expect(report.alerts.alertsByType).toBeDefined();
    });

    it("should have alert breakdown by type", async () => {
      const report = await builder.generateReport();

      expect(Object.keys(report.alerts.alertsByType).length).toBeGreaterThanOrEqual(0);
    });
  });

  describe("Trends", () => {
    it("should have trend analysis", async () => {
      const report = await builder.generateReport();

      expect(["up", "down", "stable"]).toContain(report.trends.deliveryRateTrend);
      expect(["up", "down", "stable"]).toContain(report.trends.bounceRateTrend);
      expect(["up", "down", "stable"]).toContain(report.trends.complaintRateTrend);
    });

    it("should have comparison with previous month", async () => {
      const report = await builder.generateReport();

      expect(report.trends.comparisonWithPreviousMonth.deliveryRateChange).toBeDefined();
      expect(report.trends.comparisonWithPreviousMonth.bounceRateChange).toBeDefined();
      expect(report.trends.comparisonWithPreviousMonth.complaintRateChange).toBeDefined();
    });
  });

  describe("Compliance", () => {
    it("should have GDPR compliance status", async () => {
      const report = await builder.generateReport();

      expect(typeof report.compliance.gdprCompliant).toBe("boolean");
    });

    it("should have CCPA compliance status", async () => {
      const report = await builder.generateReport();

      expect(typeof report.compliance.ccpaCompliant).toBe("boolean");
    });

    it("should have bounce management compliance", async () => {
      const report = await builder.generateReport();

      expect(typeof report.compliance.bounceManagementCompliant).toBe("boolean");
    });

    it("should have audit trail availability", async () => {
      const report = await builder.generateReport();

      expect(typeof report.compliance.auditTrailAvailable).toBe("boolean");
    });
  });

  describe("Recommendations", () => {
    it("should have recommendations", async () => {
      const report = await builder.generateReport();

      expect(Array.isArray(report.recommendations)).toBe(true);
      expect(report.recommendations.length).toBeGreaterThan(0);
    });

    it("should have actionable recommendations", async () => {
      const report = await builder.generateReport();

      report.recommendations.forEach((rec) => {
        expect(typeof rec).toBe("string");
        expect(rec.length).toBeGreaterThan(0);
      });
    });
  });

  describe("HTML Report Generation", () => {
    it("should generate valid HTML", async () => {
      const report = await builder.generateReport();
      const html = builder.buildHtmlReport(report);

      expect(html).toContain("<!DOCTYPE html>");
      expect(html).toContain("<html>");
      expect(html).toContain("</html>");
    });

    it("should include report title", async () => {
      const report = await builder.generateReport();
      const html = builder.buildHtmlReport(report);

      expect(html).toContain("Compliance Report");
      expect(html).toContain(report.month);
      expect(html).toContain(report.year.toString());
    });

    it("should include metrics in HTML", async () => {
      const report = await builder.generateReport();
      const html = builder.buildHtmlReport(report);

      expect(html).toContain("Delivery Rate");
      expect(html).toContain("Bounce Rate");
      expect(html).toContain("Key Metrics");
    });

    it("should include compliance section", async () => {
      const report = await builder.generateReport();
      const html = builder.buildHtmlReport(report);

      expect(html).toContain("Compliance Status");
      expect(html).toContain("GDPR");
      expect(html).toContain("CCPA");
    });

    it("should include recommendations", async () => {
      const report = await builder.generateReport();
      const html = builder.buildHtmlReport(report);

      expect(html).toContain("Recommendations");
      report.recommendations.forEach((rec) => {
        expect(html).toContain(rec);
      });
    });

    it("should include channel performance table", async () => {
      const report = await builder.generateReport();
      const html = builder.buildHtmlReport(report);

      expect(html).toContain("Channel Performance");
      expect(html).toContain("In-App");
      expect(html).toContain("Email");
    });
  });

  describe("JSON Report Generation", () => {
    it("should generate valid JSON", async () => {
      const report = await builder.generateReport();
      const json = builder.buildJsonReport(report);

      expect(() => JSON.parse(json)).not.toThrow();
    });

    it("should include all report data in JSON", async () => {
      const report = await builder.generateReport();
      const json = JSON.parse(builder.buildJsonReport(report));

      expect(json.reportId).toBe(report.reportId);
      expect(json.month).toBe(report.month);
      expect(json.metrics).toBeDefined();
      expect(json.compliance).toBeDefined();
    });
  });

  describe("Report Metadata", () => {
    it("should have unique report IDs", async () => {
      const report1 = await builder.generateReport();
      const report2 = await builder.generateReport();

      expect(report1.reportId).not.toBe(report2.reportId);
    });

    it("should have valid date ranges", async () => {
      const report = await builder.generateReport();

      expect(report.period.startDate).toBeLessThanOrEqual(report.period.endDate);
    });

    it("should have generation timestamp", async () => {
      const report = await builder.generateReport();

      expect(report.generatedAt).toBeInstanceOf(Date);
      expect(report.generatedAt.getTime()).toBeLessThanOrEqual(Date.now());
    });
  });
});
