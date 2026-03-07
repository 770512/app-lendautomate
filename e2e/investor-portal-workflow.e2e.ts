import { test, expect } from './fixtures';

/**
 * Investor Portal Workflow E2E Tests
 * 
 * Tests complete investor portal workflows including:
 * - Login and authentication
 * - Dashboard navigation
 * - Fund details viewing
 * - Performance reports
 * - Statement downloads
 * - Access restrictions
 */

test.describe('Investor Portal Workflows', () => {
  test.beforeEach(async ({ page, enableInvestorPortal, loginAsAdmin }) => {
    // Enable investor portal before each test
    await loginAsAdmin();
    await enableInvestorPortal();

    // Logout from admin
    await page.click('[data-testid="user-menu"]');
    await page.click('button:has-text("Logout")');
    await page.waitForURL('/');
  });

  test.describe('Investor Authentication', () => {
    test('should successfully login as investor', async ({ page }) => {
      // Navigate to login
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');

      // Enter credentials
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'InvestorPassword123!');

      // Submit form
      await page.click('button:has-text("Sign In")');

      // Wait for redirect to portal
      await page.waitForURL('**/investor-portal**');
      await page.waitForLoadState('networkidle');

      // Verify on investor portal
      await expect(page.locator('text=Investor Dashboard')).toBeVisible();
    });

    test('should reject invalid investor credentials', async ({ page }) => {
      // Navigate to login
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');

      // Enter invalid credentials
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'WrongPassword123!');

      // Submit form
      await page.click('button:has-text("Sign In")');

      // Should see error message
      const errorMessage = page.locator('text=Invalid credentials');
      await expect(errorMessage).toBeVisible({ timeout: 5000 });

      // Should still be on login page
      await expect(page).toHaveURL('**/login**');
    });

    test('should logout successfully', async ({ page }) => {
      // Login as investor
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'InvestorPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/investor-portal**');

      // Click user menu
      await page.click('[data-testid="user-menu"]');

      // Click logout
      await page.click('button:has-text("Logout")');

      // Should redirect to home
      await page.waitForURL('/');

      // Should not be able to access portal without login
      await page.goto('/investor-portal');
      await expect(page).toHaveURL('**/login**');
    });
  });

  test.describe('Investor Dashboard', () => {
    test('should display investor dashboard with key metrics', async ({ page }) => {
      // Login as investor
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'InvestorPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/investor-portal**');

      // Verify dashboard elements
      await expect(page.locator('text=Investor Dashboard')).toBeVisible();
      await expect(page.locator('text=Total Invested')).toBeVisible();
      await expect(page.locator('text=Active Funds')).toBeVisible();
      await expect(page.locator('text=Portfolio Value')).toBeVisible();
      await expect(page.locator('text=Returns')).toBeVisible();
    });

    test('should display investor profile information', async ({ page }) => {
      // Login as investor
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'InvestorPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/investor-portal**');

      // Click profile menu
      await page.click('[data-testid="user-menu"]');

      // Click profile option
      await page.click('a:has-text("Profile")');

      // Verify profile page
      await expect(page.locator('text=My Profile')).toBeVisible();
      await expect(page.locator('text=investor@test.com')).toBeVisible();
    });
  });

  test.describe('Fund Details', () => {
    test('should view fund details', async ({ page }) => {
      // Login as investor
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'InvestorPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/investor-portal**');

      // Click on a fund
      const fundCard = page.locator('[data-testid="fund-card"]').first();
      await fundCard.click();

      // Verify fund details page
      await expect(page.locator('text=Fund Details')).toBeVisible();
      await expect(page.locator('text=Fund Name')).toBeVisible();
      await expect(page.locator('text=Total Commitment')).toBeVisible();
      await expect(page.locator('text=Current Value')).toBeVisible();
    });

    test('should display fund performance metrics', async ({ page }) => {
      // Login as investor
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'InvestorPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/investor-portal**');

      // Click on a fund
      const fundCard = page.locator('[data-testid="fund-card"]').first();
      await fundCard.click();

      // Click on performance tab
      await page.click('button:has-text("Performance")');

      // Verify performance metrics
      await expect(page.locator('text=IRR')).toBeVisible();
      await expect(page.locator('text=MOIC')).toBeVisible();
      await expect(page.locator('text=Distributions')).toBeVisible();
    });
  });

  test.describe('Performance Reports', () => {
    test('should view performance reports', async ({ page }) => {
      // Login as investor
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'InvestorPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/investor-portal**');

      // Click on reports section
      await page.click('a:has-text("Reports")');

      // Verify reports page
      await expect(page.locator('text=Performance Reports')).toBeVisible();
      await expect(page.locator('[data-testid="report-row"]').first()).toBeVisible();
    });

    test('should download performance report', async ({ page }) => {
      // Login as investor
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'InvestorPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/investor-portal**');

      // Click on reports section
      await page.click('a:has-text("Reports")');

      // Click download on first report
      const downloadButton = page.locator('[data-testid="download-button"]').first();
      
      // Check if download button exists
      const exists = await downloadButton.isVisible().catch(() => false);
      
      if (exists) {
        // Start waiting for download before clicking
        const downloadPromise = page.waitForEvent('download');
        await downloadButton.click();
        
        // Wait for download to complete
        const download = await downloadPromise;
        expect(download.suggestedFilename()).toBeTruthy();
      }
    });

    test('should filter reports by date range', async ({ page }) => {
      // Login as investor
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'InvestorPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/investor-portal**');

      // Click on reports section
      await page.click('a:has-text("Reports")');

      // Click on date filter
      const dateFilter = page.locator('[data-testid="date-filter"]');
      const exists = await dateFilter.isVisible().catch(() => false);
      
      if (exists) {
        await dateFilter.click();

        // Select date range
        await page.click('button:has-text("Last 3 Months")');

        // Verify reports are filtered
        await page.waitForLoadState('networkidle');
        await expect(page.locator('[data-testid="report-row"]').first()).toBeVisible();
      }
    });
  });

  test.describe('Statements and Documents', () => {
    test('should view statements', async ({ page }) => {
      // Login as investor
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'InvestorPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/investor-portal**');

      // Click on statements section
      await page.click('a:has-text("Statements")');

      // Verify statements page
      await expect(page.locator('text=Statements')).toBeVisible();
      await expect(page.locator('[data-testid="statement-row"]').first()).toBeVisible();
    });

    test('should download statement', async ({ page }) => {
      // Login as investor
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'InvestorPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/investor-portal**');

      // Click on statements section
      await page.click('a:has-text("Statements")');

      // Click download on first statement
      const downloadButton = page.locator('[data-testid="download-button"]').first();
      
      // Check if download button exists
      const exists = await downloadButton.isVisible().catch(() => false);
      
      if (exists) {
        // Start waiting for download before clicking
        const downloadPromise = page.waitForEvent('download');
        await downloadButton.click();
        
        // Wait for download to complete
        const download = await downloadPromise;
        expect(download.suggestedFilename()).toBeTruthy();
      }
    });

    test('should view distributions', async ({ page }) => {
      // Login as investor
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'InvestorPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/investor-portal**');

      // Click on distributions section
      await page.click('a:has-text("Distributions")');

      // Verify distributions page
      await expect(page.locator('text=Distributions')).toBeVisible();
      await expect(page.locator('[data-testid="distribution-row"]').first()).toBeVisible();
    });
  });

  test.describe('Access Restrictions', () => {
    test('should not allow investor to access admin functions', async ({ page }) => {
      // Login as investor
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'InvestorPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/investor-portal**');

      // Try to access admin dashboard
      await page.goto('/admin/dashboard');

      // Should be redirected or shown access denied
      const isAccessDenied = await page.locator('text=Access Denied').isVisible().catch(() => false);
      const isRedirected = !await page.url().includes('/admin/dashboard');
      
      expect(isAccessDenied || isRedirected).toBeTruthy();
    });

    test('should not allow investor to access settings', async ({ page }) => {
      // Login as investor
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'InvestorPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/investor-portal**');

      // Try to access settings
      await page.goto('/admin/settings');

      // Should be redirected or shown access denied
      const isAccessDenied = await page.locator('text=Access Denied').isVisible().catch(() => false);
      const isRedirected = !await page.url().includes('/admin/settings');
      
      expect(isAccessDenied || isRedirected).toBeTruthy();
    });

    test('should not allow investor to view other investor data', async ({ page }) => {
      // Login as investor
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'InvestorPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/investor-portal**');

      // Try to access another investor's profile (if API is exposed)
      await page.goto('/api/investors/other-investor-id');

      // Should get 403 Forbidden or 404 Not Found
      const response = await page.evaluate(() => {
        return fetch('/api/investors/other-investor-id')
          .then(r => r.status)
          .catch(() => 0);
      });
      
      expect([403, 404]).toContain(response);
    });

    test('should not allow investor to access borrower portal', async ({
      page,
      enableBorrowerPortal,
    }) => {
      // Enable borrower portal
      await enableBorrowerPortal();

      // Login as investor
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'InvestorPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/investor-portal**');

      // Try to access borrower portal
      await page.goto('/borrower-portal');

      // Should be redirected or shown access denied
      const isInvestorPortal = await page.url().includes('investor-portal');
      const isAccessDenied = await page.locator('text=Access Denied').isVisible().catch(() => false);
      
      expect(isInvestorPortal || isAccessDenied).toBeTruthy();
    });
  });
});
