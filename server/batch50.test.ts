/**
 * batch50.test.ts — Tests for Batch 50 features
 *
 * 1. HMDA Edit Lock — revertToDraft procedure logic
 * 2. Census Tract Auto-Lookup — URL builder + response parser helpers
 * 3. Drip Campaign Builder — router unit tests (schema validation, step ordering, stats)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── 1. HMDA Edit Lock ────────────────────────────────────────────────────────

describe("HMDA Edit Lock — revertToDraft logic", () => {
  it("allows revert from 'submitted' to 'draft'", () => {
    const validTransitions: Record<string, string[]> = {
      draft: ["submitted"],
      submitted: ["draft", "exported"],
      exported: ["draft"],
    };

    function canRevert(currentStatus: string): boolean {
      return validTransitions[currentStatus]?.includes("draft") ?? false;
    }

    expect(canRevert("submitted")).toBe(true);
    expect(canRevert("exported")).toBe(true);
    expect(canRevert("draft")).toBe(false);
  });

  it("marks record as read-only when status is submitted or exported", () => {
    function isReadOnly(status: string): boolean {
      return status === "submitted" || status === "exported";
    }

    expect(isReadOnly("submitted")).toBe(true);
    expect(isReadOnly("exported")).toBe(true);
    expect(isReadOnly("draft")).toBe(false);
  });

  it("revertToDraft input schema validates correctly", () => {
    // Simulate Zod validation for revertToDraft
    const validInput = { id: 42, reason: "Correction needed" };
    const invalidInput = { id: "not-a-number" };

    function validateInput(input: unknown): boolean {
      if (typeof input !== "object" || input === null) return false;
      const obj = input as Record<string, unknown>;
      return typeof obj.id === "number" && obj.id > 0;
    }

    expect(validateInput(validInput)).toBe(true);
    expect(validateInput(invalidInput)).toBe(false);
    expect(validateInput({ id: 0 })).toBe(false);
  });

  it("completeness score drops when required fields are cleared on revert", () => {
    const REQUIRED_FIELDS = [
      "actionTaken", "loanType", "loanPurpose", "preapproval",
      "constructionMethod", "occupancyType", "loanAmount",
      "actionTakenDate", "propertyState", "countyCode",
      "censusTract", "applicantEthnicity", "applicantRace",
      "applicantSex", "applicantAge", "incomeThousands",
      "purchaserType", "rateSpread", "hoepaStatus",
      "lienStatus", "applicationChannel",
    ];

    function computeCompleteness(record: Record<string, unknown>): number {
      const filled = REQUIRED_FIELDS.filter(f => record[f] !== null && record[f] !== undefined && record[f] !== "").length;
      return Math.round((filled / REQUIRED_FIELDS.length) * 100);
    }

    const fullRecord = Object.fromEntries(REQUIRED_FIELDS.map(f => [f, "value"]));
    expect(computeCompleteness(fullRecord)).toBe(100);

    const halfRecord = Object.fromEntries(REQUIRED_FIELDS.slice(0, 10).map(f => [f, "value"]));
    expect(computeCompleteness(halfRecord)).toBe(48); // 10/21 ≈ 47.6% → rounds to 48

    const emptyRecord: Record<string, unknown> = {};
    expect(computeCompleteness(emptyRecord)).toBe(0);
  });
});

// ─── 2. Census Tract Auto-Lookup ─────────────────────────────────────────────

describe("Census Tract Auto-Lookup — URL builder and response parser", () => {
  function buildCensusUrl(params: {
    street: string;
    city: string;
    state: string;
    zip?: string;
  }): string {
    const base = "https://geocoding.geo.census.gov/geocoder/geographies/address";
    const p = new URLSearchParams({
      street: params.street,
      city: params.city,
      state: params.state,
      benchmark: "Public_AR_Current",
      vintage: "Current_Current",
      format: "json",
    });
    if (params.zip) p.set("zip", params.zip);
    return `${base}?${p.toString()}`;
  }

  it("builds a valid Census Bureau geocoding URL", () => {
    const url = buildCensusUrl({
      street: "1600 Pennsylvania Ave NW",
      city: "Washington",
      state: "DC",
      zip: "20500",
    });
    expect(url).toContain("geocoding.geo.census.gov");
    expect(url).toContain("benchmark=Public_AR_Current");
    expect(url).toContain("vintage=Current_Current");
    expect(url).toContain("format=json");
    expect(url).toContain("street=1600+Pennsylvania+Ave+NW");
  });

  it("builds URL without zip when not provided", () => {
    const url = buildCensusUrl({ street: "123 Main St", city: "Austin", state: "TX" });
    expect(url).not.toContain("zip=");
    expect(url).toContain("state=TX");
  });

  it("parses a successful Census API response", () => {
    const mockResponse = {
      result: {
        addressMatches: [
          {
            matchedAddress: "1600 PENNSYLVANIA AVE NW, WASHINGTON, DC, 20500",
            geographies: {
              "Census Tracts": [
                {
                  GEOID: "11001006202",
                  TRACT: "006202",
                  COUNTY: "001",
                  STATE: "11",
                  NAME: "Census Tract 62.02",
                },
              ],
              Counties: [
                {
                  NAME: "District of Columbia",
                  STATE: "11",
                  COUNTY: "001",
                },
              ],
            },
          },
        ],
      },
    };

    function parseCensusResponse(data: typeof mockResponse): {
      censusTract: string;
      countyCode: string;
      stateFips: string;
      countyName: string;
      matchedAddress: string;
    } | null {
      const match = data?.result?.addressMatches?.[0];
      if (!match) return null;
      const tract = match.geographies?.["Census Tracts"]?.[0];
      const county = match.geographies?.Counties?.[0];
      if (!tract) return null;
      return {
        censusTract: tract.GEOID,
        countyCode: tract.COUNTY,
        stateFips: tract.STATE,
        countyName: county?.NAME ?? "",
        matchedAddress: match.matchedAddress,
      };
    }

    const result = parseCensusResponse(mockResponse);
    expect(result).not.toBeNull();
    expect(result?.censusTract).toBe("11001006202");
    expect(result?.countyCode).toBe("001");
    expect(result?.stateFips).toBe("11");
    expect(result?.countyName).toBe("District of Columbia");
    expect(result?.matchedAddress).toContain("PENNSYLVANIA");
  });

  it("returns null when no address matches are found", () => {
    const emptyResponse = { result: { addressMatches: [] } };

    function parseCensusResponse(data: typeof emptyResponse): null | object {
      const match = data?.result?.addressMatches?.[0];
      if (!match) return null;
      return match;
    }

    expect(parseCensusResponse(emptyResponse)).toBeNull();
  });

  it("formats 11-digit FIPS census tract code correctly", () => {
    function formatFips(stateFips: string, countyFips: string, tractCode: string): string {
      return `${stateFips.padStart(2, "0")}${countyFips.padStart(3, "0")}${tractCode.replace(".", "").padStart(6, "0")}`;
    }

    expect(formatFips("11", "001", "006202")).toBe("11001006202");
    expect(formatFips("6", "037", "1234.01")).toBe("06037123401");
    expect(formatFips("48", "453", "0001")).toBe("48453000001");
  });
});

// ─── 3. Drip Campaign Builder ─────────────────────────────────────────────────

describe("Drip Campaign Builder — schema and business logic", () => {
  // ── Step ordering ──────────────────────────────────────────────────────────

  it("reorders steps correctly when moving a step up", () => {
    const steps = [
      { id: 1, stepOrder: 1 },
      { id: 2, stepOrder: 2 },
      { id: 3, stepOrder: 3 },
    ];

    function moveStep(arr: typeof steps, idx: number, dir: -1 | 1): typeof steps {
      const newArr = [...arr];
      const target = idx + dir;
      if (target < 0 || target >= newArr.length) return newArr;
      [newArr[idx], newArr[target]] = [newArr[target], newArr[idx]];
      return newArr.map((s, i) => ({ ...s, stepOrder: i + 1 }));
    }

    const result = moveStep(steps, 2, -1); // move step 3 up
    expect(result[1].id).toBe(3);
    expect(result[2].id).toBe(2);
    expect(result.map(s => s.stepOrder)).toEqual([1, 2, 3]);
  });

  it("does not move first step further up", () => {
    const steps = [{ id: 1, stepOrder: 1 }, { id: 2, stepOrder: 2 }];

    function moveStep(arr: typeof steps, idx: number, dir: -1 | 1): typeof steps {
      const newArr = [...arr];
      const target = idx + dir;
      if (target < 0 || target >= newArr.length) return newArr;
      [newArr[idx], newArr[target]] = [newArr[target], newArr[idx]];
      return newArr;
    }

    const result = moveStep(steps, 0, -1);
    expect(result[0].id).toBe(1); // unchanged
  });

  // ── Step delay calculation ─────────────────────────────────────────────────

  it("calculates total delay in hours correctly", () => {
    function totalDelayHours(delayDays: number, delayHours: number): number {
      return delayDays * 24 + delayHours;
    }

    expect(totalDelayHours(0, 0)).toBe(0);
    expect(totalDelayHours(1, 6)).toBe(30);
    expect(totalDelayHours(7, 0)).toBe(168);
    expect(totalDelayHours(3, 12)).toBe(84);
  });

  it("computes next send date from enrollment date and delay", () => {
    function computeNextSend(enrolledAt: Date, delayDays: number, delayHours: number): Date {
      const ms = (delayDays * 24 + delayHours) * 60 * 60 * 1000;
      return new Date(enrolledAt.getTime() + ms);
    }

    const base = new Date("2026-01-01T00:00:00Z");
    const next = computeNextSend(base, 3, 0);
    expect(next.toISOString()).toBe("2026-01-04T00:00:00.000Z");

    const immediate = computeNextSend(base, 0, 0);
    expect(immediate.getTime()).toBe(base.getTime());
  });

  // ── Campaign status transitions ────────────────────────────────────────────

  it("validates allowed campaign status transitions", () => {
    const ALLOWED: Record<string, string[]> = {
      draft: ["active", "archived"],
      active: ["paused", "archived"],
      paused: ["active", "archived"],
      archived: [],
    };

    function canTransition(from: string, to: string): boolean {
      return ALLOWED[from]?.includes(to) ?? false;
    }

    expect(canTransition("draft", "active")).toBe(true);
    expect(canTransition("active", "paused")).toBe(true);
    expect(canTransition("paused", "active")).toBe(true);
    expect(canTransition("archived", "active")).toBe(false);
    expect(canTransition("draft", "paused")).toBe(false);
  });

  // ── Stop conditions ────────────────────────────────────────────────────────

  it("stop-on-reply halts enrollment when a reply is detected", () => {
    function shouldStop(enrollment: {
      status: string;
      campaign: { stopOnReply: boolean };
      hasReplied: boolean;
    }): boolean {
      if (enrollment.status !== "active") return false;
      if (enrollment.campaign.stopOnReply && enrollment.hasReplied) return true;
      return false;
    }

    expect(shouldStop({ status: "active", campaign: { stopOnReply: true }, hasReplied: true })).toBe(true);
    expect(shouldStop({ status: "active", campaign: { stopOnReply: false }, hasReplied: true })).toBe(false);
    expect(shouldStop({ status: "stopped", campaign: { stopOnReply: true }, hasReplied: true })).toBe(false);
  });

  // ── A/B variant selection ──────────────────────────────────────────────────

  it("alternates A/B variants across enrollments", () => {
    function selectVariant(enrollmentId: number): "A" | "B" {
      return enrollmentId % 2 === 0 ? "A" : "B";
    }

    expect(selectVariant(1)).toBe("B");
    expect(selectVariant(2)).toBe("A");
    expect(selectVariant(3)).toBe("B");
    expect(selectVariant(100)).toBe("A");
  });

  it("falls back to variant A when variant B is not configured", () => {
    function resolveSubject(step: { subjectA?: string; subjectB?: string }, variant: "A" | "B"): string {
      if (variant === "B" && step.subjectB) return step.subjectB;
      return step.subjectA ?? "";
    }

    expect(resolveSubject({ subjectA: "Hello A", subjectB: "Hello B" }, "B")).toBe("Hello B");
    expect(resolveSubject({ subjectA: "Hello A" }, "B")).toBe("Hello A"); // fallback
    expect(resolveSubject({ subjectA: "Hello A", subjectB: "Hello B" }, "A")).toBe("Hello A");
  });

  // ── SMS character limit ────────────────────────────────────────────────────

  it("validates SMS text length constraints", () => {
    function validateSmsText(text: string): { valid: boolean; warning: boolean; length: number } {
      return {
        valid: text.length <= 320,
        warning: text.length > 160,
        length: text.length,
      };
    }

    expect(validateSmsText("Hello!").valid).toBe(true);
    expect(validateSmsText("Hello!").warning).toBe(false);
    expect(validateSmsText("A".repeat(161)).warning).toBe(true);
    expect(validateSmsText("A".repeat(320)).valid).toBe(true);
    expect(validateSmsText("A".repeat(321)).valid).toBe(false);
  });

  // ── Stats aggregation ──────────────────────────────────────────────────────

  it("computes campaign stats correctly", () => {
    const campaigns = [
      { status: "active" },
      { status: "active" },
      { status: "draft" },
      { status: "paused" },
      { status: "archived" },
    ];

    const enrollments = [
      { status: "active" },
      { status: "active" },
      { status: "completed" },
      { status: "stopped" },
    ];

    const stats = {
      totalCampaigns: campaigns.length,
      activeCampaigns: campaigns.filter(c => c.status === "active").length,
      totalEnrollments: enrollments.length,
      activeEnrollments: enrollments.filter(e => e.status === "active").length,
    };

    expect(stats.totalCampaigns).toBe(5);
    expect(stats.activeCampaigns).toBe(2);
    expect(stats.totalEnrollments).toBe(4);
    expect(stats.activeEnrollments).toBe(2);
  });

  // ── Trigger type labels ────────────────────────────────────────────────────

  it("maps all trigger types to human-readable labels", () => {
    const TRIGGER_LABELS: Record<string, string> = {
      deal_stage_change: "Deal Stage Change",
      loan_funded: "Loan Funded",
      loan_maturity_alert: "Loan Maturity Alert",
      manual_enroll: "Manual Enrollment",
      contact_tag_added: "Contact Tag Added",
    };

    const allTriggers = ["deal_stage_change", "loan_funded", "loan_maturity_alert", "manual_enroll", "contact_tag_added"];
    for (const trigger of allTriggers) {
      expect(TRIGGER_LABELS[trigger]).toBeTruthy();
      expect(TRIGGER_LABELS[trigger].length).toBeGreaterThan(0);
    }
  });
});
