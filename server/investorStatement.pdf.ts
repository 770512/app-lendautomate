/**
 * Investor Statement PDF Generator
 * Generates a professional per-investor PDF statement using PDFKit.
 * Sections: header, investor info, summary, fund positions (NAV), capital calls, distributions.
 */

import PDFDocument from "pdfkit";

export interface NavHistoryPoint {
  navPerUnit: string;
  calculatedAt: string | Date;
}

export interface InvestorStatementPdfInput {
  investor: { name: string; email: string; investorType: string };
  period: { from: string; to: string };
  branding: {
    companyName: string;
    primaryColor: string;
    logoUrl: string | null;
    supportEmail: string | null;
  };
  summary: {
    totalCommitted: number;
    totalFunded: number;
    totalDistributed: number;
    pendingCapitalCalls: number;
  };
  subscriptions: Array<{
    id: number;
    fundId: number;
    fundName: string;
    committedAmount: string | null;
    fundedAmount: string | null;
    unitsOwned: string | null;
    navPerUnit: string | null;
    currentNav: number;
    status: string;
  }>;
  distributions: Array<{
    id: number;
    grossAmount: string | null;
    netAmount: string | null;
    paidDate: string | Date | null;
    distributionType: string | null;
  }>;
  capitalCalls: Array<{
    id: number;
    amountDue: string | null;
    amountPaid: string | null;
    status: string;
    dueDate: string | Date | null;
    callNumber: number | null;
  }>;
  /** Per-fund NAV history for sparkline charts (last 12 months) */
  navHistory?: Record<number, NavHistoryPoint[]>;
}

/** Format a number as currency */
function fmt(n: number): string {
  return "$" + n.toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Format a date value */
function fmtDate(d: string | Date | null | undefined): string {
  if (!d) return "—";
  const dt = typeof d === "string" ? new Date(d) : d;
  return dt.toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" });
}

/** Hex color to RGB */
function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return [isNaN(r) ? 30 : r, isNaN(g) ? 58 : g, isNaN(b) ? 95 : b];
}

/**
 * Generate an investor statement PDF and return it as a Buffer.
 */
export async function generateInvestorStatementPdf(
  data: InvestorStatementPdfInput
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "LETTER",
      margins: { top: 50, bottom: 50, left: 50, right: 50 },
      info: {
        Title: `Investor Statement — ${data.investor.name}`,
        Author: data.branding.companyName,
        Subject: `Statement for ${data.period.from} to ${data.period.to}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const [pr, pg, pb] = hexToRgb(data.branding.primaryColor);
    const pageWidth = doc.page.width - 100; // margins 50 each side

    // ── HEADER BAND ──────────────────────────────────────────────────────────
    doc.rect(0, 0, doc.page.width, 80).fill([pr, pg, pb]);
    doc.fillColor("white").fontSize(20).font("Helvetica-Bold")
      .text(data.branding.companyName, 50, 22, { width: pageWidth - 120 });
    doc.fontSize(10).font("Helvetica")
      .text("Investor Account Statement", 50, 48, { width: pageWidth - 120 });

    // Statement date (top right)
    doc.fontSize(9).text(`Generated: ${new Date().toLocaleDateString("en-CA")}`, 50, 58, {
      width: pageWidth,
      align: "right",
    });

    // ── INVESTOR INFO + PERIOD ────────────────────────────────────────────────
    doc.fillColor("#1a1a1a").moveDown(0);
    let y = 100;

    doc.rect(50, y, pageWidth, 56).fillAndStroke("#f8f9fa", "#e0e0e0");
    doc.fillColor("#1a1a1a").fontSize(11).font("Helvetica-Bold")
      .text("Investor", 62, y + 10);
    doc.fontSize(10).font("Helvetica")
      .text(data.investor.name, 62, y + 24)
      .text(data.investor.email, 62, y + 36);

    doc.fontSize(11).font("Helvetica-Bold")
      .text("Statement Period", 50 + pageWidth / 2, y + 10, { width: pageWidth / 2 });
    doc.fontSize(10).font("Helvetica")
      .text(`From: ${fmtDate(data.period.from)}`, 50 + pageWidth / 2, y + 24, { width: pageWidth / 2 })
      .text(`To:   ${fmtDate(data.period.to)}`, 50 + pageWidth / 2, y + 36, { width: pageWidth / 2 });

    y += 70;

    // ── SUMMARY BOXES ────────────────────────────────────────────────────────
    const boxW = (pageWidth - 15) / 4;
    const summaryItems = [
      { label: "Total Committed", value: fmt(data.summary.totalCommitted) },
      { label: "Total Funded", value: fmt(data.summary.totalFunded) },
      { label: "Total Distributions", value: fmt(data.summary.totalDistributed) },
      { label: "Pending Capital Calls", value: fmt(data.summary.pendingCapitalCalls) },
    ];
    summaryItems.forEach((item, i) => {
      const bx = 50 + i * (boxW + 5);
      doc.rect(bx, y, boxW, 52).fillAndStroke([pr, pg, pb], [pr, pg, pb]);
      doc.fillColor("white").fontSize(8).font("Helvetica")
        .text(item.label.toUpperCase(), bx + 8, y + 8, { width: boxW - 16 });
      doc.fontSize(13).font("Helvetica-Bold")
        .text(item.value, bx + 8, y + 22, { width: boxW - 16 });
    });
    y += 66;

    // ── FUND POSITIONS (NAV) ─────────────────────────────────────────────────
    if (data.subscriptions.length > 0) {
      doc.fillColor("#1a1a1a").fontSize(13).font("Helvetica-Bold").text("Fund Positions", 50, y);
      y += 18;

      // Table header
      const colFund = 50, colUnits = 230, colNav = 310, colValue = 390, colStatus = 470;
      doc.rect(50, y, pageWidth, 18).fill([pr, pg, pb]);
      doc.fillColor("white").fontSize(8).font("Helvetica-Bold")
        .text("FUND", colFund + 4, y + 5)
        .text("UNITS OWNED", colUnits, y + 5)
        .text("NAV / UNIT", colNav, y + 5)
        .text("CURRENT VALUE", colValue, y + 5)
        .text("STATUS", colStatus, y + 5);
      y += 18;

      data.subscriptions.forEach((sub, idx) => {
        const bg = idx % 2 === 0 ? "#ffffff" : "#f8f9fa";
        doc.rect(50, y, pageWidth, 18).fill(bg);
        const units = parseFloat(sub.unitsOwned ?? "0");
        const navPU = parseFloat(sub.navPerUnit ?? "1");
        const currentValue = units * navPU;
        doc.fillColor("#1a1a1a").fontSize(9).font("Helvetica")
          .text(sub.fundName, colFund + 4, y + 5, { width: 170, ellipsis: true })
          .text(units.toLocaleString("en-CA", { minimumFractionDigits: 4 }), colUnits, y + 5, { width: 75 })
          .text(fmt(navPU), colNav, y + 5, { width: 75 })
          .text(fmt(currentValue), colValue, y + 5, { width: 75 })
          .text(sub.status, colStatus, y + 5, { width: 80 });
        y += 18;
      });
      y += 10;
    }

    // ── NAV SPARKLINE CHART ──────────────────────────────────────────────────
    // Aggregate all NAV history points across all funds for a portfolio-level sparkline
    const allNavPoints: NavHistoryPoint[] = [];
    if (data.navHistory) {
      Object.values(data.navHistory).forEach(pts => allNavPoints.push(...pts));
    }
    // Sort by date and take last 12 unique months
    const sortedNav = allNavPoints
      .map(p => ({ val: parseFloat(p.navPerUnit), dt: new Date(p.calculatedAt) }))
      .filter(p => !isNaN(p.val))
      .sort((a, b) => a.dt.getTime() - b.dt.getTime())
      .slice(-12);

    if (sortedNav.length >= 2) {
      if (y > doc.page.height - 160) { doc.addPage(); y = 50; }
      doc.fillColor("#1a1a1a").fontSize(13).font("Helvetica-Bold").text("NAV Performance (Last 12 Months)", 50, y);
      y += 18;

      const chartX = 50;
      const chartY = y;
      const chartW = pageWidth;
      const chartH = 80;
      const padding = { left: 60, right: 10, top: 8, bottom: 20 };

      // Chart background
      doc.rect(chartX, chartY, chartW, chartH).fillAndStroke("#f8f9fa", "#e0e0e0");

      const vals = sortedNav.map(p => p.val);
      const minVal = Math.min(...vals);
      const maxVal = Math.max(...vals);
      const valRange = maxVal - minVal || 1;

      const plotX = chartX + padding.left;
      const plotY = chartY + padding.top;
      const plotW = chartW - padding.left - padding.right;
      const plotH = chartH - padding.top - padding.bottom;

      // Y-axis labels
      doc.fillColor("#666666").fontSize(7).font("Helvetica");
      [0, 0.5, 1].forEach(frac => {
        const labelVal = minVal + frac * valRange;
        const ly = plotY + plotH - frac * plotH;
        doc.text("$" + labelVal.toFixed(2), chartX + 2, ly - 4, { width: padding.left - 4, align: "right" });
        // Gridline
        doc.moveTo(plotX, ly).lineTo(plotX + plotW, ly).strokeColor("#dddddd").lineWidth(0.5).stroke();
      });

      // X-axis labels (month abbreviations)
      const step = plotW / (sortedNav.length - 1);
      sortedNav.forEach((p, i) => {
        const lx = plotX + i * step;
        const label = p.dt.toLocaleDateString("en-CA", { month: "short" });
        doc.fillColor("#666666").fontSize(6).font("Helvetica")
          .text(label, lx - 10, plotY + plotH + 4, { width: 20, align: "center" });
      });

      // Fill area under the line
      doc.save();
      doc.moveTo(plotX, plotY + plotH);
      sortedNav.forEach((p, i) => {
        const px = plotX + i * step;
        const py = plotY + plotH - ((p.val - minVal) / valRange) * plotH;
        if (i === 0) doc.lineTo(px, py);
        else doc.lineTo(px, py);
      });
      doc.lineTo(plotX + (sortedNav.length - 1) * step, plotY + plotH)
        .closePath()
        .fillColor([pr, pg, pb], 0.15)
        .fill();
      doc.restore();

      // Draw the line
      doc.moveTo(plotX, plotY + plotH - ((sortedNav[0].val - minVal) / valRange) * plotH);
      sortedNav.forEach((p, i) => {
        const px = plotX + i * step;
        const py = plotY + plotH - ((p.val - minVal) / valRange) * plotH;
        if (i === 0) doc.moveTo(px, py);
        else doc.lineTo(px, py);
      });
      doc.strokeColor([pr, pg, pb]).lineWidth(1.5).stroke();

      // Dots at each data point
      sortedNav.forEach((p, i) => {
        const px = plotX + i * step;
        const py = plotY + plotH - ((p.val - minVal) / valRange) * plotH;
        doc.circle(px, py, 2).fillColor([pr, pg, pb]).fill();
      });

      y += chartH + 14;
    }

    // ── CAPITAL CALLS ────────────────────────────────────────────────────────
    if (data.capitalCalls.length > 0) {
      if (y > doc.page.height - 200) { doc.addPage(); y = 50; }
      doc.fillColor("#1a1a1a").fontSize(13).font("Helvetica-Bold").text("Capital Calls", 50, y);
      y += 18;

      const colCall = 50, colDue = 180, colAmt = 280, colPaid = 370, colStat = 460;
      doc.rect(50, y, pageWidth, 18).fill([pr, pg, pb]);
      doc.fillColor("white").fontSize(8).font("Helvetica-Bold")
        .text("CALL #", colCall + 4, y + 5)
        .text("DUE DATE", colDue, y + 5)
        .text("AMOUNT DUE", colAmt, y + 5)
        .text("AMOUNT PAID", colPaid, y + 5)
        .text("STATUS", colStat, y + 5);
      y += 18;

      data.capitalCalls.forEach((cc, idx) => {
        const bg = idx % 2 === 0 ? "#ffffff" : "#f8f9fa";
        doc.rect(50, y, pageWidth, 18).fill(bg);
        doc.fillColor("#1a1a1a").fontSize(9).font("Helvetica")
          .text(`Call #${cc.callNumber ?? cc.id}`, colCall + 4, y + 5, { width: 120 })
          .text(fmtDate(cc.dueDate), colDue, y + 5, { width: 95 })
          .text(fmt(parseFloat(cc.amountDue ?? "0")), colAmt, y + 5, { width: 85 })
          .text(fmt(parseFloat(cc.amountPaid ?? "0")), colPaid, y + 5, { width: 85 })
          .text(cc.status, colStat, y + 5, { width: 80 });
        y += 18;
      });
      y += 10;
    }

    // ── DISTRIBUTIONS ────────────────────────────────────────────────────────
    if (data.distributions.length > 0) {
      if (y > doc.page.height - 200) { doc.addPage(); y = 50; }
      doc.fillColor("#1a1a1a").fontSize(13).font("Helvetica-Bold").text("Distribution History", 50, y);
      y += 18;

      const colDate = 50, colType = 180, colGross = 310, colNet = 410;
      doc.rect(50, y, pageWidth, 18).fill([pr, pg, pb]);
      doc.fillColor("white").fontSize(8).font("Helvetica-Bold")
        .text("PAYMENT DATE", colDate + 4, y + 5)
        .text("TYPE", colType, y + 5)
        .text("GROSS AMOUNT", colGross, y + 5)
        .text("NET AMOUNT", colNet, y + 5);
      y += 18;

      data.distributions.forEach((d, idx) => {
        const bg = idx % 2 === 0 ? "#ffffff" : "#f8f9fa";
        doc.rect(50, y, pageWidth, 18).fill(bg);
        const typeName = (d.distributionType ?? "distribution").replace(/_/g, " ");
        doc.fillColor("#1a1a1a").fontSize(9).font("Helvetica")
          .text(fmtDate(d.paidDate), colDate + 4, y + 5, { width: 125 })
          .text(typeName.charAt(0).toUpperCase() + typeName.slice(1), colType, y + 5, { width: 125 })
          .text(fmt(parseFloat(d.grossAmount ?? "0")), colGross, y + 5, { width: 95 })
          .text(fmt(parseFloat(d.netAmount ?? "0")), colNet, y + 5, { width: 95 });
        y += 18;
      });
      y += 10;
    }

    // ── FOOTER ───────────────────────────────────────────────────────────────
    const footerY = doc.page.height - 40;
    doc.rect(0, footerY - 5, doc.page.width, 45).fill("#f0f0f0");
    doc.fillColor("#666666").fontSize(8).font("Helvetica")
      .text(
        `${data.branding.companyName} — Confidential Investor Statement — ${new Date().toLocaleDateString("en-CA")}` +
        (data.branding.supportEmail ? `  |  ${data.branding.supportEmail}` : ""),
        50,
        footerY,
        { width: pageWidth, align: "center" }
      );

    doc.end();
  });
}
