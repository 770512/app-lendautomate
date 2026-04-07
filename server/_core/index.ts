import "dotenv/config";
import { startAutomationCron } from "../automation-cron";
import { startDripSendEngineCron } from "../drip-send-engine-cron";
import { startVaultRecurringChargeCron } from "../vault-recurring-cron";
import { registerDripPixelRoutes } from "../drip-pixel";
import { startPendingDealsDigestCron } from "../pending-deals-digest";
import { startSubscriptionExpiryCron } from "../subscription-expiry-cron";
import { startInviteCleanupCron } from "../invite-cleanup-cron";
import { startBrokerSessionReminderCron } from "../broker-session-reminder-cron";
import { startDraftExpiryCron } from "../draft-expiry-cron";
import { startScheduledReportsCron } from "../scheduled-reports-cron";
import { startDrawAgingAlertsCron } from "../draw-aging-alerts-cron";
import { startESignAutoReminderCron } from "../esign-auto-reminder-cron";
import { startSnoozeExpiryCron } from "../esign-snooze-expiry-cron";
import { startFeeReminderCron } from "../fee-reminder-cron";
import { startAccessLogPurgeCron } from "../access-log-purge-cron";
import { startLenderDigestCron } from "../lender-digest-cron";
import { startOnboardingAlertCron } from "../onboarding-alert-cron";
import { startCopilotAuditDigestCron } from "../copilot-audit-digest-cron";
import { startHelpContentGapCron } from "../help-content-gap-cron";
import { startWebhookEventsPurgeCron } from "../webhook-events-purge-cron";
import { startFeeCollectionAlertCron } from "../fee-collection-alert-cron";
import { startAuditLogExportCron } from "../audit-log-export-cron";
import { startQuietHoursDeliveryCron } from "../quiet-hours-delivery-cron";
import { startDomainMonitoringCron } from "../domain-monitoring-cron";
import { startMaturingLoansAlertCron } from "../maturing-loans-alert-cron";
import { startModificationExpiryCron } from "../modification-expiry-cron";
import { startSyndicationDeadlineCron } from "../syndication-deadline-cron";
import { startSyndicationReminderCron } from "../syndication-reminder-cron";
import { startNativeEsignReminderCron } from "../native-esign-reminder-cron";
import { startNativeEsignExpiryCron } from "../native-esign-expiry-cron";
import { startKycDocExpiryCron } from "../kyc-doc-expiry-cron";
import { startMentorshipReminderCron } from "../mentorship-reminder-cron";
import { startCopilotExpiryCron } from "../copilot-expiry-cron";
import { startCopilotExpiryWarningCron } from "../copilot-expiry-warning-cron";
import { startCopilotShareRenewReminderCron } from "../copilot-share-renew-reminder-cron";
import { startAuditLogRetentionCron } from "../audit-log-retention-cron";
import { startSuspiciousLoginDigestCron } from "../suspicious-login-digest-cron";
import { startIntakeFormExportCron } from "../intake-form-export-cron";
import { startTutorialRequestsDigestCron } from "../tutorial-requests-digest-cron";
import { startAutoPaySchedulerCron } from "../autopay-scheduler-cron";
import { startCollectionsEngineCron } from "../collections-engine-cron";
import { startEscalationWeeklyReportCron } from "../escalation-weekly-report-cron";
import { startSlaEscalationCron } from "../sla-escalation-cron";
import { startCapitalCallDeadlineReminderCron } from "../capital-call-deadline-reminder-cron";
import { startCollectionsAgentCron } from "../collections-agent-cron-starter";
import { startAgentCostReportCron } from "../collections-agent-cost-report-cron";
import { startSupportDigestCron } from "../support-digest-cron";
import { startBorrowerDocExpiryCron } from "../borrower-doc-expiry-cron";
import { startTaskDueReminderCron } from "../task-due-reminder-cron";
import { startTaskPriorityEscalationCron } from "../task-priority-escalation-cron";
import { startHmdaValidationDigestCron } from "../hmda-validation-digest-cron";
import { startHmdaValidationSnapshotCron } from "../hmda-validation-snapshot-cron";
import { startHmdaDeadlineReminderCron } from "../hmda-deadline-reminder-cron";
import { startHmdaUserDigestCron } from "../hmda-user-digest-cron";
import { startSupportAutoCloseCron } from "../support-auto-close-cron";
// import { startDelinquencyRiskScoringCron } from "../delinquency-risk-scoring-cron"; // Temporarily disabled due to Drizzle ORM type issues
import { startLeadQualificationScoringCron } from "../lead-qualification-scoring-cron";
import { startPresetExpiryCron } from "../preset-expiry-cleanup-cron";
import { startPresetExpiryReminderCron } from "../preset-expiry-reminder-cron";
import { startNotifPrefDigestCron } from "../notif-pref-digest-cron";
import { startAccessRequestSlaEscalationCron } from "../access-request-sla-escalation-cron";
import { runScheduledReengagementCron } from "../scheduled-reengagement-cron";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerCommissionStatementRoute } from "../commission-statement-route";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import webhookRouter from "../webhooks";
import { initializeWebSocket } from "../notificationWebSocket";
import { registerBulkStatementSSE } from "../bulk-statement-sse";
import { registerAuditLogExportSSE } from "../audit-log-export-sse";
import { registerCollectionsActivitySSE } from "../collections-activity-sse";
import { registerAgentCostReportUnsubscribeRoute } from "../collections-agent-unsubscribe";
import { registerBorrowerUploadRoute } from "../borrower-upload-route";
import { initializeApiGatewayMiddleware } from "./apiGatewayMiddleware";
import { initializeProductionMonitoringJobs } from "../jobs/productionMonitoringJobs";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  
  // Initialize WebSocket server for real-time notifications
  const io = initializeWebSocket(server);
  console.log("[WebSocket] Server initialized");
  // Resend webhook — capture raw body BEFORE json body parser so svix can verify the signature.
  // express.raw() buffers the body as a Buffer; we store the UTF-8 string on req.rawBody
  // and then parse it back to JSON so the rest of the handler can use req.body normally.
  app.use("/api/webhooks/resend", express.raw({ type: "application/json" }), (req: any, _res: any, next: any) => {
    if (Buffer.isBuffer(req.body)) {
      req.rawBody = req.body.toString("utf8");
      try { req.body = JSON.parse(req.rawBody); } catch { /* keep as Buffer */ }
    }
    next();
  });
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  
  // Initialize API gateway middleware for request logging and rate limiting
  // IMPORTANT: Must be initialized after body parser but before routes
  initializeApiGatewayMiddleware(app);
  console.log("[APIGateway] Middleware initialized for request logging and rate limiting");
  // OAuth callback under /api/oauth/callback
  registerOAuthRoutes(app);
  // Commission statement download endpoint
  registerCommissionStatementRoute(app);
  // Stripe webhook — must be registered BEFORE json body parser with raw body capture
  app.post("/api/webhooks/stripe", express.raw({ type: "application/json" }), async (req, res) => {
    const { handleStripeWebhook } = await import("../webhooks/stripeWebhook");
    const { handleAddonWebhookEvent } = await import("../webhooks/addonWebhook");
    const { logWebhookEvent } = await import("../services/webhookLogger");
    const rawBuf = req.body as Buffer;
    (req as typeof req & { rawBody: Buffer }).rawBody = rawBuf;
    // Test events — return immediately per Stripe integration guidelines
    let parsedType = "";
    let parsedId = "";
    try {
      const parsed = JSON.parse(rawBuf.toString()) as { type?: string; id?: string };
      parsedType = parsed?.type ?? "";
      parsedId = parsed?.id ?? "";
    } catch { /* ignore */ }
    if (parsedId.startsWith("evt_test_")) {
      void logWebhookEvent({ id: parsedId, type: parsedType, livemode: false }, "skipped").catch(() => {});
      res.json({ verified: true });
      return;
    }
    // Route add-on checkout/subscription events using platform-level webhook secret
    if (parsedType === "checkout.session.completed" || parsedType === "customer.subscription.deleted") {
      const stripeKey = process.env.STRIPE_SECRET_KEY;
      const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
      if (stripeKey && webhookSecret) {
        try {
          const Stripe = (await import("stripe")).default;
          const stripe = new Stripe(stripeKey, { apiVersion: "2025-01-27.acacia" });
          const sig = req.headers["stripe-signature"] as string;
          const event = stripe.webhooks.constructEvent(rawBuf, sig, webhookSecret);
          const handled = await handleAddonWebhookEvent(event, res);
          if (handled) {
            void logWebhookEvent(event, "processed").catch(() => {});
            return;
          }
        } catch { /* signature mismatch or not a platform event — fall through */ }
      }
    }
    try {
      await handleStripeWebhook(req, res);
      if (parsedId) void logWebhookEvent({ id: parsedId, type: parsedType, livemode: false }, "processed").catch(() => {});
    } catch (err: any) {
      if (parsedId) void logWebhookEvent({ id: parsedId, type: parsedType, livemode: false }, "failed", err?.message).catch(() => {});
      throw err;
    }
  });
  // Webhook endpoints for email service integrations
  app.use("/api/webhooks", webhookRouter);
  
  // Initialize production monitoring jobs
  // Runs SLA compliance checks, metric collection, and alert generation
  if (process.env.NODE_ENV === "production" || process.env.NODE_ENV === "staging") {
    initializeProductionMonitoringJobs();
    console.log("[ProductionMonitoring] Jobs initialized for " + process.env.NODE_ENV + " environment");
  } else {
    console.log("[ProductionMonitoring] Monitoring disabled for " + process.env.NODE_ENV + " environment");
  }
  // SSE: bulk statement job progress (replaces 2-second client polling)
  registerBulkStatementSSE(app);
  // SSE: audit log CSV export progress
  registerAuditLogExportSSE(app);
  // SSE: collections activity feed (real-time portfolio pulse)
  registerCollectionsActivitySSE(app);
  // Agent cost report unsubscribe endpoint (one-click opt-out from monthly email)
  registerAgentCostReportUnsubscribeRoute(app);
  // Batch 35: Borrower multipart file upload endpoint (XHR progress support)
  registerBorrowerUploadRoute(app);
  // Drip engagement pixel tracking (open/click/unsubscribe)
  registerDripPixelRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
      onError({ error, path }) {
        // DB connection resets (ECONNRESET) are transient — the pool auto-resets in db.ts.
        // Log at warn level so they don't pollute error monitoring.
        const msg = error.message ?? "";
        const isConnReset = msg.includes("ECONNRESET") || msg.includes("PROTOCOL_CONNECTION_LOST") || msg.includes("ETIMEDOUT");
        if (isConnReset) {
          console.warn(`[tRPC] DB connection reset on '${path ?? "?"}' — pool will reconnect automatically.`);
        } else if (error.code === "INTERNAL_SERVER_ERROR") {
          console.error(`[tRPC] Internal error on '${path ?? "?"}':`, error.message);
        }
      },
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
    console.log(`[WebSocket] Available at ws://localhost:${port}`);
  });
}

startAutomationCron();
startDripSendEngineCron();
startVaultRecurringChargeCron();
startPendingDealsDigestCron();
startSubscriptionExpiryCron();
startInviteCleanupCron();
startBrokerSessionReminderCron();
startDraftExpiryCron();
startScheduledReportsCron();
startDrawAgingAlertsCron();
startESignAutoReminderCron();
startSnoozeExpiryCron();
startFeeReminderCron();
startAccessLogPurgeCron();
startLenderDigestCron();
startOnboardingAlertCron();
startCopilotAuditDigestCron();
startHelpContentGapCron();
startWebhookEventsPurgeCron();
startFeeCollectionAlertCron();
startAuditLogExportCron();
startQuietHoursDeliveryCron();
startDomainMonitoringCron();
startMaturingLoansAlertCron();
startModificationExpiryCron();
startSyndicationDeadlineCron();
startSyndicationReminderCron();
startNativeEsignReminderCron();
startNativeEsignExpiryCron();
startKycDocExpiryCron();
startMentorshipReminderCron();
startCopilotExpiryCron();
startCopilotExpiryWarningCron();
startCopilotShareRenewReminderCron();
startAuditLogRetentionCron();
startSuspiciousLoginDigestCron();
startIntakeFormExportCron();
startTutorialRequestsDigestCron();
startAutoPaySchedulerCron();
startCollectionsEngineCron();
startEscalationWeeklyReportCron();
startSlaEscalationCron();
startCapitalCallDeadlineReminderCron();
startCollectionsAgentCron();
startAgentCostReportCron();
startSupportDigestCron();
startBorrowerDocExpiryCron();
startSupportAutoCloseCron();
startNotifPrefDigestCron();
startTaskDueReminderCron();
startTaskPriorityEscalationCron();
startHmdaValidationDigestCron();
startHmdaValidationSnapshotCron();
startHmdaDeadlineReminderCron();
startHmdaUserDigestCron();
// startDelinquencyRiskScoringCron(); // Temporarily disabled due to Drizzle ORM type issues
startLeadQualificationScoringCron();
startPresetExpiryCron();
startPresetExpiryReminderCron();
startAccessRequestSlaEscalationCron();
setInterval(() => runScheduledReengagementCron(), 15 * 60 * 1000);
runScheduledReengagementCron();

// Export server for testing
export { startServer };

startServer().catch(console.error);
