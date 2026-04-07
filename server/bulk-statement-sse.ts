/**
 * Server-Sent Events (SSE) endpoint for bulk statement job progress.
 *
 * GET /api/bulk-statement-progress/:jobId
 *
 * Streams BulkStatementJob row updates every 1 second until the job is
 * complete (status === 'completed' | 'failed'), then closes the stream.
 * Replaces the 2-second client-side polling in Investors.tsx.
 */
import type { Express, Request, Response } from "express";
import { getDb } from "./db";
import { bulkStatementJobs } from "../../drizzle/schema";
import { and, eq } from "drizzle-orm";
import { sdk } from "./_core/sdk";
import { verifyAccessToken } from "./auth.utils";
import { getUserById } from "./db";

const POLL_MS = 800; // server-side DB poll interval while streaming
const MAX_DURATION_MS = 10 * 60 * 1_000; // 10-minute safety cap

export function registerBulkStatementSSE(app: Express) {
  app.get("/api/bulk-statement-progress/:jobId", async (req: Request, res: Response) => {
    // ── Auth ──────────────────────────────────────────────────────────────────
    let tenantId: number | null = null;
    try {
      const authHeader = req.headers["authorization"];
      if (authHeader?.startsWith("Bearer ")) {
        const payload = await verifyAccessToken(authHeader.slice(7));
        if (payload?.sub) {
          const u = await getUserById(Number(payload.sub));
          tenantId = u?.tenantId ?? null;
        }
      }
      if (!tenantId) {
        const u = await sdk.authenticateRequest(req);
        tenantId = u?.tenantId ?? null;
      }
    } catch {
      // auth failed — fall through to 401
    }
    if (!tenantId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const jobId = parseInt(req.params.jobId, 10);
    if (isNaN(jobId) || jobId <= 0) {
      res.status(400).json({ error: "Invalid jobId" });
      return;
    }

    // ── SSE headers ───────────────────────────────────────────────────────────
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no"); // disable nginx buffering
    res.flushHeaders();

    const send = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    // ── Polling loop ──────────────────────────────────────────────────────────
    const deadline = Date.now() + MAX_DURATION_MS;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let closed = false;

    const cleanup = () => {
      closed = true;
      if (timer) clearTimeout(timer);
    };

    req.on("close", cleanup);

    const poll = async () => {
      if (closed) return;
      if (Date.now() > deadline) {
        send("timeout", { message: "Stream timed out" });
        res.end();
        return;
      }

      try {
        const db = await getDb();
        if (!db) {
          send("error", { message: "Database unavailable" });
          res.end();
          return;
        }

        const [job] = await db
          .select()
          .from(bulkStatementJobs)
          .where(
            and(
              eq(bulkStatementJobs.id, jobId),
              eq(bulkStatementJobs.tenantId, tenantId!)
            )
          )
          .limit(1);

        if (!job) {
          send("error", { message: "Job not found" });
          res.end();
          return;
        }

        send("progress", {
          id: job.id,
          status: job.status,
          total: job.total,
          succeeded: job.succeeded,
          failed: job.failed,
          errors: job.errors ?? [],
          startedAt: job.startedAt?.getTime() ?? null,
          completedAt: job.completedAt?.getTime() ?? null,
        });

        if (job.status === "completed" || job.status === "failed") {
          send("done", { status: job.status });
          res.end();
          return;
        }
      } catch (err) {
        send("error", { message: "Internal error" });
        res.end();
        return;
      }

      if (!closed) {
        timer = setTimeout(poll, POLL_MS);
      }
    };

    // Start immediately
    poll();
  });
}
