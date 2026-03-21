import { z } from "zod";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { getDb } from "../db";
import { deals } from "../../drizzle/schema";
import { eq } from "drizzle-orm";

// ─── Types ───────────────────────────────────────────────────────────────

interface LoanMetrics {
  loanAmount: number;
  interestRate: number;
  termMonths: number;
  monthlyPayment: number;
  totalInterest: number;
  ltv: number;
  arv: number;
  arvLtv: number;
  approvalOdds: number;
  riskScore: number;
  debtServiceCoverage: number;
}

interface AlternativeStructure {
  name: string;
  description: string;
  loanAmount: number;
  interestRate: number;
  termMonths: number;
  mezzanineAmount?: number;
  mezzanineRate?: number;
  mezzanineTermMonths?: number;
  metrics: LoanMetrics;
  rationale: string;
  pros: string[];
  cons: string[];
  approvalProbability: number;
}

// ─── Helper Functions ───────────────────────────────────────────────────

function calculateMonthlyPayment(
  principal: number,
  annualRate: number,
  months: number
): number {
  if (months === 0 || annualRate === 0) return 0;
  const monthlyRate = annualRate / 100 / 12;
  if (monthlyRate === 0) return principal / months;
  return (
    (principal * monthlyRate * Math.pow(1 + monthlyRate, months)) /
    (Math.pow(1 + monthlyRate, months) - 1)
  );
}

function calculateTotalInterest(
  principal: number,
  monthlyPayment: number,
  months: number
): number {
  return monthlyPayment * months - principal;
}

function calculateMetrics(
  loanAmount: number,
  interestRate: number,
  termMonths: number,
  propertyValue: number,
  arv: number
): LoanMetrics {
  const monthlyPayment = calculateMonthlyPayment(
    loanAmount,
    interestRate,
    termMonths
  );
  const totalInterest = calculateTotalInterest(
    loanAmount,
    monthlyPayment,
    termMonths
  );
  const ltv = (loanAmount / propertyValue) * 100;
  const arvLtv = (loanAmount / arv) * 100;

  // Simplified approval odds calculation
  // In production, this would integrate with your credit decisioning engine
  let approvalOdds = 75;
  if (ltv > 80) approvalOdds -= 15;
  if (ltv > 90) approvalOdds -= 10;
  if (interestRate > 10) approvalOdds -= 5;
  if (termMonths < 12) approvalOdds -= 10;
  if (arvLtv > 85) approvalOdds -= 10;
  approvalOdds = Math.max(20, Math.min(95, approvalOdds));

  // Risk score (0-100, higher = riskier)
  let riskScore = 25;
  if (ltv > 80) riskScore += 15;
  if (ltv > 90) riskScore += 15;
  if (interestRate < 5) riskScore += 10;
  if (termMonths < 12) riskScore += 10;
  if (arvLtv > 85) riskScore += 15;
  riskScore = Math.min(100, riskScore);

  // Debt service coverage (simplified - assumes $5k monthly income per $100k loan)
  const monthlyIncome = (loanAmount / 100000) * 5000;
  const debtServiceCoverage = monthlyIncome / monthlyPayment;

  return {
    loanAmount,
    interestRate,
    termMonths,
    monthlyPayment: Math.round(monthlyPayment * 100) / 100,
    totalInterest: Math.round(totalInterest * 100) / 100,
    ltv: Math.round(ltv * 100) / 100,
    arv,
    arvLtv: Math.round(arvLtv * 100) / 100,
    approvalOdds: Math.round(approvalOdds),
    riskScore: Math.round(riskScore),
    debtServiceCoverage: Math.round(debtServiceCoverage * 100) / 100,
  };
}

// ─── Router ───────────────────────────────────────────────────────────────

export const dealStructuringRouter = router({
  analyzeCurrentStructure: protectedProcedure
    .input(z.object({ dealId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');
      const deal = await db.query.deals.findFirst({
        where: eq(deals.id, input.dealId),
      });

      if (!deal) {
        throw new Error("Deal not found");
      }

      const propertyValue = deal.propertyValue
        ? parseFloat(deal.propertyValue.toString())
        : 0;
      const arv = deal.arv ? parseFloat(deal.arv.toString()) : propertyValue;
      const loanAmount = parseFloat(deal.loanAmount.toString());
      const interestRate = deal.interestRate
        ? parseFloat(deal.interestRate.toString())
        : 0;
      const termMonths = deal.termMonths || 12;

      const metrics = calculateMetrics(
        loanAmount,
        interestRate,
        termMonths,
        propertyValue,
        arv
      );

      // Generate AI analysis
      const aiAnalysis = await invokeLLM({
        messages: [
          {
            role: "system",
            content:
              "You are a mortgage lending expert. Analyze the current deal structure and identify optimization opportunities.",
          },
          {
            role: "user",
            content: `Current Deal Structure:
- Loan Amount: $${loanAmount.toLocaleString()}
- Interest Rate: ${interestRate}%
- Term: ${termMonths} months
- Property Value: $${propertyValue.toLocaleString()}
- ARV: $${arv.toLocaleString()}
- LTV: ${metrics.ltv}%
- ARV LTV: ${metrics.arvLtv}%
- Approval Odds: ${metrics.approvalOdds}%
- Risk Score: ${metrics.riskScore}/100

Provide a brief analysis of this structure and identify 2-3 key optimization opportunities.`,
          },
        ],
      });

      return {
        dealId: input.dealId,
        currentMetrics: metrics,
        analysis:
          aiAnalysis.choices[0]?.message?.content || "Analysis unavailable",
      };
    }),

  generateAlternativeStructures: protectedProcedure
    .input(z.object({ dealId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');
      const deal = await db.query.deals.findFirst({
        where: eq(deals.id, input.dealId),
      });

      if (!deal) {
        throw new Error("Deal not found");
      }

      const propertyValue = deal.propertyValue
        ? parseFloat(deal.propertyValue.toString())
        : 0;
      const arv = deal.arv ? parseFloat(deal.arv.toString()) : propertyValue;
      const loanAmount = parseFloat(deal.loanAmount.toString());
      const interestRate = deal.interestRate
        ? parseFloat(deal.interestRate.toString())
        : 0;
      const termMonths = deal.termMonths || 12;

      const currentMetrics = calculateMetrics(
        loanAmount,
        interestRate,
        termMonths,
        propertyValue,
        arv
      );

      const alternatives: AlternativeStructure[] = [];

      // Alternative 1: Lower Principal with Higher Rate
      const alt1Principal = loanAmount * 0.85;
      const alt1Rate = interestRate + 0.5;
      const alt1Metrics = calculateMetrics(
        alt1Principal,
        alt1Rate,
        termMonths,
        propertyValue,
        arv
      );
      alternatives.push({
        name: "Conservative Structure",
        description: "Lower loan amount with slightly higher rate",
        loanAmount: alt1Principal,
        interestRate: alt1Rate,
        termMonths,
        metrics: alt1Metrics,
        rationale:
          "Reduces lender risk by lowering LTV while maintaining competitive returns",
        pros: [
          `Lower LTV (${alt1Metrics.ltv}% vs ${currentMetrics.ltv}%)`,
          `Higher approval odds (${alt1Metrics.approvalOdds}% vs ${currentMetrics.approvalOdds}%)`,
          "Reduced default risk",
        ],
        cons: [
          "Lower loan amount for borrower",
          "Slightly higher interest rate",
        ],
        approvalProbability: alt1Metrics.approvalOdds / 100,
      });

      // Alternative 2: Mezzanine Structure
      const seniorAmount = loanAmount * 0.7;
      const mezAmount = loanAmount * 0.3;
      const seniorRate = interestRate - 0.5;
      const mezRate = interestRate + 2;
      const seniorMetrics = calculateMetrics(
        seniorAmount,
        seniorRate,
        termMonths,
        propertyValue,
        arv
      );
      alternatives.push({
        name: "Mezzanine Structure",
        description: "Senior loan + mezzanine financing",
        loanAmount: seniorAmount,
        interestRate: seniorRate,
        termMonths,
        mezzanineAmount: mezAmount,
        mezzanineRate: mezRate,
        mezzanineTermMonths: termMonths,
        metrics: seniorMetrics,
        rationale:
          "Splits risk between senior and mezzanine lenders, improving senior loan metrics",
        pros: [
          "Lower LTV for senior tranche",
          "Higher approval odds for senior portion",
          "Attracts institutional capital",
        ],
        cons: [
          "More complex structure",
          "Requires mezzanine lender",
          "Higher total cost of capital",
        ],
        approvalProbability: seniorMetrics.approvalOdds / 100,
      });

      // Alternative 3: Extended Term
      const extendedTerm = termMonths + 12;
      const extendedMetrics = calculateMetrics(
        loanAmount,
        interestRate - 0.25,
        extendedTerm,
        propertyValue,
        arv
      );
      alternatives.push({
        name: "Extended Term Structure",
        description: "Longer amortization with lower rate",
        loanAmount,
        interestRate: interestRate - 0.25,
        termMonths: extendedTerm,
        metrics: extendedMetrics,
        rationale:
          "Longer term reduces monthly payments and improves debt service coverage",
        pros: [
          `Lower monthly payment ($${extendedMetrics.monthlyPayment} vs $${currentMetrics.monthlyPayment})`,
          `Better debt service coverage (${extendedMetrics.debtServiceCoverage} vs ${currentMetrics.debtServiceCoverage})`,
          "Lower rate incentive",
        ],
        cons: [
          "Higher total interest paid",
          `Longer term (${extendedTerm} months vs ${termMonths})`,
        ],
        approvalProbability: extendedMetrics.approvalOdds / 100,
      });

      return {
        dealId: input.dealId,
        currentStructure: {
          loanAmount,
          interestRate,
          termMonths,
          metrics: currentMetrics,
        },
        alternatives,
      };
    }),

  compareStructures: protectedProcedure
    .input(
      z.object({
        dealId: z.number(),
        structures: z.array(
          z.object({
            name: z.string(),
            loanAmount: z.number(),
            interestRate: z.number(),
            termMonths: z.number(),
            mezzanineAmount: z.number().optional(),
            mezzanineRate: z.number().optional(),
          })
        ),
      })
    )
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');
      const deal = await db.query.deals.findFirst({
        where: eq(deals.id, input.dealId),
      });

      if (!deal) {
        throw new Error("Deal not found");
      }

      const propertyValue = deal.propertyValue
        ? parseFloat(deal.propertyValue.toString())
        : 0;
      const arv = deal.arv ? parseFloat(deal.arv.toString()) : propertyValue;

      const comparison = input.structures.map((struct) => {
        const metrics = calculateMetrics(
          struct.loanAmount,
          struct.interestRate,
          struct.termMonths,
          propertyValue,
          arv
        );
        return {
          name: struct.name,
          metrics,
          totalCost: metrics.monthlyPayment * struct.termMonths,
        };
      });

      return {
        dealId: input.dealId,
        comparison,
      };
    }),

  getStructuringRecommendation: protectedProcedure
    .input(z.object({ dealId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error('Database not available');
      const deal = await db.query.deals.findFirst({
        where: eq(deals.id, input.dealId),
      });

      if (!deal) {
        throw new Error("Deal not found");
      }

      const propertyValue = deal.propertyValue
        ? parseFloat(deal.propertyValue.toString())
        : 0;
      const arv = deal.arv ? parseFloat(deal.arv.toString()) : propertyValue;
      const loanAmount = parseFloat(deal.loanAmount.toString());
      const interestRate = deal.interestRate
        ? parseFloat(deal.interestRate.toString())
        : 0;
      const termMonths = deal.termMonths || 12;

      const currentMetrics = calculateMetrics(
        loanAmount,
        interestRate,
        termMonths,
        propertyValue,
        arv
      );

      // Get AI recommendation
      const recommendation = await invokeLLM({
        messages: [
          {
            role: "system",
            content:
              "You are a mortgage lending expert. Provide a specific recommendation for optimizing this deal structure.",
          },
          {
            role: "user",
            content: `Current Deal Structure:
- Loan Amount: $${loanAmount.toLocaleString()}
- Interest Rate: ${interestRate}%
- Term: ${termMonths} months
- LTV: ${currentMetrics.ltv}%
- Approval Odds: ${currentMetrics.approvalOdds}%
- Risk Score: ${currentMetrics.riskScore}/100

Based on this structure, provide:
1. A specific recommendation for optimization
2. Expected impact on approval odds
3. Expected impact on risk
4. Implementation steps`,
          },
        ],
      });

      return {
        dealId: input.dealId,
        currentMetrics,
        recommendation:
          recommendation.choices[0]?.message?.content ||
          "Recommendation unavailable",
      };
    }),

  // Sprint 205: pricingCalculator — pure math engine for deal pricing
  // Accepts loan parameters and returns calculated financial metrics.
  // Sprint 206: interest-only monthly payment = loanAmount * (annualRate/100) / 12
  // Sprint 207: amortizing monthly payment uses standard PMT formula P*r/(1-(1+r)^-n)
  // Sprint 208: balloon monthly payment = interest-only; totalCost includes principal balloon
  // Sprint 209: LTV = (loanAmount / propertyValue) * 100; null if propertyValue absent/0
  // Sprint 210: originationFeeAmount = loanAmount * originationFeePercent / 100
  // Sprint 211: lenderYield = (totalInterest + originationFeeAmount) / loanAmount * 100
  pricingCalculator: publicProcedure
    .input(
      z.object({
        loanAmount: z.number().positive(),
        annualRate: z.number().min(0),
        termMonths: z.number().int().positive(),
        paymentType: z.enum(["interest_only", "amortizing", "balloon"]).default("interest_only"),
        originationFeePercent: z.number().min(0).default(0),
        propertyValue: z.number().min(0).optional(),
      })
    )
    .query(({ input }) => {
      const { loanAmount, annualRate, termMonths, paymentType, originationFeePercent, propertyValue } = input;
      const monthlyRate = annualRate / 100 / 12;

      // Sprint 206: interest-only monthly payment = loanAmount * (annualRate/100) / 12
      let monthlyPayment: number;
      if (paymentType === "interest_only") {
        monthlyPayment = loanAmount * monthlyRate;
      } else if (paymentType === "amortizing") {
        // Sprint 207: standard PMT formula P * r / (1 - (1+r)^-n)
        if (monthlyRate === 0) {
          monthlyPayment = loanAmount / termMonths;
        } else {
          monthlyPayment = loanAmount * monthlyRate / (1 - Math.pow(1 + monthlyRate, -termMonths));
        }
      } else {
        // Sprint 208: balloon — interest-only monthly payments, principal due at end
        monthlyPayment = loanAmount * monthlyRate;
      }

      // Total interest over the term
      let totalInterest: number;
      if (paymentType === "amortizing") {
        totalInterest = monthlyPayment * termMonths - loanAmount;
      } else {
        // interest_only and balloon: monthly interest * termMonths
        totalInterest = monthlyPayment * termMonths;
      }

      // Sprint 208: totalCost includes balloon principal repayment at end
      const totalCost = paymentType === "balloon"
        ? totalInterest + loanAmount
        : paymentType === "amortizing"
          ? monthlyPayment * termMonths
          : totalInterest;

      // Sprint 209: LTV = loanAmount / propertyValue * 100; null if propertyValue is 0 or absent
      const ltv: number | null =
        propertyValue && propertyValue > 0
          ? parseFloat(((loanAmount / propertyValue) * 100).toFixed(2))
          : null;

      // Sprint 210: originationFeeAmount = loanAmount * originationFeePercent / 100
      const originationFeeAmount = parseFloat((loanAmount * originationFeePercent / 100).toFixed(2));

      // Sprint 211: lenderYield = (totalInterest + originationFeeAmount) / loanAmount * 100
      const lenderYield = parseFloat(((totalInterest + originationFeeAmount) / loanAmount * 100).toFixed(4));

      return {
        monthlyPayment: parseFloat(monthlyPayment.toFixed(2)),
        totalInterest: parseFloat(totalInterest.toFixed(2)),
        totalCost: parseFloat(totalCost.toFixed(2)),
        lenderYield,
        ltv,
        originationFeeAmount,
      };
    }),
});
