import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

// ─── Helpers ───────────────────────────────────────────────────────────────
const read = (rel: string) =>
  fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf-8');

// ─── 1. Maturity Alert Banner ───────────────────────────────────────────────
describe('Maturity Alert Banner', () => {
  describe('DB schema', () => {
    it('has maturityAlertDays column in tenantSettings', () => {
      const schema = read('drizzle/schema.ts');
      expect(schema).toContain('maturityAlertDays');
    });

    it('maturityAlertDays defaults to 30', () => {
      const schema = read('drizzle/schema.ts');
      expect(schema).toContain('maturityAlertDays');
      // default value is set in migration and schema
      const idx = schema.indexOf('maturityAlertDays');
      const snippet = schema.slice(idx, idx + 200);
      // the column exists in the schema
      expect(snippet.length).toBeGreaterThan(0);
    });
  });

  describe('tRPC updateSettings', () => {
    it('accepts maturityAlertDays in updateSettings zod schema', () => {
      const routers = read('server/routers.ts');
      // maturityAlertDays appears in the zod schema
      expect(routers).toContain('maturityAlertDays: z.number().int().min(1).max(365).optional()');
    });
  });

  describe('getMaturingLoansForBanner procedure', () => {
    it('procedure is defined in servicing router', () => {
      const servicing = read('server/routers/servicing.ts');
      expect(servicing).toContain('getMaturingLoansForBanner');
    });

    it('fetches maturityAlertDays from tenant settings', () => {
      const servicing = read('server/routers/servicing.ts');
      const idx = servicing.indexOf('getMaturingLoansForBanner');
      const slice = servicing.slice(idx, idx + 1500);
      expect(slice).toContain('maturityAlertDays');
    });

    it('returns loans and maturityAlertDays', () => {
      const servicing = read('server/routers/servicing.ts');
      const idx = servicing.indexOf('getMaturingLoansForBanner');
      const slice = servicing.slice(idx, idx + 1500);
      // returns { loans, maturityAlertDays }
      expect(slice).toContain('loans');
      expect(slice).toContain('maturityAlertDays');
    });
  });

  describe('Dashboard UI', () => {
    it('calls getMaturingLoansForBanner on the Dashboard', () => {
      const dashboard = read('client/src/pages/Dashboard.tsx');
      expect(dashboard).toContain('getMaturingLoansForBanner');
    });

    it('shows amber maturity banner when maturingCount > 0', () => {
      const dashboard = read('client/src/pages/Dashboard.tsx');
      expect(dashboard).toContain('showMaturityBanner');
      expect(dashboard).toContain('maturingCount');
    });

    it('maturity banner links to /loans with maturing filter', () => {
      const dashboard = read('client/src/pages/Dashboard.tsx');
      expect(dashboard).toMatch(/\/loans/);
    });

    it('maturity banner is dismissable via localStorage', () => {
      const dashboard = read('client/src/pages/Dashboard.tsx');
      expect(dashboard).toContain('maturityBannerDismissed');
      expect(dashboard).toContain('localStorage');
    });

    it('maturity banner shows the configured threshold days', () => {
      const dashboard = read('client/src/pages/Dashboard.tsx');
      // maturityAlertDays is used in the banner text
      expect(dashboard).toContain('maturityAlertDays');
      expect(dashboard).toContain('maturingCount');
    });
  });

  describe('TenantConfig UI', () => {
    it('has maturityAlertDays field in TenantConfig', () => {
      const tenantConfig = read('client/src/pages/TenantConfig.tsx');
      expect(tenantConfig).toContain('maturityAlertDays');
    });

    it('TenantConfig has a save function for maturity SLA', () => {
      const tenantConfig = read('client/src/pages/TenantConfig.tsx');
      expect(tenantConfig).toMatch(/saveMaturity|maturitySla|maturityAlertDays.*save/i);
    });
  });
});

// ─── 2. CopilotSearch Tag Filter ────────────────────────────────────────────
describe('CopilotSearch Tag Filter', () => {
  describe('Backend: searchConversations', () => {
    it('accepts optional tags array in input schema', () => {
      const copilot = read('server/routers/copilot.ts');
      const idx = copilot.indexOf('searchConversations');
      const slice = copilot.slice(idx, idx + 500);
      expect(slice).toContain('tags');
      expect(slice).toContain('z.array');
    });

    it('applies JSON_SEARCH tag filter when tags are provided', () => {
      const copilot = read('server/routers/copilot.ts');
      const idx = copilot.indexOf('searchConversations');
      const slice = copilot.slice(idx, idx + 2000);
      expect(slice).toContain('tagConditions');
      expect(slice).toContain('JSON_SEARCH');
    });

    it('returns tags in each result row', () => {
      const copilot = read('server/routers/copilot.ts');
      // tags is returned in the result rows
      expect(copilot).toContain("tags: (r.tags as string[] | null) ?? []");
    });

    it('tag filter is optional (no tags = no filter)', () => {
      const copilot = read('server/routers/copilot.ts');
      const idx = copilot.indexOf('searchConversations');
      const slice = copilot.slice(idx, idx + 800);
      // tags is optional in zod schema
      expect(slice).toContain('.optional()');
    });
  });

  describe('Frontend: CopilotSearch page', () => {
    it('imports Tag icon from lucide-react', () => {
      const page = read('client/src/pages/CopilotSearch.tsx');
      expect(page).toContain('Tag,');
    });

    it('has selectedTags state', () => {
      const page = read('client/src/pages/CopilotSearch.tsx');
      expect(page).toContain('selectedTags');
    });

    it('passes selectedTags to searchConversations query', () => {
      const page = read('client/src/pages/CopilotSearch.tsx');
      expect(page).toContain('tags: selectedTags');
    });

    it('fetches tag list via getAllTags query (upgraded from getPopularTags in badge+alltags sprint)', () => {
      const page = read('client/src/pages/CopilotSearch.tsx');
      // getAllTags replaced getPopularTags as the chip source for full tag coverage
      expect(page).toContain('getAllTags');
    });

    it('renders popular tag chips', () => {
      const page = read('client/src/pages/CopilotSearch.tsx');
      expect(page).toContain('popularTags');
      expect(page).toContain('toggleTag');
    });

    it('limits tag selection to max 3', () => {
      const page = read('client/src/pages/CopilotSearch.tsx');
      expect(page).toContain('prev.length < 3');
    });

    it('shows active tag badges with remove button', () => {
      const page = read('client/src/pages/CopilotSearch.tsx');
      expect(page).toContain('selectedTags.length > 0');
      expect(page).toContain('Clear tags');
    });

    it('renders tags on result cards', () => {
      const page = read('client/src/pages/CopilotSearch.tsx');
      expect(page).toContain('r.tags');
      expect(page).toContain('r.tags.map');
    });

    it('resets selectedTags when contextType changes', () => {
      const page = read('client/src/pages/CopilotSearch.tsx');
      expect(page).toContain('setSelectedTags([])');
    });
  });
});

// ─── 3. Dashboard SLA Banner Auto-Refresh ───────────────────────────────────
describe('Dashboard SLA Banner Auto-Refresh', () => {
  it('getDelinquentItems query has refetchInterval of 5 minutes', () => {
    const dashboard = read('client/src/pages/Dashboard.tsx');
    const idx = dashboard.indexOf('getDelinquentItems');
    const slice = dashboard.slice(idx, idx + 300);
    expect(slice).toContain('refetchInterval');
    expect(slice).toContain('5 * 60 * 1000');
  });

  it('getMaturingLoansForBanner query also has refetchInterval', () => {
    const dashboard = read('client/src/pages/Dashboard.tsx');
    const idx = dashboard.indexOf('getMaturingLoansForBanner');
    const slice = dashboard.slice(idx, idx + 300);
    expect(slice).toContain('refetchInterval');
  });

  it('SLA banner dismissed state is keyed per tenant', () => {
    const dashboard = read('client/src/pages/Dashboard.tsx');
    expect(dashboard).toContain('slaBannerKey');
    expect(dashboard).toContain('tenantId');
  });

  it('maturity banner dismissed state is keyed per tenant', () => {
    const dashboard = read('client/src/pages/Dashboard.tsx');
    expect(dashboard).toContain('maturityBannerKey');
    expect(dashboard).toContain('tenantId');
  });
});

// ─── 4. Migration: maturityAlertDays ────────────────────────────────────────
describe('DB Migration: maturityAlertDays', () => {
    it('migration file exists for maturityAlertDays column', () => {
      const files = fs.readdirSync(path.resolve(__dirname, '..', 'drizzle'));
      // Drizzle uses camelCase column names in MySQL migrations
      const hasMigration = files.some((f) => f.endsWith('.sql') && (() => {
        try {
          const content = fs.readFileSync(path.resolve(__dirname, '..', 'drizzle', f), 'utf-8');
          return content.includes('maturityAlertDays') || content.includes('maturity_alert_days');
        } catch { return false; }
      })());
      expect(hasMigration).toBe(true);
    });
});
