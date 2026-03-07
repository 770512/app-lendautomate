import { test as base, expect, Page, BrowserContext } from '@playwright/test';

/**
 * Playwright Test Fixtures for Portal Access Testing
 * 
 * Provides reusable fixtures for:
 * - Admin authentication
 * - Borrower authentication
 * - Investor authentication
 * - Portal access helpers
 * - Test data setup/teardown
 */

interface TestUser {
  email: string;
  password: string;
  role: 'admin' | 'borrower' | 'investor';
  tenantId?: string;
}

interface PortalFixtures {
  adminUser: TestUser;
  borrowerUser: TestUser;
  investorUser: TestUser;
  authenticatedAdminPage: Page;
  authenticatedBorrowerPage: Page;
  authenticatedInvestorPage: Page;
  loginAsAdmin: (page: Page) => Promise<void>;
  loginAsBorrower: (page: Page) => Promise<void>;
  loginAsInvestor: (page: Page) => Promise<void>;
  logout: (page: Page) => Promise<void>;
  enableBorrowerPortal: (page: Page) => Promise<void>;
  disableBorrowerPortal: (page: Page) => Promise<void>;
  enableInvestorPortal: (page: Page) => Promise<void>;
  disableInvestorPortal: (page: Page) => Promise<void>;
  getPortalStatus: (page: Page) => Promise<{ borrowerEnabled: boolean; investorEnabled: boolean }>;
}

export const test = base.extend<PortalFixtures>({
  adminUser: {
    email: 'admin@lendautomate.com',
    password: 'AdminPassword123!',
    role: 'admin',
  },

  borrowerUser: {
    email: 'borrower@test.com',
    password: 'BorrowerPassword123!',
    role: 'borrower',
  },

  investorUser: {
    email: 'investor@test.com',
    password: 'InvestorPassword123!',
    role: 'investor',
  },

  loginAsAdmin: async ({ page, adminUser }, use) => {
    const login = async () => {
      await page.goto('/');
      
      // Click login button
      await page.click('a:has-text("Login")');
      
      // Wait for login page
      await page.waitForURL('**/login**');
      
      // Enter credentials
      await page.fill('input[type="email"]', adminUser.email);
      await page.fill('input[type="password"]', adminUser.password);
      
      // Submit form
      await page.click('button:has-text("Sign In")');
      
      // Wait for dashboard
      await page.waitForURL('**/dashboard**');
      await page.waitForLoadState('networkidle');
    };

    await use(login);
  },

  loginAsBorrower: async ({ page, borrowerUser }, use) => {
    const login = async () => {
      await page.goto('/borrower-portal');
      
      // Check if already logged in
      const isLoggedIn = await page.locator('text=Dashboard').isVisible().catch(() => false);
      if (isLoggedIn) return;
      
      // Click login button
      await page.click('a:has-text("Login")');
      
      // Wait for login page
      await page.waitForURL('**/login**');
      
      // Enter credentials
      await page.fill('input[type="email"]', borrowerUser.email);
      await page.fill('input[type="password"]', borrowerUser.password);
      
      // Submit form
      await page.click('button:has-text("Sign In")');
      
      // Wait for borrower portal
      await page.waitForURL('**/borrower-portal**');
      await page.waitForLoadState('networkidle');
    };

    await use(login);
  },

  loginAsInvestor: async ({ page, investorUser }, use) => {
    const login = async () => {
      await page.goto('/investor-portal');
      
      // Check if already logged in
      const isLoggedIn = await page.locator('text=Dashboard').isVisible().catch(() => false);
      if (isLoggedIn) return;
      
      // Click login button
      await page.click('a:has-text("Login")');
      
      // Wait for login page
      await page.waitForURL('**/login**');
      
      // Enter credentials
      await page.fill('input[type="email"]', investorUser.email);
      await page.fill('input[type="password"]', investorUser.password);
      
      // Submit form
      await page.click('button:has-text("Sign In")');
      
      // Wait for investor portal
      await page.waitForURL('**/investor-portal**');
      await page.waitForLoadState('networkidle');
    };

    await use(login);
  },

  logout: async ({ page }, use) => {
    const logout = async () => {
      // Click user menu
      await page.click('[data-testid="user-menu"]');
      
      // Click logout
      await page.click('button:has-text("Logout")');
      
      // Wait for redirect to home
      await page.waitForURL('/');
    };

    await use(logout);
  },

  enableBorrowerPortal: async ({ page }, use) => {
    const enable = async () => {
      // Navigate to settings
      await page.goto('/admin/settings');
      
      // Find borrower portal toggle
      const borrowerToggle = page.locator('[data-testid="borrower-portal-toggle"]');
      
      // Check if already enabled
      const isEnabled = await borrowerToggle.isChecked();
      
      if (!isEnabled) {
        // Click toggle to enable
        await borrowerToggle.click();
        
        // Wait for save
        await page.waitForLoadState('networkidle');
        
        // Verify enabled
        await expect(borrowerToggle).toBeChecked();
      }
    };

    await use(enable);
  },

  disableBorrowerPortal: async ({ page }, use) => {
    const disable = async () => {
      // Navigate to settings
      await page.goto('/admin/settings');
      
      // Find borrower portal toggle
      const borrowerToggle = page.locator('[data-testid="borrower-portal-toggle"]');
      
      // Check if already disabled
      const isEnabled = await borrowerToggle.isChecked();
      
      if (isEnabled) {
        // Click toggle to disable
        await borrowerToggle.click();
        
        // Wait for save
        await page.waitForLoadState('networkidle');
        
        // Verify disabled
        await expect(borrowerToggle).not.toBeChecked();
      }
    };

    await use(disable);
  },

  enableInvestorPortal: async ({ page }, use) => {
    const enable = async () => {
      // Navigate to settings
      await page.goto('/admin/settings');
      
      // Find investor portal toggle
      const investorToggle = page.locator('[data-testid="investor-portal-toggle"]');
      
      // Check if already enabled
      const isEnabled = await investorToggle.isChecked();
      
      if (!isEnabled) {
        // Click toggle to enable
        await investorToggle.click();
        
        // Wait for save
        await page.waitForLoadState('networkidle');
        
        // Verify enabled
        await expect(investorToggle).toBeChecked();
      }
    };

    await use(enable);
  },

  disableInvestorPortal: async ({ page }, use) => {
    const disable = async () => {
      // Navigate to settings
      await page.goto('/admin/settings');
      
      // Find investor portal toggle
      const investorToggle = page.locator('[data-testid="investor-portal-toggle"]');
      
      // Check if already disabled
      const isEnabled = await investorToggle.isChecked();
      
      if (isEnabled) {
        // Click toggle to disable
        await investorToggle.click();
        
        // Wait for save
        await page.waitForLoadState('networkidle');
        
        // Verify disabled
        await expect(investorToggle).not.toBeChecked();
      }
    };

    await use(disable);
  },

  getPortalStatus: async ({ page }, use) => {
    const getStatus = async () => {
      // Navigate to settings
      await page.goto('/admin/settings');
      
      // Get toggle states
      const borrowerEnabled = await page.locator('[data-testid="borrower-portal-toggle"]').isChecked();
      const investorEnabled = await page.locator('[data-testid="investor-portal-toggle"]').isChecked();
      
      return { borrowerEnabled, investorEnabled };
    };

    await use(getStatus);
  },

  authenticatedAdminPage: async ({ browser, loginAsAdmin }, use) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    
    await loginAsAdmin();
    
    await use(page);
    
    await context.close();
  },

  authenticatedBorrowerPage: async ({ browser, loginAsBorrower }, use) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    
    await loginAsBorrower();
    
    await use(page);
    
    await context.close();
  },

  authenticatedInvestorPage: async ({ browser, loginAsInvestor }, use) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    
    await loginAsInvestor();
    
    await use(page);
    
    await context.close();
  },
});

export { expect };
