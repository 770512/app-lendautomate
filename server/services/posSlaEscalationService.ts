/**
 * Feature AV: POS SLA Breach Escalation Service
 *
 * When a POS case is advanced out of a stage that was already overdue,
 * Feature AS fires an immediate email to the assigned officer.
 *
 * Feature AV extends this by also sending a CC email to the branch manager
 * when the case has exceeded the *escalation* threshold:
 *   escalationDays = primarySlaDay × escalationMultiplier (default 2×)
 *
 * This service provides:
 *  1. getEscalationConfig — load per-tenant escalation settings
 *  2. upsertEscalationConfig — save per-tenant escalation settings
 *  3. computeEscalationStatus — check if a case has crossed the escalation threshold
 *  4. buildEscalationEmail — build the CC email HTML for the branch manager
 */

import { eq } from "drizzle-orm";
import { posSlaEscalationConfig } from "../../drizzle/schema";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface EscalationConfig {
  branchManagerEmail: string | null;
  escalationMultiplier: number;
  enabled: boolean;
}

export interface EscalationStatus {
  isEscalated: boolean;
  daysInStage: number;
  escalationThresholdDays: number;
  primarySlaDays: number;
}

// ── DB helpers ────────────────────────────────────────────────────────────────

export async function getEscalationConfig(db: any, tenantId: number): Promise<EscalationConfig> {
  const rows = await db
    .select({
      branchManagerEmail: posSlaEscalationConfig.branchManagerEmail,
      escalationMultiplier: posSlaEscalationConfig.escalationMultiplier,
      enabled: posSlaEscalationConfig.enabled,
    })
    .from(posSlaEscalationConfig)
    .where(eq(posSlaEscalationConfig.tenantId, tenantId))
    .limit(1);

  if (rows.length === 0) {
    return { branchManagerEmail: null, escalationMultiplier: 2.0, enabled: true };
  }
  return {
    branchManagerEmail: rows[0].branchManagerEmail ?? null,
    escalationMultiplier: Number(rows[0].escalationMultiplier),
    enabled: rows[0].enabled,
  };
}

export async function upsertEscalationConfig(
  db: any,
  tenantId: number,
  config: Partial<EscalationConfig>
): Promise<EscalationConfig> {
  const existing = await db
    .select({ id: posSlaEscalationConfig.id })
    .from(posSlaEscalationConfig)
    .where(eq(posSlaEscalationConfig.tenantId, tenantId))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(posSlaEscalationConfig)
      .set({
        ...(config.branchManagerEmail !== undefined && { branchManagerEmail: config.branchManagerEmail }),
        ...(config.escalationMultiplier !== undefined && { escalationMultiplier: String(config.escalationMultiplier) }),
        ...(config.enabled !== undefined && { enabled: config.enabled }),
      })
      .where(eq(posSlaEscalationConfig.tenantId, tenantId));
  } else {
    await db.insert(posSlaEscalationConfig).values({
      tenantId,
      branchManagerEmail: config.branchManagerEmail ?? null,
      escalationMultiplier: String(config.escalationMultiplier ?? 2.0),
      enabled: config.enabled ?? true,
    });
  }

  return getEscalationConfig(db, tenantId);
}

// ── Logic ─────────────────────────────────────────────────────────────────────

/**
 * Returns true if the case has been in the current stage longer than
 * primarySlaDays × escalationMultiplier.
 */
export function computeEscalationStatus(params: {
  stageEnteredAt: number | null;
  primarySlaDays: number;
  escalationMultiplier: number;
  nowMs?: number;
}): EscalationStatus {
  const { stageEnteredAt, primarySlaDays, escalationMultiplier, nowMs = Date.now() } = params;
  const escalationThresholdDays = Math.round(primarySlaDays * escalationMultiplier);

  if (!stageEnteredAt) {
    return { isEscalated: false, daysInStage: 0, escalationThresholdDays, primarySlaDays };
  }

  const daysInStage = Math.floor((nowMs - stageEnteredAt) / (1000 * 60 * 60 * 24));
  return {
    isEscalated: daysInStage >= escalationThresholdDays,
    daysInStage,
    escalationThresholdDays,
    primarySlaDays,
  };
}

// ── Email builder ─────────────────────────────────────────────────────────────

export interface EscalationEmailParams {
  branchManagerEmail: string;
  officerName: string;
  officerEmail: string | null;
  loanNumber: string;
  stage: string;
  daysInStage: number;
  escalationThresholdDays: number;
  caseId: number;
  tenantName: string;
}

export function buildEscalationEmail(params: EscalationEmailParams): {
  to: string;
  subject: string;
  html: string;
} {
  const {
    branchManagerEmail,
    officerName,
    officerEmail,
    loanNumber,
    stage,
    daysInStage,
    escalationThresholdDays,
    caseId,
    tenantName,
  } = params;

  const stageLabel = stage.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const subject = `[ESCALATION] POS Case #${caseId} — ${loanNumber} has exceeded the ${escalationThresholdDays}-day SLA`;

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;background:#ffffff">
      <div style="background:#b91c1c;padding:20px 28px;border-radius:8px 8px 0 0">
        <h1 style="color:#ffffff;margin:0;font-size:18px;font-weight:700">⚠ SLA Escalation Alert</h1>
        <p style="color:rgba(255,255,255,0.85);margin:4px 0 0;font-size:13px">${tenantName}</p>
      </div>
      <div style="padding:28px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px">
        <p style="color:#374151;margin:0 0 16px">
          POS Case <strong>#${caseId}</strong> for loan <strong>${loanNumber}</strong> has exceeded
          the escalation SLA threshold of <strong>${escalationThresholdDays} days</strong>.
        </p>
        <table style="width:100%;border-collapse:collapse;margin:0 0 20px">
          <tr style="background:#fef2f2">
            <td style="padding:10px 14px;border:1px solid #fecaca;font-size:13px;color:#6b7280;width:40%">Current Stage</td>
            <td style="padding:10px 14px;border:1px solid #fecaca;font-size:13px;color:#111827;font-weight:600">${stageLabel}</td>
          </tr>
          <tr>
            <td style="padding:10px 14px;border:1px solid #e5e7eb;font-size:13px;color:#6b7280">Days in Stage</td>
            <td style="padding:10px 14px;border:1px solid #e5e7eb;font-size:13px;color:#b91c1c;font-weight:700">${daysInStage} days</td>
          </tr>
          <tr style="background:#fef2f2">
            <td style="padding:10px 14px;border:1px solid #fecaca;font-size:13px;color:#6b7280">Escalation Threshold</td>
            <td style="padding:10px 14px;border:1px solid #fecaca;font-size:13px;color:#111827">${escalationThresholdDays} days</td>
          </tr>
          <tr>
            <td style="padding:10px 14px;border:1px solid #e5e7eb;font-size:13px;color:#6b7280">Assigned Officer</td>
            <td style="padding:10px 14px;border:1px solid #e5e7eb;font-size:13px;color:#111827">${officerName}${officerEmail ? ` &lt;${officerEmail}&gt;` : ""}</td>
          </tr>
        </table>
        <p style="color:#374151;font-size:13px;margin:0 0 8px">
          Please review this case and take appropriate action to resolve the delay.
        </p>
        <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0 16px" />
        <p style="color:#9ca3af;font-size:12px;margin:0">${tenantName} — Automated SLA Escalation System</p>
      </div>
    </div>
  `;

  return { to: branchManagerEmail, subject, html };
}
