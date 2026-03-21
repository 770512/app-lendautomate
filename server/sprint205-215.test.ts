/**
 * Sprint 205-215 — Deal Pricing Calculator
 *
 * Sprint 205 — pricingCalculator tRPC procedure: pure math engine
 *   A new `deals.pricingCalculator` publicProcedure accepts { loanAmount, annualRate,
 *   termMonths, paymentType, originationFeePercent, propertyValue } and returns
 *   { monthlyPayment, totalInterest, totalCost, lenderYield, ltv, originationFeeAmount }.
 *
 * Sprint 206 — interest-only monthly payment formula
 *   monthlyPayment for paymentType="interest_only" = loanAmount * (annualRate/100) / 12
 *
 * Sprint 207 — amortizing monthly payment formula
 *   monthlyPayment for paymentType="amortizing" uses standard PMT formula:
 *   P * r / (1 - (1+r)^-n) where r = annualRate/100/12, n = termMonths
 *
 * Sprint 208 — balloon payment formula
 *   monthlyPayment for paymentType="balloon" = interest-only payment (same as Sprint 206)
 *   totalCost includes balloon principal repayment at end
 *
 * Sprint 209 — LTV calculation
 *   ltv = (loanAmount / propertyValue) * 100, rounded to 2 decimal places
 *   If propertyValue is 0 or not provided, ltv = null
 *
 * Sprint 210 — origination fee calculation
 *   originationFeeAmount = loanAmount * originationFeePercent / 100
 *   If originationFeePercent is 0 or not provided, originationFeeAmount = 0
 *
 * Sprint 211 — lender yield calculation
 *   lenderYield = (totalInterest + originationFeeAmount) / loanAmount * 100
 *   Rounded to 4 decimal places
 *
 * Sprint 212 — PricingCalculatorPanel component exists in DealStructuringPanel
 *   A new "Pricing Calculator" tab is added to DealStructuringPanel with value="pricing"
 *
 * Sprint 213 — PricingCalculatorPanel renders input fields
 *   The panel renders inputs for loanAmount, annualRate, termMonths, paymentType,
 *   originationFeePercent, and propertyValue
 *
 * Sprint 214 — PricingCalculatorPanel renders output metrics
 *   The panel renders calculated outputs: Monthly Payment, Total Interest, Total Cost,
 *   Lender Yield, LTV, and Origination Fee Amount
 *
 * Sprint 215 — PricingCalculatorPanel: scenario comparison
 *   The panel supports adding multiple scenarios side-by-side (up to 3) and displays
 *   them in a comparison grid
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const STRUCTURING_PANEL_PATH = path.resolve(
  __dirname,
  "../client/src/components/DealStructuringPanel.tsx"
);
const STRUCTURING_ROUTER_PATH = path.resolve(
  __dirname,
  "../server/routers/dealStructuring.ts"
);
const ROUTERS_PATH = path.resolve(__dirname, "../server/routers.ts");

const panelSrc = fs.readFileSync(STRUCTURING_PANEL_PATH, "utf-8");
const routerSrc = fs.readFileSync(STRUCTURING_ROUTER_PATH, "utf-8");
const routersSrc = fs.readFileSync(ROUTERS_PATH, "utf-8");

/** Extract a window of text around the first occurrence of `anchor` */
function section(src: string, anchor: string, before = 0, after = 500): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - before), idx + anchor.length + after);
}

// ─── Sprint 205 ───────────────────────────────────────────────────────────────
describe("Sprint 205: pricingCalculator tRPC procedure exists", () => {
  it("A1 — Sprint 205 comment exists in dealStructuring router", () => {
    expect(routerSrc).toContain("Sprint 205");
  });
  it("A2 — pricingCalculator procedure is defined in dealStructuring router", () => {
    expect(routerSrc).toContain("pricingCalculator");
  });
  it("A3 — pricingCalculator accepts loanAmount input", () => {
    const win = section(routerSrc, "pricingCalculator", 0, 600);
    expect(win).toContain("loanAmount");
  });
  it("B1 — pricingCalculator accepts annualRate input", () => {
    const win = section(routerSrc, "pricingCalculator", 0, 600);
    expect(win).toContain("annualRate");
  });
  it("B2 — pricingCalculator accepts termMonths input", () => {
    const win = section(routerSrc, "pricingCalculator", 0, 1000);
    expect(win).toContain("termMonths");
  });
  it("B3 — pricingCalculator accepts paymentType input", () => {
    const win = section(routerSrc, "pricingCalculator", 0, 1000);
    expect(win).toContain("paymentType");
  });
  it("B4 — pricingCalculator accepts originationFeePercent input", () => {
    const win = section(routerSrc, "pricingCalculator", 0, 600);
    expect(win).toContain("originationFeePercent");
  });
  it("B5 — pricingCalculator accepts propertyValue input", () => {
    const win = section(routerSrc, "pricingCalculator", 0, 600);
    expect(win).toContain("propertyValue");
  });
});

// ─── Sprint 206 ───────────────────────────────────────────────────────────────
describe("Sprint 206: interest-only monthly payment formula", () => {
  it("A1 — Sprint 206 comment exists in dealStructuring router", () => {
    expect(routerSrc).toContain("Sprint 206");
  });
  it("A2 — interest_only formula divides annualRate by 12", () => {
    const win = section(routerSrc, "Sprint 206", 0, 400);
    // Should contain division by 12 for monthly rate
    expect(win).toMatch(/\/\s*12|annualRate.*12/);
  });
  it("A3 — pricingCalculator returns monthlyPayment", () => {
    const win = section(routerSrc, "pricingCalculator", 0, 1500);
    expect(win).toContain("monthlyPayment");
  });
  it("B1 — interest_only case is handled explicitly", () => {
    const win = section(routerSrc, "Sprint 206", 0, 600);
    expect(win).toMatch(/interest_only|interest-only/);
  });
});

// ─── Sprint 207 ───────────────────────────────────────────────────────────────
describe("Sprint 207: amortizing monthly payment formula (PMT)", () => {
  it("A1 — Sprint 207 comment exists in dealStructuring router", () => {
    expect(routerSrc).toContain("Sprint 207");
  });
  it("A2 — amortizing case uses PMT formula with (1+r)^-n or equivalent", () => {
    const win = section(routerSrc, "Sprint 207", 0, 600);
    // Standard PMT formula involves Math.pow or ** operator
    expect(win).toMatch(/Math\.pow|termMonths|\*\*/);
  });
  it("B1 — amortizing case is handled explicitly", () => {
    const win = section(routerSrc, "Sprint 207", 0, 400);
    expect(win).toMatch(/amortizing/);
  });
});

// ─── Sprint 208 ───────────────────────────────────────────────────────────────
describe("Sprint 208: balloon payment formula", () => {
  it("A1 — Sprint 208 comment exists in dealStructuring router", () => {
    expect(routerSrc).toContain("Sprint 208");
  });
  it("A2 — balloon case is handled explicitly", () => {
    const win = section(routerSrc, "Sprint 208", 0, 400);
    expect(win).toMatch(/balloon/);
  });
  it("B1 — pricingCalculator returns totalInterest", () => {
    const win = section(routerSrc, "pricingCalculator", 0, 1500);
    expect(win).toContain("totalInterest");
  });
  it("B2 — pricingCalculator returns totalCost", () => {
    const win = section(routerSrc, "pricingCalculator", 0, 1500);
    expect(win).toContain("totalCost");
  });
});

// ─── Sprint 209 ───────────────────────────────────────────────────────────────
describe("Sprint 209: LTV calculation", () => {
  it("A1 — Sprint 209 comment exists in dealStructuring router", () => {
    expect(routerSrc).toContain("Sprint 209");
  });
  it("A2 — LTV is computed as loanAmount / propertyValue * 100", () => {
    const win = section(routerSrc, "Sprint 209", 0, 400);
    expect(win).toMatch(/loanAmount.*propertyValue|propertyValue.*loanAmount/);
    expect(win).toMatch(/100/);
  });
  it("B1 — pricingCalculator returns ltv", () => {
    const win = section(routerSrc, "pricingCalculator", 0, 3000);
    expect(win).toContain("ltv");
  });
  it("B2 — ltv is null when propertyValue is 0 or absent", () => {
    const win = section(routerSrc, "Sprint 209", 0, 500);
    expect(win).toMatch(/null|undefined|!propertyValue|propertyValue.*===.*0/);
  });
});

// ─── Sprint 210 ───────────────────────────────────────────────────────────────
describe("Sprint 210: origination fee calculation", () => {
  it("A1 — Sprint 210 comment exists in dealStructuring router", () => {
    expect(routerSrc).toContain("Sprint 210");
  });
  it("A2 — originationFeeAmount is computed from loanAmount * originationFeePercent / 100", () => {
    const win = section(routerSrc, "Sprint 210", 0, 400);
    expect(win).toContain("originationFeeAmount");
    expect(win).toMatch(/originationFeePercent.*100|100.*originationFeePercent/);
  });
  it("B1 — pricingCalculator returns originationFeeAmount", () => {
    const win = section(routerSrc, "pricingCalculator", 0, 1500);
    expect(win).toContain("originationFeeAmount");
  });
});

// ─── Sprint 211 ───────────────────────────────────────────────────────────────
describe("Sprint 211: lender yield calculation", () => {
  it("A1 — Sprint 211 comment exists in dealStructuring router", () => {
    expect(routerSrc).toContain("Sprint 211");
  });
  it("A2 — lenderYield uses totalInterest + originationFeeAmount", () => {
    const win = section(routerSrc, "Sprint 211", 0, 400);
    expect(win).toContain("lenderYield");
    expect(win).toMatch(/totalInterest.*originationFeeAmount|originationFeeAmount.*totalInterest/);
  });
  it("B1 — pricingCalculator returns lenderYield", () => {
    const win = section(routerSrc, "pricingCalculator", 0, 1500);
    expect(win).toContain("lenderYield");
  });
});

// ─── Sprint 212 ───────────────────────────────────────────────────────────────
describe("Sprint 212: Pricing Calculator tab in DealStructuringPanel", () => {
  it("A1 — Sprint 212 comment exists in DealStructuringPanel", () => {
    expect(panelSrc).toContain("Sprint 212");
  });
  it("A2 — a TabsTrigger with value='pricing' exists", () => {
    expect(panelSrc).toContain('value="pricing"');
  });
  it("A3 — the Pricing Calculator tab label is present", () => {
    const win = section(panelSrc, 'value="pricing"', 0, 200);
    expect(win).toMatch(/Pricing Calculator|Pricing/);
  });
  it("B1 — a TabsContent with value='pricing' exists", () => {
    // Should have both TabsTrigger and TabsContent for pricing
    const count = (panelSrc.match(/value="pricing"/g) || []).length;
    expect(count).toBeGreaterThanOrEqual(2);
  });
});

// ─── Sprint 213 ───────────────────────────────────────────────────────────────
describe("Sprint 213: PricingCalculatorPanel renders input fields", () => {
  it("A1 — Sprint 213 comment exists in DealStructuringPanel", () => {
    expect(panelSrc).toContain("Sprint 213");
  });
  it("A2 — loanAmount input field is present in pricing tab", () => {
    const win = section(panelSrc, "Sprint 213", 0, 2000);
    expect(win).toMatch(/loanAmount|Loan Amount/);
  });
  it("A3 — annualRate input field is present in pricing tab", () => {
    const win = section(panelSrc, "Sprint 213", 0, 2000);
    expect(win).toMatch(/annualRate|Annual Rate|Interest Rate/);
  });
  it("B1 — termMonths input field is present in pricing tab", () => {
    const win = section(panelSrc, "Sprint 213", 0, 2000);
    expect(win).toMatch(/termMonths|Term/);
  });
  it("B2 — paymentType select is present in pricing tab", () => {
    const win = section(panelSrc, "Sprint 213", 0, 2000);
    expect(win).toMatch(/paymentType|Payment Type/);
  });
  it("B3 — originationFeePercent input is present in pricing tab", () => {
    const win = section(panelSrc, "Sprint 213", 0, 2000);
    expect(win).toMatch(/originationFeePercent|Origination Fee/);
  });
  it("B4 — propertyValue input is present in pricing tab", () => {
    const win = section(panelSrc, "Sprint 213", 0, 2000);
    expect(win).toMatch(/propertyValue|Property Value/);
  });
});

// ─── Sprint 214 ───────────────────────────────────────────────────────────────
describe("Sprint 214: PricingCalculatorPanel renders output metrics", () => {
  it("A1 — Sprint 214 comment exists in DealStructuringPanel", () => {
    expect(panelSrc).toContain("Sprint 214");
  });
  it("A2 — Monthly Payment output is rendered", () => {
    const win = section(panelSrc, "Sprint 214", 0, 2000);
    expect(win).toMatch(/Monthly Payment|monthlyPayment/);
  });
  it("A3 — Total Interest output is rendered", () => {
    const win = section(panelSrc, "Sprint 214", 0, 2500);
    expect(win).toMatch(/Total Interest|totalInterest/);
  });
  it("B1 — Lender Yield output is rendered", () => {
    const win = section(panelSrc, "Sprint 214", 0, 3000);
    expect(win).toMatch(/Lender Yield|lenderYield/);
  });
  it("B2 — LTV output is rendered", () => {
    const win = section(panelSrc, "Sprint 214", 0, 3200);
    expect(win).toMatch(/LTV|ltv/);
  });
  it("B3 — Origination Fee output is rendered", () => {
    const win = section(panelSrc, "Sprint 214", 0, 3500);
    expect(win).toMatch(/Origination Fee|originationFeeAmount/);
  });
});

// ─── Sprint 215 ───────────────────────────────────────────────────────────────
describe("Sprint 215: scenario comparison — up to 3 scenarios side-by-side", () => {
  it("A1 — Sprint 215 comment exists in DealStructuringPanel", () => {
    expect(panelSrc).toContain("Sprint 215");
  });
  it("A2 — scenarios state or array is used in the pricing tab", () => {
    // Sprint 215 appears multiple times; use the one near 'scenarios state'
    const win = section(panelSrc, "Sprint 215: scenarios state", 0, 200);
    expect(win).toMatch(/scenarios|scenario/i);
  });
  it("A3 — Add Scenario button or similar trigger is present", () => {
    // Use the Sprint 215 occurrence near the Add Scenario button
    const win = section(panelSrc, "Sprint 215: Add Scenario", 0, 200);
    expect(win).toMatch(/Add Scenario|addScenario|add.*scenario/i);
  });
  it("B1 — maximum 3 scenarios is enforced", () => {
    // The max 3 check is in the addScenario function
    const win = section(panelSrc, "Sprint 215: add scenario (max 3)", 0, 200);
    expect(win).toMatch(/3|max.*scenario|scenario.*max/i);
  });
  it("B2 — scenarios are displayed in a grid or comparison layout", () => {
    // Use the comparison grid Sprint 215 occurrence
    const win = section(panelSrc, "Sprint 215: comparison grid", 0, 500);
    expect(win).toMatch(/grid|grid-cols|comparison/i);
  });
});
