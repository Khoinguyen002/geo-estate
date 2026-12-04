import { test, expect } from '@playwright/test';
import { BASE_URLS, ENDPOINTS, USERS } from '../fixtures/test-data';
import { loginWithQuickSwitch, setupDialogHandler } from '../fixtures/auth';

test.describe('Milestone 1: Monorepo Smoke & Health Verification', () => {

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem('TTTN_SESSION_AUTH', 'TTTN_2026');
      } catch {}
    });
  });

  test('web-client home page loads with HTTP 200 and renders navigation', async ({ page }) => {
    const response = await page.goto(BASE_URLS.WEB_CLIENT, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    // Verify title and brand element
    await expect(page).toHaveTitle(/Geo-Estate/i);
    const brandElement = page.locator('nav').first();
    await expect(brandElement).toBeVisible();
  });

  test('web-admin portal loads with HTTP 200 and renders login options', async ({ page }) => {
    const response = await page.goto(BASE_URLS.WEB_ADMIN, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    // Verify title
    await expect(page).toHaveTitle(/Geo-Estate/i);

    // Verify 1-click quick login buttons
    const adminButton = page.locator('button', { hasText: USERS.ADMIN.quickButtonLabel });
    const sellerButton = page.locator('button', { hasText: USERS.SELLER.quickButtonLabel });
    await expect(adminButton).toBeVisible();
    await expect(sellerButton).toBeVisible();

    // Verify manual login form inputs
    const emailInput = page.locator('input[type="email"]');
    const passwordInput = page.locator('input[type="password"]');
    await expect(emailInput).toBeVisible();
    await expect(passwordInput).toBeVisible();
  });

  test('server-core health endpoint responds with HTTP 200 and status ok', async ({ request }) => {
    const response = await request.get(ENDPOINTS.CORE_HEALTH);
    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body.status).toBe('ok');
    expect(body.service).toContain('server-core');
  });

  test('server-ai health endpoint responds with HTTP 200 and status ok', async ({ request }) => {
    const response = await request.get(ENDPOINTS.AI_HEALTH);
    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body.status).toBe('ok');
    expect(body.service).toBe('server-ai');
  });

  test('web-admin quick login flow authenticates admin successfully', async ({ page }) => {
    setupDialogHandler(page);
    await loginWithQuickSwitch(page, 'ADMIN');

    // Verify token is stored
    const token = await page.evaluate(() => localStorage.getItem('geo_portal_token'));
    expect(token).toBeTruthy();

    // Verify admin identity is displayed in sidebar
    const adminIdentity = page.locator('aside').getByText(USERS.ADMIN.name).first();
    await expect(adminIdentity).toBeVisible();
  });

});
