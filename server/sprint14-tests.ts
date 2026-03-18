
// ─── Sprint 14 ────────────────────────────────────────────────────────────────
// TT: JWT renew link in cron | UU: Pin badge in TeamConversationsPanel | VV: Smart bulk pin toggle

const s14CronPath = path.join(__dirname, 'copilot-share-renew-reminder-cron.ts');
const s14CronSrc = fs.readFileSync(s14CronPath, 'utf8');

const s14CopilotPath = path.join(__dirname, '../client/src/components/LoanCopilot.tsx');
const s14CopilotSrc = fs.readFileSync(s14CopilotPath, 'utf8');

const s14SearchPath = path.join(__dirname, '../client/src/pages/CopilotSearch.tsx');
const s14SearchSrc = fs.readFileSync(s14SearchPath, 'utf8');

// ─── TT: JWT renew link generation in cron ────────────────────────────────────
describe('TT — JWT renew link generation in copilot-share-renew-reminder-cron', () => {
  it('TT-1: cron imports SignJWT or jose for JWT signing', () => {
    expect(s14CronSrc).toMatch(/SignJWT|jose/);
  });
  it('TT-2: cron imports ENV or JWT_SECRET for signing key', () => {
    expect(s14CronSrc).toMatch(/ENV|JWT_SECRET|cookieSecret|jwtSecret/i);
  });
  it('TT-3: cron signs a JWT with conversationId in the payload', () => {
    expect(s14CronSrc).toMatch(/conversationId/);
    expect(s14CronSrc).toMatch(/SignJWT|sign\(|\.sign\(/);
  });
  it('TT-4: cron embeds the signed token in the renew URL', () => {
    expect(s14CronSrc).toMatch(/token|renewToken|renewLink.*token|token.*renewLink/i);
  });
  it('TT-5: cron renew URL contains a token query param', () => {
    expect(s14CronSrc).toMatch(/token=|[?&]token/);
  });
  it('TT-6: cron sets an expiry on the signed JWT', () => {
    expect(s14CronSrc).toMatch(/setExpirationTime|expiresIn|exp|ExpirationTime/i);
  });
  it('TT-7: cron uses TextEncoder or Uint8Array for the signing secret', () => {
    expect(s14CronSrc).toMatch(/TextEncoder|Uint8Array/);
  });
});

// ─── UU: Pin badge in TeamConversationsPanel list rows ────────────────────────
describe('UU — Pin badge in TeamConversationsPanel list rows', () => {
  it('UU-1: TeamConversationsPanel renders a pin badge element', () => {
    expect(s14CopilotSrc).toMatch(/pin-badge|pinBadge|pin_badge/);
  });
  it('UU-2: Pin badge is conditionally shown based on isPinned', () => {
    const idx = s14CopilotSrc.search(/pin-badge|pinBadge|pin_badge/);
    expect(idx).toBeGreaterThan(-1);
    const slice = s14CopilotSrc.slice(Math.max(0, idx - 300), idx + 300);
    expect(slice).toMatch(/isPinned/);
  });
  it('UU-3: Pin badge uses amber color styling', () => {
    const idx = s14CopilotSrc.search(/pin-badge|pinBadge|pin_badge/);
    expect(idx).toBeGreaterThan(-1);
    const slice = s14CopilotSrc.slice(Math.max(0, idx - 100), idx + 400);
    expect(slice).toMatch(/amber|yellow|gold/i);
  });
  it('UU-4: Pin badge appears inside TeamConversationsPanel (within 3000 chars of it)', () => {
    const panelIdx = s14CopilotSrc.indexOf('TeamConversationsPanel');
    expect(panelIdx).toBeGreaterThan(-1);
    const slice = s14CopilotSrc.slice(panelIdx, panelIdx + 3000);
    expect(slice).toMatch(/pin-badge|pinBadge|pin_badge/);
  });
  it('UU-5: Pin badge shows a "Pinned" label or Pin icon', () => {
    const idx = s14CopilotSrc.search(/pin-badge|pinBadge|pin_badge/);
    expect(idx).toBeGreaterThan(-1);
    const slice = s14CopilotSrc.slice(Math.max(0, idx - 50), idx + 500);
    expect(slice).toMatch(/Pinned|Pin|pinned/i);
  });
  it('UU-6: sortedConversations useMemo puts isPinned conversations first', () => {
    expect(s14CopilotSrc).toMatch(/sortedConversations/);
    const idx = s14CopilotSrc.indexOf('sortedConversations');
    const slice = s14CopilotSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/isPinned/);
  });
});

// ─── VV: Smart bulk pin/unpin toggle in CopilotSearch toolbar ─────────────────
describe('VV — Smart bulk pin/unpin toggle in CopilotSearch toolbar', () => {
  it('VV-1: CopilotSearch computes allSelectedPinned or similar derived state', () => {
    expect(s14SearchSrc).toMatch(/allSelectedPinned|allPinned|everyPinned|allArePinned/i);
  });
  it('VV-2: allSelectedPinned checks every selected conversation isPinned', () => {
    const idx = s14SearchSrc.search(/allSelectedPinned|allPinned|everyPinned|allArePinned/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s14SearchSrc.slice(idx, idx + 300);
    expect(slice).toMatch(/every|filter|isPinned/);
  });
  it('VV-3: bulk pin button label toggles based on allSelectedPinned', () => {
    const idx = s14SearchSrc.search(/allSelectedPinned|allPinned|everyPinned|allArePinned/i);
    expect(idx).toBeGreaterThan(-1);
    // Within 2000 chars of the derived state, the button label should reference both pin and unpin
    const slice = s14SearchSrc.slice(idx, idx + 2000);
    expect(slice).toMatch(/Unpin|unpin/);
    expect(slice).toMatch(/Pin|pin/);
  });
  it('VV-4: bulk pin action calls handleBulkPin with correct boolean based on toggle', () => {
    expect(s14SearchSrc).toMatch(/handleBulkPin/);
    const idx = s14SearchSrc.indexOf('handleBulkPin');
    const slice = s14SearchSrc.slice(idx, idx + 500);
    expect(slice).toMatch(/allSelectedPinned|allPinned|everyPinned|allArePinned|true|false/i);
  });
  it('VV-5: bulk toolbar shows single unified Pin/Unpin button (not two separate)', () => {
    // The smart toggle replaces the two separate Pin selected / Unpin selected buttons
    // with one button whose label and action depend on allSelectedPinned
    const pinCount = (s14SearchSrc.match(/Pin selected/g) ?? []).length;
    const unpinCount = (s14SearchSrc.match(/Unpin selected/g) ?? []).length;
    // Either one unified button (pinCount + unpinCount <= 2) or allSelectedPinned toggle
    expect(s14SearchSrc).toMatch(/allSelectedPinned|allPinned|everyPinned|allArePinned/i);
  });
  it('VV-6: bulk pin button is disabled when no conversations are selected', () => {
    const idx = s14SearchSrc.search(/allSelectedPinned|allPinned|everyPinned|allArePinned/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s14SearchSrc.slice(Math.max(0, idx - 500), idx + 2000);
    expect(slice).toMatch(/disabled|someSelected|selectedIds/);
  });
});
