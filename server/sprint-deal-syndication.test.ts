/**
 * TDD tests for the Deal Syndication / Co-Lending Rooms module (6 pending items)
 *
 * Tests verify schema, router procedures, frontend pages, sidebar nav, and help panel.
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const schemaPath = path.resolve(__dirname, "../drizzle/schema.ts");
const schema = fs.readFileSync(schemaPath, "utf-8");

const appLayoutPath = path.resolve(__dirname, "../client/src/components/AppLayout.tsx");
const appLayout = fs.readFileSync(appLayoutPath, "utf-8");

const appTsxPath = path.resolve(__dirname, "../client/src/App.tsx");
const appTsx = fs.readFileSync(appTsxPath, "utf-8");

const helpPanelPath = path.resolve(__dirname, "../client/src/components/HelpPanel.tsx");
const helpPanel = fs.readFileSync(helpPanelPath, "utf-8");

const syndicationRouterPath = path.resolve(__dirname, "routers/syndication.ts");
const syndicationRouter = fs.readFileSync(syndicationRouterPath, "utf-8");

const syndicationRoomsPagePath = path.resolve(__dirname, "../client/src/pages/SyndicationRooms.tsx");
const syndicationRoomsPage = fs.readFileSync(syndicationRoomsPagePath, "utf-8");

const syndicationRoomDetailPath = path.resolve(__dirname, "../client/src/pages/SyndicationRoomDetail.tsx");
const syndicationRoomDetail = fs.readFileSync(syndicationRoomDetailPath, "utf-8");

// ─── 1. Schema: dealSyndications table ───────────────────────────────────────

describe("Schema — dealSyndications table", () => {
  it("defines dealSyndications table", () => {
    expect(schema).toMatch(/dealSyndications\s*=\s*mysqlTable/);
  });

  it("has status enum with open/funded/closed/cancelled", () => {
    const idx = schema.indexOf("dealSyndications");
    const block = schema.slice(idx, idx + 3000);
    expect(block).toMatch(/open/);
    expect(block).toMatch(/funded/);
    expect(block).toMatch(/closed/);
    expect(block).toMatch(/cancelled/);
  });

  it("has totalDealSize field", () => {
    const idx = schema.indexOf("dealSyndications");
    const block = schema.slice(idx, idx + 3000);
    expect(block).toMatch(/totalDealSize/);
  });
});

// ─── 2. Schema: syndicationParticipants table ─────────────────────────────────

describe("Schema — syndicationParticipants table", () => {
  it("defines syndicationParticipants table", () => {
    expect(schema).toMatch(/syndicationParticipants\s*=\s*mysqlTable/);
  });

  it("has participationPct field", () => {
    const idx = schema.indexOf("syndicationParticipants");
    const block = schema.slice(idx, idx + 2000);
    expect(block).toMatch(/participationPct/);
  });

  it("has role field with lead/co_lender/observer", () => {
    const idx = schema.indexOf("syndicationParticipants");
    const block = schema.slice(idx, idx + 2000);
    expect(block).toMatch(/lead/);
    expect(block).toMatch(/co_lender/);
    expect(block).toMatch(/observer/);
  });
});

// ─── 3. Schema: syndicationDocuments table ────────────────────────────────────

describe("Schema — syndicationDocuments table", () => {
  it("defines syndicationDocuments table", () => {
    expect(schema).toMatch(/syndicationDocuments\s*=\s*mysqlTable/);
  });

  it("has fileUrl and fileName fields", () => {
    const idx = schema.indexOf("syndicationDocuments");
    const block = schema.slice(idx, idx + 2000);
    expect(block).toMatch(/fileUrl/);
    expect(block).toMatch(/fileName/);
  });
});

// ─── 4. Schema: syndicationMessages table ────────────────────────────────────

describe("Schema — syndicationMessages table", () => {
  it("defines syndicationMessages table", () => {
    expect(schema).toMatch(/syndicationMessages\s*=\s*mysqlTable/);
  });

  it("has content and senderId fields", () => {
    const idx = schema.indexOf("syndicationMessages");
    const block = schema.slice(idx, idx + 2000);
    expect(block).toMatch(/content/);
    expect(block).toMatch(/senderId/);
  });
});

// ─── 5. Router: core procedures ──────────────────────────────────────────────

describe("Syndication router — core procedures", () => {
  it("exports createRoom procedure", () => {
    expect(syndicationRouter).toMatch(/createRoom/);
  });

  it("exports getRoom procedure", () => {
    expect(syndicationRouter).toMatch(/getRoom/);
  });

  it("exports listRooms procedure", () => {
    expect(syndicationRouter).toMatch(/listRooms/);
  });

  it("exports inviteParticipant procedure", () => {
    expect(syndicationRouter).toMatch(/inviteParticipant/);
  });

  it("exports updateParticipant procedure", () => {
    expect(syndicationRouter).toMatch(/updateParticipant/);
  });

  it("exports removeParticipant procedure", () => {
    expect(syndicationRouter).toMatch(/removeParticipant/);
  });

  it("exports updateRoomStatus procedure", () => {
    expect(syndicationRouter).toMatch(/updateRoomStatus/);
  });
});

// ─── 6. Router: workspace procedures ─────────────────────────────────────────

describe("Syndication router — workspace procedures", () => {
  it("exports postMessage procedure", () => {
    expect(syndicationRouter).toMatch(/postMessage/);
  });

  it("exports getMessages procedure", () => {
    expect(syndicationRouter).toMatch(/getMessages/);
  });

  it("exports uploadDocument procedure", () => {
    expect(syndicationRouter).toMatch(/uploadDocument/);
  });

  it("exports deleteDocument procedure", () => {
    expect(syndicationRouter).toMatch(/deleteDocument/);
  });

  it("exports generateAgreement procedure", () => {
    expect(syndicationRouter).toMatch(/generateAgreement/);
  });
});

// ─── 7. Frontend: SyndicationRooms list page ─────────────────────────────────

describe("Frontend — SyndicationRooms list page", () => {
  it("exists as a React component", () => {
    expect(syndicationRoomsPage).toMatch(/export default function SyndicationRooms/);
  });

  it("calls listRooms tRPC procedure", () => {
    expect(syndicationRoomsPage).toMatch(/syndication\.listRooms/);
  });

  it("calls createRoom tRPC procedure", () => {
    expect(syndicationRoomsPage).toMatch(/syndication\.createRoom/);
  });

  it("shows status filter UI", () => {
    expect(syndicationRoomsPage).toMatch(/status/i);
  });
});

// ─── 8. Frontend: SyndicationRoomDetail page ─────────────────────────────────

describe("Frontend — SyndicationRoomDetail page", () => {
  it("exists as a React component", () => {
    expect(syndicationRoomDetail).toMatch(/export default function SyndicationRoomDetail/);
  });

  it("calls getRoom tRPC procedure", () => {
    expect(syndicationRoomDetail).toMatch(/syndication\.getRoom/);
  });

  it("calls getMessages tRPC procedure", () => {
    expect(syndicationRoomDetail).toMatch(/syndication\.getMessages/);
  });

  it("calls postMessage tRPC procedure", () => {
    expect(syndicationRoomDetail).toMatch(/syndication\.postMessage/);
  });

  it("calls uploadDocument tRPC procedure", () => {
    expect(syndicationRoomDetail).toMatch(/syndication\.uploadDocument/);
  });

  it("calls generateAgreement tRPC procedure", () => {
    expect(syndicationRoomDetail).toMatch(/syndication\.generateAgreement/);
  });

  it("has Overview tab", () => {
    expect(syndicationRoomDetail).toMatch(/overview/i);
  });

  it("has Participants tab", () => {
    expect(syndicationRoomDetail).toMatch(/participants/i);
  });

  it("has Workspace tab", () => {
    expect(syndicationRoomDetail).toMatch(/workspace/i);
  });

  it("has Documents tab", () => {
    expect(syndicationRoomDetail).toMatch(/documents/i);
  });
});

// ─── 9. Navigation: sidebar nav item ─────────────────────────────────────────

describe("Navigation — Syndication Rooms sidebar nav item", () => {
  it("has Syndication Rooms nav item in AppLayout", () => {
    expect(appLayout).toMatch(/Syndication Rooms/);
  });

  it("links to /syndication", () => {
    expect(appLayout).toMatch(/href.*\/syndication/);
  });

  it("shows open rooms count badge", () => {
    expect(appLayout).toMatch(/openSyndicationRooms/);
  });

  it("queries listRooms for the badge count", () => {
    expect(appLayout).toMatch(/syndication\.listRooms/);
  });
});

// ─── 10. Navigation: App.tsx routes ──────────────────────────────────────────

describe("Navigation — App.tsx routes", () => {
  it("has /syndication route", () => {
    expect(appTsx).toMatch(/path.*\/syndication['"]/);
  });

  it("has /syndication/:id route", () => {
    expect(appTsx).toMatch(/path.*\/syndication\/:id/);
  });

  it("lazy-loads SyndicationRooms", () => {
    expect(appTsx).toMatch(/SyndicationRooms/);
  });

  it("lazy-loads SyndicationRoomDetail", () => {
    expect(appTsx).toMatch(/SyndicationRoomDetail/);
  });
});

// ─── 11. Help Panel: /syndication entry ──────────────────────────────────────

describe("Help Panel — /syndication entry", () => {
  it("has /syndication help entry", () => {
    expect(helpPanel).toMatch(/["'\/]syndication["']/);
  });

  it("has pageTitle for syndication", () => {
    const idx = helpPanel.indexOf('"/syndication"');
    const block = helpPanel.slice(idx, idx + 3000);
    expect(block).toMatch(/pageTitle/);
    expect(block).toMatch(/Syndication/);
  });

  it("has at least 5 help sections", () => {
    const idx = helpPanel.indexOf('"/syndication"');
    const block = helpPanel.slice(idx, idx + 5000);
    const matches = block.match(/title:/g) || [];
    expect(matches.length).toBeGreaterThanOrEqual(5);
  });

  it("has tips array with at least 3 tips", () => {
    const idx = helpPanel.indexOf('"/syndication"');
    const block = helpPanel.slice(idx, idx + 5000);
    expect(block).toMatch(/tips/);
    const tipMatches = block.match(/💡/g) || [];
    expect(tipMatches.length).toBeGreaterThanOrEqual(3);
  });

  it("handles /syndication/:id path in resolver", () => {
    expect(helpPanel).toMatch(/startsWith.*\/syndication\//);
  });
});
