/**
 * Collections Activity Feed — Server-Sent Events (SSE) Endpoint
 *
 * GET /api/collections/activity-stream
 *
 * Streams the last N collections activity events every POLL_MS milliseconds.
 * Clients connect once and receive live updates without polling.
 * Replaces the 30-second refetchInterval on the Collections dashboard.
 */
import type { Express, Request, Response } from "express";
import { getDb } from "./db";
import {
  collectionActivities,
  collectionCases,
  promiseToPay,
  posCases,
  loans,
} from "../../drizzle/schema";
import { eq, and, desc, inArray } from "drizzle-orm";
import { sdk } from "./_core/sdk";
import { verifyAccessToken } from "./auth.utils";
import { getUserById } from "./db";
import {
  buildActivityFeed,
  type RawCollectionsEvent,
} from "./services/collectionsActivityService";

const POLL_MS = 5_000;           // server-side DB poll interval
const MAX_DURATION_MS = 30 * 60 * 1_000; // 30-minute safety cap
const DEFAULT_LIMIT = 20;

export function registerCollectionsActivitySSE(app: Express): void {
  app.get("/api/collections/activity-stream", async (req: Request, res: Response) => {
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

    const limit = Math.min(
      parseInt(String(req.query.limit ?? DEFAULT_LIMIT), 10) || DEFAULT_LIMIT,
      100
    );

    // ── SSE headers ───────────────────────────────────────────────────────────
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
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
        send("timeout", { message: "Stream timed out — please reconnect" });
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

        // 1. Stage changes
        const stageChanges = await db
          .select({
            id: collectionActivities.id,
            caseId: collectionActivities.caseId,
            activityType: collectionActivities.activityType,
            description: collectionActivities.description,
            createdAt: collectionActivities.createdAt,
            loanId: collectionCases.loanId,
          })
          .from(collectionActivities)
          .innerJoin(collectionCases, eq(collectionActivities.caseId, collectionCases.id))
          .where(
            and(
              eq(collectionActivities.tenantId, tenantId!),
              eq(collectionActivities.activityType, "stage_change")
            )
          )
          .orderBy(desc(collectionActivities.createdAt))
          .limit(limit);

        // 2. PTPs
        const ptps = await db
          .select()
          .from(promiseToPay)
          .where(eq(promiseToPay.tenantId, tenantId!))
          .orderBy(desc(promiseToPay.updatedAt))
          .limit(limit);

        // 3. POS escalations
        const posEscalations = await db
          .select({
            id: posCases.id,
            loanId: posCases.loanId,
            createdAt: posCases.createdAt,
          })
          .from(posCases)
          .where(eq(posCases.tenantId, tenantId!))
          .orderBy(desc(posCases.createdAt))
          .limit(limit);

        // 4. Fetch loan info
        const allLoanIds = [
          ...stageChanges.map(r => r.loanId),
          ...ptps.map(r => r.loanId),
          ...posEscalations.map(r => r.loanId),
        ].filter((v, i, a) => v != null && a.indexOf(v) === i) as number[];

        const loanRows = allLoanIds.length > 0
          ? await db
              .select({
                id: loans.id,
                loanNumber: loans.loanNumber,
                borrowerFirstName: loans.borrowerFirstName,
                borrowerLastName: loans.borrowerLastName,
              })
              .from(loans)
              .where(and(eq(loans.tenantId, tenantId!), inArray(loans.id, allLoanIds)))
          : [];
        const loanMap = new Map(loanRows.map(l => [l.id, l]));

        // 5. Build raw events
        const rawEvents: RawCollectionsEvent[] = [];

        for (const sc of stageChanges) {
          const loan = loanMap.get(sc.loanId);
          rawEvents.push({
            id: sc.id,
            caseId: sc.caseId,
            eventType: "stage_change",
            loanNumber: loan?.loanNumber ?? `LN-${sc.loanId}`,
            borrowerName: loan
              ? `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim()
              : "",
            fromStage: null,
            toStage: null,
            ptpAmount: null,
            occurredAt: new Date(sc.createdAt),
            metadata: null,
          });
        }

        for (const ptp of ptps) {
          const loan = loanMap.get(ptp.loanId);
          let eventType = "ptp_created";
          if (ptp.status === "broken") eventType = "ptp_broken";
          else if (ptp.status === "kept") eventType = "ptp_kept";
          rawEvents.push({
            id: ptp.id + 100_000,
            caseId: ptp.caseId,
            eventType,
            loanNumber: loan?.loanNumber ?? `LN-${ptp.loanId}`,
            borrowerName: loan
              ? `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim()
              : "",
            fromStage: null,
            toStage: null,
            ptpAmount: ptp.amount ? Number(ptp.amount) : null,
            occurredAt: new Date(ptp.updatedAt),
            metadata: null,
          });
        }

        for (const pos of posEscalations) {
          const loan = loanMap.get(pos.loanId);
          rawEvents.push({
            id: pos.id + 200_000,
            caseId: pos.id,
            eventType: "pos_escalation",
            loanNumber: loan?.loanNumber ?? `LN-${pos.loanId}`,
            borrowerName: loan
              ? `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim()
              : "",
            fromStage: null,
            toStage: null,
            ptpAmount: null,
            occurredAt: new Date(pos.createdAt),
            metadata: null,
          });
        }

        const feed = buildActivityFeed(rawEvents, limit);

        // Serialize dates to ISO strings for JSON transport
        const payload = feed.map(item => ({
          ...item,
          occurredAt: item.occurredAt.toISOString(),
        }));

        send("activity", payload);
      } catch (err) {
        console.error("[CollectionsActivitySSE] Poll error:", err);
        send("error", { message: "Internal error during poll" });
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
