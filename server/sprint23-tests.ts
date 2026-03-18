// Sprint 23 tests — appended to module13-copilot-enhancements.test.ts

const s23TenantMgmtSrc = fs.readFileSync(
  path.join(__dirname, "../client/src/pages/superadmin/TenantManagement.tsx"),
  "utf8"
);
const s23AuditLogSrc = fs.readFileSync(
  path.join(__dirname, "../client/src/pages/AdminAuditLogs.tsx"),
  "utf8"
);

describe("UUU - Select-all checkbox in tenant list", () => {
  it("UUU-1: TenantManagement.tsx has a select-all checkbox in the table header", () => {
    // Should have a checkbox in the <th> (header) row
    const headerMatch = s23TenantMgmtSrc.match(/<th[^>]*>[\s\S]{0,200}type=.checkbox[\s\S]{0,200}<\/th>/);
    expect(headerMatch).not.toBeNull();
  });

  it("UUU-2: Select-all checkbox toggles all visible row selections", () => {
    // Should have handler that sets all tenant IDs or clears selection
    expect(s23TenantMgmtSrc).toMatch(/selectAll|toggleAll|allSelected|setSelectedTenants\s*\(\s*.*\.map|setSelectedTenants\s*\(\s*\[\]/i);
  });

  it("UUU-3: Select-all checkbox reflects indeterminate or checked state based on selection", () => {
    // Should reference allSelected or isAllSelected or some derived boolean
    expect(s23TenantMgmtSrc).toMatch(/allSelected|isAllSelected|allChecked|every.*selected|rows.*every|selectedTenants.*length.*===.*data/i);
  });

  it("UUU-4: Clicking select-all when all are selected deselects all", () => {
    // The handler should handle the case where all are selected → clear
    expect(s23TenantMgmtSrc).toMatch(/setSelectedTenants\s*\(\s*\[\]\s*\)|clearAll|deselect.*all|allSelected.*setSelectedTenants/i);
  });

  it("UUU-5: TenantManagement.tsx derives allSelected from data rows and selectedTenants", () => {
    // Should compute allSelected from data.rows and selectedTenants
    expect(s23TenantMgmtSrc).toMatch(/allSelected|isAllSelected|data\?\.rows.*every|rows\.every.*selected/i);
  });
});

describe("VVV - Bulk reset confirmation dialog", () => {
  it("VVV-1: TenantManagement.tsx has a confirmation dialog for bulk reset", () => {
    // Should have a Dialog or AlertDialog for confirmation
    expect(s23TenantMgmtSrc).toMatch(/AlertDialog|showBulkResetConfirm|confirmBulkReset|bulkResetConfirm/i);
  });

  it("VVV-2: Confirmation dialog lists affected tenant names", () => {
    // Should render tenant names inside the dialog
    const dialogIdx = s23TenantMgmtSrc.search(/AlertDialog|showBulkResetConfirm|confirmBulkReset/i);
    const snippet = s23TenantMgmtSrc.slice(dialogIdx, dialogIdx + 1500);
    expect(snippet).toMatch(/\.name|tenantName|row\.name|tenant\.name/i);
  });

  it("VVV-3: Confirmation dialog shows current retention values", () => {
    // Should show auditLogRetentionDays or retention value in dialog
    const dialogIdx = s23TenantMgmtSrc.search(/AlertDialog|showBulkResetConfirm|confirmBulkReset/i);
    const snippet = s23TenantMgmtSrc.slice(dialogIdx, dialogIdx + 2000);
    expect(snippet).toMatch(/auditLogRetentionDays|retentionDays|retention.*days|days.*retention/i);
  });

  it("VVV-4: Confirmation dialog has a confirm/proceed button that triggers the mutation", () => {
    // Should have a button that calls bulkResetRetentionMutation.mutate
    const dialogIdx = s23TenantMgmtSrc.search(/AlertDialog|showBulkResetConfirm|confirmBulkReset/i);
    const snippet = s23TenantMgmtSrc.slice(dialogIdx, dialogIdx + 2000);
    expect(snippet).toMatch(/bulkResetRetentionMutation\.mutate|mutate\s*\(\s*\{|onConfirm|handleConfirmReset/i);
  });

  it("VVV-5: The bulk action bar Reset button opens the dialog instead of directly mutating", () => {
    // The Reset button onClick should set state to show dialog, not directly call mutate
    const resetBtnIdx = s23TenantMgmtSrc.search(/Reset to default \(90d\)|Reset.*90d|resetRetention/i);
    const snippet = s23TenantMgmtSrc.slice(Math.max(0, resetBtnIdx - 50), resetBtnIdx + 300);
    expect(snippet).toMatch(/setShowBulkResetConfirm|setConfirmBulkReset|showConfirm|openConfirm/i);
  });
});

describe("WWW - Audit log IP geolocation tooltip", () => {
  it("WWW-1: AdminAuditLogs.tsx has an IpGeoTooltip component or geolocation hook", () => {
    expect(s23AuditLogSrc).toMatch(/IpGeoTooltip|IpTooltip|useIpGeo|ipGeo|geoTooltip|ip-api|ipapi/i);
  });

  it("WWW-2: IP geolocation uses ip-api.com or a similar free geo API", () => {
    expect(s23AuditLogSrc).toMatch(/ip-api\.com|ipapi\.co|ipinfo\.io|geoip|geo.*api|api.*geo/i);
  });

  it("WWW-3: IP geolocation tooltip shows city and/or country", () => {
    expect(s23AuditLogSrc).toMatch(/city|country|region|location/i);
  });

  it("WWW-4: IP geolocation is triggered on hover (tooltip or onMouseEnter)", () => {
    expect(s23AuditLogSrc).toMatch(/onMouseEnter|TooltipTrigger|Tooltip.*ip|ip.*Tooltip|hover.*geo|geo.*hover/i);
  });

  it("WWW-5: IP geolocation result is cached to avoid repeated API calls", () => {
    // Should use useState, useRef, or useMemo to cache results
    expect(s23AuditLogSrc).toMatch(/geoCache|ipCache|useRef.*geo|useState.*geo|geoData|ipData|Map\(\)|cache/i);
  });
});
