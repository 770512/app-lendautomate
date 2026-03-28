import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { eq, and, desc, gte, inArray } from "drizzle-orm";
import { getDb } from "../db";
import { creditReports, deals, tenantSettings, tradelineDisputes, dealNotes, users } from "../../drizzle/schema";
import { notifyOwner } from "../_core/notification";
import { protectedProcedure, router } from "../_core/trpc";
import { getIntegrationValue } from "./integrations";
import { createAuditLog } from "../db";
import { storagePut } from "../storage";
import PDFDocument from "pdfkit";

// ─── Constants ────────────────────────────────────────────────────────────────
/** Maximum one pull per deal per this many milliseconds (24 hours) */
const RATE_LIMIT_MS = 24 * 60 * 60 * 1000;

/** HTTP timeout for live provider calls (30 seconds) */
const PROVIDER_TIMEOUT_MS = 30_000;

/** Per-tenant burst limit: max pulls within a rolling 1-minute window */
export const BURST_LIMIT = 5;
export const BURST_WINDOW_MS = 60 * 1000; // 1 minute

/** Per-tenant hourly limit: max pulls within a rolling 1-hour window */
export const HOURLY_LIMIT = 20;
export const HOURLY_WINDOW_MS = 60 * 60 * 1000; // 1 hour

// ─── In-memory per-tenant rate limiters ───────────────────────────────────────
// Two sliding-window counters per tenant: burst (1-min) and hourly (1-hour).
// No Redis required at this scale — Map is reset on server restart.
export const tenantPullTimestamps = new Map<string, number[]>();

/**
 * Returns { limited: false } if the tenant is within both rate limits.
 * Returns { limited: true, window } identifying which limit was exceeded.
 * Also prunes stale timestamps on each call.
 */
export function isTenantRateLimited(
  tenantId: string,
  now = Date.now()
): { limited: false } | { limited: true; window: "burst" | "hourly" } {
  const allTimestamps = tenantPullTimestamps.get(tenantId) ?? [];

  // Prune to the longest window (hourly) to keep the array small
  const hourlyCutoff = now - HOURLY_WINDOW_MS;
  const pruned = allTimestamps.filter((t) => t > hourlyCutoff);

  // Check hourly limit first (wider window)
  if (pruned.length >= HOURLY_LIMIT) {
    tenantPullTimestamps.set(tenantId, pruned);
    return { limited: true, window: "hourly" };
  }

  // Check burst limit (narrower window)
  const burstCutoff = now - BURST_WINDOW_MS;
  const burstCount = pruned.filter((t) => t > burstCutoff).length;
  if (burstCount >= BURST_LIMIT) {
    tenantPullTimestamps.set(tenantId, pruned);
    return { limited: true, window: "burst" };
  }

  // Not limited — record this call
  pruned.push(now);
  tenantPullTimestamps.set(tenantId, pruned);
  return { limited: false };
}

// ─── SSN validation ────────────────────────────────────────────────────────────
/**
 * Validates that an SSN string (if provided) is in the canonical 9-digit or
 * XXX-XX-XXXX format.  Returns the digits-only string on success, or throws
 * a BAD_REQUEST TRPCError on failure.
 *
 * The raw SSN is NEVER logged or stored — only the masked form (***-**-XXXX).
 */
export function validateAndMaskSsn(ssn: string | undefined): string | null {
  if (!ssn) return null;
  const digits = ssn.replace(/\D/g, "");
  if (digits.length !== 9) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Invalid SSN format. Provide 9 digits (with or without dashes).",
    });
  }
  // Reject SSNs with invalid area numbers (000, 666, 900–999)
  const area = parseInt(digits.slice(0, 3), 10);
  if (area === 0 || area === 666 || area >= 900) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Invalid SSN: area number is not assignable.",
    });
  }
  // Reject all-zero group or serial segments
  if (digits.slice(3, 5) === "00" || digits.slice(5) === "0000") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Invalid SSN: group or serial number cannot be all zeros.",
    });
  }
  return digits; // return clean digits for the bureau call
}

// ─── Simulation helper ────────────────────────────────────────────────────────
function simulateCreditReport(borrowerName: string, bureaus: string[]) {
  // Deterministic simulation based on borrower name hash
  const seed = borrowerName.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const baseScore = 580 + (seed % 200); // 580–779 range

  const scores: Record<string, number> = {};
  if (bureaus.includes("experian")) scores.experian = baseScore + (seed % 20) - 10;
  if (bureaus.includes("equifax")) scores.equifax = baseScore + (seed % 15) - 7;
  if (bureaus.includes("transunion")) scores.transunion = baseScore + (seed % 18) - 9;

  const scoreValues = Object.values(scores);
  const recommended = Math.round(scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length);

  return {
    experianScore: scores.experian ?? null,
    equifaxScore: scores.equifax ?? null,
    transunionScore: scores.transunion ?? null,
    recommendedScore: recommended,
    totalAccounts: 8 + (seed % 12),
    openAccounts: 4 + (seed % 6),
    derogAccounts: seed % 3,
    publicRecords: seed % 2,
    inquiries: seed % 5,
    totalDebt: (45000 + (seed % 80000)) * 100, // cents
    monthlyObligations: (1200 + (seed % 2000)) * 100, // cents
    reportJson: {
      simulation: true,
      generatedAt: new Date().toISOString(),
      scores,
      tradelines: [
        { creditor: "First National Bank", type: "Mortgage", balance: 285000, limit: 320000, status: "Current", opened: "2019-03" },
        { creditor: "Chase Auto", type: "Auto Loan", balance: 18500, limit: 28000, status: "Current", opened: "2022-06" },
        { creditor: "Capital One", type: "Credit Card", balance: 4200, limit: 15000, status: "Current", opened: "2018-01" },
        { creditor: "Discover", type: "Credit Card", balance: 1800, limit: 8000, status: "Current", opened: "2020-09" },
        ...(seed % 3 === 0 ? [{ creditor: "Medical Billing", type: "Collection", balance: 890, limit: 0, status: "Collection", opened: "2023-11" }] : []),
      ],
      inquiries: Array.from({ length: seed % 5 }, (_, i) => ({
        creditor: ["Quicken Loans", "Wells Fargo", "Bank of America", "LendingClub", "SoFi"][i],
        date: new Date(Date.now() - (i + 1) * 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        type: "Hard",
      })),
    },
  };
}

// ─── Soft Pull Solutions API call ─────────────────────────────────────────────
async function callSoftPullSolutions(
  apiKey: string,
  borrower: { name: string; ssn?: string; dob?: string; address?: string },
  bureaus: string[]
) {
  const [firstName, ...rest] = borrower.name.split(" ");
  const lastName = rest.join(" ") || firstName;

  const body = {
    firstName,
    lastName,
    ssn: borrower.ssn,
    dob: borrower.dob,
    address: borrower.address,
    bureaus: bureaus.map((b) => b.charAt(0).toUpperCase() + b.slice(1)),
    reportType: "SoftPull",
  };

  const res = await fetch("https://api.softpullsolutions.com/v1/credit-report", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Soft Pull Solutions API error ${res.status}: ${text}`);
  }

  const data = await res.json();

  return {
    experianScore: data.experian?.score ?? null,
    equifaxScore: data.equifax?.score ?? null,
    transunionScore: data.transunion?.score ?? null,
    recommendedScore: data.recommendedScore ?? null,
    totalAccounts: data.summary?.totalAccounts ?? null,
    openAccounts: data.summary?.openAccounts ?? null,
    derogAccounts: data.summary?.derogAccounts ?? null,
    publicRecords: data.summary?.publicRecords ?? null,
    inquiries: data.summary?.inquiries ?? null,
    totalDebt: data.summary?.totalDebt ? Math.round(data.summary.totalDebt * 100) : null,
    monthlyObligations: data.summary?.monthlyObligations ? Math.round(data.summary.monthlyObligations * 100) : null,
    reportJson: data,
  };
}

// ─── Experian Connect API call ────────────────────────────────────────────────
/**
 * Experian Connect API — OAuth 2.0 client credentials flow.
 * Docs: https://developer.experian.com/
 *
 * Step 1: Exchange client_id + client_secret for an access token
 * Step 2: POST to /consumerservices/credit-profile/v2/credit-report with Bearer token
 */
async function callExperian(
  credentials: { clientId: string; clientSecret: string; subscriberCode: string; environment: string },
  borrower: { name: string; ssn?: string; dob?: string; address?: string },
  bureaus: string[]
) {
  const baseUrl = credentials.environment === "production"
    ? "https://us-api.experian.com"
    : "https://sandbox.experian.com";

  // Step 1: Get OAuth access token
  const tokenRes = await fetch(`${baseUrl}/oauth2/v1/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
    }).toString(),
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });

  if (!tokenRes.ok) {
    const text = await tokenRes.text();
    throw new Error(`Experian OAuth token error ${tokenRes.status}: ${text}`);
  }

  const { access_token } = await tokenRes.json() as { access_token: string };

  // Step 2: Pull credit report
  const [firstName, ...rest] = borrower.name.split(" ");
  const lastName = rest.join(" ") || firstName;

  const reportRes = await fetch(`${baseUrl}/consumerservices/credit-profile/v2/credit-report`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${access_token}`,
      "clientReferenceId": `lendautomate-${Date.now()}`,
    },
    body: JSON.stringify({
      consumerPii: {
        primaryApplicant: {
          name: { firstName, lastName },
          ssn: borrower.ssn?.replace(/\D/g, ""),
          dob: { dob: borrower.dob },
          currentAddress: borrower.address ? { line1: borrower.address } : undefined,
        },
      },
      requestor: {
        subscriberCode: credentials.subscriberCode,
      },
      permissiblePurpose: { type: "07" }, // Credit transaction
      addOns: {
        riskModels: {
          modelIndicator: bureaus.includes("experian") ? ["V4"] : [],
          scorePercentile: "Y",
        },
      },
    }),
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });

  if (!reportRes.ok) {
    const text = await reportRes.text();
    throw new Error(`Experian credit report error ${reportRes.status}: ${text}`);
  }

  const data = await reportRes.json();

  // Map Experian response to our standard format
  const vantageScore = data.creditProfile?.riskModel?.[0]?.score;
  const tradelines = (data.creditProfile?.tradeline ?? []).map((t: any) => ({
    creditor: t.subscriberName ?? "Unknown",
    type: t.accountType ?? "Unknown",
    balance: t.balanceAmount ?? 0,
    limit: t.creditLimit ?? 0,
    status: t.accountStatus ?? "Unknown",
    opened: t.openDate ?? "",
  }));
  const inquiryList = (data.creditProfile?.inquiry ?? []).map((i: any) => ({
    creditor: i.subscriberName ?? "Unknown",
    date: i.inquiryDate ?? "",
    type: "Hard",
  }));

  return {
    experianScore: vantageScore ? Number(vantageScore) : null,
    equifaxScore: null,
    transunionScore: null,
    recommendedScore: vantageScore ? Number(vantageScore) : null,
    totalAccounts: data.creditProfile?.summary?.totalTrades ?? null,
    openAccounts: data.creditProfile?.summary?.openTrades ?? null,
    derogAccounts: data.creditProfile?.summary?.negativeItems ?? null,
    publicRecords: data.creditProfile?.summary?.publicRecords ?? null,
    inquiries: data.creditProfile?.summary?.inquiries ?? null,
    totalDebt: data.creditProfile?.summary?.totalBalance ? Math.round(data.creditProfile.summary.totalBalance * 100) : null,
    monthlyObligations: data.creditProfile?.summary?.monthlyPayment ? Math.round(data.creditProfile.summary.monthlyPayment * 100) : null,
    reportJson: { ...data, tradelines, inquiries: inquiryList },
  };
}

// ─── Dispute Letter PDF helper ──────────────────────────────────────────────
async function buildDisputeLetterPdf(opts: {
  lenderName: string;
  nmlsNumber: string;
  bureauAddress?: string | null;
  openingParagraph?: string | null;
  closingStatement?: string | null;
  borrowerName: string;
  creditor: string;
  accountNumber?: string;
  balance?: string;
  reason: string;
  date: string;
}): Promise<Buffer> {
  const navy = "#1e3a5f";
  const gray = "#6b7280";
  const defaultBureauAddress = "Equifax Information Services LLC\nP.O. Box 740256\nAtlanta, GA 30374";
  const defaultOpening = `I am writing to formally dispute the above-referenced tradeline appearing on my credit report. The information reported by ${opts.creditor} is inaccurate for the following reason:`;
  const defaultClosing = "Pursuant to the Fair Credit Reporting Act (FCRA), 15 U.S.C. § 1681i, I request that you investigate this dispute and correct or remove the inaccurate information within 30 days of receipt of this notice.";
  const bureauAddress = opts.bureauAddress || defaultBureauAddress;
  const openingParagraph = (opts.openingParagraph || defaultOpening)
    .replace(/{borrowerName}/g, opts.borrowerName)
    .replace(/{date}/g, opts.date);
  const closingStatement = opts.closingStatement || defaultClosing;
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ margin: 60, size: "LETTER" });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    // Header
    doc.fontSize(18).fillColor(navy).text(opts.lenderName, { align: "center" });
    if (opts.nmlsNumber) doc.fontSize(10).fillColor(gray).text(`NMLS# ${opts.nmlsNumber}`, { align: "center" });
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor(gray).text(opts.date, { align: "right" });
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor(gray).text(bureauAddress);
    doc.moveDown(1);
    // Title
    doc.fontSize(14).fillColor(navy).text("NOTICE OF CREDIT REPORT DISPUTE", { align: "center", underline: true });
    doc.moveDown(1);
    // Body
    doc.fontSize(11).fillColor("#111827");
    doc.text(`Re: Disputed Tradeline — ${opts.creditor}`);
    if (opts.accountNumber) doc.text(`Account Number: ${opts.accountNumber}`);
    if (opts.balance) doc.text(`Reported Balance: ${opts.balance}`);
    doc.moveDown(0.5);
    doc.text(`Borrower: ${opts.borrowerName}`);
    doc.moveDown(1);
    doc.text("To Whom It May Concern:");
    doc.moveDown(0.5);
    doc.text(openingParagraph);
    doc.moveDown(0.5);
    doc.fontSize(11).fillColor(navy).text(opts.reason, { indent: 20 });
    doc.moveDown(1);
    doc.fontSize(11).fillColor("#111827").text(closingStatement);
    doc.moveDown(1);
    doc.text("Sincerely,");
    doc.moveDown(2);
    doc.text(opts.borrowerName);
    doc.moveDown(2);
    doc.fontSize(9).fillColor(gray).text("This dispute letter was generated by " + opts.lenderName + " on behalf of the borrower. This document is confidential.", { align: "center" });
    doc.end();
  });
}

// ─── PDF generation helper ────────────────────────────────────────────────────
function scoreLabel(score: number | null): string {
  if (!score) return "N/A";
  if (score >= 800) return "Exceptional";
  if (score >= 740) return "Very Good";
  if (score >= 670) return "Good";
  if (score >= 580) return "Fair";
  return "Poor";
}

interface PdfBranding {
  lenderName?: string | null;
  nmlsNumber?: string | null;
  disclaimerText?: string | null;
}

async function buildCreditReportPdf(report: any, tenantId: number, branding: PdfBranding = {}): Promise<Buffer> {
  const navy = "#1e3a5f";
  const teal = "#0d9488";
  const gray = "#6b7280";
  const dark = "#111827";
  const lenderName = branding.lenderName || "LendAutomate";
  const nmlsLine = branding.nmlsNumber ? `NMLS# ${branding.nmlsNumber}` : "Private Lending Platform";
  const defaultDisclaimer = "This report is confidential and intended solely for the use of the named lender in connection with a credit decision. Unauthorized use, disclosure, or reproduction is prohibited. This report was obtained in compliance with the Fair Credit Reporting Act (FCRA) and applicable state laws.";
  const disclaimerText = branding.disclaimerText || defaultDisclaimer;

  return new Promise<Buffer>((resolve, reject) => {
    const pdfDoc = new PDFDocument({ margin: 50, size: "LETTER" });
    const chunks: Buffer[] = [];
    pdfDoc.on("data", (chunk: Buffer) => chunks.push(chunk));
    pdfDoc.on("end", () => resolve(Buffer.concat(chunks)));
    pdfDoc.on("error", reject);

    const pageW = pdfDoc.page.width;

    // ── Header bar ──
    pdfDoc.rect(0, 0, pageW, 80).fill(navy);
    pdfDoc.fillColor("#ffffff").fontSize(20).font("Helvetica-Bold")
      .text(lenderName, 50, 20);
    pdfDoc.fillColor("#93c5fd").fontSize(9).font("Helvetica")
      .text(nmlsLine, 50, 46);
    pdfDoc.fillColor("#ffffff").fontSize(11).font("Helvetica-Bold")
      .text("CREDIT BUREAU REPORT", pageW - 240, 30, { width: 190, align: "right" });

    pdfDoc.moveDown(4);

    // ── Borrower info ──
    pdfDoc.fillColor(navy).fontSize(13).font("Helvetica-Bold").text("Borrower Information");
    pdfDoc.moveTo(50, pdfDoc.y + 4).lineTo(pageW - 50, pdfDoc.y + 4).stroke(teal);
    pdfDoc.moveDown(0.5);

    const info = [
      ["Name", report.borrowerName],
      ["SSN (masked)", report.borrowerSsn ?? "Not provided"],
      ["Date of Birth", report.borrowerDob ?? "Not provided"],
      ["Address", report.borrowerAddress ?? "Not provided"],
      ["Pull Date", new Date(report.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })],
      ["Provider", report.bureauProvider],
      ["Pull Type", report.pullType.toUpperCase()],
      ["Bureaus", (report.bureaus as string[]).join(", ")],
    ];

    pdfDoc.fontSize(9).font("Helvetica").fillColor(dark);
    for (const [label, value] of info) {
      pdfDoc.font("Helvetica-Bold").fillColor(gray).text(`${label}:`, 50, pdfDoc.y, { continued: true, width: 130 });
      pdfDoc.font("Helvetica").fillColor(dark).text(`  ${value}`, { lineGap: 2 });
    }

    pdfDoc.moveDown(1);

    // ── Credit scores ──
    pdfDoc.fillColor(navy).fontSize(13).font("Helvetica-Bold").text("Credit Scores");
    pdfDoc.moveTo(50, pdfDoc.y + 4).lineTo(pageW - 50, pdfDoc.y + 4).stroke(teal);
    pdfDoc.moveDown(0.5);

    const scores = [
      ["Experian", report.experianScore],
      ["Equifax", report.equifaxScore],
      ["TransUnion", report.transunionScore],
      ["Recommended (Composite)", report.recommendedScore],
    ];

    pdfDoc.fontSize(9).font("Helvetica").fillColor(dark);
    for (const [bureau, score] of scores) {
      const label = scoreLabel(score as number | null);
      pdfDoc.font("Helvetica-Bold").fillColor(gray).text(`${bureau}:`, 50, pdfDoc.y, { continued: true, width: 200 });
      pdfDoc.font("Helvetica").fillColor(dark).text(`  ${score ?? "—"}  (${label})`, { lineGap: 2 });
    }

    pdfDoc.moveDown(1);

    // ── Summary statistics ──
    if (report.totalAccounts != null) {
      pdfDoc.fillColor(navy).fontSize(13).font("Helvetica-Bold").text("Summary Statistics");
      pdfDoc.moveTo(50, pdfDoc.y + 4).lineTo(pageW - 50, pdfDoc.y + 4).stroke(teal);
      pdfDoc.moveDown(0.5);

      const fmt = (v: number | null, cents = false) =>
        v == null ? "—" : cents ? `$${(v / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}` : String(v);

      const stats = [
        ["Total Accounts", fmt(report.totalAccounts)],
        ["Open Accounts", fmt(report.openAccounts)],
        ["Derogatory Accounts", fmt(report.derogAccounts)],
        ["Public Records", fmt(report.publicRecords)],
        ["Inquiries (last 2 yrs)", fmt(report.inquiries)],
        ["Total Debt", fmt(report.totalDebt, true)],
        ["Monthly Obligations", fmt(report.monthlyObligations, true)],
      ];

      pdfDoc.fontSize(9).font("Helvetica").fillColor(dark);
      for (const [label, value] of stats) {
        pdfDoc.font("Helvetica-Bold").fillColor(gray).text(`${label}:`, 50, pdfDoc.y, { continued: true, width: 200 });
        pdfDoc.font("Helvetica").fillColor(dark).text(`  ${value}`, { lineGap: 2 });
      }
    }

    pdfDoc.moveDown(1);

    // ── Tradelines ──
    const tradelines: any[] = (report.reportJson as any)?.tradelines ?? [];
    if (tradelines.length > 0) {
      pdfDoc.fillColor(navy).fontSize(13).font("Helvetica-Bold").text("Tradelines");
      pdfDoc.moveTo(50, pdfDoc.y + 4).lineTo(pageW - 50, pdfDoc.y + 4).stroke(teal);
      pdfDoc.moveDown(0.5);

      // Table header
      const cols = [50, 200, 280, 340, 400, 460];
      const headers = ["Creditor", "Type", "Balance", "Limit", "Status", "Opened"];
      pdfDoc.fontSize(8).font("Helvetica-Bold").fillColor(navy);
      headers.forEach((h, i) => pdfDoc.text(h, cols[i], pdfDoc.y, { width: cols[i + 1] ? cols[i + 1] - cols[i] : 100, continued: i < headers.length - 1 }));
      pdfDoc.moveDown(0.3);
      pdfDoc.moveTo(50, pdfDoc.y).lineTo(pageW - 50, pdfDoc.y).stroke("#e5e7eb");
      pdfDoc.moveDown(0.3);

      pdfDoc.fontSize(8).font("Helvetica").fillColor(dark);
      for (const tl of tradelines.slice(0, 30)) {
        const row = [
          String(tl.creditor ?? "").slice(0, 22),
          String(tl.type ?? ""),
          tl.balance != null ? `$${Number(tl.balance).toLocaleString()}` : "—",
          tl.limit != null && tl.limit > 0 ? `$${Number(tl.limit).toLocaleString()}` : "—",
          String(tl.status ?? ""),
          String(tl.opened ?? ""),
        ];
        const y = pdfDoc.y;
        row.forEach((v, i) => pdfDoc.text(v, cols[i], y, { width: cols[i + 1] ? cols[i + 1] - cols[i] : 100, continued: i < row.length - 1 }));
        pdfDoc.moveDown(0.3);
      }
    }

    // ── Inquiries ──
    const inquiries: any[] = (report.reportJson as any)?.inquiries ?? [];
    if (inquiries.length > 0) {
      pdfDoc.moveDown(0.5);
      pdfDoc.fillColor(navy).fontSize(13).font("Helvetica-Bold").text("Recent Inquiries");
      pdfDoc.moveTo(50, pdfDoc.y + 4).lineTo(pageW - 50, pdfDoc.y + 4).stroke(teal);
      pdfDoc.moveDown(0.5);

      pdfDoc.fontSize(8).font("Helvetica").fillColor(dark);
      for (const inq of inquiries.slice(0, 20)) {
        pdfDoc.text(`• ${inq.creditor ?? "Unknown"} — ${inq.date ?? ""}  (${inq.type ?? "Hard"})`, { lineGap: 2 });
      }
    }

    // ── Disclaimer + Footer ──
    const footerY = pdfDoc.page.height - 80;
    pdfDoc.moveTo(50, footerY).lineTo(pageW - 50, footerY).stroke("#e5e7eb");
    pdfDoc.fontSize(7).fillColor(gray)
      .text(disclaimerText, 50, footerY + 6, { align: "justify", width: pageW - 100, lineGap: 1 });
    pdfDoc.fontSize(7).fillColor(gray)
      .text(
        `Generated by ${lenderName}${branding.nmlsNumber ? ` (NMLS# ${branding.nmlsNumber})` : ""} on ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })} • Report ID ${report.id}`,
        50,
        footerY + 52,
        { align: "center", width: pageW - 100 }
      );
     pdfDoc.end();
  });
}
// ─── Router ───────────────────────────────────────────────────────────────────
export const creditBureauRouter = router({
  /**
   * Pull a credit report for a deal's borrower.
   * Supports simulation, Soft Pull Solutions, and Experian Connect.
   * Rate-limited to 1 pull per deal per 24 hours.
   */
  pullReport: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      borrowerName: z.string().min(2),
      borrowerSsn: z.string().optional(), // last-4 only stored
      borrowerDob: z.string().optional(),
      borrowerAddress: z.string().optional(),
      bureauProvider: z.enum(["soft_pull_solutions", "experian", "simulation"]).default("simulation"),
      pullType: z.enum(["soft", "hard"]).default("soft"),
      bureaus: z.array(z.enum(["experian", "equifax", "transunion"])).min(1),
      // Hard-pull consent gate: must be true when pullType === 'hard'
      hardPullConsentConfirmed: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      // Enforce hard-pull consent gate
      if (input.pullType === "hard" && !input.hardPullConsentConfirmed)
        throw new TRPCError({ code: "BAD_REQUEST", message: "Hard pull requires borrower consent confirmation." });

      // Verify deal belongs to tenant
      const [deal] = await db.select({ id: deals.id }).from(deals)
        .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)));
      if (!deal) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });

      // Per-tenant rate limits: burst (5/min) and hourly (20/hour)
      const rateCheck = isTenantRateLimited(tenantId);
      if (rateCheck.limited) {
        const msg =
          rateCheck.window === "burst"
            ? `Rate limit exceeded: maximum ${BURST_LIMIT} credit pulls per minute. Please wait before retrying.`
            : `Rate limit exceeded: maximum ${HOURLY_LIMIT} credit pulls per hour. Please try again later.`;
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: msg });
      }

      // SSN validation — validate format before hitting the bureau (never logs raw SSN)
      const cleanSsn = validateAndMaskSsn(input.borrowerSsn);

      // Rate limiting: max 1 pull per deal per 24 hours
      const [recentPull] = await db.select({ id: creditReports.id })
        .from(creditReports)
        .where(and(eq(creditReports.dealId, input.dealId), eq(creditReports.tenantId, tenantId), gte(creditReports.createdAt, new Date(Date.now() - RATE_LIMIT_MS))))
        .limit(1);
      if (recentPull) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "A credit pull was already performed in the last 24 hours." });

      // Create pending record
      const isHardConsented = input.pullType === "hard" && input.hardPullConsentConfirmed;
      const ip = (ctx.req?.headers?.["x-forwarded-for"] as string)?.split(",")[0]?.trim() ?? null;
      const [inserted] = await db.insert(creditReports).values({
        tenantId, dealId: input.dealId, borrowerName: input.borrowerName,
        borrowerSsn: input.borrowerSsn ? `***-**-${input.borrowerSsn.slice(-4)}` : null,
        borrowerDob: input.borrowerDob ?? null, borrowerAddress: input.borrowerAddress ?? null,
        bureauProvider: input.bureauProvider, pullType: input.pullType, bureaus: input.bureaus,
        status: "pending", requestedBy: ctx.user.id ? Number(ctx.user.id) : null,
        hardPullConsentAt: isHardConsented ? new Date() : null,
        hardPullConsentIp: isHardConsented ? ip : null,
      });

      const reportId = (inserted as any).insertId as number;
      // Audit log: record who initiated the pull (non-blocking — never fail the pull on audit error)
      createAuditLog({
        tenantId: tenantId ?? null,
        userId: ctx.user.id ? Number(ctx.user.id) : null,
        userEmail: ctx.user.email ?? null,
        entityType: "credit_report",
        entityId: String(reportId),
        action: "credit_pull_initiated",
        before: null,
        after: {
          dealId: input.dealId,
          provider: input.bureauProvider,
          pullType: input.pullType,
          bureaus: input.bureaus,
          borrowerName: input.borrowerName,
        },
        ipAddress: ip,
        metadata: null,
      }).catch(() => {});
      // On success: update to completed; on failure: set errorMessage and update to error
      try {
        let result;

        if (input.bureauProvider === "simulation") {
          await new Promise((r) => setTimeout(r, 1000));
          result = simulateCreditReport(input.borrowerName, input.bureaus);
        } else if (input.bureauProvider === "soft_pull_solutions") {
          const apiKey = await getIntegrationValue(tenantId, "soft_pull_solutions", "api_key");
          if (!apiKey) throw new Error("Soft Pull Solutions API key not configured.");
          result = await callSoftPullSolutions(apiKey, { name: input.borrowerName, ssn: cleanSsn ?? undefined, dob: input.borrowerDob, address: input.borrowerAddress }, input.bureaus);
          } else if (input.bureauProvider === "experian") {
          const [cId, cSec, subCode, env] = await Promise.all([
            getIntegrationValue(tenantId, "experian", "client_id"),
            getIntegrationValue(tenantId, "experian", "client_secret"),
            getIntegrationValue(tenantId, "experian", "subscriber_code"),
            getIntegrationValue(tenantId, "experian", "environment"),
          ]);
          if (!cId || !cSec || !subCode) throw new Error("Experian credentials not configured.");
          result = await callExperian(
            { clientId: cId, clientSecret: cSec, subscriberCode: subCode, environment: env ?? "sandbox" },
            { name: input.borrowerName, ssn: cleanSsn ?? undefined, dob: input.borrowerDob, address: input.borrowerAddress },
            input.bureaus
          );
        } else {
          throw new Error(`Provider "${input.bureauProvider}" not integrated.`);
        }

        // Update record with results
        await db.update(creditReports)
          .set({
            status: "completed",
            experianScore: result.experianScore,
            equifaxScore: result.equifaxScore,
            transunionScore: result.transunionScore,
            recommendedScore: result.recommendedScore,
            totalAccounts: result.totalAccounts,
            openAccounts: result.openAccounts,
            derogAccounts: result.derogAccounts,
            publicRecords: result.publicRecords,
            inquiries: result.inquiries,
            totalDebt: result.totalDebt,
            monthlyObligations: result.monthlyObligations,
            reportJson: result.reportJson,
          })
          .where(eq(creditReports.id, reportId));

        const [updated] = await db.select().from(creditReports).where(eq(creditReports.id, reportId));
        return updated;
      } catch (err: any) {
        await db.update(creditReports)
          .set({ status: "error", errorMessage: err?.message ?? "Unknown error" })
          .where(eq(creditReports.id, reportId));

        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: err?.message ?? "Credit pull failed" });
      }
    }),

  /**
   * Generate a branded PDF for a completed credit report and return an S3 download URL.
   */
  generatePdf: protectedProcedure
    .input(z.object({ reportId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const [report] = await db.select().from(creditReports)
        .where(and(eq(creditReports.id, input.reportId), eq(creditReports.tenantId, tenantId)));

      if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Credit report not found" });
      if (report.status !== "completed") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Only completed reports can be exported as PDF" });
      }

      // Fetch tenant branding settings
      const [settings] = await db.select({
        pdfLenderName: tenantSettings.pdfLenderName,
        pdfNmlsNumber: tenantSettings.pdfNmlsNumber,
        pdfDisclaimerText: tenantSettings.pdfDisclaimerText,
      }).from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId));

      const branding: PdfBranding = {
        lenderName: settings?.pdfLenderName,
        nmlsNumber: settings?.pdfNmlsNumber,
        disclaimerText: settings?.pdfDisclaimerText,
      };

      const pdfBuffer = await buildCreditReportPdf(report, tenantId, branding);

      const safeName = report.borrowerName.replace(/[^a-z0-9_\-]/gi, "_").slice(0, 60);
      const fileKey = `credit-reports/${tenantId}/${safeName}-${report.id}-${Date.now()}.pdf`;
      const { url } = await storagePut(fileKey, pdfBuffer, "application/pdf");

      return { url };
    }),

  /**
   * List all credit reports for a deal.
   */
  listReports: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const rows = await db.select().from(creditReports)
        .where(and(eq(creditReports.dealId, input.dealId), eq(creditReports.tenantId, tenantId)))
        .orderBy(desc(creditReports.createdAt));

      return rows;
    }),

  /**
   * Get a single credit report with full detail.
   */
  getReport: protectedProcedure
    .input(z.object({ reportId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const [report] = await db.select().from(creditReports)
        .where(and(eq(creditReports.id, input.reportId), eq(creditReports.tenantId, tenantId)));

      if (!report) throw new TRPCError({ code: "NOT_FOUND" });
      return report;
    }),

  /**
   * Delete a credit report record (admin-only).
   */
  deleteReport: protectedProcedure
    .input(z.object({ reportId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      if (ctx.user.role !== "admin" && ctx.user.role !== "super_admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Only administrators can delete credit reports." });
      }

      const [report] = await db
        .select({ id: creditReports.id })
        .from(creditReports)
        .where(and(eq(creditReports.id, input.reportId), eq(creditReports.tenantId, tenantId)));

      if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Credit report not found." });

      await db.delete(creditReports).where(eq(creditReports.id, input.reportId));

      return { success: true };
    }),

  /**
   * Bulk pull credit reports for all active deals in a pipeline stage.
   * Queues individual pulls (simulation mode) for each deal in the stage.
   * Returns a summary of queued/skipped/failed deals.
   */
  bulkPullCredit: protectedProcedure
    .input(z.object({
      stage: z.enum(["application","processing","underwriting","approved","conditional_approval","clear_to_close","closing","funded"]),
      bureaus: z.array(z.enum(["experian","equifax","transunion"])).min(1).default(["experian","equifax","transunion"]),
      pullType: z.enum(["soft","hard"]).default("soft"),
      bureauProvider: z.enum(["soft_pull_solutions","experian","simulation"]).default("simulation"),
      hardPullConsentConfirmed: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      if (input.pullType === "hard" && !input.hardPullConsentConfirmed) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Written borrower consent must be confirmed before a hard pull." });
      }
      // Fetch all active deals in the selected stage
      const stageDeals = await db.select({
        id: deals.id,
        borrowerFirstName: deals.borrowerFirstName,
        borrowerLastName: deals.borrowerLastName,
      }).from(deals).where(and(eq(deals.tenantId, tenantId), eq(deals.stage, input.stage as any)));

      if (!stageDeals.length) return { queued: 0, skipped: 0, failed: 0, results: [] };

      // Check rate limits: skip deals that had a pull in the last 24h
      const now = Date.now();
      const cutoff = new Date(now - RATE_LIMIT_MS);
      const recentPulls = await db.select({ dealId: creditReports.dealId })
        .from(creditReports)
        .where(and(eq(creditReports.tenantId, tenantId), gte(creditReports.createdAt, cutoff)));
      const recentDealIds = new Set(recentPulls.map(r => r.dealId));

      const results: Array<{ dealId: number; borrowerName: string; status: "queued"|"skipped"|"failed"; reason?: string }> = [];
      let queued = 0, skipped = 0, failed = 0;

      for (const deal of stageDeals) {
        const borrowerName = `${deal.borrowerFirstName} ${deal.borrowerLastName}`.trim();
        if (recentDealIds.has(deal.id)) {
          results.push({ dealId: deal.id, borrowerName, status: "skipped", reason: "Rate limited (24h)" });
          skipped++;
          continue;
        }
        try {
          // Insert a pending record
          const [inserted] = await db.insert(creditReports).values({
            tenantId,
            dealId: deal.id,
            borrowerName,
            bureauProvider: input.bureauProvider,
            pullType: input.pullType,
            bureaus: input.bureaus,
            status: "pending",
            requestedBy: ctx.user.id,
            requestedByName: ctx.user.name ?? "Unknown",
            hardPullConsentAt: input.pullType === "hard" ? new Date() : null,
            hardPullConsentIp: input.pullType === "hard" ? (ctx as any).req?.ip ?? null : null,
          });
          // Run simulation synchronously (fast); live providers would be queued
          if (input.bureauProvider === "simulation") {
            const result = simulateCreditReport(borrowerName, input.bureaus);
            const reportId = (inserted as any).insertId;
            await db.update(creditReports).set({ status: "completed", ...result }).where(eq(creditReports.id, reportId));
          }
          results.push({ dealId: deal.id, borrowerName, status: "queued" });
          queued++;
        } catch (err: any) {
          results.push({ dealId: deal.id, borrowerName, status: "failed", reason: err?.message });
          failed++;
        }
      }

      return { queued, skipped, failed, results };
    }),

  /**
   * Flag a tradeline for dispute, create a deal note, and generate a dispute letter PDF.
   */
  flagTradeline: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive(),
      creditReportId: z.number().int().positive(),
      tradelineCreditor: z.string().min(1),
      tradelineAccountNumber: z.string().optional(),
      tradelineBalance: z.string().optional(),
      disputeReason: z.string().min(10),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      // Verify the credit report belongs to this tenant/deal
      const [report] = await db.select().from(creditReports)
        .where(and(eq(creditReports.id, input.creditReportId), eq(creditReports.tenantId, tenantId), eq(creditReports.dealId, input.dealId)));
      if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Credit report not found" });

      // Insert tradeline dispute record
      const [ins] = await db.insert(tradelineDisputes).values({
        tenantId,
        dealId: input.dealId,
        creditReportId: input.creditReportId,
        tradelineCreditor: input.tradelineCreditor,
        tradelineAccountNumber: input.tradelineAccountNumber,
        tradelineBalance: input.tradelineBalance,
        disputeReason: input.disputeReason,
        flaggedBy: ctx.user.id,
        flaggedByName: ctx.user.name ?? "Unknown",
        status: "open",
      });
      const disputeId = (ins as any).insertId;

      // Add a deal note recording the dispute
      await db.insert(dealNotes).values({
        dealId: input.dealId,
        tenantId,
        userId: ctx.user.id,
        userEmail: ctx.user.email ?? undefined,
        userName: ctx.user.name ?? "Unknown",
        content: `Tradeline dispute filed for "${input.tradelineCreditor}"${input.tradelineAccountNumber ? ` (acct: ${input.tradelineAccountNumber})` : ""}. Reason: ${input.disputeReason}`,
      });

       // Generate dispute letter PDF using tenant-customized template
      const [settings] = await db.select({
        pdfLenderName: tenantSettings.pdfLenderName,
        pdfNmlsNumber: tenantSettings.pdfNmlsNumber,
        disputeLetterBureauAddress: (tenantSettings as any).disputeLetterBureauAddress,
        disputeLetterOpening: (tenantSettings as any).disputeLetterOpening,
        disputeLetterClosing: (tenantSettings as any).disputeLetterClosing,
      }).from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId));
      const pdfBuffer = await buildDisputeLetterPdf({
        lenderName: settings?.pdfLenderName ?? "LendAutomate",
        nmlsNumber: settings?.pdfNmlsNumber ?? "",
        bureauAddress: (settings as any)?.disputeLetterBureauAddress ?? null,
        openingParagraph: (settings as any)?.disputeLetterOpening ?? null,
        closingStatement: (settings as any)?.disputeLetterClosing ?? null,
        borrowerName: report.borrowerName,
        creditor: input.tradelineCreditor,
        accountNumber: input.tradelineAccountNumber,
        balance: input.tradelineBalance,
        reason: input.disputeReason,
        date: new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
      });

      const safeName = report.borrowerName.replace(/[^a-z0-9_\-]/gi, "_").slice(0, 40);
      const fileKey = `tradeline-disputes/${tenantId}/${safeName}-${disputeId}-${Date.now()}.pdf`;
      const { url } = await storagePut(fileKey, pdfBuffer, "application/pdf");

      // Save letter URL to the dispute record
      await db.update(tradelineDisputes).set({ disputeLetterUrl: url }).where(eq(tradelineDisputes.id, disputeId));

      return { disputeId, disputeLetterUrl: url };
    }),

  /**
   * List all tradeline disputes for a deal.
   */
  listTradelineDisputes: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      return db.select().from(tradelineDisputes)
        .where(and(eq(tradelineDisputes.dealId, input.dealId), eq(tradelineDisputes.tenantId, tenantId)))
        .orderBy(desc(tradelineDisputes.createdAt));
    }),
});
