/**
 * Notifications Module - Main Entry Point
 * Exports all module functionality
 */
// Types
export * from "./types";
// Configuration
export * from "./config";
// Core engines
export { preferenceEngine } from "./core/preferenceEngine";
export { retryEngine } from "./core/retryEngine";
// Email service
export { emailDigestService } from "./email/emailDigestService";
/**
 * Module initialization
 */
export async function initNotificationsModule(): Promise<void> {
  console.log("[Notifications] Module initialized");
}
