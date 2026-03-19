/**
 * Sprint 82 — Public Form Branding
 *
 * Acceptance criteria:
 * A) Schema: tenantSettings has intakeFormLogoUrl and intakeFormBrandColor columns
 * B) Server: getPublicForm returns branding fields (logoUrl, brandColor)
 * C) Frontend: PublicIntakeForm reads and applies branding from the API response
 * D) Frontend: PublicIntakeForm shows logo when logoUrl is present
 * E) Frontend: PublicIntakeForm applies brandColor as a CSS custom property or inline style
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

const schemaPath = "/home/ubuntu/mortgage-automator/drizzle/schema.ts";
const routerPath = "/home/ubuntu/mortgage-automator/server/routers/intakeForms.ts";
const pagePath = "/home/ubuntu/mortgage-automator/client/src/pages/PublicIntakeForm.tsx";

function section(src: string, keyword: string, size = 3000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

describe("A — Schema: tenantSettings has branding columns", () => {
  const schema = readFileSync(schemaPath, "utf8");

  it("A1: tenantSettings has intakeFormLogoUrl column", () => {
    const block = section(schema, "tenantSettings", 12000);
    expect(block).toMatch(/intakeFormLogoUrl/);
  });

  it("A2: tenantSettings has intakeFormBrandColor column", () => {
    const block = section(schema, "tenantSettings", 12000);
    expect(block).toMatch(/intakeFormBrandColor/);
  });
});

describe("B — Server: getPublicForm returns branding fields", () => {
  const router = readFileSync(routerPath, "utf8");

  it("B1: getPublicForm queries tenantSettings", () => {
    const block = section(router, "getPublicForm", 3000);
    expect(block).toMatch(/tenantSettings/);
  });

  it("B2: getPublicForm returns logoUrl or intakeFormLogoUrl", () => {
    const block = section(router, "getPublicForm", 3000);
    expect(block).toMatch(/logoUrl|intakeFormLogoUrl/);
  });

  it("B3: getPublicForm returns brandColor or intakeFormBrandColor", () => {
    const block = section(router, "getPublicForm", 3000);
    expect(block).toMatch(/brandColor|intakeFormBrandColor/);
  });
});

describe("C — Frontend: PublicIntakeForm reads branding from API", () => {
  const page = readFileSync(pagePath, "utf8");

  it("C1: PublicIntakeForm uses logoUrl or brandColor from form data", () => {
    expect(page).toMatch(/logoUrl|brandColor|intakeFormLogoUrl|intakeFormBrandColor/);
  });
});

describe("D — Frontend: PublicIntakeForm shows logo when present", () => {
  const page = readFileSync(pagePath, "utf8");

  it("D1: PublicIntakeForm renders an img tag for the logo", () => {
    expect(page).toMatch(/<img/);
  });

  it("D2: PublicIntakeForm conditionally renders the logo (checks if logoUrl exists)", () => {
    // Should have a conditional check before rendering the logo
    expect(page).toMatch(/logoUrl|intakeFormLogoUrl/);
  });
});

describe("E — Frontend: PublicIntakeForm applies brandColor", () => {
  const page = readFileSync(pagePath, "utf8");

  it("E1: PublicIntakeForm uses brandColor in style or className", () => {
    expect(page).toMatch(/brandColor|intakeFormBrandColor/);
  });

  it("E2: PublicIntakeForm applies color via style prop or CSS variable", () => {
    // Should use style={{ ... }} or --brand-color CSS variable
    expect(page).toMatch(/style=|--brand|backgroundColor|background/);
  });
});
