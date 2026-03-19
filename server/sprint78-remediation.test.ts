/**
 * Sprint 78 Remediation — Intake Form Builder: Missing Features
 *
 * A) DnD: IntakeFormBuilder uses @dnd-kit/core + @dnd-kit/sortable for real drag-and-drop
 * B) Live Preview: IntakeFormBuilder has a two-column layout with a live preview panel
 * C) Slug URL: Public form accessible at /apply/:slug (not /forms/:token)
 * D) Sidebar: AppLayout has "Intake Forms" nav item under Origination
 * E) Branding link: TenantConfig branding card links to /intake-forms
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

const builderPath = "/home/ubuntu/mortgage-automator/client/src/pages/IntakeFormBuilder.tsx";
const appLayoutPath = "/home/ubuntu/mortgage-automator/client/src/components/AppLayout.tsx";
const tenantConfigPath = "/home/ubuntu/mortgage-automator/client/src/pages/TenantConfig.tsx";
const appTsxPath = "/home/ubuntu/mortgage-automator/client/src/App.tsx";
const publicFormPath = "/home/ubuntu/mortgage-automator/client/src/pages/PublicIntakeForm.tsx";
const intakeFormsRouterPath = "/home/ubuntu/mortgage-automator/server/routers/intakeForms.ts";

function section(src: string, keyword: string, size = 2000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

// ── A: Drag-and-Drop ──────────────────────────────────────────────────────────
describe("A — DnD: @dnd-kit wired in IntakeFormBuilder", () => {
  const src = readFileSync(builderPath, "utf8");

  it("A1: imports DndContext from @dnd-kit/core", () => {
    expect(src).toMatch(/import.*DndContext.*from\s+['"]@dnd-kit\/core['"]/);
  });

  it("A2: imports SortableContext or useSortable from @dnd-kit/sortable", () => {
    expect(src).toMatch(/import.*(?:SortableContext|useSortable).*from\s+['"]@dnd-kit\/sortable['"]/);
  });

  it("A3: DndContext wraps the field list in JSX", () => {
    expect(src).toMatch(/<DndContext/);
  });

  it("A4: SortableContext is used in JSX", () => {
    expect(src).toMatch(/<SortableContext/);
  });

  it("A5: onDragEnd handler is passed to DndContext", () => {
    expect(src).toMatch(/onDragEnd\s*=\s*\{/);
  });
});

// ── B: Live Preview Panel ─────────────────────────────────────────────────────
describe("B — Live Preview: two-column layout with preview panel", () => {
  const src = readFileSync(builderPath, "utf8");

  it("B1: has a grid or flex two-column layout class", () => {
    expect(src).toMatch(/grid-cols-2|lg:grid-cols-2|md:grid-cols-2|flex.*gap.*preview/);
  });

  it("B2: has a preview section/panel with a heading or label", () => {
    expect(src).toMatch(/[Pp]review/);
  });

  it("B3: preview panel renders form fields dynamically", () => {
    // Preview renders the fields array
    const previewSection = section(src, "Preview", 3000);
    expect(previewSection).toMatch(/fields\.map|fields\s*&&/);
  });

  it("B4: preview panel uses the form's brand color or logo", () => {
    const previewSection = section(src, "Preview", 3000);
    expect(previewSection).toMatch(/brandColor|logoUrl|brand.*color|logo/i);
  });
});

// ── C: Slug-based public URL ──────────────────────────────────────────────────
describe("C — Slug URL: /apply/:slug route", () => {
  const appSrc = readFileSync(appTsxPath, "utf8");
  const publicFormSrc = readFileSync(publicFormPath, "utf8");
  const routerSrc = readFileSync(intakeFormsRouterPath, "utf8");

  it("C1: App.tsx has a route for /apply/:slug", () => {
    expect(appSrc).toMatch(/\/apply\/:slug/);
  });

  it("C2: PublicIntakeForm uses /apply/:slug route param", () => {
    expect(publicFormSrc).toMatch(/\/apply\/:slug|params\?\.slug/);
  });

  it("C3: intakeForms router has a getPublicFormBySlug procedure", () => {
    expect(routerSrc).toMatch(/getPublicFormBySlug|getFormBySlug/);
  });

  it("C4: getPublicFormBySlug queries by slug field", () => {
    const sec = section(routerSrc, "getPublicFormBySlug", 500);
    if (!sec) {
      const sec2 = section(routerSrc, "getFormBySlug", 500);
      expect(sec2).toMatch(/slug/);
    } else {
      expect(sec).toMatch(/slug/);
    }
  });

  it("C5: IntakeFormBuilder shows /apply/:slug as the shareable URL", () => {
    const builderSrc = readFileSync(builderPath, "utf8");
    expect(builderSrc).toMatch(/\/apply\//);
  });
});

// ── D: Sidebar nav entry ──────────────────────────────────────────────────────
describe("D — Sidebar: Intake Forms nav item in AppLayout", () => {
  const src = readFileSync(appLayoutPath, "utf8");

  it("D1: AppLayout has an Intake Forms nav item", () => {
    expect(src).toMatch(/Intake Forms/);
  });

  it("D2: Intake Forms nav item links to /intake-forms", () => {
    const sec = section(src, "Intake Forms", 200);
    expect(sec).toMatch(/\/intake-forms/);
  });

  it("D3: Intake Forms nav item is in the Origination section", () => {
    const originationSection = section(src, '"origination"', 1500);
    expect(originationSection).toMatch(/Intake Forms/);
  });
});

// ── E: TenantConfig branding card link ────────────────────────────────────────
describe("E — TenantConfig: branding card links to Intake Forms builder", () => {
  const src = readFileSync(tenantConfigPath, "utf8");

  it("E1: TenantConfig branding card has a link to /intake-forms", () => {
    expect(src).toMatch(/\/intake-forms/);
  });

  it("E2: link text mentions managing forms or builder", () => {
    const sec = section(src, "/intake-forms", 300);
    expect(sec).toMatch(/[Mm]anage|[Bb]uilder|[Ff]orm|[Oo]pen/);
  });
});
