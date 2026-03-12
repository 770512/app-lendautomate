import { describe, it, expect } from "vitest";

// Test data transformation logic for RiskComparisonCharts
describe("RiskComparisonCharts - Data Transformations", () => {
  const mockStructures = [
    {
      type: "Conservative",
      currentDefaultProb: 0.15,
      newDefaultProb: 0.138,
      approvalOdds: 0.92,
      ltv: 65,
      dscr: 1.4,
      riskReduction: 0.08,
      color: "green",
    },
    {
      type: "Mezzanine",
      currentDefaultProb: 0.15,
      newDefaultProb: 0.1275,
      approvalOdds: 0.85,
      ltv: 70,
      dscr: 1.35,
      riskReduction: 0.15,
      color: "amber",
    },
    {
      type: "Extended Term",
      currentDefaultProb: 0.15,
      newDefaultProb: 0.132,
      approvalOdds: 0.88,
      ltv: 75,
      dscr: 1.5,
      riskReduction: 0.12,
      color: "blue",
    },
    {
      type: "Risk-Optimized",
      currentDefaultProb: 0.15,
      newDefaultProb: 0.12,
      approvalOdds: 0.9,
      ltv: 68,
      dscr: 1.55,
      riskReduction: 0.2,
      color: "purple",
    },
  ];

  it("should transform structure data for default probability chart", () => {
    const defaultProbData = mockStructures.map((s) => ({
      name: s.type,
      current: parseFloat((s.currentDefaultProb * 100).toFixed(1)),
      optimized: parseFloat((s.newDefaultProb * 100).toFixed(1)),
      reduction: parseFloat(((s.currentDefaultProb - s.newDefaultProb) * 100).toFixed(1)),
    }));

    expect(defaultProbData).toHaveLength(4);
    expect(defaultProbData[0]).toEqual({
      name: "Conservative",
      current: 15,
      optimized: 13.8,
      reduction: 1.2,
    });
    expect(defaultProbData[3]).toEqual({
      name: "Risk-Optimized",
      current: 15,
      optimized: 12,
      reduction: 3,
    });
  });

  it("should transform structure data for metrics chart", () => {
    const metricsData = mockStructures.map((s) => ({
      name: s.type,
      approvalOdds: parseFloat((s.approvalOdds * 100).toFixed(0)),
      ltv: parseFloat(s.ltv.toFixed(1)),
    }));

    expect(metricsData).toHaveLength(4);
    expect(metricsData[0]).toEqual({
      name: "Conservative",
      approvalOdds: 92,
      ltv: 65,
    });
    expect(metricsData[2]).toEqual({
      name: "Extended Term",
      approvalOdds: 88,
      ltv: 75,
    });
  });

  it("should transform structure data for radar chart", () => {
    const radarData = mockStructures.map((s) => ({
      name: s.type,
      "Default Risk": 100 - parseFloat((s.newDefaultProb * 100).toFixed(1)),
      "Approval Odds": parseFloat((s.approvalOdds * 100).toFixed(0)),
      "DSCR Health": Math.min(parseFloat((s.dscr * 100).toFixed(0)), 100),
      "LTV Efficiency": Math.max(100 - parseFloat(s.ltv.toFixed(1)), 0),
    }));

    expect(radarData).toHaveLength(4);
    expect(radarData[0]).toEqual({
      name: "Conservative",
      "Default Risk": 86.2,
      "Approval Odds": 92,
      "DSCR Health": 100,
      "LTV Efficiency": 35,
    });
    expect(radarData[3]).toEqual({
      name: "Risk-Optimized",
      "Default Risk": 88,
      "Approval Odds": 90,
      "DSCR Health": 100,
      "LTV Efficiency": 32,
    });
  });

  it("should identify best structure for default risk reduction", () => {
    const best = mockStructures.reduce((best, current) =>
      current.riskReduction > best.riskReduction ? current : best
    );

    expect(best.type).toBe("Risk-Optimized");
    expect(best.riskReduction).toBe(0.2);
  });

  it("should identify structure with highest approval odds", () => {
    const best = mockStructures.reduce((best, current) =>
      current.approvalOdds > best.approvalOdds ? current : best
    );

    expect(best.type).toBe("Conservative");
    expect(best.approvalOdds).toBe(0.92);
  });

  it("should identify structure with lowest LTV", () => {
    const best = mockStructures.reduce((best, current) =>
      current.ltv < best.ltv ? current : best
    );

    expect(best.type).toBe("Conservative");
    expect(best.ltv).toBe(65);
  });

  it("should calculate percentage reductions correctly", () => {
    mockStructures.forEach((structure) => {
      const reduction = structure.currentDefaultProb - structure.newDefaultProb;
      const reductionPercent = (reduction * 100).toFixed(1);

      if (structure.type === "Conservative") {
        expect(parseFloat(reductionPercent)).toBeCloseTo(1.2, 1);
      } else if (structure.type === "Mezzanine") {
        expect(parseFloat(reductionPercent)).toBeCloseTo(2.25, 1);
      } else if (structure.type === "Extended Term") {
        expect(parseFloat(reductionPercent)).toBeCloseTo(1.8, 1);
      } else if (structure.type === "Risk-Optimized") {
        expect(parseFloat(reductionPercent)).toBeCloseTo(3, 1);
      }
    });
  });

  it("should handle edge cases for DSCR health capping", () => {
    const highDSCRStructure = {
      ...mockStructures[0],
      dscr: 2.5, // Very high DSCR
    };

    const dscrHealth = Math.min(parseFloat((highDSCRStructure.dscr * 100).toFixed(0)), 100);
    expect(dscrHealth).toBe(100); // Should be capped at 100
  });

  it("should handle edge cases for LTV efficiency", () => {
    const highLTVStructure = {
      ...mockStructures[0],
      ltv: 95, // Very high LTV
    };

    const ltvEfficiency = Math.max(100 - parseFloat(highLTVStructure.ltv.toFixed(1)), 0);
    expect(ltvEfficiency).toBe(5); // 100 - 95 = 5
  });

  it("should ensure all structures have valid color codes", () => {
    const validColors = ["green", "amber", "blue", "purple"];
    mockStructures.forEach((structure) => {
      expect(validColors).toContain(structure.color);
    });
  });

  it("should maintain data consistency across transformations", () => {
    // Verify that original data is not mutated
    const originalStructures = JSON.parse(JSON.stringify(mockStructures));

    // Transform data
    const defaultProbData = mockStructures.map((s) => ({
      name: s.type,
      current: parseFloat((s.currentDefaultProb * 100).toFixed(1)),
    }));

    // Verify original data is unchanged
    expect(mockStructures).toEqual(originalStructures);
  });
});
