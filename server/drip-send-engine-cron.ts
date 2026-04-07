/**
 * drip-send-engine-cron.ts
 *
 * Drip Campaign Send Engine — runs every 15 minutes.
 *
 * For each active enrollment whose nextSendAt ≤ now:
 *  1. Load the campaign step at enrollment.currentStep
 *  2. Pick A/B variant (round-robin by enrollmentId)
 *  3. Send via the step's channelType (email / sms / in_app)
 *  4. Write a dripSendLog row
 *  5. Advance enrollment to next step or mark completed
 *
 * Stop conditions:
 *  - campaign.stopOnReply: checked via stopReason on enrollment
 *  - No more steps: mark enrollment as completed
 */
import cron from "node-cron";
import { randomBytes } from "crypto";
import { getDb } from "./db";
import {
  dripEnrollments,
  dripCampaignSteps,
  dripCampaigns,
  dripSendLog,
  deals,
  loans,
  tenants,
} from "../../drizzle/schema";
import { eq, and, lte, isNull, or } from "drizzle-orm";
import { sendEmail } from "./_core/email";
import { sendSms } from "./_core/sms";
import { notifyOwner } from "./_core/notification";

// ─── Types ────────────────────────────────────────────────────────────────────

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

interface EnrollmentRow {
  id: number;
  campaignId: number;
  tenantId: number;
  entityType: "deal" | "loan" | "contact";
  entityId: number;
  currentStep: number;
  status: string;
  nextSendAt: Date | null;
}

interface StepRow {
  id: number;
  stepOrder: number;
  delayDays: number;
  delayHours: number;
  channelType: "email" | "sms" | "in_app";
  subjectA: string | null;
  subjectB: string | null;
  bodyA: string | null;
  bodyB: string | null;
  smsText: string | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Pick A or B variant based on enrollmentId (round-robin) */
function pickVariant(enrollmentId: number): "A" | "B" {
  return enrollmentId % 2 === 0 ? "A" : "B";
}

/** Resolve recipient contact info from entity */
async function resolveRecipient(
  db: Db,
  entityType: "deal" | "loan" | "contact",
  entityId: number
): Promise<{ email: string | null; phone: string | null; name: string | null }> {
  if (entityType === "deal") {
    const [deal] = await db
      .select({
        borrowerEmail: deals.borrowerEmail,
        borrowerPhone: deals.borrowerPhone,
        borrowerName: deals.borrowerName,
      })
      .from(deals)
      .where(eq(deals.id, entityId))
      .limit(1);
    return {
      email: deal?.borrowerEmail ?? null,
      phone: deal?.borrowerPhone ?? null,
      name: deal?.borrowerName ?? null,
    };
  }

  if (entityType === "loan") {
    const [loan] = await db
      .select({
        borrowerEmail: loans.borrowerEmail,
        borrowerPhone: loans.borrowerPhone,
        borrowerName: loans.borrowerName,
      })
      .from(loans)
      .where(eq(loans.id, entityId))
      .limit(1);
    return {
      email: loan?.borrowerEmail ?? null,
      phone: loan?.borrowerPhone ?? null,
      name: loan?.borrowerName ?? null,
    };
  }

  return { email: null, phone: null, name: null };
}

/** Calculate nextSendAt for the next step */
function calcNextSendAt(step: StepRow): Date {
  const now = new Date();
  const ms =
    (step.delayDays * 24 * 60 * 60 + step.delayHours * 60 * 60) * 1000;
  return new Date(now.getTime() + ms);
}

// ─── Core engine ──────────────────────────────────────────────────────────────

export async function processDripEnrollments(): Promise<{
  processed: number;
  sent: number;
  failed: number;
  completed: number;
}> {
  const db = await getDb();
  if (!db) return { processed: 0, sent: 0, failed: 0, completed: 0 };

  const now = new Date();

  // Fetch all active enrollments due to send
  const enrollments = (await db
    .select()
    .from(dripEnrollments)
    .where(
      and(
        eq(dripEnrollments.status, "active"),
        or(
          lte(dripEnrollments.nextSendAt, now),
          isNull(dripEnrollments.nextSendAt)
        )
      )
    )
    .limit(200)) as EnrollmentRow[];

  let sent = 0;
  let failed = 0;
  let completed = 0;

  for (const enrollment of enrollments) {
    try {
      // Load the current step
      const [step] = (await db
        .select()
        .from(dripCampaignSteps)
        .where(
          and(
            eq(dripCampaignSteps.campaignId, enrollment.campaignId),
            eq(dripCampaignSteps.stepOrder, enrollment.currentStep)
          )
        )
        .limit(1)) as StepRow[];

      if (!step) {
        // No more steps — mark completed
        await db
          .update(dripEnrollments)
          .set({ status: "completed", completedAt: new Date() })
          .where(eq(dripEnrollments.id, enrollment.id));
        completed++;
        continue;
      }

      // Resolve recipient
      const recipient = await resolveRecipient(
        db,
        enrollment.entityType,
        enrollment.entityId
      );

      const variant = pickVariant(enrollment.id);
      const subject =
        variant === "B" && step.subjectB ? step.subjectB : step.subjectA;
      const body =
        variant === "B" && step.bodyB ? step.bodyB : step.bodyA;

      let sendStatus: "sent" | "failed" | "skipped" = "skipped";
      let errorMessage: string | undefined;
      // Generate a unique tracking token for engagement pixel
      const trackingToken = randomBytes(16).toString("hex");

      // ── Send via channel ──────────────────────────────────────────────────
      if (step.channelType === "email") {
        if (!recipient.email) {
          sendStatus = "skipped";
        } else {
          try {
            // Build base URL for tracking pixel and unsubscribe link
            const baseUrl = process.env.VITE_APP_URL ?? "https://app.lendautomate.com";
            const pixelUrl = `${baseUrl}/api/drip/track/${trackingToken}/open`;
            const unsubUrl = `${baseUrl}/api/drip/track/${trackingToken}/unsubscribe`;
            const htmlWithPixel = `${body ?? ""}<br><br><p style="font-size:11px;color:#aaa;margin-top:16px"><a href="${unsubUrl}" style="color:#aaa">Unsubscribe</a></p><img src="${pixelUrl}" width="1" height="1" alt="" style="display:none;width:1px;height:1px" />`;
            await sendEmail({
              to: recipient.email,
              subject: subject ?? "Message from your lender",
              html: htmlWithPixel,
              text: body ?? "",
            });
            sendStatus = "sent";
            sent++;
          } catch (err: any) {
            sendStatus = "failed";
            errorMessage = err?.message ?? "Email send failed";
            failed++;
          }
        }
      } else if (step.channelType === "sms") {
        if (!recipient.phone) {
          sendStatus = "skipped";
        } else {
          try {
            await sendSms({
              to: recipient.phone,
              body: step.smsText ?? body ?? "Message from your lender",
              tenantId: enrollment.tenantId,
            });
            sendStatus = "sent";
            sent++;
          } catch (err: any) {
            sendStatus = "failed";
            errorMessage = err?.message ?? "SMS send failed";
            failed++;
          }
        }
      } else if (step.channelType === "in_app") {
        // In-app: write a borrowerNotification row if entity is a loan
        if (enrollment.entityType === "loan") {
          try {
            const { borrowerNotifications } = await import("../drizzle/schema");
            await db.insert(borrowerNotifications).values({
              loanId: enrollment.entityId,
              tenantId: enrollment.tenantId,
              type: "general",
              title: subject ?? "Message from your lender",
              body: body ?? "",
              isRead: false,
              createdAt: new Date(),
            });
            sendStatus = "sent";
            sent++;
          } catch (err: any) {
            sendStatus = "failed";
            errorMessage = err?.message ?? "In-app notification failed";
            failed++;
          }
        } else {
          sendStatus = "skipped";
        }
      }

      // ── Write send log ────────────────────────────────────────────────────
      await db.insert(dripSendLog).values({
        enrollmentId: enrollment.id,
        campaignId: enrollment.campaignId,
        stepId: step.id,
        tenantId: enrollment.tenantId,
        channelType: step.channelType,
        subjectUsed: subject ?? null,
        variant,
        status: sendStatus,
        errorMessage: errorMessage ?? null,
        sentAt: new Date(),
        trackingToken: step.channelType === "email" ? trackingToken : null,
      });

      // ── Advance enrollment ────────────────────────────────────────────────
      // Check if there's a next step
      const [nextStep] = (await db
        .select({ id: dripCampaignSteps.id, stepOrder: dripCampaignSteps.stepOrder })
        .from(dripCampaignSteps)
        .where(
          and(
            eq(dripCampaignSteps.campaignId, enrollment.campaignId),
            eq(dripCampaignSteps.stepOrder, enrollment.currentStep + 1)
          )
        )
        .limit(1)) as { id: number; stepOrder: number }[];

      if (nextStep) {
        // Load next step to calculate delay
        const [nextStepFull] = (await db
          .select()
          .from(dripCampaignSteps)
          .where(eq(dripCampaignSteps.id, nextStep.id))
          .limit(1)) as StepRow[];

        const nextSendAt = nextStepFull ? calcNextSendAt(nextStepFull) : null;

        await db
          .update(dripEnrollments)
          .set({
            currentStep: enrollment.currentStep + 1,
            nextSendAt,
          })
          .where(eq(dripEnrollments.id, enrollment.id));
      } else {
        // No more steps — mark completed
        await db
          .update(dripEnrollments)
          .set({ status: "completed", completedAt: new Date() })
          .where(eq(dripEnrollments.id, enrollment.id));
        completed++;
      }
    } catch (err: any) {
      console.error(
        `[DripSendEngine] Error processing enrollment ${enrollment.id}:`,
        err?.message
      );
      failed++;
    }
  }

  return { processed: enrollments.length, sent, failed, completed };
}

// ─── Cron scheduler ───────────────────────────────────────────────────────────

export function startDripSendEngineCron(): void {
  // Run every 15 minutes
  cron.schedule("0 */15 * * * *", async () => {
    console.log(`[DripSendEngine] Tick at ${new Date().toISOString()}`);
    try {
      const result = await processDripEnrollments();
      if (result.processed > 0) {
        console.log(
          `[DripSendEngine] processed=${result.processed} sent=${result.sent} failed=${result.failed} completed=${result.completed}`
        );
        if (result.failed > 0) {
          await notifyOwner({
            title: `Drip Campaign Send Engine — ${result.failed} failures`,
            content: `${result.failed} drip campaign messages failed to send in the last 15-minute cycle. Check the drip_send_log table for details.`,
          });
        }
      }
    } catch (err: any) {
      console.error("[DripSendEngine] Unhandled error:", err?.message);
    }
  });
  console.log("[DripSendEngine] Scheduled — runs every 15 minutes.");
}
