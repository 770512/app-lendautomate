# E2E Testing Guide - Portal Access Workflows

This guide provides comprehensive documentation for end-to-end testing of portal access workflows using Playwright.

---

## Overview

The E2E test suite validates complete portal workflows including:

- **Portal Access Control** - Enable/disable functionality and access restrictions
- **Borrower Portal** - Login, dashboard, loans, documents, and payments
- **Investor Portal** - Login, dashboard, funds, reports, and statements
- **Security** - Data isolation and access restrictions

---

## Prerequisites

### System Requirements

- Node.js 18+ (recommended 20.x)
- npm or pnpm
- Chromium, Firefox, and WebKit browsers (installed by Playwright)

### Project Setup

```bash
# Install dependencies
pnpm install

# Install Playwright browsers
pnpm exec playwright install

# Ensure dev server is running
pnpm dev
```

### Test Data Setup

Before running tests, ensure the following test users exist:

| Email | Password | Role | Purpose |
|-------|----------|------|---------|
| admin@lendautomate.com | AdminPassword123! | admin | Admin portal access |
| borrower@test.com | BorrowerPassword123! | borrower | Borrower portal testing |
| investor@test.com | InvestorPassword123! | investor | Investor portal testing |

---

## Running Tests

### Run All E2E Tests

```bash
# Run all tests
pnpm test:e2e

# Run with UI mode (interactive)
pnpm test:e2e --ui

# Run with headed browser (see browser actions)
pnpm test:e2e --headed

# Run specific test file
pnpm test:e2e portal-access-control.e2e.ts

# Run specific test suite
pnpm test:e2e --grep "Portal Access Control"
```

### Run Tests by Category

```bash
# Portal access control tests
pnpm test:e2e portal-access-control.e2e.ts

# Borrower portal workflows
pnpm test:e2e borrower-portal-workflow.e2e.ts

# Investor portal workflows
pnpm test:e2e investor-portal-workflow.e2e.ts
```

### Run Tests in Different Browsers

```bash
# Chromium only
pnpm test:e2e --project=chromium

# Firefox only
pnpm test:e2e --project=firefox

# Safari only
pnpm test:e2e --project=webkit

# Mobile Chrome
pnpm test:e2e --project="Mobile Chrome"

# Mobile Safari
pnpm test:e2e --project="Mobile Safari"
```

### Run Tests in Debug Mode

```bash
# Debug mode with inspector
pnpm test:e2e --debug

# Run with verbose logging
pnpm test:e2e --verbose

# Run with trace on failure
pnpm test:e2e --trace on
```

---

## Test Structure

### Playwright Configuration

**File:** `playwright.config.ts`

Configures:
- Test directory and patterns
- Browser projects (Chromium, Firefox, WebKit, Mobile)
- Screenshots and videos on failure
- HTML and JSON reporting
- Dev server startup

### Test Fixtures

**File:** `e2e/fixtures.ts`

Provides reusable fixtures:

```typescript
// Authentication fixtures
loginAsAdmin()
loginAsBorrower()
loginAsInvestor()
logout()

// Portal management fixtures
enableBorrowerPortal()
disableBorrowerPortal()
enableInvestorPortal()
disableInvestorPortal()
getPortalStatus()

// Authenticated pages
authenticatedAdminPage
authenticatedBorrowerPage
authenticatedInvestorPage
```

### Test Files

| File | Purpose | Tests |
|------|---------|-------|
| `portal-access-control.e2e.ts` | Portal enable/disable and access control | 12 tests |
| `borrower-portal-workflow.e2e.ts` | Borrower portal complete workflows | 18 tests |
| `investor-portal-workflow.e2e.ts` | Investor portal complete workflows | 18 tests |

---

## Test Categories

### 1. Portal Access Control Tests

Validates portal enable/disable functionality:

```typescript
test('should allow borrower login when portal is enabled')
test('should block borrower portal access when disabled')
test('should immediately block access after disabling portal')
test('should show portal disabled message to borrowers')
```

### 2. Borrower Portal Tests

Validates borrower workflows:

```typescript
test('should successfully login as borrower')
test('should display borrower dashboard with key metrics')
test('should view loan details')
test('should upload document')
test('should make payment')
test('should not allow borrower to access admin functions')
```

### 3. Investor Portal Tests

Validates investor workflows:

```typescript
test('should successfully login as investor')
test('should display investor dashboard with key metrics')
test('should view fund details')
test('should download performance report')
test('should view distributions')
test('should not allow investor to access admin functions')
```

### 4. Access Restriction Tests

Validates security and data isolation:

```typescript
test('should prevent unauthorized user from accessing portals')
test('should prevent borrower from accessing investor portal')
test('should prevent investor from accessing borrower portal')
test('should not allow users to view other user data')
```

---

## Test Reports

### HTML Report

After tests complete, view the HTML report:

```bash
pnpm exec playwright show-report
```

The report includes:
- Test results summary
- Pass/fail status for each test
- Screenshots on failure
- Video recordings on failure
- Execution time

### JSON Report

Test results are saved to `test-results/results.json`:

```bash
# View JSON results
cat test-results/results.json | jq

# Parse results programmatically
node scripts/parse-test-results.js
```

### JUnit Report

CI/CD integration uses `test-results/junit.xml`:

```bash
# View JUnit report
cat test-results/junit.xml
```

---

## Debugging Failed Tests

### View Test Trace

When a test fails, a trace file is recorded:

```bash
# Open trace viewer
pnpm exec playwright show-trace test-results/trace.zip
```

Trace includes:
- Network requests
- Console logs
- DOM snapshots
- Screenshots

### Debug Single Test

```bash
# Run single test in debug mode
pnpm test:e2e --debug portal-access-control.e2e.ts

# Run with inspector
pnpm test:e2e --debug --headed
```

### View Screenshots

Screenshots are saved when tests fail:

```bash
# View failure screenshots
open test-results/screenshots/
```

### View Videos

Videos are recorded on failure:

```bash
# View failure videos
open test-results/videos/
```

---

## CI/CD Integration

### GitHub Actions

Add to `.github/workflows/e2e.yml`:

```yaml
name: E2E Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: 20
      - run: pnpm install
      - run: pnpm exec playwright install --with-deps
      - run: pnpm test:e2e
      - uses: actions/upload-artifact@v3
        if: always()
        with:
          name: playwright-report
          path: playwright-report/
```

### Local CI Simulation

```bash
# Run tests as CI would
CI=true pnpm test:e2e
```

---

## Best Practices

### 1. Test Isolation

Each test should be independent:

```typescript
test.beforeEach(async ({ page, loginAsAdmin }) => {
  // Setup before each test
  await loginAsAdmin();
});

test.afterEach(async ({ page }) => {
  // Cleanup after each test
  await page.close();
});
```

### 2. Wait for Elements

Always wait for elements to be ready:

```typescript
// Good
await expect(page.locator('text=Dashboard')).toBeVisible();

// Avoid
await page.click('button'); // May click before button is ready
```

### 3. Use Test IDs

Use data-testid attributes for reliable selectors:

```typescript
// Good
await page.click('[data-testid="user-menu"]');

// Avoid
await page.click('div.menu'); // Fragile selector
```

### 4. Handle Async Operations

Always wait for network requests:

```typescript
// Good
await page.waitForLoadState('networkidle');
await page.waitForURL('**/dashboard**');

// Avoid
await page.goto('/dashboard');
await page.click('button'); // May click before page loads
```

### 5. Use Fixtures for Reusability

Create fixtures for common operations:

```typescript
// Good
test('should login', async ({ loginAsAdmin }) => {
  await loginAsAdmin();
});

// Avoid
test('should login', async ({ page }) => {
  await page.goto('/login');
  // ... manual login steps
});
```

---

## Troubleshooting

### Tests Timeout

**Problem:** Tests timeout after 30 seconds.

**Solution:**
1. Increase timeout in `playwright.config.ts`
2. Check if server is running
3. Check network connectivity
4. Review test for infinite loops

### Element Not Found

**Problem:** `locator.click() timeout`

**Solution:**
1. Verify element exists on page
2. Check selector is correct
3. Wait for element: `await page.waitForSelector()`
4. Use `--headed` flag to see browser

### Authentication Fails

**Problem:** Login test fails with "Invalid credentials"

**Solution:**
1. Verify test user exists in database
2. Check credentials in `fixtures.ts`
3. Verify login endpoint is working
4. Check for CSRF token issues

### Portal Access Denied

**Problem:** Portal shows "Access Denied" when it should be accessible

**Solution:**
1. Verify portal is enabled
2. Check user role is correct
3. Verify session is valid
4. Check for permission issues

### Screenshots/Videos Not Generated

**Problem:** No screenshots or videos on failure

**Solution:**
1. Verify `screenshot: 'only-on-failure'` in config
2. Check `test-results/` directory exists
3. Ensure test actually fails
4. Check disk space

---

## Performance Optimization

### Parallel Execution

Tests run in parallel by default:

```bash
# Run with specific worker count
pnpm test:e2e --workers=4
```

### Reuse Browser Context

Fixtures reuse browser contexts for speed:

```typescript
authenticatedAdminPage: async ({ browser }, use) => {
  const context = await browser.newContext();
  // Reuse context for multiple tests
  await use(page);
  await context.close();
}
```

### Disable Unnecessary Features

In `playwright.config.ts`:

```typescript
use: {
  // Disable video for faster execution
  video: 'retain-on-failure', // Only on failure
  
  // Disable trace for faster execution
  trace: 'on-first-retry', // Only on retry
}
```

---

## Maintenance

### Regular Updates

Keep Playwright updated:

```bash
pnpm update @playwright/test
pnpm exec playwright install
```

### Monitor Test Health

Review test results regularly:

```bash
# Run tests and generate report
pnpm test:e2e
pnpm exec playwright show-report
```

### Update Selectors

If UI changes, update selectors:

```bash
# Use codegen to generate new selectors
pnpm exec playwright codegen http://localhost:5173
```

---

## References

- [Playwright Documentation](https://playwright.dev)
- [Playwright Test API](https://playwright.dev/docs/api/class-test)
- [Playwright Best Practices](https://playwright.dev/docs/best-practices)
- [Debugging Tests](https://playwright.dev/docs/debug)

---

## Support

For issues or questions:

1. Check Playwright documentation
2. Review test logs and traces
3. Run with `--debug` flag
4. Open issue in repository
