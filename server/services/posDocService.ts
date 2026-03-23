/**
 * posDocService — pure business logic for POS document auto-generation.
 *
 * No DB or S3 calls here — all side-effects live in the tRPC router / cron.
 */

// ─── Stage ordering ────────────────────────────────────────────────────────────
export const POS_STAGE_ORDER = [
  "notice_of_default",
  "demand_letter",
  "legal_filing",
  "court_proceedings",
  "sale_scheduled",
] as const;

export type PosStage =
  | "notice_of_default"
  | "demand_letter"
  | "legal_filing"
  | "court_proceedings"
  | "sale_scheduled"
  | "sold"
  | "redeemed"
  | "dismissed";

export type PosDocType =
  | "demand_letter"
  | "court_filing"
  | "sale_notice"
  | "redemption_notice"
  | "other";

// ─── Stage → document type mapping ────────────────────────────────────────────
const STAGE_DOC_MAP: Record<string, PosDocType[]> = {
  notice_of_default: ["demand_letter"],
  demand_letter:     ["demand_letter"],
  legal_filing:      ["court_filing"],
  court_proceedings: ["court_filing"],
  sale_scheduled:    ["sale_notice"],
  sold:              ["sale_notice"],
  redeemed:          ["redemption_notice"],
  dismissed:         [],
};

/**
 * Returns the doc types that should be auto-generated when a POS case enters
 * the given stage.
 */
export function getDocTypesForStage(stage: string): PosDocType[] {
  return STAGE_DOC_MAP[stage] ?? [];
}

/**
 * Returns true if the stage should trigger automatic document generation.
 */
export function isAutoGenStage(stage: string): boolean {
  return stage in STAGE_DOC_MAP && (STAGE_DOC_MAP[stage]?.length ?? 0) > 0;
}

// ─── Stage transitions ─────────────────────────────────────────────────────────
/**
 * Returns the next stage in the linear POS progression, or null for terminal stages.
 */
export function getNextPosStage(current: string): string | null {
  const idx = POS_STAGE_ORDER.indexOf(current as any);
  if (idx === -1 || idx === POS_STAGE_ORDER.length - 1) return null;
  return POS_STAGE_ORDER[idx + 1];
}

// ─── S3 file key builder ───────────────────────────────────────────────────────
/**
 * Builds a deterministic (but timestamped) S3 key for a POS document PDF.
 */
export function buildPosFileKey(
  tenantId: number,
  caseId: number,
  docType: string,
): string {
  return `pos-docs/${tenantId}/case-${caseId}/${docType}-${Date.now()}.pdf`;
}

// ─── Merge context builder ─────────────────────────────────────────────────────
type PosCase = {
  id: number;
  loanId: number;
  caseType: string;
  stage: string;
  jurisdiction: string;
  province?: string | null;
  state?: string | null;
  noticeOfDefaultDate?: string | null;
  redemptionPeriodDays?: number | null;
  redemptionDeadline?: string | null;
  saleDate?: string | null;
  totalOutstanding?: string | null;
  legalCosts?: string | null;
  assignedLawyerName?: string | null;
  assignedLawyerEmail?: string | null;
  assignedLawyerPhone?: string | null;
  lawFirm?: string | null;
  notes?: string | null;
};

type LoanRow = {
  loanNumber?: string | null;
  borrowerFirstName?: string | null;
  borrowerLastName?: string | null;
  borrowerEmail?: string | null;
  borrowerPhone?: string | null;
  borrowerEntityName?: string | null;
  loanAmount?: string | null;
  interestRate?: string | null;
  propertyAddress?: string | null;
  propertyCity?: string | null;
  propertyState?: string | null;
  propertyZip?: string | null;
  maturityDate?: string | null;
  fundedDate?: string | null;
};

function fmt(n: string | number | null | undefined, decimals = 2): string {
  if (n == null || n === "") return "";
  return `$${parseFloat(String(n)).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

function fmtDate(d: string | Date | null | undefined): string {
  if (!d) return "";
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/**
 * Builds the template merge context for a POS document, combining fields from
 * the pos_cases row, the associated loan row, and the tenant name.
 */
export function buildPosMergeContext(
  posCase: PosCase,
  loan: LoanRow,
  tenantName: string,
): Record<string, string> {
  const propertyFullAddress = [
    loan.propertyAddress,
    loan.propertyCity,
    loan.propertyState,
    loan.propertyZip,
  ]
    .filter(Boolean)
    .join(", ");

  return {
    // Loan fields
    loanNumber: loan.loanNumber ?? "",
    borrowerFirstName: loan.borrowerFirstName ?? "",
    borrowerLastName: loan.borrowerLastName ?? "",
    borrowerFullName: [loan.borrowerFirstName, loan.borrowerLastName]
      .filter(Boolean)
      .join(" "),
    borrowerEmail: loan.borrowerEmail ?? "",
    borrowerPhone: loan.borrowerPhone ?? "",
    borrowerEntityName: loan.borrowerEntityName ?? "",
    loanAmount: fmt(loan.loanAmount),
    interestRate: loan.interestRate ? `${parseFloat(String(loan.interestRate)).toFixed(2)}%` : "",
    propertyAddress: loan.propertyAddress ?? "",
    propertyCity: loan.propertyCity ?? "",
    propertyState: loan.propertyState ?? "",
    propertyZip: loan.propertyZip ?? "",
    propertyFullAddress,
    maturityDate: fmtDate(loan.maturityDate),
    fundedDate: fmtDate(loan.fundedDate),
    // POS case fields
    caseId: String(posCase.id),
    caseType: posCase.caseType.replace(/_/g, " "),
    stage: posCase.stage.replace(/_/g, " "),
    jurisdiction: posCase.jurisdiction,
    province: posCase.province ?? "",
    state: posCase.state ?? "",
    noticeOfDefaultDate: fmtDate(posCase.noticeOfDefaultDate),
    redemptionPeriodDays: posCase.redemptionPeriodDays
      ? String(posCase.redemptionPeriodDays)
      : "",
    redemptionDeadline: fmtDate(posCase.redemptionDeadline),
    saleDate: fmtDate(posCase.saleDate),
    totalOutstanding: fmt(posCase.totalOutstanding),
    legalCosts: fmt(posCase.legalCosts),
    assignedLawyerName: posCase.assignedLawyerName ?? "",
    assignedLawyerEmail: posCase.assignedLawyerEmail ?? "",
    assignedLawyerPhone: posCase.assignedLawyerPhone ?? "",
    lawFirm: posCase.lawFirm ?? "",
    // Tenant
    lenderName: tenantName,
    today: fmtDate(new Date()),
    todayShort: new Date().toLocaleDateString("en-US", {
      month: "2-digit",
      day: "2-digit",
      year: "numeric",
    }),
  };
}
