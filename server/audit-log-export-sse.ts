/**
 * audit-log-export-sse.ts
 *
 * Server-Sent Events (SSE) endpoint for streaming audit log CSV export progress.
 *
 * GET /api/audit-log-export-progress?startDate=...&endDate=...&typeFilter=...&searchQuery=...
 *
 * Streams progress events while the server builds the CSV, then sends a "done"
 * event with the full base64-encoded CSV.
 *
 * Events:
 *   progress  { percent: number|null, processed: number|null, total: number|null, message: string }
 *   done      { csv: string, totalRows: number }   (base64-encoded CSV)
 *   error     { message: string }
 *
 * UX-53 (Round 5L): Each completed/cancelled/errored export is logged to
 * audit_log_export_runs for compliance audit trail.
 */
import type { Express, Request, Response } from "express";
import { sdk } from "./_core/sdk";
import { verifyAccessToken } from "./auth.utils";
import { getUserById, getDb } from "./db";
import { exportAuditLogsToCSV } from "./modules/notifications/audit/auditLog.db";
import { auditLogExportRuns } from "../../drizzle/schema";

const MAX_DURATION_MS = 5 * 60 * 1_000; // 5-minute safety cap
const HEARTBEAT_INTERVAL_MS = 2_000;     // send a keep-alive progress tick every 2 s

/** Log an export run to the audit_log_export_runs table (fire-and-forget). */
async function logExportRun(opts: {
  tenantId: number;
  userId: number;
  filterEntityType?: string;
  filterAction?: string;
  filterSearch?: string;
  rowCount: number;
  status: "success" | "cancelled" | "error";
  errorMessage?: string;
  startedAt: Date;
  completedAt: Date;
}): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.insert(auditLogExportRuns).values({
      tenantId: opts.tenantId,
      userId: opts.userId,
      filterEntityType: opts.filterEntityType ?? null,
      filterAction: opts.filterAction ?? null,
      filterSearch: opts.filterSearch ?? null,
      rowCount: opts.rowCount,
      status: opts.status,
      errorMessage: opts.errorMessage ?? null,
      startedAt: opts.startedAt,
      completedAt: opts.completedAt,
    });
  } catch (err) {
    console.error("[AuditLogExportSSE] Failed to log export run:", err);
  }
}

export function registerAuditLogExportSSE(app: Express): void {
  app.get("/api/audit-log-export-progress", async (req: Request, res: Response) => {
    // ── Auth ──────────────────────────────────────────────────────────────────
    let tenantId: number | null = null;
    let userId: number | null = null;
    let userRole: string | null = null;
    try {
      const authHeader = req.headers["authorization"];
      if (authHeader?.startsWith("Bearer ")) {
        const payload = await verifyAccessToken(authHeader.slice(7));
        if (payload?.sub) {
          const u = await getUserById(Number(payload.sub));
          tenantId = u?.tenantId ?? null;
          userId = u?.id ?? null;
          userRole = u?.role ?? null;
        }
      }
      if (!tenantId) {
        const u = await sdk.authenticateRequest(req);
        tenantId = u?.tenantId ?? null;
        userId = (u as any)?.id ?? null;
        userRole = (u as any)?.role ?? null;
      }
    } catch {
      // auth failed — fall through to 401
    }
    if (!tenantId || !userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    if (userRole !== "admin" && userRole !== "super_admin") {
      res.status(403).json({ error: "Forbidden: admin access required" });
      return;
    }

    // ── Parse query params ────────────────────────────────────────────────────
    const startDate = req.query.startDate ? new Date(String(req.query.startDate)) : undefined;
    const endDate = req.query.endDate ? new Date(String(req.query.endDate)) : undefined;
    // typeFilter accepts either the legacy 'typeFilter' param or the newer 'entityType' param
    const typeFilter = req.query.entityType
      ? String(req.query.entityType)
      : req.query.typeFilter
      ? String(req.query.typeFilter)
      : undefined;
    const searchQuery = req.query.searchQuery ? String(req.query.searchQuery) : undefined;
    const actionFilter = req.query.action ? String(req.query.action) : undefined;

    const startedAt = new Date();

    // ── SSE headers ───────────────────────────────────────────────────────────
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no"); // disable nginx buffering
    res.flushHeaders();

    const send = (event: string, data: unknown) => {
      if (!res.writableEnded && !res.destroyed) {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      }
    };

    let isCancelled = false;

    // Detect client disconnect (Cancel button closes the EventSource)
    req.on("close", () => {
      isCancelled = true;
      console.log("[AuditLogExportSSE] Client disconnected — export cancelled");
    });

    // Safety timer: end the response after MAX_DURATION_MS regardless
    const safetyTimer = setTimeout(() => {
      send("error", { message: "Export timed out after 5 minutes" });
      res.end();
    }, MAX_DURATION_MS);

    try {
      send("progress", { percent: 0, processed: 0, total: null, message: "Starting export..." });

      if (isCancelled || res.writableEnded || res.destroyed) {
        await logExportRun({
          tenantId, userId, filterEntityType: typeFilter, filterAction: actionFilter,
          filterSearch: searchQuery, rowCount: 0, status: "cancelled",
          startedAt, completedAt: new Date(),
        });
        return;
      }

      // exportAuditLogsToCSV handles all cursor-based pagination internally.
      // We run a heartbeat interval so the SSE connection stays alive during
      // long exports without the client assuming the connection dropped.
      const heartbeat = setInterval(() => {
        if (!isCancelled && !res.writableEnded && !res.destroyed) {
          send("progress", { percent: null, processed: null, total: null, message: "Exporting..." });
        }
      }, HEARTBEAT_INTERVAL_MS);

      let fullCsv = "";
      try {
        fullCsv = await exportAuditLogsToCSV(
          undefined,   // userId — not filtered at the SSE layer
          startDate,
          endDate,
          typeFilter,
          searchQuery,
          0,           // cursor starts at 0; the function paginates internally
          actionFilter,
        );
      } finally {
        clearInterval(heartbeat);
      }

      if (isCancelled || res.writableEnded || res.destroyed) {
        await logExportRun({
          tenantId, userId, filterEntityType: typeFilter, filterAction: actionFilter,
          filterSearch: searchQuery, rowCount: 0, status: "cancelled",
          startedAt, completedAt: new Date(),
        });
        return;
      }

      // First line is the CSV header; data rows start at index 1
      const lines = fullCsv.split("\n").filter(Boolean);
      const totalProcessed = Math.max(0, lines.length - 1);

      // Encode as base64 for safe transport over SSE
      const csvBase64 = Buffer.from(fullCsv, "utf8").toString("base64");

      send("progress", { percent: 100, processed: totalProcessed, total: totalProcessed, message: "Export complete" });
      send("done", { csv: csvBase64, totalRows: totalProcessed });

      // UX-53: Log the successful export run
      await logExportRun({
        tenantId, userId, filterEntityType: typeFilter, filterAction: actionFilter,
        filterSearch: searchQuery, rowCount: totalProcessed, status: "success",
        startedAt, completedAt: new Date(),
      });
    } catch (err: any) {
      console.error("[AuditLogExportSSE] Error:", err);
      send("error", { message: err?.message ?? "Export failed" });
      // UX-53: Log the failed export run
      await logExportRun({
        tenantId, userId, filterEntityType: typeFilter, filterAction: actionFilter,
        filterSearch: searchQuery, rowCount: 0, status: "error",
        errorMessage: err?.message ?? "Unknown error",
        startedAt, completedAt: new Date(),
      });
    } finally {
      clearTimeout(safetyTimer);
      res.end();
    }
  });
}
