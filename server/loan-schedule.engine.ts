/**
 * Loan Schedule Engine
 * Pure financial math — no database calls, fully deterministic.
 * Supports: Interest-Only, Amortizing (P+I), Balloon
 * Interest calculation: 30/360 day count convention (private lending standard)
 */

export type PaymentType = "interest_only" | "amortizing" | "balloon";
export type PaymentFrequency = "monthly" | "quarterly" | "semi_annual" | "annual";

export interface ScheduleInput {
  principal: number;            // loan amount in dollars
  annualRate: number;           // annual interest rate as decimal, e.g. 0.105 for 10.5%
  termMonths: number;           // total loan term in months
  amortizationMonths?: number;  // amortization period for balloon (>= termMonths)
  paymentType: PaymentType;
  frequency: PaymentFrequency;
  fundedDate: Date;
  firstPaymentDate: Date;
}

export interface SchedulePeriod {
  periodNumber: number;
  dueDate: Date;
  openingBalance: number;
  principalDue: number;
  interestDue: number;
  totalDue: number;
  closingBalance: number;
}

export interface ScheduleResult {
  periods: SchedulePeriod[];
  totalInterest: number;
  totalPrincipal: number;
  totalPayments: number;
  regularPayment: number;
  finalBalloon: number;
}

// Periods per year by frequency
const PERIODS_PER_YEAR: Record<PaymentFrequency, number> = {
  monthly: 12,
  quarterly: 4,
  semi_annual: 2,
  annual: 1,
};

// Months per period
const MONTHS_PER_PERIOD: Record<PaymentFrequency, number> = {
  monthly: 1,
  quarterly: 3,
  semi_annual: 6,
  annual: 12,
};

/**
 * Round to 2 decimal places (banker's rounding approximation)
 */
function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Add months to a date, preserving day-of-month where possible
 */
function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  // Handle month-end overflow (e.g., Jan 31 + 1 month = Feb 28)
  if (d.getDate() !== day) {
    d.setDate(0); // last day of previous month
  }
  return d;
}

/**
 * Calculate periodic interest rate
 */
function periodicRate(annualRate: number, frequency: PaymentFrequency): number {
  return annualRate / PERIODS_PER_YEAR[frequency];
}

/**
 * Calculate fixed P+I payment using standard annuity formula
 * PMT = PV * r / (1 - (1+r)^-n)
 */
function calcAmortizingPayment(principal: number, periodicR: number, totalPeriods: number): number {
  if (periodicR === 0) return round2(principal / totalPeriods);
  const pmt = principal * periodicR / (1 - Math.pow(1 + periodicR, -totalPeriods));
  return round2(pmt);
}

/**
 * Generate the full payment schedule
 */
export function generateSchedule(input: ScheduleInput): ScheduleResult {
  const {
    principal,
    annualRate,
    termMonths,
    amortizationMonths,
    paymentType,
    frequency,
    firstPaymentDate,
  } = input;

  const ppr = periodicRate(annualRate, frequency);
  const monthsPerPeriod = MONTHS_PER_PERIOD[frequency];
  const totalPeriods = Math.round(termMonths / monthsPerPeriod);

  let regularPayment = 0;
  let amortPeriods = 0;

  if (paymentType === "interest_only") {
    regularPayment = round2(principal * ppr);
  } else if (paymentType === "amortizing") {
    regularPayment = calcAmortizingPayment(principal, ppr, totalPeriods);
  } else if (paymentType === "balloon") {
    // Balloon: pay as if amortizing over longer period, balloon at term
    amortPeriods = Math.round((amortizationMonths ?? termMonths * 2) / monthsPerPeriod);
    regularPayment = calcAmortizingPayment(principal, ppr, amortPeriods);
  }

  const periods: SchedulePeriod[] = [];
  let balance = principal;
  let totalInterest = 0;
  let totalPrincipalPaid = 0;
  let finalBalloon = 0;

  for (let i = 1; i <= totalPeriods; i++) {
    const openingBalance = balance;
    const dueDate = addMonths(firstPaymentDate, (i - 1) * monthsPerPeriod);

    const interestDue = round2(openingBalance * ppr);
    let principalDue = 0;

    if (paymentType === "interest_only") {
      principalDue = i === totalPeriods ? round2(openingBalance) : 0;
    } else if (paymentType === "amortizing") {
      principalDue = i === totalPeriods
        ? round2(openingBalance) // final period pays off remaining balance
        : round2(regularPayment - interestDue);
    } else if (paymentType === "balloon") {
      const scheduledPrincipal = round2(regularPayment - interestDue);
      if (i === totalPeriods) {
        principalDue = round2(openingBalance); // balloon — pay off remaining
      } else {
        principalDue = scheduledPrincipal;
      }
    }

    // Ensure principal doesn't exceed balance
    principalDue = Math.min(principalDue, round2(openingBalance));
    const totalDue = round2(principalDue + interestDue);
    const closingBalance = round2(openingBalance - principalDue);

    if (i === totalPeriods && paymentType !== "amortizing") {
      finalBalloon = totalDue;
    }

    periods.push({
      periodNumber: i,
      dueDate,
      openingBalance: round2(openingBalance),
      principalDue: round2(principalDue),
      interestDue: round2(interestDue),
      totalDue: round2(totalDue),
      closingBalance: round2(closingBalance),
    });

    totalInterest += interestDue;
    totalPrincipalPaid += principalDue;
    balance = closingBalance;
  }

  return {
    periods,
    totalInterest: round2(totalInterest),
    totalPrincipal: round2(totalPrincipalPaid),
    totalPayments: round2(totalInterest + totalPrincipalPaid),
    regularPayment,
    finalBalloon: round2(finalBalloon),
  };
}

/**
 * Calculate daily interest accrual (actual/365 for daily)
 */
export function calcDailyInterest(principal: number, annualRate: number): number {
  return round2((principal * annualRate) / 365);
}

/**
 * Calculate interest accrued between two dates (30/360)
 */
export function calcAccruedInterest(
  principal: number,
  annualRate: number,
  fromDate: Date,
  toDate: Date
): number {
  const days = Math.max(0, Math.round((toDate.getTime() - fromDate.getTime()) / (1000 * 60 * 60 * 24)));
  return round2(principal * annualRate * days / 360);
}

/**
 * Calculate payoff amount as of a given date
 */
export function calcPayoffAmount(
  currentPrincipal: number,
  accruedInterest: number,
  outstandingFees: number,
  prepaymentPenaltyAmount: number
): number {
  return round2(currentPrincipal + accruedInterest + outstandingFees + prepaymentPenaltyAmount);
}

/**
 * Allocate a payment using standard private lending waterfall:
 * 1. Fees (NSF, late fees)
 * 2. Interest
 * 3. Principal
 * 4. Escrow/Reserve
 */
export interface AllocationInput {
  paymentAmount: number;
  outstandingFees: number;
  interestDue: number;
  principalDue: number;
  escrowDue?: number;
}

export interface AllocationResult {
  allocatedFees: number;
  allocatedInterest: number;
  allocatedPrincipal: number;
  allocatedEscrow: number;
  unallocated: number;
}

export function allocatePayment(input: AllocationInput): AllocationResult {
  let remaining = input.paymentAmount;

  // 1. Fees first
  const allocatedFees = round2(Math.min(remaining, input.outstandingFees));
  remaining = round2(remaining - allocatedFees);

  // 2. Interest
  const allocatedInterest = round2(Math.min(remaining, input.interestDue));
  remaining = round2(remaining - allocatedInterest);

  // 3. Principal
  const allocatedPrincipal = round2(Math.min(remaining, input.principalDue));
  remaining = round2(remaining - allocatedPrincipal);

  // 4. Escrow
  const escrowDue = input.escrowDue ?? 0;
  const allocatedEscrow = round2(Math.min(remaining, escrowDue));
  remaining = round2(remaining - allocatedEscrow);

  return {
    allocatedFees,
    allocatedInterest,
    allocatedPrincipal,
    allocatedEscrow,
    unallocated: round2(remaining),
  };
}
