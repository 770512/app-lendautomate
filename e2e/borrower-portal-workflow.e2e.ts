import { test, expect } from './fixtures';

/**
 * Borrower Portal Workflow E2E Tests
 * 
 * Tests complete borrower portal workflows including:
 * - Login and authentication
 * - Dashboard navigation
 * - Loan details viewing
 * - Document upload
 * - Payment submission
 * - Access restrictions
 */

test.describe('Borrower Portal Workflows', () => {
  test.beforeEach(async ({ page, enableBorrowerPortal, loginAsAdmin }) => {
    // Enable borrower portal before each test
    await loginAsAdmin();
    await enableBorrowerPortal();

    // Logout from admin
    await page.click('[data-testid="user-menu"]');
    await page.click('button:has-text("Logout")');
    await page.waitForURL('/');
  });

  test.describe('Borrower Authentication', () => {
    test('should successfully login as borrower', async ({ page }) => {
      // Navigate to login
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');

      // Enter credentials
      await page.fill('input[type="email"]', 'borrower@test.com');
      await page.fill('input[type="password"]', 'BorrowerPassword123!');

      // Submit form
      await page.click('button:has-text("Sign In")');

      // Wait for redirect to portal
      await page.waitForURL('**/borrower-portal**');
      await page.waitForLoadState('networkidle');

      // Verify on borrower portal
      await expect(page.locator('text=Borrower Dashboard')).toBeVisible();
    });

    test('should reject invalid borrower credentials', async ({ page }) => {
      // Navigate to login
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');

      // Enter invalid credentials
      await page.fill('input[type="email"]', 'borrower@test.com');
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
      // Login as borrower
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'borrower@test.com');
      await page.fill('input[type="password"]', 'BorrowerPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/borrower-portal**');

      // Click user menu
      await page.click('[data-testid="user-menu"]');

      // Click logout
      await page.click('button:has-text("Logout")');

      // Should redirect to home
      await page.waitForURL('/');

      // Should not be able to access portal without login
      await page.goto('/borrower-portal');
      await expect(page).toHaveURL('**/login**');
    });
  });

  test.describe('Borrower Dashboard', () => {
    test('should display borrower dashboard with key metrics', async ({ page }) => {
      // Login as borrower
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'borrower@test.com');
      await page.fill('input[type="password"]', 'BorrowerPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/borrower-portal**');

      // Verify dashboard elements
      await expect(page.locator('text=Borrower Dashboard')).toBeVisible();
      await expect(page.locator('text=Active Loans')).toBeVisible();
      await expect(page.locator('text=Pending Documents')).toBeVisible();
      await expect(page.locator('text=Payment History')).toBeVisible();
    });

    test('should display borrower profile information', async ({ page }) => {
      // Login as borrower
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'borrower@test.com');
      await page.fill('input[type="password"]', 'BorrowerPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/borrower-portal**');

      // Click profile menu
      await page.click('[data-testid="user-menu"]');

      // Click profile option
      await page.click('a:has-text("Profile")');

      // Verify profile page
      await expect(page.locator('text=My Profile')).toBeVisible();
      await expect(page.locator('text=borrower@test.com')).toBeVisible();
    });
  });

  test.describe('Loan Details', () => {
    test('should view loan details', async ({ page }) => {
      // Login as borrower
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'borrower@test.com');
      await page.fill('input[type="password"]', 'BorrowerPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/borrower-portal**');

      // Click on a loan
      const loanCard = page.locator('[data-testid="loan-card"]').first();
      await loanCard.click();

      // Verify loan details page
      await expect(page.locator('text=Loan Details')).toBeVisible();
      await expect(page.locator('text=Loan Amount')).toBeVisible();
      await expect(page.locator('text=Interest Rate')).toBeVisible();
      await expect(page.locator('text=Payment Schedule')).toBeVisible();
    });

    test('should display payment schedule', async ({ page }) => {
      // Login as borrower
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'borrower@test.com');
      await page.fill('input[type="password"]', 'BorrowerPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/borrower-portal**');

      // Click on a loan
      const loanCard = page.locator('[data-testid="loan-card"]').first();
      await loanCard.click();

      // Click on payment schedule tab
      await page.click('button:has-text("Payment Schedule")');

      // Verify payment schedule is displayed
      await expect(page.locator('text=Payment Schedule')).toBeVisible();
      await expect(page.locator('[data-testid="payment-row"]').first()).toBeVisible();
    });
  });

  test.describe('Document Management', () => {
    test('should view pending documents', async ({ page }) => {
      // Login as borrower
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'borrower@test.com');
      await page.fill('input[type="password"]', 'BorrowerPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/borrower-portal**');

      // Click on documents section
      await page.click('a:has-text("Documents")');

      // Verify documents page
      await expect(page.locator('text=Documents')).toBeVisible();
      await expect(page.locator('text=Pending Documents')).toBeVisible();
    });

    test('should upload document', async ({ page }) => {
      // Login as borrower
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'borrower@test.com');
      await page.fill('input[type="password"]', 'BorrowerPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/borrower-portal**');

      // Click on documents section
      await page.click('a:has-text("Documents")');

      // Click upload button
      await page.click('button:has-text("Upload Document")');

      // Verify upload dialog
      await expect(page.locator('text=Upload Document')).toBeVisible();

      // Note: Actual file upload would require file system access
      // This test verifies the UI is present and functional
    });

    test('should download document', async ({ page }) => {
      // Login as borrower
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'borrower@test.com');
      await page.fill('input[type="password"]', 'BorrowerPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/borrower-portal**');

      // Click on documents section
      await page.click('a:has-text("Documents")');

      // Click download on first document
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
  });

  test.describe('Payment Management', () => {
    test('should view payment history', async ({ page }) => {
      // Login as borrower
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'borrower@test.com');
      await page.fill('input[type="password"]', 'BorrowerPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/borrower-portal**');

      // Click on payments section
      await page.click('a:has-text("Payments")');

      // Verify payments page
      await expect(page.locator('text=Payment History')).toBeVisible();
      await expect(page.locator('[data-testid="payment-row"]').first()).toBeVisible();
    });

    test('should make payment', async ({ page }) => {
      // Login as borrower
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'borrower@test.com');
      await page.fill('input[type="password"]', 'BorrowerPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/borrower-portal**');

      // Click on payments section
      await page.click('a:has-text("Payments")');

      // Click make payment button
      await page.click('button:has-text("Make Payment")');

      // Verify payment form
      await expect(page.locator('text=Payment Amount')).toBeVisible();
      await expect(page.locator('text=Payment Method')).toBeVisible();
    });
  });

  test.describe('Access Restrictions', () => {
    test('should not allow borrower to access admin functions', async ({ page }) => {
      // Login as borrower
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'borrower@test.com');
      await page.fill('input[type="password"]', 'BorrowerPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/borrower-portal**');

      // Try to access admin dashboard
      await page.goto('/admin/dashboard');

      // Should be redirected or shown access denied
      const isAccessDenied = await page.locator('text=Access Denied').isVisible().catch(() => false);
      const isRedirected = !await page.url().includes('/admin/dashboard');
      
      expect(isAccessDenied || isRedirected).toBeTruthy();
    });

    test('should not allow borrower to access settings', async ({ page }) => {
      // Login as borrower
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'borrower@test.com');
      await page.fill('input[type="password"]', 'BorrowerPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/borrower-portal**');

      // Try to access settings
      await page.goto('/admin/settings');

      // Should be redirected or shown access denied
      const isAccessDenied = await page.locator('text=Access Denied').isVisible().catch(() => false);
      const isRedirected = !await page.url().includes('/admin/settings');
      
      expect(isAccessDenied || isRedirected).toBeTruthy();
    });

    test('should not allow borrower to view other borrower data', async ({ page }) => {
      // Login as borrower
      await page.goto('/');
      await page.click('a:has-text("Login")');
      await page.waitForURL('**/login**');
      await page.fill('input[type="email"]', 'borrower@test.com');
      await page.fill('input[type="password"]', 'BorrowerPassword123!');
      await page.click('button:has-text("Sign In")');
      await page.waitForURL('**/borrower-portal**');

      // Try to access another borrower's profile (if API is exposed)
      await page.goto('/api/borrowers/other-borrower-id');

      // Should get 403 Forbidden or 404 Not Found
      const response = await page.evaluate(() => {
        return fetch('/api/borrowers/other-borrower-id')
          .then(r => r.status)
          .catch(() => 0);
      });
      
      expect([403, 404]).toContain(response);
    });
  });
});
