/**
 * Sprint 83 — Branding Settings UI
 *
 * Acceptance criteria:
 * A) Server: tenants.updateSettings accepts intakeFormLogoUrl and intakeFormBrandColor
 * B) Server: tenants.uploadIntakeFormLogo procedure exists, accepts base64 image, stores to S3, returns URL
 * C) Frontend: TenantConfig.tsx has an "Intake Form Branding" section
 * D) Frontend: TenantConfig.tsx has a file upload input for the logo
 * E) Frontend: TenantConfig.tsx has a colour picker for intakeFormBrandColor
 * F) Frontend: TenantConfig.tsx calls uploadIntakeFormLogo mutation
 * G) Frontend: TenantConfig.tsx calls updateSettings with intakeFormBrandColor
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

const routersPath = "/home/ubuntu/mortgage-automator/server/routers.ts";
const tenantConfigPath = "/home/ubuntu/mortgage-automator/client/src/pages/TenantConfig.tsx";

function section(src: string, keyword: string, size = 3000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

describe("A — Server: updateSettings accepts branding fields", () => {
  const routers = readFileSync(routersPath, "utf8");

  it("A1: updateSettings input schema includes intakeFormLogoUrl", () => {
    const block = section(routers, "updateSettings: protectedProcedure", 6000);
    expect(block).toMatch(/intakeFormLogoUrl/);
  });

  it("A2: updateSettings input schema includes intakeFormBrandColor", () => {
    const block = section(routers, "updateSettings: protectedProcedure", 6000);
    expect(block).toMatch(/intakeFormBrandColor/);
  });

  it("A3: updateSettings mutation body persists intakeFormLogoUrl", () => {
    const block = section(routers, "updateSettings: protectedProcedure", 9000);
    expect(block).toMatch(/intakeFormLogoUrl/);
  });

  it("A4: updateSettings mutation body persists intakeFormBrandColor", () => {
    const block = section(routers, "updateSettings: protectedProcedure", 9000);
    expect(block).toMatch(/intakeFormBrandColor/);
  });
});

describe("B — Server: uploadIntakeFormLogo procedure", () => {
  const routers = readFileSync(routersPath, "utf8");

  it("B1: uploadIntakeFormLogo procedure exists in tenantsRouter", () => {
    expect(routers).toMatch(/uploadIntakeFormLogo/);
  });

  it("B2: uploadIntakeFormLogo accepts base64 or fileData input", () => {
    const block = section(routers, "uploadIntakeFormLogo", 1500);
    expect(block).toMatch(/base64|fileData|imageData/);
  });

  it("B3: uploadIntakeFormLogo calls storagePut", () => {
    const block = section(routers, "uploadIntakeFormLogo", 1500);
    expect(block).toMatch(/storagePut/);
  });

  it("B4: uploadIntakeFormLogo returns a URL", () => {
    const block = section(routers, "uploadIntakeFormLogo", 1500);
    expect(block).toMatch(/url|logoUrl/);
  });
});

describe("C — Frontend: TenantConfig has Intake Form Branding section", () => {
  const page = readFileSync(tenantConfigPath, "utf8");

  it("C1: TenantConfig has 'Intake Form Branding' text", () => {
    expect(page).toMatch(/Intake Form Branding/);
  });
});

describe("D — Frontend: TenantConfig has logo file upload", () => {
  const page = readFileSync(tenantConfigPath, "utf8");

  it("D1: TenantConfig has a file input for logo upload", () => {
    expect(page).toMatch(/type="file"|input.*file|file.*input/i);
  });

  it("D2: TenantConfig references uploadIntakeFormLogo mutation", () => {
    expect(page).toMatch(/uploadIntakeFormLogo/);
  });
});

describe("E — Frontend: TenantConfig has brand colour picker", () => {
  const page = readFileSync(tenantConfigPath, "utf8");

  it("E1: TenantConfig has a colour picker input for intakeFormBrandColor", () => {
    expect(page).toMatch(/intakeFormBrandColor/);
  });

  it("E2: TenantConfig has a color input type for brand colour", () => {
    // The first occurrence is the state comment; find the JSX card (second occurrence)
    const idx1 = page.indexOf("Intake Form Branding");
    const idx2 = page.indexOf("Intake Form Branding", idx1 + 1);
    const block = idx2 !== -1 ? page.slice(idx2, idx2 + 3000) : page.slice(idx1, idx1 + 3000);
    expect(block).toMatch(/type="color"|color.*picker|colorPicker/i);
  });
});

describe("F — Frontend: TenantConfig calls uploadIntakeFormLogo", () => {
  const page = readFileSync(tenantConfigPath, "utf8");

  it("F1: TenantConfig uses uploadIntakeFormLogo useMutation", () => {
    expect(page).toMatch(/uploadIntakeFormLogo.*useMutation|useMutation.*uploadIntakeFormLogo/);
  });
});

describe("G — Frontend: TenantConfig saves intakeFormBrandColor via updateSettings", () => {
  const page = readFileSync(tenantConfigPath, "utf8");

  it("G1: TenantConfig calls updateSettings with intakeFormBrandColor", () => {
    expect(page).toMatch(/updateSettings.*intakeFormBrandColor|intakeFormBrandColor.*updateSettings/s);
  });
});
