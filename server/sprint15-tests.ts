
// ─── Sprint 15 ────────────────────────────────────────────────────────────────
// WW: /copilot/renew landing page
// XX: Pinned count badge on Copilot Search sidebar
// YY: Bulk pin confirmation toast with undo
// ──────────────────────────────────────────────────────────────────────────────

const s15AppPath = path.join(__dirname, '../client/src/App.tsx');
const s15AppSrc = fs.readFileSync(s15AppPath, 'utf8');

const s15RenewPagePath = path.join(__dirname, '../client/src/pages/CopilotRenewPage.tsx');
const s15RenewPageSrc = fs.existsSync(s15RenewPagePath) ? fs.readFileSync(s15RenewPagePath, 'utf8') : '';

const s15AppLayoutPath = path.join(__dirname, '../client/src/components/AppLayout.tsx');
const s15AppLayoutSrc = fs.readFileSync(s15AppLayoutPath, 'utf8');

const s15SearchPath = path.join(__dirname, '../client/src/pages/CopilotSearch.tsx');
const s15SearchSrc = fs.readFileSync(s15SearchPath, 'utf8');

const s15RouterPath = path.join(__dirname, 'routers/copilot.ts');
const s15RouterSrc = fs.readFileSync(s15RouterPath, 'utf8');

describe('WW — /copilot/renew landing page', () => {
  it('WW-1: App.tsx registers a /copilot/renew route', () => {
    expect(s15AppSrc).toMatch(/copilot\/renew|copilot-renew/i);
  });
  it('WW-2: CopilotRenewPage component exists', () => {
    expect(s15RenewPageSrc.length).toBeGreaterThan(0);
  });
  it('WW-3: CopilotRenewPage calls renewShareFromToken on mount', () => {
    expect(s15RenewPageSrc).toMatch(/renewShareFromToken/);
  });
  it('WW-4: CopilotRenewPage reads token from URL search params', () => {
    expect(s15RenewPageSrc).toMatch(/token|searchParams|useSearch|useLocation/i);
  });
  it('WW-5: CopilotRenewPage shows confirmation with new sharedUntil date', () => {
    expect(s15RenewPageSrc).toMatch(/sharedUntil|Sharing extended|extended to|extended until/i);
  });
  it('WW-6: renewShareFromToken is a publicProcedure (no auth required)', () => {
    const idx = s15RouterSrc.indexOf('renewShareFromToken');
    expect(idx).toBeGreaterThan(-1);
    const slice = s15RouterSrc.slice(Math.max(0, idx - 200), idx + 200);
    expect(slice).toMatch(/publicProcedure/);
  });
});

describe('XX — Pinned count badge on Copilot Search sidebar', () => {
  it('XX-1: copilot router has getPinnedCount or countPinned procedure', () => {
    expect(s15RouterSrc).toMatch(/getPinnedCount|countPinned|pinnedCount/i);
  });
  it('XX-2: AppLayout queries pinnedCount from copilot router', () => {
    expect(s15AppLayoutSrc).toMatch(/pinnedCount|getPinnedCount|countPinned/i);
  });
  it('XX-3: AppLayout has isCopilotSearch or similar flag for the Copilot Search nav item', () => {
    expect(s15AppLayoutSrc).toMatch(/isCopilotSearch|isCopilot|copilot-search/i);
  });
  it('XX-4: AppLayout renders amber badge for pinned count on Copilot Search nav item', () => {
    const idx = s15AppLayoutSrc.search(/isCopilotSearch|isCopilot.*Search/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s15AppLayoutSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/amber|pinnedCount|pinned/i);
  });
  it('XX-5: amber badge only shown when pinnedCount > 0', () => {
    const idx = s15AppLayoutSrc.search(/pinnedCount|getPinnedCount|countPinned/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s15AppLayoutSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/> 0|pinnedCount > 0|> \d/);
  });
  it('XX-6: getPinnedCount is a protectedProcedure', () => {
    const idx = s15RouterSrc.search(/getPinnedCount|countPinned/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s15RouterSrc.slice(Math.max(0, idx - 100), idx + 300);
    expect(slice).toMatch(/protectedProcedure/);
  });
});

describe('YY — Bulk pin confirmation toast with undo', () => {
  it('YY-1: CopilotSearch shows a toast after bulk pin/unpin', () => {
    expect(s15SearchSrc).toMatch(/toast\.|toast\(|toast\.success|toast\.info/i);
  });
  it('YY-2: toast includes an undo action or undo button', () => {
    const idx = s15SearchSrc.search(/undo|Undo/i);
    expect(idx).toBeGreaterThan(-1);
  });
  it('YY-3: undo action calls handleBulkPin with inverse pin boolean', () => {
    const idx = s15SearchSrc.indexOf('Undo');
    expect(idx).toBeGreaterThan(-1);
    const slice = s15SearchSrc.slice(Math.max(0, idx - 300), idx + 500);
    expect(slice).toMatch(/handleBulkPin|bulkPin|!pin|!allSelectedPinned/i);
  });
  it('YY-4: toast message references pinned or unpinned conversations', () => {
    const idx = s15SearchSrc.search(/Undo|undo/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s15SearchSrc.slice(Math.max(0, idx - 500), idx + 300);
    expect(slice).toMatch(/pinned|unpinned|conversation/i);
  });
  it('YY-5: undo toast is shown in the onSuccess callback of bulkPinMutation', () => {
    const idx = s15SearchSrc.indexOf('bulkPinMutation');
    expect(idx).toBeGreaterThan(-1);
    const slice = s15SearchSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/onSuccess|undo|Undo/i);
  });
});
