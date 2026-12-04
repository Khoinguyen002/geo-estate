import { test as base, Page, expect } from '@playwright/test';
import { BASE_URLS, USERS, TIMEOUTS } from './test-data';

/**
 * Attaches an automated dialog handler to accept (or dismiss) browser native confirm/alert dialogs.
 */
export function setupDialogHandler(
  page: Page,
  action: 'accept' | 'dismiss' = 'accept'
): () => void {
  const handler = async (dialog: any) => {
    try {
      if (action === 'accept') {
        await dialog.accept().catch(() => {});
      } else {
        await dialog.dismiss().catch(() => {});
      }
    } catch {
      // Ignore errors if dialog was already closed/handled
    }
  };
  page.on('dialog', handler);
  return () => page.off('dialog', handler);
}

/**
 * Logs into Web-Admin using 1-Click Fast Switch buttons ('Nguyễn Quản Trị' or 'Trần Môi Giới').
 */
export async function loginWithQuickSwitch(
  page: Page,
  target: 'ADMIN' | 'SELLER' | 'admin' | 'seller' | 'Nguyễn Quản Trị' | 'Trần Môi Giới' = 'ADMIN',
  options: { targetUrl?: string; timeout?: number } = {}
): Promise<void> {
  const targetUrl = options.targetUrl || BASE_URLS.WEB_ADMIN;
  const timeout = options.timeout || TIMEOUTS.STANDARD;

  setupDialogHandler(page, 'accept');

  // Navigate to web-admin if not already there
  const currentUrl = page.url();
  if (!currentUrl.includes(new URL(targetUrl).port || '3001')) {
    await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout });
  }

  // Determine button text based on target
  const isSeller = target === 'SELLER' || target === 'seller' || target === 'Trần Môi Giới';
  const buttonLabel = isSeller ? USERS.SELLER.quickButtonLabel : USERS.ADMIN.quickButtonLabel;

  // Find and click 1-click button
  const quickButton = page.locator('button', { hasText: buttonLabel });
  await quickButton.waitFor({ state: 'visible', timeout });
  await quickButton.click();

  // Wait for login to succeed: token in localStorage and dashboard rendered
  await page.waitForFunction(
    () => !!localStorage.getItem('geo_portal_token'),
    null,
    { timeout }
  );

  // Wait until dashboard header appears
  await page.locator('header, nav, [data-testid="admin-header"]').first().waitFor({
    state: 'visible',
    timeout,
  });
}

/**
 * Logs into Web-Admin using manual email and password credentials.
 */
export async function loginWithCredentials(
  page: Page,
  email: string,
  password: string,
  options: { targetUrl?: string; timeout?: number } = {}
): Promise<void> {
  const targetUrl = options.targetUrl || BASE_URLS.WEB_ADMIN;
  const timeout = options.timeout || TIMEOUTS.STANDARD;

  setupDialogHandler(page, 'accept');

  // Navigate to web-admin if not already there
  const currentUrl = page.url();
  if (!currentUrl.includes(new URL(targetUrl).port || '3001')) {
    await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout });
  }

  const emailInput = page.locator('input[type="email"]');
  const passwordInput = page.locator('input[type="password"]');
  const submitButton = page.locator('button[type="submit"]');

  await emailInput.waitFor({ state: 'visible', timeout });
  await emailInput.fill(email);
  await passwordInput.fill(password);
  await submitButton.click();

  // Wait for login to complete
  await page.waitForFunction(
    () => !!localStorage.getItem('geo_portal_token'),
    null,
    { timeout }
  );

  await page.locator('header, nav, [data-testid="admin-header"]').first().waitFor({
    state: 'visible',
    timeout,
  });
}

/**
 * Logs out of Web-Admin by clearing stored session and reloading.
 */
export async function logout(page: Page): Promise<void> {
  await page.evaluate(() => {
    localStorage.removeItem('geo_portal_token');
    localStorage.removeItem('geo_portal_user');
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
}

/**
 * Extended Playwright test fixture with pre-configured dialog handling and role-based pages.
 */
export const test = base.extend<{
  dialogPage: Page;
  adminPage: Page;
  sellerPage: Page;
}>({
  dialogPage: async ({ page }, use) => {
    setupDialogHandler(page, 'accept');
    await use(page);
  },
  adminPage: async ({ page }, use) => {
    await loginWithQuickSwitch(page, 'ADMIN');
    await use(page);
  },
  sellerPage: async ({ page }, use) => {
    await loginWithQuickSwitch(page, 'SELLER');
    await use(page);
  },
});

export { expect };
