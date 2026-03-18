/**
 * audit-log-export-sse.ts
 *
 * Server-Sent Events (SSE) endpoint for streaming audit log CSV export progress.
 *
 * GET /api/audit-log-export-progress?startDate=...&endDate=...&typeFilter=...&searchQuery=...
 *
 * Streams progress events as the server builds the CSV in batches, then sends
 * a "done" event with the full CSV data URL or a download token.
 *
 * Events:
 *   progress  { percent: number, processed: number, total: number }
 *   done      { csv: string }   (base64-encoded CSV)
 *   error     { message: string }
 */
import type { Express, Request, Response } from "express";
import { sdk } from "./_core/sdk";
import { verifyAccessToken } from "./auth.utils";
import { getUserById } from "./db";
import { exportAuditLogsToCSV } from "./modules/notifications/audit/auditLog.db";

const BATCH_SIZE = 500;
const MAX_DURATION_MS = 5 * 60 * 1_000; // 5-minute safety cap

export function registerAuditLogExportSSE(app: Express): void {
  app.get("/api/audit-log-export-progress", async (req: Request, res: Response) => {
    // ── Auth ──────────────────────────────────────────────────────────────────
    let tenantId: number | null = null;
    let userRole: string | null = null;
    try {
      const authHeader = req.headers["authorization"];
      if (authHeader?.startsWith("Bearer ")) {
        const payload = await verifyAccessToken(authHeader.slice(7));
        if (payload?.sub) {
          const u = await getUserById(Number(payload.sub));
          tenantId = u?.tenantId ?? null;
          userRole = u?.role ?? null;
        }
      }
      if (!tenantId) {
        const u = await sdk.authenticateRequest(req);
        tenantId = u?.tenantId ?? null;
        userRole = (u as any)?.role ?? null;
      }
    } catch {
      // auth failed — fall through to 401
    }
    if (!tenantId) {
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
    const typeFilter = req.query.typeFilter ? String(req.query.typeFilter) : undefined;
    const searchQuery = req.query.searchQuery ? String(req.query.searchQuery) : undefined;

    // ── SSE headers ───────────────────────────────────────────────────────────
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no"); // disable nginx buffering
    res.flushHeaders();

    const send = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    const startedAt = Date.now();
    let isCancelled = false;

    // Detect client disconnect (Cancel button closes the EventSource)
    req.on("close", () => {
      isCancelled = true;
      console.log("[AuditLogExportSSE] Client disconnected — export cancelled");
    });

    const safetyTimer = setTimeout(() => {
      send("error", { message: "Export timed out after 5 minutes" });
      res.end();
    }, MAX_DURATION_MS);

    try {
      // Send initial progress
      send("progress", { percent: 0, processed: 0, total: null, message: "Starting export..." });

      // Use cursor-based pagination to stream batches
      let afterId = 0;
      let allRows: string[] = [];
      let batchNum = 0;
      let totalProcessed = 0;
      let headerRow: string | null = null;

      while (true) {
        if (isCancelled || res.writableEnded || res.destroyed) break;
        if (Date.now() - startedAt > MAX_DURATION_MS - 5000) break;

        const batchCsv = await exportAuditLogsToCSV(
          undefined,   // userId (not filtered here)
          startDate,
          endDate,
          typeFilter,
          searchQuery,
          afterId,     // cursor
        );

        const lines = batchCsv.split("\n").filter(Boolean);
        if (lines.length === 0) break;

        // First batch: extract header
        if (batchNum === 0) {
          headerRow = lines[0];
          allRows = lines.slice(1);
        } else {
          // Skip header row in subsequent batches
          allRows = allRows.concat(lines.slice(1));
        }

        const dataLines = lines.length - (batchNum === 0 ? 1 : 1);
        totalProcessed += dataLines;
        batchNum++;

        // Extract last ID from the batch to use as cursor
        // The CSV rows end with the row ID as the last column — but we use
        // the count as a proxy for progress since we don't know the total upfront.
        send("progress", {
          percent: null, // unknown total, show spinner
          processed: totalProcessed,
          total: null,
          message: `Processed ${totalProcessed} records...`,
        });

        // If we got fewer rows than BATCH_SIZE, we're done
        if (dataLines < BATCH_SIZE) break;

        // Advance cursor: parse last row's id (first column is timestamp, we use batch offset)
        afterId += BATCH_SIZE;
      }

      // Build final CSV
      const finalCsv = headerRow
        ? [headerRow, ...allRows].join("\n")
        : allRows.join("\n");

      // Encode as base64 for safe transport over SSE
      const csvBase64 = Buffer.from(finalCsv, "utf8").toString("base64");

      send("progress", { percent: 100, processed: totalProcessed, total: totalProcessed, message: "Export complete" });
      send("done", { csv: csvBase64, totalRows: totalProcessed });
    } catch (err: any) {
      console.error("[AuditLogExportSSE] Error:", err);
      send("error", { message: err?.message ?? "Export failed" });
    } finally {
      clearTimeout(safetyTimer);
      res.end();
    }
  });
}
