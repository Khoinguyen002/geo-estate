import { test, expect } from '@playwright/test';
import { BASE_URLS, USERS, TIMEOUTS } from '../fixtures/test-data';
import { setupDialogHandler, loginWithQuickSwitch } from '../fixtures/auth';
import {
  TARGET_VIEWPORTS,
  setResponsiveViewport,
  assertZeroHorizontalOverflow,
  getSamplePublishedListingId,
} from '../fixtures/responsive';

/**
 * Helper to ensure at least one PENDING listing exists for admin modal tests.
 */
async function ensurePendingListingExists(request: any): Promise<string> {
  try {
    const loginRes = await request.post(`${BASE_URLS.CORE_API}/api/auth/login`, {
      data: { email: USERS.SELLER.email, password: USERS.SELLER.password },
    });
    if (!loginRes.ok()) return '';
    const { token: sellerToken } = await loginRes.json();

    const title = `[RESP-TEST-${Date.now()}] BĐS Kiểm Thử Giao Diện Responsive Mobile`;
    const createRes = await request.post(`${BASE_URLS.CORE_API}/api/listings`, {
      headers: { Authorization: `Bearer ${sellerToken}` },
      data: {
        title,
        description: 'Tin đăng mẫu phục vụ kiểm định tự động giao diện modal và responsive mobile',
        price: 4500000000,
        area: 75,
        bedrooms: 2,
        bathrooms: 2,
        address: '123 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP.HCM',
        latitude: 10.7750,
        longitude: 106.7020,
        propertyType: 'APARTMENT',
        status: 'PENDING',
      },
    });

    if (createRes.ok()) {
      const data = await createRes.json();
      return data?.data?.id || title;
    }
  } catch {
    // Non-fatal, existing listings can be used
  }
  return '';
}

test.describe('07: Responsive Viewport Verification Suite (Track A / R3)', () => {

  // =========================================================================
  // TIER 1: SYSTEMATIC ZERO HORIZONTAL OVERFLOW MATRIX ACROSS ALL ROUTES
  // =========================================================================
  test.describe('Tier 1: Matrix Zero Horizontal Overflow Across Routes', () => {

    for (const vp of TARGET_VIEWPORTS) {
      test(`TC-RESP-T1-01: Client Home (/) has zero horizontal overflow at ${vp.name}`, async ({ page }) => {
        await setResponsiveViewport(page, vp);
        await page.goto(BASE_URLS.WEB_CLIENT, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
        await page.waitForLoadState('load');
        await page.waitForTimeout(250);
        await assertZeroHorizontalOverflow(page, `Client Home (/) at ${vp.name}`);
      });

      test(`TC-RESP-T1-02: Client Map (/map) has zero horizontal overflow at ${vp.name}`, async ({ page }) => {
        await setResponsiveViewport(page, vp);
        await page.goto(`${BASE_URLS.WEB_CLIENT}/map`, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
        await page.waitForLoadState('load');
        // Allow Leaflet container and control overlay reflow
        await page.waitForTimeout(500);
        await assertZeroHorizontalOverflow(page, `Client Map (/map) at ${vp.name}`);
      });

      test(`TC-RESP-T1-03: Client Listing Detail (/listings/:id) has zero horizontal overflow at ${vp.name}`, async ({ page, request }) => {
        const listingId = await getSamplePublishedListingId(request);
        await setResponsiveViewport(page, vp);
        await page.goto(`${BASE_URLS.WEB_CLIENT}/listings/${listingId}`, {
          waitUntil: 'domcontentloaded',
          timeout: TIMEOUTS.NAVIGATION,
        });
        await page.waitForLoadState('load');
        await page.waitForTimeout(300);
        await assertZeroHorizontalOverflow(page, `Client Listing Detail (/listings/${listingId}) at ${vp.name}`);
      });

      test(`TC-RESP-T1-04: Client Seller Create (/seller/create) has zero horizontal overflow at ${vp.name}`, async ({ page }) => {
        await setResponsiveViewport(page, vp);
        await page.goto(`${BASE_URLS.WEB_CLIENT}/seller/create`, {
          waitUntil: 'domcontentloaded',
          timeout: TIMEOUTS.NAVIGATION,
        });
        await page.waitForLoadState('load');
        await page.waitForTimeout(250);
        await assertZeroHorizontalOverflow(page, `Client Seller Create (/seller/create) at ${vp.name}`);
      });

      test(`TC-RESP-T1-05: Web-Admin Login Portal has zero horizontal overflow at ${vp.name}`, async ({ page }) => {
        await setResponsiveViewport(page, vp);
        await page.goto(BASE_URLS.WEB_ADMIN, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
        await page.waitForLoadState('load');
        await page.waitForTimeout(250);
        await assertZeroHorizontalOverflow(page, `Web-Admin Login Portal at ${vp.name}`);
      });

      test(`TC-RESP-T1-06: Web-Admin Queues (PENDING, PUBLISHED, REJECTED, AI Studio) have zero overflow at ${vp.name}`, async ({ page }) => {
        setupDialogHandler(page, 'accept');
        await setResponsiveViewport(page, vp);
        await loginWithQuickSwitch(page, 'ADMIN');
        await page.waitForTimeout(300);

        // Check PENDING tab
        const pendingTab = page.locator('button', { hasText: 'Chờ phê duyệt' }).first();
        if (await pendingTab.isVisible()) {
          await pendingTab.click();
          await page.waitForTimeout(250);
          await assertZeroHorizontalOverflow(page, `Admin PENDING Queue at ${vp.name}`);
        }

        // Check PUBLISHED tab
        const publishedTab = page.locator('button', { hasText: 'Đã xuất bản' }).first();
        if (await publishedTab.isVisible()) {
          await publishedTab.click();
          await page.waitForTimeout(250);
          await assertZeroHorizontalOverflow(page, `Admin PUBLISHED Queue at ${vp.name}`);
        }

        // Check REJECTED tab
        const rejectedTab = page.locator('button', { hasText: 'Đã từ chối' }).first();
        if (await rejectedTab.isVisible()) {
          await rejectedTab.click();
          await page.waitForTimeout(250);
          await assertZeroHorizontalOverflow(page, `Admin REJECTED Queue at ${vp.name}`);
        }

        // Check AI Studio view
        const aiStudioBtn = page.locator('button', { hasText: 'Đăng Tin Mới (AI Studio)' })
          .or(page.locator('button', { hasText: 'AI Studio' }))
          .first();
        if (await aiStudioBtn.isVisible()) {
          await aiStudioBtn.click();
          await page.waitForTimeout(300);
          await assertZeroHorizontalOverflow(page, `Admin AI Studio View at ${vp.name}`);
        }
      });
    }
  });

  // =========================================================================
  // TIER 2: BOUNDARY AND INTERACTIVE MOBILE VERIFICATIONS (375px & 768px)
  // =========================================================================
  test.describe('Tier 2: Mobile Interactive Verifications', () => {

    test('TC-RESP-T2-01: Client Navbar Hamburger Button and Drawer open/close on mobile (< 768px) vs desktop', async ({ page }) => {
      // 1. Mobile viewport (375px)
      await setResponsiveViewport(page, TARGET_VIEWPORTS[0]); // 375px
      await page.goto(BASE_URLS.WEB_CLIENT, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
      await page.waitForLoadState('load');
      await page.waitForTimeout(300);

      // Hamburger button must be visible on mobile
      const hamburger = page.locator(
        'header button[aria-label*="menu" i], header button[aria-label*="nav" i], header button[data-testid="mobile-nav-toggle"], header button.md\\:hidden'
      ).first();
      await expect(hamburger, 'Hamburger button should be visible on 375px mobile viewport').toBeVisible();

      // Desktop nav links row should NOT be visible
      const desktopNav = page.locator('header nav.hidden.md\\:flex, header nav.md\\:flex');
      if (await desktopNav.count() > 0) {
        await expect(desktopNav.first()).not.toBeVisible();
      }

      // Open drawer
      await hamburger.click();
      await page.waitForTimeout(300);

      // Verify drawer links are visible
      const drawerLink = page.locator('#mobile-navigation-drawer a[href="/"], [role="dialog"] a[href="/"]').first();
      await expect(drawerLink, 'Mobile navigation drawer links should be visible after clicking hamburger').toBeVisible();

      // Assert zero horizontal overflow with drawer open
      await assertZeroHorizontalOverflow(page, 'Client Navbar Drawer Open at 375px');

      // Close drawer via close button inside mobile drawer
      const closeButton = page.locator(
        '#mobile-navigation-drawer button[aria-label*="đóng" i], #mobile-navigation-drawer button[aria-label*="Đóng"], #mobile-navigation-drawer button:has(svg)'
      ).first();
      await closeButton.waitFor({ state: 'visible', timeout: 5000 });
      await closeButton.click();
      await page.waitForTimeout(300);
      await expect(drawerLink).not.toBeVisible();

      // 2. Desktop viewport (1280px)
      await setResponsiveViewport(page, TARGET_VIEWPORTS[2]); // 1280px
      await page.waitForTimeout(200);
      await expect(hamburger, 'Hamburger button should NOT be visible on 1280px desktop viewport').not.toBeVisible();
      await expect(desktopNav.first(), 'Desktop nav links should be visible on 1280px desktop viewport').toBeVisible();
    });

    test('TC-RESP-T2-02: Map Page Responsive View Toggle on < 1024px vs 1280px', async ({ page }) => {
      // 1. Mobile viewport (375px)
      await setResponsiveViewport(page, TARGET_VIEWPORTS[0]); // 375px
      await page.goto(`${BASE_URLS.WEB_CLIENT}/map`, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
      await page.waitForLoadState('load');
      await page.waitForTimeout(400);

      const mapToggle = page.locator('button', { hasText: 'Bản đồ' }).first();
      const listToggle = page.locator('button', { hasText: 'Danh sách' }).first();

      // View toggle buttons must be visible on mobile
      await expect(mapToggle, 'Map toggle button should be visible on mobile').toBeVisible();
      await expect(listToggle, 'List toggle button should be visible on mobile').toBeVisible();

      // Switch to List View
      await listToggle.click();
      await page.waitForTimeout(300);
      await assertZeroHorizontalOverflow(page, 'Client Map Page in [Danh sách] mode at 375px');

      // Switch back to Map View
      await mapToggle.click();
      await page.waitForTimeout(300);
      await assertZeroHorizontalOverflow(page, 'Client Map Page in [Bản đồ] mode at 375px');

      // 2. Tablet viewport (768px - still < 1024px)
      await setResponsiveViewport(page, TARGET_VIEWPORTS[1]); // 768px
      await page.waitForTimeout(200);
      await expect(mapToggle, 'Map toggle button should still be visible on 768px tablet').toBeVisible();
      await expect(listToggle, 'List toggle button should still be visible on 768px tablet').toBeVisible();

      // 3. Desktop viewport (1280px)
      await setResponsiveViewport(page, TARGET_VIEWPORTS[2]); // 1280px
      await page.waitForTimeout(200);
      // On desktop (>= 1024px), segmented control is hidden
      await expect(mapToggle, 'Map toggle button should be hidden on 1280px desktop').not.toBeVisible();
    });

    test('TC-RESP-T2-03: Web-Admin Moderation Queue renders mobile cards on 375px vs desktop table on 1280px', async ({ page, request }) => {
      setupDialogHandler(page, 'accept');
      await ensurePendingListingExists(request);

      // 1. Mobile viewport (375px)
      await setResponsiveViewport(page, TARGET_VIEWPORTS[0]); // 375px
      await loginWithQuickSwitch(page, 'ADMIN');
      await page.waitForTimeout(400);

      // On mobile, the desktop <table> thead should not be visible or table is hidden
      const desktopTableHead = page.locator('table thead');
      if (await desktopTableHead.count() > 0) {
        await expect(desktopTableHead.first(), 'Desktop table header should be hidden on mobile').not.toBeVisible();
      }

      // Mobile card layout or card elements should be present
      const mobileCards = page.locator('.block.md\\:hidden, [data-testid="listing-card"]').first();
      await expect(mobileCards, 'Mobile card items should be rendered on 375px').toBeVisible();

      await assertZeroHorizontalOverflow(page, 'Admin Moderation Queue on 375px mobile');

      // 2. Desktop viewport (1280px)
      await setResponsiveViewport(page, TARGET_VIEWPORTS[2]); // 1280px
      await page.waitForTimeout(300);
      await expect(page.locator('table thead').first(), 'Desktop table header should be visible on 1280px').toBeVisible();
    });

    test('TC-RESP-T2-04: Web-Admin Modals (Appraisal Preview & Reject Reason) fit 375px with vertical scrolling', async ({ page, request }) => {
      setupDialogHandler(page, 'accept');
      await ensurePendingListingExists(request);

      await setResponsiveViewport(page, TARGET_VIEWPORTS[0]); // 375px
      await loginWithQuickSwitch(page, 'ADMIN');
      await page.waitForTimeout(400);

      // Switch to PENDING tab and reload
      const pendingTab = page.locator('button', { hasText: 'Chờ phê duyệt' }).first();
      await pendingTab.click();
      const refreshBtn = page.locator('button', { hasText: 'Làm mới' }).first();
      if (await refreshBtn.isVisible()) {
        await refreshBtn.click();
      }
      await page.waitForTimeout(500);

      // 1. Appraisal Preview Modal
      const appraisalBtn = page.getByRole('button', { name: 'Thẩm định', exact: true }).first();
      if (await appraisalBtn.isVisible()) {
        await appraisalBtn.click();
        await page.waitForTimeout(300);

        // Modal should open without horizontal overflow
        await assertZeroHorizontalOverflow(page, 'Admin Appraisal Modal Open at 375px');

        // Modal body has vertical scroll capability
        const modalBody = page.locator('.overflow-y-auto, [class*="max-h"]').first();
        await expect(modalBody, 'Modal body container should be scrollable').toBeVisible();

        // Sticky action buttons are present and visible
        const closeBtn = page.locator('button', { hasText: 'Đóng' })
          .or(page.locator('button[aria-label*="close" i]'))
          .or(page.locator('.fixed.inset-0 button').filter({ has: page.locator('svg') }))
          .first();
        await expect(closeBtn).toBeVisible();
        await closeBtn.click();
        await page.waitForTimeout(300);
      }

      // 2. Reject Reason Modal
      const rejectBtn = page.locator('.block.md\\:hidden button, table button').filter({ hasText: /^Từ chối$/ }).first()
        .or(page.locator('button:has-text("Từ chối"):not(:has-text("Đã từ chối"))').first());
      if (await rejectBtn.isVisible()) {
        await rejectBtn.click();
        await page.waitForTimeout(300);

        // Assert Reject Modal zero horizontal overflow
        await assertZeroHorizontalOverflow(page, 'Admin Reject Reason Modal Open at 375px');

        // Reject textarea should be visible
        const textarea = page.locator('textarea').first();
        await expect(textarea).toBeVisible();

        // Close / cancel modal
        const cancelBtn = page.locator('button', { hasText: 'Hủy bỏ' }).or(page.locator('button', { hasText: 'Hủy' })).first();
        if (await cancelBtn.isVisible()) {
          await cancelBtn.click();
        }
        await page.waitForTimeout(300);
      }
    });

    test('TC-RESP-T2-05: Client AI Consultant Drawer expands responsively without horizontal overflow', async ({ page }) => {
      await setResponsiveViewport(page, TARGET_VIEWPORTS[0]); // 375px
      await page.goto(BASE_URLS.WEB_CLIENT, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
      await page.waitForLoadState('load');

      // Find floating AI consultant button
      const aiBtn = page.locator('button', { hasText: 'Tư vấn' }).first();
      await expect(aiBtn, 'Floating AI Consultant button should be present').toBeVisible();

      // Open drawer
      await aiBtn.click();
      await page.waitForTimeout(400);

      // Verify zero horizontal overflow while AI drawer is open
      await assertZeroHorizontalOverflow(page, 'Client AI Consultant Drawer Open at 375px');

      // Close drawer via close icon or backdrop
      const closeBtn = page.locator(
        'button[aria-label*="đóng" i], button[aria-label*="close" i], .fixed.inset-0 button'
      ).filter({ has: page.locator('svg') }).first();

      if (await closeBtn.isVisible()) {
        await closeBtn.click();
      } else {
        await page.mouse.click(10, 10);
      }
      await page.waitForTimeout(300);
    });
  });

  // =========================================================================
  // TIER 3: CROSS-VIEWPORT TRANSITIONS AND ORIENTATION TESTING
  // =========================================================================
  test.describe('Tier 3: Dynamic Transitions and Orientation Changes', () => {

    test('TC-RESP-T3-01: Dynamic viewport resize (Desktop -> Mobile -> Tablet -> Desktop) maintains zero overflow', async ({ page }) => {
      // 1. Start at Desktop
      await setResponsiveViewport(page, TARGET_VIEWPORTS[2]); // 1280px
      await page.goto(BASE_URLS.WEB_CLIENT, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
      await page.waitForLoadState('load');
      await assertZeroHorizontalOverflow(page, 'Step 1: Desktop 1280px baseline');

      // 2. Dynamically resize to Mobile 375px
      await setResponsiveViewport(page, TARGET_VIEWPORTS[0]); // 375px
      await assertZeroHorizontalOverflow(page, 'Step 2: Dynamically resized to Mobile 375px');

      const hamburger = page.locator(
        'header button[aria-label*="menu" i], header button[aria-label*="nav" i], header button[data-testid="mobile-nav-toggle"], header button.md\\:hidden'
      ).first();
      await expect(hamburger, 'Hamburger button should adapt and become visible after resizing to mobile').toBeVisible();

      // 3. Dynamically resize to Tablet 768px
      await setResponsiveViewport(page, TARGET_VIEWPORTS[1]); // 768px
      await assertZeroHorizontalOverflow(page, 'Step 3: Dynamically resized to Tablet 768px');

      // 4. Dynamically restore to Desktop 1280px
      await setResponsiveViewport(page, TARGET_VIEWPORTS[2]); // 1280px
      await assertZeroHorizontalOverflow(page, 'Step 4: Dynamically restored to Desktop 1280px');
      await expect(hamburger, 'Hamburger button should hide after resizing back to desktop').not.toBeVisible();
    });

    test('TC-RESP-T3-02: Device orientation change (Portrait 375x667 <-> Landscape 667x375) maintains zero overflow', async ({ page }) => {
      // 1. Mobile Portrait (375x667)
      await setResponsiveViewport(page, { name: 'Mobile Portrait', width: 375, height: 667 });
      await page.goto(`${BASE_URLS.WEB_CLIENT}/map`, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
      await page.waitForLoadState('load');
      await page.waitForTimeout(400);
      await assertZeroHorizontalOverflow(page, 'Map Page in Mobile Portrait (375x667)');

      // 2. Rotate to Mobile Landscape (667x375)
      await setResponsiveViewport(page, { name: 'Mobile Landscape', width: 667, height: 375 });
      await page.waitForTimeout(400);
      await assertZeroHorizontalOverflow(page, 'Map Page in Mobile Landscape (667x375)');

      // 3. Rotate back to Mobile Portrait (375x667)
      await setResponsiveViewport(page, { name: 'Mobile Portrait Restored', width: 375, height: 667 });
      await page.waitForTimeout(400);
      await assertZeroHorizontalOverflow(page, 'Map Page restored to Mobile Portrait (375x667)');
    });
  });

  // =========================================================================
  // TIER 4: END-TO-END REAL-WORLD MOBILE USER JOURNEY
  // =========================================================================
  test.describe('Tier 4: Real-World Mobile User Journey', () => {

    test('TC-RESP-T4-01: Seamless multi-page mobile exploration journey at 375px', async ({ page, request }) => {
      // Configure iPhone SE / 13 viewport
      await setResponsiveViewport(page, TARGET_VIEWPORTS[0]); // 375x667

      // Step 1: User arrives at Home Page
      await page.goto(BASE_URLS.WEB_CLIENT, { waitUntil: 'domcontentloaded', timeout: TIMEOUTS.NAVIGATION });
      await page.waitForLoadState('load');
      await page.waitForTimeout(300);
      await assertZeroHorizontalOverflow(page, 'Journey Step 1: Home Page');

      // Step 2: Open hamburger navigation and navigate to Map
      const hamburger = page.locator(
        'header button[aria-label*="menu" i], header button[aria-label*="nav" i], header button[data-testid="mobile-nav-toggle"], header button.md\\:hidden'
      ).first();
      await hamburger.click();
      await page.waitForTimeout(300);

      const mapNavLink = page.locator('#mobile-navigation-drawer a[href="/map"]').first();
      await expect(mapNavLink).toBeVisible();
      await mapNavLink.click();

      // Step 3: Land on Map Page
      await page.waitForURL('**/map', { timeout: TIMEOUTS.NAVIGATION });
      await page.waitForTimeout(500);
      await assertZeroHorizontalOverflow(page, 'Journey Step 2: Arrived on Map Page');

      // Step 4: Toggle [Danh sách] to review listings
      const listToggle = page.locator('button', { hasText: 'Danh sách' }).first();
      if (await listToggle.isVisible()) {
        await listToggle.click();
        await page.waitForTimeout(300);
        await assertZeroHorizontalOverflow(page, 'Journey Step 3: Map Page List View');
      }

      // Step 5: Navigate to a listing detail page
      const sampleListingId = await getSamplePublishedListingId(request);
      await page.goto(`${BASE_URLS.WEB_CLIENT}/listings/${sampleListingId}`, {
        waitUntil: 'domcontentloaded',
        timeout: TIMEOUTS.NAVIGATION,
      });
      await page.waitForLoadState('load');
      await page.waitForTimeout(400);

      // Step 6: Verify Listing Detail single-column stacking and zero overflow
      await assertZeroHorizontalOverflow(page, 'Journey Step 4: Listing Detail Page at 375px');

      // Verify essential sections are stacked and visible
      const titleHeading = page.locator('h1').first();
      await expect(titleHeading).toBeVisible();
    });
  });
});
