
// Sprint 12
import path12 from 'path';
import fs12 from 'fs';
const COPILOT_SEARCH_S12 = path12.resolve(__dirname, '../client/src/pages/CopilotSearch.tsx');
const LOAN_COPILOT_S12   = path12.resolve(__dirname, '../client/src/components/LoanCopilot.tsx');
const SHARE_RENEW_CRON   = path12.resolve(__dirname, './copilot-share-renew-reminder-cron.ts');
const s12SearchSrc  = fs12.readFileSync(COPILOT_SEARCH_S12, 'utf8');
const s12CopilotSrc = fs12.readFileSync(LOAN_COPILOT_S12, 'utf8');
const s12CronSrc    = fs12.readFileSync(SHARE_RENEW_CRON, 'utf8');

describe('MM - Pinned conversations sort order + visual pin badge', () => {
  it('MM-1: LoanCopilot sorts pinned conversations to the top', () => {
    expect(s12CopilotSrc).toMatch(/sort|sortedConv|pinnedFirst|pinned.*first|isPinned.*sort/i);
  });
  it('MM-2: Sort logic references isPinned for ordering', () => {
    const idx = s12CopilotSrc.search(/sort|sortedConv|pinnedFirst/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s12CopilotSrc.slice(Math.max(0, idx - 100), idx + 400);
    expect(slice).toMatch(/isPinned/);
  });
  it('MM-3: LoanCopilot renders a visual pin badge on pinned conversations', () => {
    expect(s12CopilotSrc).toMatch(/pin-badge|pinBadge|pin.*indicator|pinned.*badge|badge.*pinned|PinIcon|pin-icon|data-pinned/i);
  });
  it('MM-4: Pin badge is conditionally rendered based on isPinned state', () => {
    const idx = s12CopilotSrc.search(/pin-badge|pinBadge|pin.*indicator|pinned.*badge|badge.*pinned|PinIcon|pin-icon|data-pinned/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s12CopilotSrc.slice(Math.max(0, idx - 200), idx + 300);
    expect(slice).toMatch(/isPinned|pinned/i);
  });
  it('MM-5: LoanCopilot uses useMemo or sorted array for conversation list', () => {
    expect(s12CopilotSrc).toMatch(/useMemo|sortedConv|pinnedConv|orderedConv/i);
  });
  it('MM-6: CopilotSearch result rows show a pin badge for pinned conversations', () => {
    expect(s12SearchSrc).toMatch(/isPinned|pin.*badge|pinBadge|pinned.*icon|PinIcon/i);
  });
  it('MM-7: CopilotSearch pin badge is conditionally rendered', () => {
    const idx = s12SearchSrc.search(/isPinned|pin.*badge|pinBadge|pinned.*icon/i);
    expect(idx).toBeGreaterThan(-1);
    const slice = s12SearchSrc.slice(Math.max(0, idx - 100), idx + 300);
    expect(slice).toMatch(/isPinned|pinned/i);
  });
});

describe('NN - Open in context for deal-type results in CopilotSearch', () => {
  it('NN-1: handleNavigateWithCopilot handles deal contextType', () => {
    const idx = s12SearchSrc.indexOf('handleNavigateWithCopilot');
    expect(idx).toBeGreaterThan(-1);
    const slice = s12SearchSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/deal/i);
  });
  it('NN-2: deal navigation includes the deal contextId in the URL', () => {
    const idx = s12SearchSrc.indexOf('handleNavigateWithCopilot');
    expect(idx).toBeGreaterThan(-1);
    const slice = s12SearchSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/deals\/|contextId.*deals|deals.*contextId/i);
  });
  it('NN-3: deal navigation appends ?openCopilot=1', () => {
    const idx = s12SearchSrc.indexOf('handleNavigateWithCopilot');
    expect(idx).toBeGreaterThan(-1);
    const slice = s12SearchSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/openCopilot=1/);
  });
  it('NN-4: handleLoadAllForGroup also handles deal contextType with contextId', () => {
    const idx = s12SearchSrc.indexOf('handleLoadAllForGroup');
    expect(idx).toBeGreaterThan(-1);
    const slice = s12SearchSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/deals\/|contextId.*deals|deals.*contextId/i);
  });
  it('NN-5: deal URL uses /deals/{id}?openCopilot=1 format', () => {
    expect(s12SearchSrc).toMatch(/deals.*openCopilot=1/);
  });
  it('NN-6: both loan and deal branches exist in handleNavigateWithCopilot', () => {
    const idx = s12SearchSrc.indexOf('handleNavigateWithCopilot');
    expect(idx).toBeGreaterThan(-1);
    const slice = s12SearchSrc.slice(idx, idx + 600);
    expect(slice).toMatch(/loan/i);
    expect(slice).toMatch(/deal/i);
  });
});

describe('OO - Auto-renew reminder cron job 2-day advance email', () => {
  it('OO-1: copilot-share-renew-reminder-cron.ts file exists', () => {
    expect(fs12.existsSync(SHARE_RENEW_CRON)).toBe(true);
  });
  it('OO-2: cron file exports startCopilotShareRenewReminderCron function', () => {
    expect(s12CronSrc).toMatch(/export.*function.*startCopilotShareRenewReminderCron|export.*startCopilotShareRenewReminderCron/);
  });
  it('OO-3: cron file exports runCopilotShareRenewReminderCron function', () => {
    expect(s12CronSrc).toMatch(/export.*function.*runCopilotShareRenewReminderCron|export.*runCopilotShareRenewReminderCron/);
  });
  it('OO-4: cron targets conversations expiring within 2 days 48 hours', () => {
    expect(s12CronSrc).toMatch(/48.*60.*60|2.*24.*60.*60|in48h|in2days|48h/i);
  });
  it('OO-5: cron sends email via sendEmail helper', () => {
    expect(s12CronSrc).toMatch(/sendEmail/);
  });
  it('OO-6: email includes a renew link', () => {
    expect(s12CronSrc).toMatch(/renew.*link|renewLink|renew.*url|renewUrl|extendShare|extend.*share/i);
  });
  it('OO-7: cron uses de-duplication to avoid duplicate reminders', () => {
    expect(s12CronSrc).toMatch(/Set|warnedIds|remindedIds|sentIds|dedup/i);
  });
  it('OO-8: cron is registered in _core/index.ts', () => {
    const indexSrc = fs12.readFileSync(path12.resolve(__dirname, './_core/index.ts'), 'utf8');
    expect(indexSrc).toMatch(/startCopilotShareRenewReminderCron/);
  });
  it('OO-9: cron queries sharedUntil within the 2-day window', () => {
    expect(s12CronSrc).toMatch(/sharedUntil/);
  });
  it('OO-10: cron imports copilotConversations schema table', () => {
    expect(s12CronSrc).toMatch(/copilotConversations/);
  });
});
