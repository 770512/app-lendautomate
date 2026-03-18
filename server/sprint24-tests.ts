
// ─────────────────────────────────────────────────────────────────────────────
// Sprint 24 variable declarations (appended to module13 test file)
// ─────────────────────────────────────────────────────────────────────────────
const s24TenantMgmtSrc = fs.readFileSync(
  path.join(__dirname, '../client/src/pages/superadmin/TenantManagement.tsx'),
  'utf8'
);
const s24AuditLogSrc = fs.readFileSync(
  path.join(__dirname, '../client/src/pages/AdminAuditLogs.tsx'),
  'utf8'
);

// ─────────────────────────────────────────────────────────────────────────────
// XXX — Indeterminate checkbox state
// ─────────────────────────────────────────────────────────────────────────────
describe('XXX - Indeterminate checkbox state', () => {
  it('XXX-1: TenantManagement.tsx imports useRef and useEffect from React', () => {
    expect(s24TenantMgmtSrc).toMatch(/useRef/);
    expect(s24TenantMgmtSrc).toMatch(/useEffect/);
  });

  it('XXX-2: A useRef is created for the header checkbox element', () => {
    expect(s24TenantMgmtSrc).toMatch(/useRef[^(]*\(\s*null\s*\)|useRef<HTMLInputElement>/);
  });

  it('XXX-3: A useEffect sets the indeterminate property on the checkbox ref', () => {
    const idx = s24TenantMgmtSrc.search(/indeterminate/);
    expect(idx).toBeGreaterThan(-1);
    const snippet = s24TenantMgmtSrc.slice(Math.max(0, idx - 100), idx + 200);
    expect(snippet).toMatch(/\.indeterminate\s*=/);
  });

  it('XXX-4: The indeterminate state is true when some but not all rows are selected', () => {
    const idx = s24TenantMgmtSrc.search(/indeterminate/);
    const snippet = s24TenantMgmtSrc.slice(Math.max(0, idx - 300), idx + 300);
    expect(snippet).toMatch(/someSelected|partiallySelected|some.*selected|length > 0.*!.*allSelected|selectedTenants\.length.*&&.*!allSelected/i);
  });

  it('XXX-5: The header checkbox ref is attached to the input element', () => {
    const idx = s24TenantMgmtSrc.indexOf('type="checkbox"');
    const snippet = s24TenantMgmtSrc.slice(Math.max(0, idx - 50), idx + 200);
    expect(snippet).toMatch(/ref=\{/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// YYY — Geolocation rate-limit debounce
// ─────────────────────────────────────────────────────────────────────────────
describe('YYY - Geolocation rate-limit debounce', () => {
  it('YYY-1: AdminAuditLogs.tsx IpGeoTooltip uses a debounce timer or setTimeout', () => {
    const idx = s24AuditLogSrc.search(/IpGeoTooltip|ipGeoTooltip/);
    const snippet = s24AuditLogSrc.slice(Math.max(0, idx - 50), idx + 1500);
    expect(snippet).toMatch(/setTimeout|debounce|clearTimeout/i);
  });

  it('YYY-2: The debounce timer is cleared on mouseLeave or component cleanup', () => {
    const idx = s24AuditLogSrc.search(/IpGeoTooltip|ipGeoTooltip/);
    const snippet = s24AuditLogSrc.slice(Math.max(0, idx - 50), idx + 1500);
    expect(snippet).toMatch(/clearTimeout/i);
  });

  it('YYY-3: The debounce delay is at least 200ms (e.g., 300)', () => {
    const idx = s24AuditLogSrc.search(/IpGeoTooltip|ipGeoTooltip/);
    const snippet = s24AuditLogSrc.slice(Math.max(0, idx - 50), idx + 1500);
    // Should have a numeric delay >= 200
    const match = snippet.match(/setTimeout\s*\([^,]+,\s*(\d+)/);
    expect(match).not.toBeNull();
    if (match) {
      expect(parseInt(match[1])).toBeGreaterThanOrEqual(200);
    }
  });

  it('YYY-4: The debounce timer ref is stored in a useRef', () => {
    const idx = s24AuditLogSrc.search(/IpGeoTooltip|ipGeoTooltip/);
    const snippet = s24AuditLogSrc.slice(Math.max(0, idx - 50), idx + 1500);
    expect(snippet).toMatch(/useRef.*null|timerRef|debounceRef|timeoutRef/i);
  });

  it('YYY-5: handleMouseEnter or onMouseEnter triggers the debounced fetch', () => {
    const idx = s24AuditLogSrc.search(/IpGeoTooltip|ipGeoTooltip/);
    const snippet = s24AuditLogSrc.slice(Math.max(0, idx - 50), idx + 1500);
    expect(snippet).toMatch(/onMouseEnter|handleMouseEnter|onHover/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// ZZZ — Bulk reset undo toast
// ─────────────────────────────────────────────────────────────────────────────
describe('ZZZ - Bulk reset undo toast', () => {
  it('ZZZ-1: TenantManagement.tsx stores a snapshot of previous retention values before bulk reset', () => {
    expect(s24TenantMgmtSrc).toMatch(/prevRetention|previousRetention|undoSnapshot|retentionSnapshot|snapshotRef/i);
  });

  it('ZZZ-2: The snapshot is stored in a useRef', () => {
    const idx = s24TenantMgmtSrc.search(/prevRetention|previousRetention|undoSnapshot|retentionSnapshot|snapshotRef/i);
    const snippet = s24TenantMgmtSrc.slice(Math.max(0, idx - 200), idx + 200);
    expect(snippet).toMatch(/useRef/i);
  });

  it('ZZZ-3: The undo toast has an action button or onClick handler', () => {
    const idx = s24TenantMgmtSrc.search(/undo|Undo/);
    expect(idx).toBeGreaterThan(-1);
    const snippet = s24TenantMgmtSrc.slice(Math.max(0, idx - 100), idx + 400);
    expect(snippet).toMatch(/action|onClick|button/i);
  });

  it('ZZZ-4: The undo action calls a mutation to restore previous values', () => {
    const idx = s24TenantMgmtSrc.search(/undo|Undo/);
    const snippet = s24TenantMgmtSrc.slice(Math.max(0, idx - 200), idx + 600);
    expect(snippet).toMatch(/mutate|mutation|restore|revert/i);
  });

  it('ZZZ-5: The superAdmin router has a procedure to restore per-tenant retention days', () => {
    const superAdminSrc = fs.readFileSync(
      path.join(__dirname, 'routers/superAdmin.ts'),
      'utf8'
    );
    expect(superAdminSrc).toMatch(/restoreRetentionDays|bulkRestoreRetention|restoreAuditLogRetention/i);
  });
});
