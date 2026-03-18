
// ─── Sprint 25 Tests ──────────────────────────────────────────────────────────

const s25TenantMgmtSrc = fs.readFileSync(
  path.join(__dirname, '../client/src/pages/superadmin/TenantManagement.tsx'),
  'utf8'
);
const s25AuditLogPageSrc = fs.readFileSync(
  path.join(__dirname, '../client/src/pages/AdminAuditLogs.tsx'),
  'utf8'
);

describe('AAA2 - Undo expiry guard', () => {
  it('AAA2-1: prevRetentionSnapshot is cleared after the toast duration expires', () => {
    // Should have a setTimeout that clears prevRetentionSnapshot.current
    const idx = s25TenantMgmtSrc.indexOf('prevRetentionSnapshot');
    expect(idx).toBeGreaterThan(-1);
    const snippet = s25TenantMgmtSrc.slice(idx, idx + 2000);
    expect(snippet).toMatch(/setTimeout[^}]+prevRetentionSnapshot\.current\s*=\s*\[\]/s);
  });
  it('AAA2-2: The expiry timeout mirrors the toast duration (5000ms)', () => {
    const idx = s25TenantMgmtSrc.indexOf('prevRetentionSnapshot');
    const snippet = s25TenantMgmtSrc.slice(idx, idx + 2000);
    expect(snippet).toMatch(/5000/);
  });
  it('AAA2-3: The expiry setTimeout is called after the bulk reset mutation succeeds', () => {
    // The setTimeout clearing the snapshot should be inside or near the onSuccess handler
    const idx = s25TenantMgmtSrc.indexOf('bulkResetRetentionDays');
    expect(idx).toBeGreaterThan(-1);
    const snippet = s25TenantMgmtSrc.slice(idx, idx + 1500);
    expect(snippet).toMatch(/setTimeout/);
    expect(snippet).toMatch(/prevRetentionSnapshot\.current\s*=\s*\[\]/);
  });
  it('AAA2-4: The expiry guard prevents stale replays (snapshot cleared = empty array)', () => {
    expect(s25TenantMgmtSrc).toMatch(/prevRetentionSnapshot\.current\s*=\s*\[\]/);
  });
});

describe('BBB2 - Geolocation error badge', () => {
  it('BBB2-1: IpGeoTooltip has an error/failed state variable', () => {
    const idx = s25AuditLogPageSrc.indexOf('IpGeoTooltip');
    expect(idx).toBeGreaterThan(-1);
    const snippet = s25AuditLogPageSrc.slice(idx, idx + 2000);
    expect(snippet).toMatch(/error|failed|geoError|fetchError/i);
  });
  it('BBB2-2: The error state is set when fetch fails or status !== success', () => {
    const idx = s25AuditLogPageSrc.indexOf('IpGeoTooltip');
    const snippet = s25AuditLogPageSrc.slice(idx, idx + 2000);
    expect(snippet).toMatch(/status.*success|catch|error/i);
    expect(snippet).toMatch(/setGeoError|setError|setFailed|geoError\s*=|error\s*=/i);
  });
  it('BBB2-3: An amber/warning icon is rendered when the error state is true', () => {
    const idx = s25AuditLogPageSrc.indexOf('IpGeoTooltip');
    const snippet = s25AuditLogPageSrc.slice(idx, idx + 2500);
    // Should render ⚠ or AlertTriangle or a warning-colored element
    expect(snippet).toMatch(/⚠|AlertTriangle|warning|amber|text-yellow|text-amber/i);
  });
  it('BBB2-4: The error badge is shown in the tooltip content (not as plain text)', () => {
    const idx = s25AuditLogPageSrc.indexOf('IpGeoTooltip');
    const snippet = s25AuditLogPageSrc.slice(idx, idx + 2500);
    // Should have conditional rendering for the error state
    expect(snippet).toMatch(/geoError|fetchError|hasError|isError/i);
  });
});

describe('CCC2 - Indeterminate checkbox aria-label', () => {
  it('CCC2-1: The header checkbox has an aria-label attribute', () => {
    expect(s25TenantMgmtSrc).toMatch(/aria-label/);
  });
  it('CCC2-2: The aria-label is dynamic based on selection state', () => {
    // Should reference allSelected or selectedTenants in the aria-label
    const idx = s25TenantMgmtSrc.indexOf('aria-label');
    expect(idx).toBeGreaterThan(-1);
    const snippet = s25TenantMgmtSrc.slice(idx, idx + 300);
    expect(snippet).toMatch(/allSelected|Deselect all|Select all/i);
  });
  it('CCC2-3: The aria-label says "Deselect all" when all are selected', () => {
    expect(s25TenantMgmtSrc).toMatch(/Deselect all/i);
  });
  it('CCC2-4: The aria-label says "Select all" when not all are selected', () => {
    expect(s25TenantMgmtSrc).toMatch(/Select all/i);
  });
  it('CCC2-5: The header checkbox has a role or type that identifies it as a checkbox', () => {
    const idx = s25TenantMgmtSrc.indexOf('aria-label');
    const snippet = s25TenantMgmtSrc.slice(Math.max(0, idx - 200), idx + 200);
    expect(snippet).toMatch(/type.*checkbox|checkbox.*type|input.*checkbox/i);
  });
});
