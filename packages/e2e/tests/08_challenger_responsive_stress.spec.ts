import { test, expect } from '@playwright/test';
import { BASE_URLS, TIMEOUTS } from '../fixtures/test-data';
import {
  setResponsiveViewport,
  assertZeroHorizontalOverflow,
  getSamplePublishedListingId,
  ViewportConfig,
} from '../fixtures/responsive';

// =========================================================================
// CHALLENGER BOUNDARY VIEWPORTS
// =========================================================================
const BOUNDARY_VIEWPORTS: ViewportConfig[] = [
  { name: 'Ultra-Small (320px - iPhone SE1 / Fold)', width: 320, height: 568, isMobile: true },
  { name: 'Android Baseline (360px - Common Mobile)', width: 360, height: 640, isMobile: true },
  { name: 'Sub-MD Breakpoint (767px - Mobile Boundary)', width: 767, height: 1024, isMobile: true },
  { name: 'Sub-LG Breakpoint (1023px - Tablet Boundary)', width: 1023, height: 768, isMobile: true },
];

test.describe('08: Adversarial Boundary & Stress Verification Suite (Challenger M3-1)', () => {

  // =========================================================================
  // TASK 1: BOUNDARY VIEWPORTS ZERO-OVERFLOW & BREAKPOINT SWITCH MATRIX
  // =========================================================================
  test.describe('Task 1: Boundary Viewports Zero-Overflow Matrix', () => {

    for (const vp of BOUNDARY_VIEWPORTS) {
      test(`TC-CHAL-BND-01: Client Home (/) zero horizontal overflow at ${vp.name}`, async ({ page }) => {
        await setResponsiveViewport(page, vp);
        await page.goto(BASE_URLS.WEB_CLIENT, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
        await page.waitForLoadState('load');
        await page.waitForTimeout(300);
        await assertZeroHorizontalOverflow(page, `Client Home (/) at ${vp.name}`);
      });

      test(`TC-CHAL-BND-02: Client Map (/map) zero horizontal overflow at ${vp.name}`, async ({ page }) => {
        await setResponsiveViewport(page, vp);
        await page.goto(`${BASE_URLS.WEB_CLIENT}/map`, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
        await page.waitForLoadState('load');
        await page.waitForTimeout(500);
        await assertZeroHorizontalOverflow(page, `Client Map (/map) at ${vp.name}`);
      });

      test(`TC-CHAL-BND-03: Client Listing Detail (/listings/:id) zero horizontal overflow at ${vp.name}`, async ({ page, request }) => {
        const listingId = await getSamplePublishedListingId(request);
        await setResponsiveViewport(page, vp);
        await page.goto(`${BASE_URLS.WEB_CLIENT}/listings/${listingId}`, {
          waitUntil: 'domcontentloaded',
          timeout: TIMEOUTS.NAVIGATION,
        });
        await page.waitForLoadState('load');
        await page.waitForTimeout(400);
        await assertZeroHorizontalOverflow(page, `Client Listing Detail at ${vp.name}`);
      });

      test(`TC-CHAL-BND-04: Client Seller Create (/seller/create) zero horizontal overflow at ${vp.name}`, async ({ page }) => {
        await setResponsiveViewport(page, vp);
        await page.goto(`${BASE_URLS.WEB_CLIENT}/seller/create`, {
          waitUntil: 'domcontentloaded',
          timeout: TIMEOUTS.NAVIGATION,
        });
        await page.waitForLoadState('load');
        await page.waitForTimeout(300);
        await assertZeroHorizontalOverflow(page, `Client Seller Create at ${vp.name}`);
      });
    }

    test('TC-CHAL-BND-05: Precise 767px vs 768px md-breakpoint boundary test', async ({ page }) => {
      // At 767px (mobile side of md boundary):
      await setResponsiveViewport(page, { name: '767px', width: 767, height: 1024, isMobile: true });
      await page.goto(BASE_URLS.WEB_CLIENT, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
      await page.waitForLoadState('load');

      const hamburgerBtn = page.locator('button[aria-label="Mở menu điều hướng"]');
      const desktopNav = page.locator('header nav');

      await expect(hamburgerBtn).toBeVisible();
      await expect(desktopNav).toBeHidden();
      await assertZeroHorizontalOverflow(page, 'Client Home at exact 767px boundary');

      // Step 1px up to 768px (desktop/tablet side of md boundary):
      await setResponsiveViewport(page, { name: '768px', width: 768, height: 1024, isMobile: false });
      await page.waitForTimeout(200);

      await expect(hamburgerBtn).toBeHidden();
      await expect(desktopNav).toBeVisible();
      await assertZeroHorizontalOverflow(page, 'Client Home at exact 768px boundary');
    });

    test('TC-CHAL-BND-06: Precise 1023px vs 1024px lg-breakpoint boundary test on /map', async ({ page }) => {
      // At 1023px (mobile/tablet side of lg boundary):
      await setResponsiveViewport(page, { name: '1023px', width: 1023, height: 768, isMobile: true });
      await page.goto(`${BASE_URLS.WEB_CLIENT}/map`, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
      await page.waitForLoadState('load');
      await page.waitForTimeout(500);

      const segmentedToggle = page.locator('div.lg\\:hidden').filter({ hasText: /Bản đồ/ });
      await expect(segmentedToggle).toBeVisible();
      await assertZeroHorizontalOverflow(page, 'Map page at exact 1023px boundary');

      // Step 1px up to 1024px (desktop side of lg boundary):
      await setResponsiveViewport(page, { name: '1024px', width: 1024, height: 768, isMobile: false });
      await page.waitForTimeout(300);

      await expect(segmentedToggle).toBeHidden();
      await assertZeroHorizontalOverflow(page, 'Map page at exact 1024px boundary');
    });
  });

  // =========================================================================
  // TASK 2: STRESS TEST INTERACTIVE COMPONENTS
  // =========================================================================
  test.describe('Task 2: Interactive Component Stress Tests', () => {

    test('TC-CHAL-STR-01: Rapid open/close spamming of Mobile Navigation Drawer', async ({ page }) => {
      await setResponsiveViewport(page, { name: '360px', width: 360, height: 640, isMobile: true });
      await page.goto(BASE_URLS.WEB_CLIENT, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
      await page.waitForLoadState('load');

      const hamburgerBtn = page.locator('button[aria-label="Mở menu điều hướng"]');
      const drawer = page.locator('#mobile-navigation-drawer');
      const closeBtn = page.locator(
        '#mobile-navigation-drawer button[aria-label*="đóng" i], #mobile-navigation-drawer button[aria-label*="Đóng"], #mobile-navigation-drawer button:has(svg)'
      ).first();

      // Stress loop: rapidly toggle drawer 6 consecutive times
      for (let i = 1; i <= 6; i++) {
        await hamburgerBtn.click();
        await expect(drawer).toBeVisible({ timeout: 3000 });

        // Verify body scroll lock applied
        const overflowDuring = await page.evaluate(() => document.body.style.overflow);
        expect(overflowDuring).toBe('hidden');

        // Close via close button
        await closeBtn.click();
        await expect(drawer).toBeHidden({ timeout: 3000 });

        // Verify body scroll lock released
        const overflowAfter = await page.evaluate(() => document.body.style.overflow);
        expect(overflowAfter).toBe('');
      }

      // Final check: zero horizontal overflow after 6 cycles
      await assertZeroHorizontalOverflow(page, 'Client Home after rapid Navbar drawer spamming');
    });

    test('TC-CHAL-STR-02: Mobile Navigation Drawer dismissal, backdrop coverage & ESC key', async ({ page }) => {
      await setResponsiveViewport(page, { name: '360px', width: 360, height: 640, isMobile: true });
      await page.goto(BASE_URLS.WEB_CLIENT, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
      await page.waitForLoadState('load');

      const hamburgerBtn = page.locator('button[aria-label="Mở menu điều hướng"]');
      const drawer = page.locator('#mobile-navigation-drawer');

      // 1. Open drawer and check backdrop coverage across viewport
      await hamburgerBtn.click();
      await expect(drawer).toBeVisible();

      const backdropMetrics = await page.evaluate(() => {
        const drawerEl = document.getElementById('mobile-navigation-drawer');
        const backdropEl = drawerEl?.querySelector('div.bg-slate-900\\/50, div.backdrop-blur-xs');
        const headerEl = document.querySelector('header');
        return {
          windowHeight: window.innerHeight,
          windowWidth: window.innerWidth,
          backdropRect: backdropEl ? backdropEl.getBoundingClientRect() : null,
          headerBackdropFilter: headerEl ? window.getComputedStyle(headerEl).backdropFilter : null,
        };
      });

      // EMPIRICAL CHALLENGE: Verify backdrop covers the entire mobile viewport
      expect(
        backdropMetrics.backdropRect?.height,
        `[CRITICAL RESPONSIVE BUG] Mobile drawer backdrop height (${backdropMetrics.backdropRect?.height}px) does NOT cover viewport height (${backdropMetrics.windowHeight}px)! Root cause: <header> has backdrop-blur (${backdropMetrics.headerBackdropFilter}) which traps fixed inset-0 descendants inside the 64px header.`
      ).toBeGreaterThanOrEqual(backdropMetrics.windowHeight);

      // 2. Test Escape key dismissal
      await page.keyboard.press('Escape');
      await expect(drawer).toBeHidden({ timeout: 3000 });
      let overflow = await page.evaluate(() => document.body.style.overflow);
      expect(overflow).toBe('');

      // 3. Test Backdrop tap dismissal (tap outside drawer panel at x=20, y=100)
      await hamburgerBtn.click();
      await expect(drawer).toBeVisible();
      await page.mouse.click(20, 100);
      await expect(drawer).toBeHidden({ timeout: 3000 });
      overflow = await page.evaluate(() => document.body.style.overflow);
      expect(overflow).toBe('');

      // 4. Test Drawer Route Navigation auto-close
      await hamburgerBtn.click();
      await expect(drawer).toBeVisible();
      const mapLink = drawer.locator('a[href="/map"]').first();
      await mapLink.click();
      await page.waitForURL('**/map', { timeout: TIMEOUTS.NAVIGATION });

      // After route navigation, drawer must auto-close and release body scroll
      await expect(drawer).toBeHidden({ timeout: 3000 });
      overflow = await page.evaluate(() => document.body.style.overflow);
      expect(overflow).toBe('');
      await assertZeroHorizontalOverflow(page, 'Client Map after drawer navigation');
    });

    test('TC-CHAL-STR-03: Rapid open/close spamming of AI Consultant Drawer and DOM hiding semantics', async ({ page }) => {
      await setResponsiveViewport(page, { name: 'Ultra-Small (320px)', width: 320, height: 568, isMobile: true });
      await page.goto(BASE_URLS.WEB_CLIENT, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
      await page.waitForLoadState('load');

      const aiTriggerBtn = page.locator('button:has-text("Tư vấn cùng AI")');
      await expect(aiTriggerBtn).toBeVisible({ timeout: 5000 });

      const closeAiBtn = page.locator('button[aria-label="Đóng trợ lý AI"]');

      // Check closed state initial accessibility and DOM hiding semantics
      const closedMetrics = await page.evaluate(() => {
        const btn = document.querySelector('button[aria-label="Đóng trợ lý AI"]');
        const overlay = btn?.closest('.fixed.inset-0');
        if (!overlay) return null;
        const style = window.getComputedStyle(overlay);
        return {
          hasInvisibleClass: overlay.classList.contains('invisible'),
          hasHiddenClass: overlay.classList.contains('hidden'),
          ariaHidden: overlay.getAttribute('aria-hidden'),
          display: style.display,
          visibility: style.visibility,
          opacity: style.opacity,
          pointerEvents: style.pointerEvents,
        };
      });

      // EMPIRICAL CHALLENGE: Verify AI Consultant Drawer strictly satisfies all 3 DOM hiding & a11y criteria when closed
      expect(closedMetrics?.hasInvisibleClass, 'AI Drawer must have invisible class when closed').toBe(true);
      expect(closedMetrics?.visibility, 'AI Drawer computed visibility must be hidden when closed').toBe('hidden');
      expect(closedMetrics?.ariaHidden, 'AI Drawer aria-hidden must be true when closed').toBe('true');

      // Stress loop: 5 consecutive open/close cycles on 320px ultra-small screen
      for (let i = 1; i <= 5; i++) {
        await aiTriggerBtn.click();
        await expect(closeAiBtn).toBeVisible({ timeout: 4000 });

        // Assert zero horizontal overflow WHILE AI drawer is open at 320px
        await assertZeroHorizontalOverflow(page, `AI Drawer Open cycle ${i} at 320px`);

        // Check scroll lock
        const overflowDuring = await page.evaluate(() => document.body.style.overflow);
        expect(overflowDuring).toBe('hidden');

        // Close drawer
        await closeAiBtn.click();
        await page.waitForTimeout(350);

        // Check scroll lock released
        const overflowAfter = await page.evaluate(() => document.body.style.overflow);
        expect(overflowAfter).toBe('');
      }

      await assertZeroHorizontalOverflow(page, 'Client Home after AI Drawer rapid cycles at 320px');
    });

    test('TC-CHAL-STR-04: Rapid tab switching between [Bản đồ] and [Danh sách] on /map (Mobile & Tablet)', async ({ page }) => {
      // Test on 360px mobile
      await setResponsiveViewport(page, { name: '360px', width: 360, height: 640, isMobile: true });
      await page.goto(`${BASE_URLS.WEB_CLIENT}/map`, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
      await page.waitForLoadState('load');
      await page.waitForTimeout(500);

      const mapTabBtn = page.locator('button:has-text("Bản đồ")').first();
      const listTabBtn = page.locator('button:has-text("Danh sách")').first();
      const mapContainer = page.locator('.leaflet-container').first();
      const listContainer = page.locator('div.bg-white.rounded-2xl.border').filter({ hasText: /Nhà đất/ }).first();

      // Rapid tab toggle stress loop (8 switches)
      for (let i = 1; i <= 4; i++) {
        // Switch to List view
        await listTabBtn.click();
        await page.waitForTimeout(80);
        await expect(listContainer).toBeVisible();

        // Switch back to Map view
        await mapTabBtn.click();
        await page.waitForTimeout(80);
        await expect(mapContainer).toBeVisible();
      }

      // Assert zero overflow on Map view
      await assertZeroHorizontalOverflow(page, 'Map page in Map view after 8 rapid switches at 360px');

      // Switch to List view and assert zero overflow
      await listTabBtn.click();
      await page.waitForTimeout(150);
      await expect(listContainer).toBeVisible();
      await assertZeroHorizontalOverflow(page, 'Map page in List view at 360px');

      // Test also on Sub-LG Tablet (1023px)
      await setResponsiveViewport(page, { name: '1023px Tablet', width: 1023, height: 768, isMobile: true });
      await page.waitForTimeout(300);

      const mapTabTablet = page.locator('button:has-text("Bản đồ")').first();
      const listTabTablet = page.locator('button:has-text("Danh sách")').first();

      // Rapid toggle 4 times on tablet
      for (let j = 1; j <= 2; j++) {
        await mapTabTablet.click();
        await page.waitForTimeout(100);
        await listTabTablet.click();
        await page.waitForTimeout(100);
      }

      await assertZeroHorizontalOverflow(page, 'Map page after rapid tab switches at 1023px');
    });

    test('TC-CHAL-STR-05: Dynamic transition crossing 1023px <-> 1024px with tab persistence', async ({ page }) => {
      // 1. Start at 1023px in List mode
      await setResponsiveViewport(page, { name: '1023px', width: 1023, height: 768, isMobile: true });
      await page.goto(`${BASE_URLS.WEB_CLIENT}/map`, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
      await page.waitForLoadState('load');
      await page.waitForTimeout(400);

      const listTabBtn = page.locator('button:has-text("Danh sách")').first();
      await listTabBtn.click();
      await page.waitForTimeout(150);

      // In list mode on 1023px, map should be hidden
      const mapWrapper = page.locator('div.lg\\:col-span-2').first();
      await expect(mapWrapper).toBeHidden();

      // 2. Expand viewport across breakpoint to 1024px (Desktop)
      await setResponsiveViewport(page, { name: '1024px', width: 1024, height: 768, isMobile: false });
      await page.waitForTimeout(300);

      // On desktop, BOTH map and list must be visible simultaneously
      await expect(mapWrapper).toBeVisible();
      const listWrapper = page.locator('div:has(> div > button:has-text("Nhà đất"))').first();
      await expect(listWrapper).toBeVisible();
      await assertZeroHorizontalOverflow(page, 'Map page expanded to 1024px desktop');

      // 3. Shrink viewport back to 1023px
      await setResponsiveViewport(page, { name: '1023px', width: 1023, height: 768, isMobile: true });
      await page.waitForTimeout(300);
      await assertZeroHorizontalOverflow(page, 'Map page shrunken back to 1023px');
    });
  });
});
