import PDFDocument from "pdfkit";

export interface CapitalCallNoticeData {
  callNumber: number;
  fundName: string;
  investorName: string;
  investorEmail: string;
  investorAddress?: string | null;
  callDate: Date | string;
  dueDate: Date | string;
  totalCallAmount: string | number;
  investorAmountDue: string | number;
  investorAmountPaid: string | number;
  description?: string | null;
  tenantName?: string;
  contactEmail?: string;
  contactPhone?: string;
}

const fmtMoney = (v: string | number | null | undefined) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(v ?? 0));

const fmtDate = (d: Date | string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : "—";

/**
 * Generate a Capital Call Notice PDF as a Buffer.
 * Uses PDFKit for server-side generation — no browser required.
 */
export function generateCapitalCallNoticePdf(data: CapitalCallNoticeData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: "LETTER" });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const navy = "#1e3a5f";
    const gray = "#6b7280";
    const black = "#111827";
    const lightGray = "#f3f4f6";
    const red = "#dc2626";

    const remaining = Number(data.investorAmountDue) - Number(data.investorAmountPaid);
    const isPaid = remaining <= 0;

    // ── Header bar ──────────────────────────────────────────────────────────
    doc.rect(0, 0, doc.page.width, 80).fill(navy);

    doc.fillColor("#ffffff").fontSize(20).font("Helvetica-Bold")
      .text(data.tenantName ?? "LendAutomate", 50, 22);

    doc.fillColor("#93c5fd").fontSize(10).font("Helvetica")
      .text("Private Lending Platform", 50, 48);

    doc.fillColor("#ffffff").fontSize(14).font("Helvetica-Bold")
      .text(`CAPITAL CALL NOTICE`, doc.page.width - 220, 28, { width: 170, align: "right" });

    doc.fillColor("#93c5fd").fontSize(10).font("Helvetica")
      .text(`Call #${data.callNumber}`, doc.page.width - 220, 50, { width: 170, align: "right" });

    // ── Status badge ────────────────────────────────────────────────────────
    const badgeY = 95;
    const badgeColor = isPaid ? "#16a34a" : "#dc2626";
    const badgeText = isPaid ? "PAID" : "PAYMENT DUE";
    doc.roundedRect(doc.page.width - 130, badgeY, 80, 22, 4).fill(badgeColor);
    doc.fillColor("#ffffff").fontSize(9).font("Helvetica-Bold")
      .text(badgeText, doc.page.width - 130, badgeY + 6, { width: 80, align: "center" });

    // ── Investor info ────────────────────────────────────────────────────────
    doc.fillColor(black).fontSize(11).font("Helvetica-Bold").text("To:", 50, 95);
    doc.fillColor(black).fontSize(11).font("Helvetica").text(data.investorName, 80, 95);
    if (data.investorAddress) {
      doc.fillColor(gray).fontSize(9).text(data.investorAddress, 80, 110);
    }
    doc.fillColor(gray).fontSize(9).text(data.investorEmail, 80, data.investorAddress ? 122 : 110);

    doc.fillColor(black).fontSize(11).font("Helvetica-Bold").text("Fund:", 50, 140);
    doc.fillColor(black).fontSize(11).font("Helvetica").text(data.fundName, 95, 140);

    doc.fillColor(black).fontSize(11).font("Helvetica-Bold").text("Date:", 50, 156);
    doc.fillColor(black).fontSize(11).font("Helvetica").text(fmtDate(data.callDate), 95, 156);

    // ── Divider ──────────────────────────────────────────────────────────────
    doc.moveTo(50, 178).lineTo(doc.page.width - 50, 178).strokeColor("#e5e7eb").stroke();

    // ── Summary table ────────────────────────────────────────────────────────
    const tableTop = 192;
    const col1 = 50;
    const col2 = 300;
    const colW1 = 240;
    const colW2 = 200;

    // Header row
    doc.rect(col1, tableTop, colW1 + colW2 + 10, 24).fill(navy);
    doc.fillColor("#ffffff").fontSize(9).font("Helvetica-Bold")
      .text("DESCRIPTION", col1 + 8, tableTop + 7)
      .text("AMOUNT", col2 + 8, tableTop + 7);

    const rows: [string, string, boolean?][] = [
      ["Total Capital Call Amount", fmtMoney(data.totalCallAmount)],
      ["Your Share (Amount Due)", fmtMoney(data.investorAmountDue)],
      ["Amount Paid", fmtMoney(data.investorAmountPaid)],
      ["Balance Remaining", fmtMoney(remaining), !isPaid],
    ];

    rows.forEach(([label, value, highlight], i) => {
      const rowY = tableTop + 24 + i * 26;
      const bg = i % 2 === 0 ? "#ffffff" : lightGray;
      doc.rect(col1, rowY, colW1 + colW2 + 10, 26).fill(bg);

      doc.fillColor(highlight ? red : black).fontSize(10)
        .font(highlight ? "Helvetica-Bold" : "Helvetica")
        .text(label, col1 + 8, rowY + 7, { width: colW1 - 16 });

      doc.fillColor(highlight ? red : black).fontSize(10)
        .font(highlight ? "Helvetica-Bold" : "Helvetica")
        .text(value, col2 + 8, rowY + 7, { width: colW2 - 16 });
    });

    const tableBottom = tableTop + 24 + rows.length * 26;
    doc.rect(col1, tableTop, colW1 + colW2 + 10, tableBottom - tableTop)
      .strokeColor("#e5e7eb").stroke();

    // ── Due date callout ─────────────────────────────────────────────────────
    const dueDateY = tableBottom + 20;
    doc.rect(col1, dueDateY, 510, 40).fill(isPaid ? "#f0fdf4" : "#fef2f2");
    doc.rect(col1, dueDateY, 510, 40).strokeColor(isPaid ? "#86efac" : "#fca5a5").stroke();

    doc.fillColor(isPaid ? "#16a34a" : red).fontSize(11).font("Helvetica-Bold")
      .text(isPaid ? "✓  Payment Received — Thank you!" : `⚠  Payment Due: ${fmtDate(data.dueDate)}`, col1 + 12, dueDateY + 13);

    // ── Description ──────────────────────────────────────────────────────────
    if (data.description) {
      const descY = dueDateY + 60;
      doc.fillColor(black).fontSize(10).font("Helvetica-Bold").text("Notice Details", col1, descY);
      doc.fillColor(gray).fontSize(10).font("Helvetica")
        .text(data.description, col1, descY + 16, { width: 510, lineGap: 3 });
    }

    // ── Payment instructions ─────────────────────────────────────────────────
    const instrY = (data.description ? dueDateY + 110 : dueDateY + 60);
    doc.fillColor(black).fontSize(10).font("Helvetica-Bold").text("Payment Instructions", col1, instrY);
    doc.fillColor(gray).fontSize(9).font("Helvetica")
      .text(
        "Please remit your capital contribution by the due date above. Wire transfer details will be provided separately. " +
        "Contact your fund manager if you have any questions regarding this notice.",
        col1, instrY + 16, { width: 510, lineGap: 3 }
      );

    // ── Footer ───────────────────────────────────────────────────────────────
    const footerY = doc.page.height - 80;
    doc.rect(0, footerY, doc.page.width, 80).fill(navy);
    doc.fillColor("#93c5fd").fontSize(9).font("Helvetica")
      .text(
        `This is an official capital call notice from ${data.tenantName ?? "LendAutomate"}. ` +
        `For questions, contact ${data.contactEmail ?? "your fund manager"}.`,
        50, footerY + 14, { width: doc.page.width - 100, align: "center" }
      );
    if (data.contactPhone) {
      doc.fillColor("#93c5fd").fontSize(9)
        .text(`Phone: ${data.contactPhone}`, 50, footerY + 32, { width: doc.page.width - 100, align: "center" });
    }
    doc.fillColor("#6b7280").fontSize(8)
      .text(
        `Generated on ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })} · Confidential`,
        50, footerY + 52, { width: doc.page.width - 100, align: "center" }
      );

    doc.end();
  });
}
