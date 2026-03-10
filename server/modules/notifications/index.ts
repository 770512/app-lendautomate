/**
 * Notifications Module - Main Entry Point
 * Exports all module functionality
 */

// Types
export * from "./types";

// Configuration
export * from "./config";

// Core engines (to be implemented)
export { notificationEngine } from "./core/notificationEngine";
export { preferenceEngine } from "./core/preferenceEngine";
export { retryEngine } from "./core/retryEngine";

// Channels (to be implemented)
export { inAppChannel } from "./channels/inAppChannel";
export { emailChannel } from "./channels/emailChannel";
export { webSocketChannel } from "./channels/webSocketChannel";

// Email service (to be implemented)
export { emailDigestService } from "./email/emailDigestService";
export { digestScheduler } from "./email/digestScheduler";

// Admin (to be implemented)
export { metricsEngine } from "./admin/metricsEngine";
export { exportService } from "./admin/exportService";

// Database (to be implemented)
export * from "./database/queries";

// Routers (to be implemented)
export { notificationRouter } from "./routers/notificationRouter";
export { emailDigestRouter } from "./routers/emailDigestRouter";
export { preferencesRouter } from "./routers/preferencesRouter";
export { adminRouter } from "./routers/adminRouter";

// Hooks (to be implemented)
export { useNotifications } from "./hooks/useNotifications";
export { useNotificationWebSocket } from "./hooks/useNotificationWebSocket";

// Utils (to be implemented)
export * from "./utils/validators";
export * from "./utils/formatters";
export * from "./utils/logger";

/**
 * Module initialization
 */
export async function initializeNotificationsModule() {
  console.log("[Notifications] Initializing notifications module...");

  try {
    // Initialize database
    // await initializeDatabase();

    // Initialize WebSocket server
    // await initializeWebSocket();

    // Start cron jobs
    // startCronJobs();

    console.log("[Notifications] Module initialized successfully");
  } catch (error) {
    console.error("[Notifications] Failed to initialize module:", error);
    throw error;
  }
}

/**
 * Module cleanup
 */
export async function cleanupNotificationsModule() {
  console.log("[Notifications] Cleaning up notifications module...");

  try {
    // Stop cron jobs
    // stopCronJobs();

    // Close WebSocket connections
    // await closeWebSocketConnections();

    console.log("[Notifications] Module cleanup completed");
  } catch (error) {
    console.error("[Notifications] Error during module cleanup:", error);
  }
}
