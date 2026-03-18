
// ─── Sprint 16 ────────────────────────────────────────────────────────────────
import * as path16 from 'path';
import * as fs16 from 'fs';

const s16RenewPagePath = path16.join(__dirname, '../client/src/pages/CopilotRenewPage.tsx');
const s16RenewPageSrc = fs16.existsSync(s16RenewPagePath) ? fs16.readFileSync(s16RenewPagePath, 'utf8') : '';

const s16LoanCopilotPath = path16.join(__dirname, '../client/src/components/LoanCopilot.tsx');
const s16LoanCopilotSrc = fs16.readFileSync(s16LoanCopilotPath, 'utf8');

const s16SearchPath = path16.join(__dirname, '../client/src/pages/CopilotSearch.tsx');
const s16SearchSrc = fs16.readFileSync(s16SearchPath, 'utf8');

describe('ZZ — /copilot/renew error states', () => {
  it('ZZ-1: CopilotRenewPage handles missing token (no token in URL)', () => {
    expect(s16RenewPageSrc).toMatch(/!token|token.*null|no.*token|missing.*token|Invalid.*Renew|No renewal/i);
  });
  it('ZZ-2: CopilotRenewPage shows error state for expired/invalid token', () => {
    expect(s16RenewPageSrc).toMatch(/isError|error.*state|Renewal Failed|expired|invalid/i);
  });
  it('ZZ-3: CopilotRenewPage shows red or destructive styling for error state', () => {
    const idx = s16RenewPageSrc.search(/isError|Renewal Failed|expired|invalid/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s16RenewPageSrc.slice(Math.max(0, idx - 100), idx + 500);
    expect(slice).toMatch(/destructive|red-|text-red|text-destructive|bg-red/i);
  });
  it('ZZ-4: CopilotRenewPage has a "Request new link" CTA or similar action for error state', () => {
    expect(s16RenewPageSrc).toMatch(/Request new link|request.*link|contact.*admin|Try again|Back to|Return/i);
  });
  it('ZZ-5: CopilotRenewPage shows success state with sharedUntil date', () => {
    expect(s16RenewPageSrc).toMatch(/isSuccess|sharedUntil|Sharing Extended|extended/i);
  });
  it('ZZ-6: CopilotRenewPage handles loading state', () => {
    expect(s16RenewPageSrc).toMatch(/isPending|isLoading|Loading|spinner|animate-spin/i);
  });
});

describe('AAA — Pinned section with divider in LoanCopilot conversation selector', () => {
  it('AAA-1: TeamConversationsPanel separates pinned and unpinned conversations', () => {
    expect(s16LoanCopilotSrc).toMatch(/pinnedConversations|pinned.*section|Pinned.*divider|pinnedList|unpinnedList|pinned.*conversations/i);
  });
  it('AAA-2: TeamConversationsPanel has a divider or separator between pinned and unpinned', () => {
    expect(s16LoanCopilotSrc).toMatch(/divider|separator|border-t|hr\s|Separator|section.*divider/i);
  });
  it('AAA-3: TeamConversationsPanel shows "Pinned" section label', () => {
    expect(s16LoanCopilotSrc).toMatch(/Pinned conversations|Pinned\s*<|>Pinned<|"Pinned"|'Pinned'/i);
  });
  it('AAA-4: Pinned section only shown when there are pinned conversations', () => {
    const idx = s16LoanCopilotSrc.search(/pinnedConversations|pinnedList|pinned.*section/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s16LoanCopilotSrc.slice(idx, idx + 800);
    expect(slice).toMatch(/\.length|\.length > 0|pinnedConversations\.length/i);
  });
  it('AAA-5: Unpinned section has a label or is shown separately from pinned', () => {
    expect(s16LoanCopilotSrc).toMatch(/unpinnedConversations|unpinned.*section|Other conversations|All conversations|unpinnedList/i);
  });
  it('AAA-6: Pinned conversations are filtered using isPinned', () => {
    const idx = s16LoanCopilotSrc.search(/pinnedConversations|pinnedList/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s16LoanCopilotSrc.slice(idx, idx + 300);
    expect(slice).toMatch(/isPinned|filter.*pinned|pinned.*filter/i);
  });
});

describe('BBB — Bulk pin keyboard shortcut in CopilotSearch', () => {
  it('BBB-1: CopilotSearch has a keydown event listener', () => {
    expect(s16SearchSrc).toMatch(/keydown|keyDown|addEventListener.*key|handleKeyDown/i);
  });
  it('BBB-2: CopilotSearch keyboard shortcut triggers on "p" key', () => {
    const idx = s16SearchSrc.search(/keydown|keyDown|addEventListener.*key|handleKeyDown/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s16SearchSrc.slice(idx, idx + 800);
    expect(slice).toMatch(/"p"|'p'|key.*p|e\.key.*p/i);
  });
  it('BBB-3: Keyboard shortcut only fires when conversations are selected', () => {
    const idx = s16SearchSrc.search(/keydown|keyDown|addEventListener.*key|handleKeyDown/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s16SearchSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/someSelected|selectedIds.*size|size.*selectedIds|selectedIds\.size > 0/i);
  });
  it('BBB-4: Keyboard shortcut is ignored when focus is in an input', () => {
    const idx = s16SearchSrc.search(/keydown|keyDown|addEventListener.*key|handleKeyDown/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s16SearchSrc.slice(idx, idx + 1000);
    expect(slice).toMatch(/INPUT|TEXTAREA|SELECT|tagName|isContentEditable/i);
  });
  it('BBB-5: Keyboard shortcut calls handleBulkPin or bulkPin mutation', () => {
    const idx = s16SearchSrc.search(/keydown|keyDown|addEventListener.*key|handleKeyDown/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s16SearchSrc.slice(idx, idx + 1200);
    expect(slice).toMatch(/handleBulkPin|bulkPin|allSelectedPinned/i);
  });
  it('BBB-6: Keyboard shortcut useEffect cleans up the event listener', () => {
    const idx = s16SearchSrc.search(/keydown|keyDown|addEventListener.*key|handleKeyDown/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s16SearchSrc.slice(idx, idx + 1500);
    expect(slice).toMatch(/removeEventListener|cleanup|return\s*\(\s*\)/i);
  });
});
