/**
 * Commission Statement REST endpoint
 * GET /api/broker-portal/commission-statement?token=...&fromDate=...&toDate=...
 * Returns a self-contained HTML document suitable for printing/saving as PDF.
 */
import { Router } from "express";
import { getDb } from "./db";
import {
  brokerPortalSessions, brokers, brokerCommissions, deals, brokerages, tenants,
} from "../../drizzle/schema";
import { eq, and, desc, gte, lte } from "drizzle-orm";

export function registerCommissionStatementRoute(app: import("express").Express) {
  const router = Router();

  router.get("/api/broker-portal/commission-statement", async (req, res) => {
    try {
      const token = req.query.token as string;
      const fromDate = req.query.fromDate as string | undefined;
      const toDate = req.query.toDate as string | undefined;

      if (!token) {
        return res.status(401).json({ error: "Missing token" });
      }

      const db = await getDb();
      if (!db) return res.status(500).json({ error: "DB unavailable" });

      // Validate session
      const [session] = await db
        .select()
        .from(brokerPortalSessions)
        .where(eq(brokerPortalSessions.token, token))
        .limit(1);

      if (!session || session.expiresAt < new Date()) {
        return res.status(401).json({ error: "Invalid or expired session" });
      }

      const [broker] = await db.select().from(brokers).where(eq(brokers.id, session.brokerId)).limit(1);
      if (!broker) return res.status(404).json({ error: "Broker not found" });

      const [brokerage] = broker.brokerageId
        ? await db.select().from(brokerages).where(eq(brokerages.id, broker.brokerageId)).limit(1)
        : [null];

      const [tenant] = await db.select().from(tenants).where(eq(tenants.id, broker.tenantId)).limit(1);

      // Build conditions for paid commissions
      const conditions: ReturnType<typeof eq>[] = [
        eq(brokerCommissions.brokerId, broker.id),
        eq(brokerCommissions.status, "PAID"),
      ];
      if (fromDate) conditions.push(gte(brokerCommissions.paidAt, new Date(fromDate)));
      if (toDate) {
        const end = new Date(toDate);
        end.setHours(23, 59, 59, 999);
        conditions.push(lte(brokerCommissions.paidAt, end));
      }

      const rows = await db
        .select({
          id: brokerCommissions.id,
          amount: brokerCommissions.commissionAmount,
          commissionType: brokerCommissions.commissionType,
          status: brokerCommissions.status,
          paidAt: brokerCommissions.paidAt,
          loanNumber: deals.loanNumber,
          borrowerFirst: deals.borrowerFirstName,
          borrowerLast: deals.borrowerLastName,
        })
        .from(brokerCommissions)
        .leftJoin(deals, eq(brokerCommissions.dealId, deals.id))
        .where(and(...conditions))
        .orderBy(desc(brokerCommissions.paidAt));

      const total = rows.reduce((s, r) => s + Number(r.amount ?? 0), 0);
      const tenantName = (tenant as any)?.name ?? "LendAutomate";
      const tenantColor = (tenant as any)?.primaryColor ?? "#1e3a5f";
      const generatedAt = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

      const dateRangeLabel = fromDate || toDate
        ? `${fromDate ? new Date(fromDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "All time"} — ${toDate ? new Date(toDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Present"}`
        : "All Time";

      const rowsHtml = rows.length === 0
        ? `<tr><td colspan="5" style="text-align:center;padding:24px;color:#888;">No paid commissions in this period.</td></tr>`
        : rows.map(r => `
          <tr>
            <td style="padding:10px 12px;border-bottom:1px solid #f0f0f0;font-family:monospace;font-size:12px">${r.loanNumber ?? "—"}</td>
            <td style="padding:10px 12px;border-bottom:1px solid #f0f0f0">${r.borrowerFirst ? `${r.borrowerFirst} ${r.borrowerLast}` : "—"}</td>
            <td style="padding:10px 12px;border-bottom:1px solid #f0f0f0;text-transform:capitalize">${r.commissionType?.replace(/_/g, " ") ?? "—"}</td>
            <td style="padding:10px 12px;border-bottom:1px solid #f0f0f0;color:#555">${r.paidAt ? new Date(r.paidAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"}</td>
            <td style="padding:10px 12px;border-bottom:1px solid #f0f0f0;text-align:right;font-weight:600">${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(r.amount ?? 0))}</td>
          </tr>`).join("");

      const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Commission Statement — ${broker.firstName} ${broker.lastName}</title>
  <style>
    @media print { body { margin: 0; } .no-print { display: none; } }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111; margin: 0; padding: 0; background: #fff; }
    .page { max-width: 760px; margin: 0 auto; padding: 48px 40px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 36px; padding-bottom: 24px; border-bottom: 2px solid ${tenantColor}; }
    .tenant-name { font-size: 22px; font-weight: 700; color: ${tenantColor}; }
    .doc-title { font-size: 13px; color: #666; margin-top: 4px; }
    .meta { text-align: right; font-size: 13px; color: #555; line-height: 1.7; }
    .broker-section { background: #f8f9fb; border-radius: 8px; padding: 20px 24px; margin-bottom: 28px; display: flex; gap: 40px; }
    .broker-field { font-size: 13px; }
    .broker-field .label { color: #888; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 3px; }
    .broker-field .value { font-weight: 600; color: #111; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    thead tr { background: ${tenantColor}; color: #fff; }
    thead th { padding: 10px 12px; text-align: left; font-weight: 600; font-size: 12px; }
    thead th:last-child { text-align: right; }
    tbody tr:hover { background: #fafafa; }
    .total-row { background: #f0f4f8; font-weight: 700; }
    .total-row td { padding: 12px 12px; border-top: 2px solid #dde3ec; }
    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #eee; font-size: 11px; color: #aaa; text-align: center; }
    .print-btn { display: inline-flex; align-items: center; gap: 6px; background: ${tenantColor}; color: #fff; border: none; padding: 8px 18px; border-radius: 6px; font-size: 13px; cursor: pointer; margin-bottom: 24px; }
  </style>
</head>
<body>
  <div class="page">
    <div class="no-print" style="margin-bottom:16px">
      <button class="print-btn" onclick="window.print()">🖨 Print / Save as PDF</button>
    </div>
    <div class="header">
      <div>
        <div class="tenant-name">${tenantName}</div>
        <div class="doc-title">Commission Statement</div>
      </div>
      <div class="meta">
        <div><strong>Period:</strong> ${dateRangeLabel}</div>
        <div><strong>Generated:</strong> ${generatedAt}</div>
      </div>
    </div>

    <div class="broker-section">
      <div class="broker-field">
        <div class="label">Broker</div>
        <div class="value">${broker.firstName} ${broker.lastName}</div>
      </div>
      ${broker.email ? `<div class="broker-field"><div class="label">Email</div><div class="value">${broker.email}</div></div>` : ""}
      ${(broker as any).nmlsId ? `<div class="broker-field"><div class="label">NMLS ID</div><div class="value">${(broker as any).nmlsId}</div></div>` : ""}
      ${brokerage ? `<div class="broker-field"><div class="label">Brokerage</div><div class="value">${brokerage.name}</div></div>` : ""}
    </div>

    <table>
      <thead>
        <tr>
          <th>Loan #</th>
          <th>Borrower</th>
          <th>Type</th>
          <th>Paid Date</th>
          <th style="text-align:right">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        <tr class="total-row">
          <td colspan="4" style="text-align:right;padding-right:16px">Total Paid Commissions</td>
          <td style="text-align:right">${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(total)}</td>
        </tr>
      </tbody>
    </table>

    <div class="footer">
      This statement is generated by ${tenantName} for informational purposes only. Please retain for your records.
    </div>
  </div>
</body>
</html>`;

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="commission-statement-${new Date().toISOString().split("T")[0]}.html"`);
      res.send(html);
    } catch (err) {
      console.error("[CommissionStatement] Error:", err);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.use(router);
}
