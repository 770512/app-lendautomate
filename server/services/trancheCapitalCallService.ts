/**
 * Tranche Capital Call Automation Service (Feature K)
 *
 * Detects under-funded tranches, issues capital call notices,
 * and tracks investor responses (accepted / declined / partial).
 */

import { requireDb } from "../db";
import { sendEmail } from "../_core/email";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CapitalCallSummary {
  trancheId: number;
  loanId: number;
  trancheName: string;
  committed: number;
  funded: number;
  shortfall: number;
}

export interface CreateCapitalCallInput {
  tenantId: number;
  trancheId: number;
  loanId: number;
  amountCalled: number;
  dueDate: string; // YYYY-MM-DD
  issuedBy?: number;
  notes?: string;
}

export interface RecordResponseInput {
  tenantId: number;
  capitalCallId: number;
  investorId: number;
  decision: "accepted" | "declined" | "partial";
  amountCommitted: number;
  notes?: string;
}

// ─── Detection ────────────────────────────────────────────────────────────────

export async function detectUnderFundedTranches(
  tenantId: number
): Promise<CapitalCallSummary[]> {
  const db = await requireDb();
  const rows = await db.query<any[]>(
    `SELECT lt.id AS trancheId, lt.loanId, lt.name AS trancheName,
            COALESCE(lt.totalCommitted, 0) AS committed,
            COALESCE(lt.totalFunded, 0) AS funded
       FROM loanTranches lt
      WHERE lt.tenantId = ?
        AND COALESCE(lt.totalFunded, 0) < COALESCE(lt.totalCommitted, 0)`,
    [tenantId]
  );

  return rows.map((r: any) => ({
    trancheId: r.trancheId,
    loanId: r.loanId,
    trancheName: r.trancheName,
    committed: Number(r.committed),
    funded: Number(r.funded),
    shortfall: Number(r.committed) - Number(r.funded),
  }));
}

// ─── Reference Code ───────────────────────────────────────────────────────────

function generateReferenceCode(trancheId: number): string {
  const ts = Date.now().toString(36).toUpperCase();
  return `CC-${trancheId}-${ts}`;
}

// ─── Create Capital Call ──────────────────────────────────────────────────────

export async function createCapitalCall(input: CreateCapitalCallInput): Promise<number> {
  const db = await requireDb();
  const refCode = generateReferenceCode(input.trancheId);
  const now = Date.now();

  const result = await db.query<any>(
    `INSERT INTO tranche_capital_calls
       (tenantId, trancheId, loanId, referenceCode, amountCalled, status, dueDate, issuedBy, issuedAt, notes)
     VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`,
    [
      input.tenantId,
      input.trancheId,
      input.loanId,
      refCode,
      input.amountCalled,
      input.dueDate,
      input.issuedBy ?? null,
      now,
      input.notes ?? null,
    ]
  );

  return result.insertId as number;
}

// ─── List Capital Calls ───────────────────────────────────────────────────────

export async function listCapitalCalls(
  tenantId: number,
  trancheId?: number
): Promise<any[]> {
  const params: any[] = [tenantId];
  let sql = `SELECT * FROM tranche_capital_calls WHERE tenantId = ?`;
  if (trancheId !== undefined) {
    sql += ` AND trancheId = ?`;
    params.push(trancheId);
  }
  sql += ` ORDER BY issuedAt DESC`;
  const db = await requireDb();
  return db.query<any[]>(sql, params);
}

// ─── Get Capital Call ─────────────────────────────────────────────────────────

export async function getCapitalCall(
  tenantId: number,
  callId: number
): Promise<any | null> {
  const db = await requireDb();
  const rows = await db.query<any[]>(
    `SELECT * FROM tranche_capital_calls WHERE id = ? AND tenantId = ?`,
    [callId, tenantId]
  );
  return rows[0] ?? null;
}

// ─── Record Investor Response ─────────────────────────────────────────────────

export async function recordInvestorResponse(input: RecordResponseInput): Promise<number> {
  const db = await requireDb();
  const now = Date.now();

  // Upsert: one response row per investor per call
  const existing = await db.query<any[]>(
    `SELECT id FROM tranche_capital_call_responses WHERE capitalCallId = ? AND investorId = ?`,
    [input.capitalCallId, input.investorId]
  );

  if (existing.length > 0) {
    await db.query(
      `UPDATE tranche_capital_call_responses
          SET decision = ?, amountCommitted = ?, respondedAt = ?, notes = ?
        WHERE capitalCallId = ? AND investorId = ?`,
      [
        input.decision,
        input.amountCommitted,
        now,
        input.notes ?? null,
        input.capitalCallId,
        input.investorId,
      ]
    );
    return existing[0].id;
  }

  const result = await db.query<any>(
    `INSERT INTO tranche_capital_call_responses
       (tenantId, capitalCallId, investorId, decision, amountCommitted, respondedAt, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      input.tenantId,
      input.capitalCallId,
      input.investorId,
      input.decision,
      input.amountCommitted,
      now,
      input.notes ?? null,
    ]
  );
  return result.insertId as number;
}

// ─── List Responses ───────────────────────────────────────────────────────────

export async function listResponses(
  tenantId: number,
  capitalCallId: number
): Promise<any[]> {
  const db = await requireDb();
  return db.query<any[]>(
    `SELECT r.*, ti.name AS investorName
       FROM tranche_capital_call_responses r
       JOIN trancheInvestors ti ON ti.id = r.investorId
      WHERE r.capitalCallId = ? AND r.tenantId = ?
      ORDER BY r.respondedAt ASC`,
    [capitalCallId, tenantId]
  );
}

// ─── Update Capital Call Status ───────────────────────────────────────────────

export async function updateCapitalCallStatus(
  tenantId: number,
  callId: number,
  status: "pending" | "partially_funded" | "fully_funded" | "cancelled"
): Promise<void> {
  const db = await requireDb();
  await db.query(
    `UPDATE tranche_capital_calls SET status = ? WHERE id = ? AND tenantId = ?`,
    [status, callId, tenantId]
  );
}

// ─── Auto-Resolve Status After Response ──────────────────────────────────────

export async function recalcCapitalCallStatus(
  tenantId: number,
  callId: number
): Promise<string> {
  const call = await getCapitalCall(tenantId, callId);
  if (!call) return "unknown";

  const responses = await listResponses(tenantId, callId);
  const totalCommitted = responses
    .filter((r) => r.decision !== "declined")
    .reduce((sum, r) => sum + Number(r.amountCommitted), 0);

  let status: string;
  if (totalCommitted >= Number(call.amountCalled)) {
    status = "fully_funded";
  } else if (totalCommitted > 0) {
    status = "partially_funded";
  } else {
    status = "pending";
  }

  const db = await requireDb();
  await db.query(
    `UPDATE tranche_capital_calls SET status = ?, totalCommitted = ?, shortfallRemaining = ? WHERE id = ? AND tenantId = ?`,
    [status, totalCommitted, Math.max(0, Number(call.amountCalled) - totalCommitted), callId, tenantId]
  );

  return status;
}

// ─── Send Capital Call Notice Email ──────────────────────────────────────────

export async function sendCapitalCallNotice(
  tenantId: number,
  callId: number
): Promise<void> {
  const call = await getCapitalCall(tenantId, callId);
  if (!call) throw new Error(`Capital call ${callId} not found`);

  // Fetch investors for the tranche
  const db = await requireDb();
  const investors = await db.query<any[]>(
    `SELECT ti.id, ti.name, ti.email, ti.allocationAmount
       FROM trancheInvestors ti
      WHERE ti.trancheId = ? AND ti.tenantId = ?`,
    [call.trancheId, tenantId]
  );

  for (const inv of investors) {
    if (!inv.email) continue;
    await sendEmail({
      to: inv.email,
      subject: `Capital Call Notice – ${call.referenceCode}`,
      html: `
        <h2>Capital Call Notice</h2>
        <p>Dear ${inv.name},</p>
        <p>A capital call has been issued for your tranche investment.</p>
        <table style="border-collapse:collapse;width:100%">
          <tr><td><strong>Reference</strong></td><td>${call.referenceCode}</td></tr>
          <tr><td><strong>Amount Called</strong></td><td>$${Number(call.amountCalled).toLocaleString()}</td></tr>
          <tr><td><strong>Due Date</strong></td><td>${call.dueDate}</td></tr>
        </table>
        <p>Please log in to the investor portal to respond to this capital call.</p>
      `,
    });
  }
}
