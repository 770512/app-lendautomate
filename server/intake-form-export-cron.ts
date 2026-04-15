/**
 * intake-form-export-cron.ts — Sprint 88
 *
 * Runs hourly and checks each intake_form_export_schedules row to decide
 * whether to send the CSV export for that form this hour.
 *
 * Supported cadences (stored in intake_form_export_schedules.cadence):
 *   "daily"  — fires every day at 07:00 UTC
 *   "weekly" — fires every Monday at 07:00 UTC
 *
 * Delivery: uses notifyOwner({ title, content }) to push the CSV summary
 * to the platform owner (the same channel used by other cron jobs).
 *
 * Sprint 96: auto-resume paused schedules when auto-resume timestamp has passed.
 */
import cron from "node-cron";
import { getDb, requireDb } from "./db";
import { intakeFormExportSchedules, leadIntakeForms, intakeFormSubmissions, leadIntakeFormFields } from "../drizzle/schema";
import { eq, and, gte } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";

// ── Determine if a schedule should fire this hour ─────────────────────────────
function shouldRunNow(cadence: string, now: Date): boolean {
  const h = now.getUTCHours();
  if (h !== 7) return false; // Only fire at 07:00 UTC
  if (cadence === "daily") return true;
  if (cadence === "weekly") return now.getUTCDay() === 1; // Monday
  return false;
}

// ── Build a simple CSV from submissions ───────────────────────────────────────
function buildCsvSummary(
  formTitle: string,
  submissionCount: number,
  cadence: string,
  periodStart: Date
): string {
  const fmt = (d: Date) => d.toISOString().split("T")[0];
  const periodLabel = cadence === "daily" ? "past 24 hours" : "past 7 days";
  return [
    `Form: ${formTitle}`,
    `Period: ${periodLabel} (since ${fmt(periodStart)})`,
    `New submissions: ${submissionCount}`,
    `Generated at: ${new Date().toISOString()}`,
  ].join("\n");
}

// ── Main cron tick ─────────────────────────────────────────────────────────────
async function runIntakeFormExportCron(now: Date = new Date()): Promise<void> {
  const db = await requireDb();

  // Sprint 96: auto-resume schedules where pauseUntil has passed (pauseUntil <= now)
  const pausedSchedules = await db
    .select()
    .from(intakeFormExportSchedules)
    .where(eq(intakeFormExportSchedules.paused, true));

  for (const s of pausedSchedules) {
    // If pauseUntil is set and the timestamp is now or in the past, auto-resume
    if (s.pauseUntil && s.pauseUntil <= now) {
      await db
        .update(intakeFormExportSchedules)
        .set({ paused: false, pauseUntil: null })
        .where(eq(intakeFormExportSchedules.id, s.id));
    }
  }

  // Sprint 94: only process schedules where paused = false
  const schedules = await db
    .select()
    .from(intakeFormExportSchedules)
    .where(eq(intakeFormExportSchedules.paused, false));

  for (const schedule of schedules) {
    if (!shouldRunNow(schedule.cadence, now)) continue;

    // Determine period start
    const periodStart = new Date(now);
    if (schedule.cadence === "daily") {
      periodStart.setUTCDate(periodStart.getUTCDate() - 1);
    } else {
      periodStart.setUTCDate(periodStart.getUTCDate() - 7);
    }

    // Fetch form title
    const [form] = await db
      .select({ title: leadIntakeForms.title })
      .from(leadIntakeForms)
      .where(eq(leadIntakeForms.id, schedule.formId));
    if (!form) continue;

    // Count new submissions in the period
    const submissions = await db
      .select({ id: intakeFormSubmissions.id })
      .from(intakeFormSubmissions)
      .where(
        and(
          eq(intakeFormSubmissions.formId, schedule.formId),
          gte(intakeFormSubmissions.submittedAt, periodStart)
        )
      );

    const csvSummary = buildCsvSummary(
      form.title,
      submissions.length,
      schedule.cadence,
      periodStart
    );

    // Deliver via notifyOwner
    try {
      await notifyOwner({
        title: `[${schedule.cadence === "daily" ? "Daily" : "Weekly"}] Form Submissions Export: ${form.title}`,
        content: csvSummary,
      });
    } catch (err) {
      console.error(`[IntakeFormExportCron] notifyOwner failed for schedule ${schedule.id}:`, err);
    }

    // Update lastRunAt to prevent double-sends
    await db
      .update(intakeFormExportSchedules)
      .set({ lastRunAt: now })
      .where(eq(intakeFormExportSchedules.id, schedule.id));
  }
}

// ── Cron entry point ──────────────────────────────────────────────────────────
export function startIntakeFormExportCron(): void {
  // Run hourly: "0 0 * * * *" (seconds=0, minutes=0, every hour)
  cron.schedule("0 7 * * * *", async () => {
    console.log(`[IntakeFormExportCron] Starting run at ${new Date().toISOString()}`);
    try {
      await runIntakeFormExportCron();
    } catch (err) {
      console.error("[IntakeFormExportCron] Unhandled error:", err);
    }
  });
  console.log("[IntakeFormExportCron] Scheduled (hourly)");
}
