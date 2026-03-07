import { test, expect } from './fixtures';

/**
 * Portal Access Control E2E Tests
 * 
 * Tests portal enable/disable functionality and access restrictions
 * Verifies that disabled portals properly block access
 * and enabled portals allow login and navigation
 */

test.describe('Portal Access Control', () => {
  test.beforeEach(async ({ page, loginAsAdmin }) => {
    // Login as admin before each test
    await loginAsAdmin();
  });

  test.describe('Borrower Portal Access Control', () => {
    test('should allow borrower login when portal is enabled', async ({
      page,
      enableBorrowerPortal,
      loginAsBorrower,
    }) => {
      // Enable borrower portal
      await enableBorrowerPortal();

      // Logout from admin
      await page.click('[data-testid="user-menu"]');
      await page.click('button:has-text("Logout")');
      await page.waitForURL('/');

      // Login as borrower
      await loginAsBorrower();

      // Verify borrower is on portal dashboard
      await expect(page).toHaveURL(/\/borrower-portal/);
      await expect(page.locator('text=Borrower Dashboard')).toBeVisible();
    });

    test('should block borrower portal access when disabled', async ({
      page,
      disableBorrowerPortal,
    }) => {
      // Disable borrower portal
      await disableBorrowerPortal();

      // Try to access borrower portal directly
      await page.goto('/borrower-portal');

      // Should be redirected to access denied or home
      await expect(page).toHaveURL(/\/(access-denied|home|login)/);
      
      // Should see access denied message
      const accessDenied = page.locator('text=Portal is not available');
      const notFound = page.locator('text=Not Found');
      
      const isAccessDenied = await accessDenied.isVisible().catch(() => false);
      const isNotFound = await notFound.isVisible().catch(() => false);
      
      expect(isAccessDenied || isNotFound).toBeTruthy();
    });

    test('should immediately block access after disabling portal', async ({
      page,
      enableBorrowerPortal,
      disableBorrowerPortal,
      loginAsBorrower,
    }) => {
      // Enable portal
      await enableBorrowerPortal();

      // Logout from admin
      await page.click('[data-testid="user-menu"]');
      await page.click('button:has-text("Logout")');
      await page.waitForURL('/');

      // Login as borrower
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'borrower@test.com');
      await page.fill('input[type="password"]', 'BorrowerPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/borrower-portal**');

      // Verify borrower is on portal
      await expect(page.locator('text=Borrower Dashboard')).toBeVisible();

      // Login as admin in another context
      const adminContext = await page.context().browser()?.newContext();
      const adminPage = await adminContext?.newPage();
      
      if (adminPage) {
        await adminPage.goto('/');
        await adminPage.click('a:has-text("Login")');
        await adminPage.waitForURL('**/login**');
        await adminPage.fill('input[type="email"]', 'admin@lendautomate.com');
        await adminPage.fill('input[type="password"]', 'AdminPassword123!');
        await adminPage.click('button:has-text("Sign In")');
        await adminPage.waitForURL('**/dashboard**');

        // Disable borrower portal
        await adminPage.goto('/admin/settings');
        const borrowerToggle = adminPage.locator('[data-testid="borrower-portal-toggle"]');
        await borrowerToggle.click();
        await adminPage.waitForLoadState('networkidle');

        // Go back to borrower page and refresh
        await page.reload();

        // Should be redirected
        await expect(page).toHaveURL(/\/(access-denied|home|login)/);

        await adminContext?.close();
      }
    });

    test('should show portal disabled message to borrowers', async ({
      page,
      disableBorrowerPortal,
    }) => {
      // Disable portal
      await disableBorrowerPortal();

      // Try to access portal
      await page.goto('/borrower-portal');

      // Should see informative message
      const message = page.locator('text=Borrower Portal is currently disabled');
      const altMessage = page.locator('text=Portal is not available');
      
      const hasMessage = await message.isVisible().catch(() => false);
      const hasAltMessage = await altMessage.isVisible().catch(() => false);
      
      expect(hasMessage || hasAltMessage).toBeTruthy();
    });
  });

  test.describe('Investor Portal Access Control', () => {
    test('should allow investor login when portal is enabled', async ({
      page,
      enableInvestorPortal,
      loginAsInvestor,
    }) => {
      // Enable investor portal
      await enableInvestorPortal();

      // Logout from admin
      await page.click('[data-testid="user-menu"]');
      await page.click('button:has-text("Logout")');
      await page.waitForURL('/');

      // Login as investor
      await loginAsInvestor();

      // Verify investor is on portal dashboard
      await expect(page).toHaveURL(/\/investor-portal/);
      await expect(page.locator('text=Investor Dashboard')).toBeVisible();
    });

    test('should block investor portal access when disabled', async ({
      page,
      disableInvestorPortal,
    }) => {
      // Disable investor portal
      await disableInvestorPortal();

      // Try to access investor portal directly
      await page.goto('/investor-portal');

      // Should be redirected to access denied or home
      await expect(page).toHaveURL(/\/(access-denied|home|login)/);
      
      // Should see access denied message
      const accessDenied = page.locator('text=Portal is not available');
      const notFound = page.locator('text=Not Found');
      
      const isAccessDenied = await accessDenied.isVisible().catch(() => false);
      const isNotFound = await notFound.isVisible().catch(() => false);
      
      expect(isAccessDenied || isNotFound).toBeTruthy();
    });

    test('should immediately block access after disabling portal', async ({
      page,
      enableInvestorPortal,
      disableInvestorPortal,
      loginAsInvestor,
    }) => {
      // Enable portal
      await enableInvestorPortal();

      // Logout from admin
      await page.click('[data-testid="user-menu"]');
      await page.click('button:has-text("Logout")');
      await page.waitForURL('/');

      // Login as investor
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'investor@test.com');
      await page.fill('input[type="password"]', 'InvestorPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/investor-portal**');

      // Verify investor is on portal
      await expect(page.locator('text=Investor Dashboard')).toBeVisible();

      // Login as admin in another context
      const adminContext = await page.context().browser()?.newContext();
      const adminPage = await adminContext?.newPage();
      
      if (adminPage) {
        await adminPage.goto('/');
        await adminPage.click('a:has-text("Login")');
        await adminPage.waitForURL('**/login**');
        await adminPage.fill('input[type="email"]', 'admin@lendautomate.com');
        await adminPage.fill('input[type="password"]', 'AdminPassword123!');
        await adminPage.click('button:has-text("Sign In")');
        await adminPage.waitForURL('**/dashboard**');

        // Disable investor portal
        await adminPage.goto('/admin/settings');
        const investorToggle = adminPage.locator('[data-testid="investor-portal-toggle"]');
        await investorToggle.click();
        await adminPage.waitForLoadState('networkidle');

        // Go back to investor page and refresh
        await page.reload();

        // Should be redirected
        await expect(page).toHaveURL(/\/(access-denied|home|login)/);

        await adminContext?.close();
      }
    });

    test('should show portal disabled message to investors', async ({
      page,
      disableInvestorPortal,
    }) => {
      // Disable portal
      await disableInvestorPortal();

      // Try to access portal
      await page.goto('/investor-portal');

      // Should see informative message
      const message = page.locator('text=Investor Portal is currently disabled');
      const altMessage = page.locator('text=Portal is not available');
      
      const hasMessage = await message.isVisible().catch(() => false);
      const hasAltMessage = await altMessage.isVisible().catch(() => false);
      
      expect(hasMessage || hasAltMessage).toBeTruthy();
    });
  });

  test.describe('Portal Toggle Functionality', () => {
    test('should toggle borrower portal on and off', async ({
      page,
      enableBorrowerPortal,
      disableBorrowerPortal,
      getPortalStatus,
    }) => {
      // Enable portal
      await enableBorrowerPortal();
      let status = await getPortalStatus();
      expect(status.borrowerEnabled).toBe(true);

      // Disable portal
      await disableBorrowerPortal();
      status = await getPortalStatus();
      expect(status.borrowerEnabled).toBe(false);

      // Enable again
      await enableBorrowerPortal();
      status = await getPortalStatus();
      expect(status.borrowerEnabled).toBe(true);
    });

    test('should toggle investor portal on and off', async ({
      page,
      enableInvestorPortal,
      disableInvestorPortal,
      getPortalStatus,
    }) => {
      // Enable portal
      await enableInvestorPortal();
      let status = await getPortalStatus();
      expect(status.investorEnabled).toBe(true);

      // Disable portal
      await disableInvestorPortal();
      status = await getPortalStatus();
      expect(status.investorEnabled).toBe(false);

      // Enable again
      await enableInvestorPortal();
      status = await getPortalStatus();
      expect(status.investorEnabled).toBe(true);
    });

    test('should allow independent portal control', async ({
      page,
      enableBorrowerPortal,
      enableInvestorPortal,
      disableBorrowerPortal,
      getPortalStatus,
    }) => {
      // Enable both
      await enableBorrowerPortal();
      await enableInvestorPortal();
      let status = await getPortalStatus();
      expect(status.borrowerEnabled).toBe(true);
      expect(status.investorEnabled).toBe(true);

      // Disable only borrower
      await disableBorrowerPortal();
      status = await getPortalStatus();
      expect(status.borrowerEnabled).toBe(false);
      expect(status.investorEnabled).toBe(true);
    });
  });

  test.describe('Unauthorized Access Prevention', () => {
    test('should prevent unauthorized user from accessing borrower portal', async ({
      page,
    }) => {
      // Try to access borrower portal without login
      await page.goto('/borrower-portal');

      // Should be redirected to login
      await expect(page).toHaveURL(/\/login/);
    });

    test('should prevent unauthorized user from accessing investor portal', async ({
      page,
    }) => {
      // Try to access investor portal without login
      await page.goto('/investor-portal');

      // Should be redirected to login
      await expect(page).toHaveURL(/\/login/);
    });

    test('should prevent borrower from accessing investor portal', async ({
      page,
      enableBorrowerPortal,
      enableInvestorPortal,
    }) => {
      // Enable both portals
      await enableBorrowerPortal();
      await enableInvestorPortal();

      // Logout from admin
      await page.click('[data-testid="user-menu"]');
      await page.click('button:has-text("Logout")');
      await page.waitForURL('/');

      // Login as borrower
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'borrower@test.com');
      await page.fill('input[type="password"]', 'BorrowerPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/borrower-portal**');

      // Try to access investor portal
      await page.goto('/investor-portal');

      // Should be redirected or shown access denied
      const isBorrowerPortal = await page.url().includes('borrower-portal');
      const isAccessDenied = await page.locator('text=Access Denied').isVisible().catch(() => false);
      
      expect(isBorrowerPortal || isAccessDenied).toBeTruthy();
    });

    test('should prevent investor from accessing borrower portal', async ({
      page,
      enableBorrowerPortal,
      enableInvestorPortal,
    }) => {
      // Enable both portals
      await enableBorrowerPortal();
      await enableInvestorPortal();

      // Logout from admin
      await page.click('[data-testid="user-menu"]');
      await page.click('button:has-text("Logout")');
      await page.waitForURL('/');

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
