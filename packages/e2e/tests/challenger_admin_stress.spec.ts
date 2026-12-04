import { test, expect } from '@playwright/test';
import { BASE_URLS, USERS, TIMEOUTS } from '../fixtures/test-data';
import { setupDialogHandler, loginWithQuickSwitch } from '../fixtures/auth';
import {
  assertZeroHorizontalOverflow,
  setResponsiveViewport,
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

    const title = `[CHALLENGER-${Date.now()}] BĐS Stress Test Viewport Biên`;
    const createRes = await request.post(`${BASE_URLS.CORE_API}/api/listings`, {
      headers: { Authorization: `Bearer ${sellerToken}` },
      data: {
        title,
        description: 'Tin mẫu phục vụ kiểm định xung đột viewport biên 320px, 767px, 768px và short heights',
        price: 5200000000,
        area: 82,
        bedrooms: 3,
        bathrooms: 2,
        address: '456 Đồng Khởi, Phường Bến Nghé, Quận 1, TP.HCM',
        latitude: 10.7760,
        longitude: 106.7030,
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

test.describe('Challenger M3-2: Adversarial Boundary & Stress Verification Suite', () => {

  // =========================================================================
  // 1. BOUNDARY VIEWPORT: 320px ULTRA-SMALL VIEWPORT (iPhone 5/SE 1st Gen)
  // =========================================================================
  test.describe('1. Boundary 320px Ultra-Small Viewport Stress', () => {

    test('TC-ADV-01: Admin Queues and AI Studio have zero horizontal overflow at 320px', async ({ page }) => {
      setupDialogHandler(page, 'accept');
      await setResponsiveViewport(page, { name: 'Ultra-Small (320px)', width: 320, height: 568, isMobile: true });
      await loginWithQuickSwitch(page, 'ADMIN');
      await page.waitForTimeout(350);

      // 1. Check PENDING tab
      const pendingTab = page.locator('button', { hasText: 'Chờ phê duyệt' }).first();
      if (await pendingTab.isVisible()) {
        await pendingTab.click();
        await page.waitForTimeout(250);
        await assertZeroHorizontalOverflow(page, 'Admin PENDING Queue at 320px');

        // Verify card elements fit without clipping on 320px
        const cards = page.locator('.block.md\\:hidden > div');
        const cardCount = await cards.count();
        if (cardCount > 0) {
          const firstCard = cards.first();
          const cardBox = await firstCard.boundingBox();
          expect(cardBox).not.toBeNull();
          if (cardBox) {
            expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(321);
          }

          // Action buttons grid inside cards (grid-cols-2 sm:grid-cols-4)
          const buttons = firstCard.locator('button');
          const btnCount = await buttons.count();
          for (let i = 0; i < btnCount; i++) {
            const btnBox = await buttons.nth(i).boundingBox();
            if (btnBox) {
              expect(btnBox.x + btnBox.width).toBeLessThanOrEqual(321);
            }
          }
        }
      }

      // 2. Check PUBLISHED tab
      const publishedTab = page.locator('button', { hasText: 'Đã xuất bản' }).first();
      if (await publishedTab.isVisible()) {
        await publishedTab.click();
        await page.waitForTimeout(250);
        await assertZeroHorizontalOverflow(page, 'Admin PUBLISHED Queue at 320px');
      }

      // 3. Check REJECTED tab
      const rejectedTab = page.locator('button', { hasText: 'Đã từ chối' }).first();
      if (await rejectedTab.isVisible()) {
        await rejectedTab.click();
        await page.waitForTimeout(250);
        await assertZeroHorizontalOverflow(page, 'Admin REJECTED Queue at 320px');
      }

      // 4. Check AI Studio view
      const aiStudioBtn = page.locator('button', { hasText: 'Đăng Tin Mới (AI Studio)' })
        .or(page.locator('button', { hasText: 'AI Studio' }))
        .first();
      if (await aiStudioBtn.isVisible()) {
        await aiStudioBtn.click();
        await page.waitForTimeout(350);
        await assertZeroHorizontalOverflow(page, 'Admin AI Studio View at 320px');
      }
    });

    test('TC-ADV-02: Admin Modals (Appraisal & Reject) fit 320px without horizontal overflow', async ({ page, request }) => {
      setupDialogHandler(page, 'accept');
      await ensurePendingListingExists(request);

      await setResponsiveViewport(page, { name: 'Ultra-Small (320px)', width: 320, height: 568, isMobile: true });
      await loginWithQuickSwitch(page, 'ADMIN');
      await page.waitForTimeout(350);

      // Ensure we are on PENDING tab
      const pendingTab = page.locator('button', { hasText: 'Chờ phê duyệt' }).first();
      if (await pendingTab.isVisible()) {
        await pendingTab.click();
        await page.waitForTimeout(300);
      }

      // 1. Test Appraisal Preview Modal at 320px
      const appraisalBtn = page.getByRole('button', { name: 'Thẩm định', exact: true }).first();
      if (await appraisalBtn.isVisible()) {
        await appraisalBtn.click();
        await page.waitForTimeout(350);

        // Assert zero horizontal overflow with modal open
        await assertZeroHorizontalOverflow(page, 'Admin Appraisal Modal at 320px');

        // Verify modal container right edge <= 320px
        const modalContainer = page.locator('.fixed.inset-0 .max-w-2xl').first();
        await expect(modalContainer).toBeVisible();
        const modalBox = await modalContainer.boundingBox();
        expect(modalBox).not.toBeNull();
        if (modalBox) {
          expect(modalBox.x + modalBox.width).toBeLessThanOrEqual(321);
        }

        // Verify sticky header is visible and close button is clickable
        const closeXBtn = modalContainer.locator('button').filter({ has: page.locator('svg') }).first();
        await expect(closeXBtn).toBeVisible();

        // Verify sticky footer action buttons are within 320px
        const footerBtns = modalContainer.locator('.sticky.bottom-0 button');
        const footerCount = await footerBtns.count();
        for (let i = 0; i < footerCount; i++) {
          const btn = footerBtns.nth(i);
          if (await btn.isVisible()) {
            const box = await btn.boundingBox();
            if (box) {
              expect(box.x + box.width).toBeLessThanOrEqual(321);
            }
          }
        }

        // Close modal via close button
        const closeBtn = modalContainer.locator('button', { hasText: 'Đóng' }).first();
        if (await closeBtn.isVisible()) {
          await closeBtn.click();
        } else {
          await closeXBtn.click();
        }
        await page.waitForTimeout(300);
      }

      // 2. Test Reject Reason Modal at 320px
      const rejectBtn = page.locator('.block.md\\:hidden button, table button').filter({ hasText: /^Từ chối$/ }).first()
        .or(page.locator('button:has-text("Từ chối"):not(:has-text("Đã từ chối"))').first());
      if (await rejectBtn.isVisible()) {
        await rejectBtn.click();
        await page.waitForTimeout(350);

        // Assert zero horizontal overflow with reject modal open
        await assertZeroHorizontalOverflow(page, 'Admin Reject Modal at 320px');

        const rejectModalContainer = page.locator('.fixed.inset-0 .max-w-lg').first();
        await expect(rejectModalContainer).toBeVisible();
        const rejectBox = await rejectModalContainer.boundingBox();
        expect(rejectBox).not.toBeNull();
        if (rejectBox) {
          expect(rejectBox.x + rejectBox.width).toBeLessThanOrEqual(321);
        }

        // Textarea fits inside 320px
        const textarea = rejectModalContainer.locator('textarea').first();
        await expect(textarea).toBeVisible();
        const areaBox = await textarea.boundingBox();
        if (areaBox) {
          expect(areaBox.x + areaBox.width).toBeLessThanOrEqual(321);
        }

        // Close reject modal
        const cancelBtn = rejectModalContainer.locator('button', { hasText: 'Hủy bỏ' })
          .or(rejectModalContainer.locator('button', { hasText: 'Hủy' })).first();
        await cancelBtn.click();
        await page.waitForTimeout(300);
      }
    });
  });

  // =========================================================================
  // 2. BREAKPOINT BOUNDARIES: 767px (MOBILE) vs 768px (DESKTOP)
  // =========================================================================
  test.describe('2. Breakpoint Boundaries: 767px vs 768px Transitions', () => {

    test('TC-ADV-03: Viewport 767px boundary strictly renders mobile card layout & mobile navigation', async ({ page }) => {
      setupDialogHandler(page, 'accept');
      // 767px is the upper bound of mobile (< 768px)
      await setResponsiveViewport(page, { name: 'Mobile Upper Bound (767px)', width: 767, height: 800, isMobile: true });
      await loginWithQuickSwitch(page, 'ADMIN');
      await page.waitForTimeout(350);

      // 1. Mobile topbar must be visible, desktop sidebar hidden
      const mobileTopbar = page.locator('header.md\\:hidden, div.md\\:hidden').filter({ has: page.locator('button[aria-label*="menu" i], button:has(svg)') }).first();
      await expect(mobileTopbar, 'Mobile navigation header should be visible at 767px').toBeVisible();

      const desktopSidebar = page.locator('aside.hidden.md\\:flex');
      await expect(desktopSidebar, 'Desktop sidebar should be hidden at 767px').not.toBeVisible();

      // 2. Desktop table header must NOT be visible at 767px
      const desktopThead = page.locator('table thead');
      if (await desktopThead.count() > 0) {
        await expect(desktopThead.first(), 'Desktop table thead should NOT be visible at 767px').not.toBeVisible();
      }

      // 3. Mobile cards container must be visible at 767px
      const mobileCardsContainer = page.locator('.block.md\\:hidden').first();
      await expect(mobileCardsContainer, 'Mobile card layout container must be visible at 767px').toBeVisible();

      // 4. Assert zero horizontal overflow
      await assertZeroHorizontalOverflow(page, 'Admin Moderation at 767px boundary');
    });

    test('TC-ADV-04: Viewport 768px boundary strictly renders desktop table layout & desktop sidebar', async ({ page }) => {
      setupDialogHandler(page, 'accept');
      // 768px is the lower bound of desktop/tablet (>= 768px)
      await setResponsiveViewport(page, { name: 'Desktop Lower Bound (768px)', width: 768, height: 800, isMobile: false });
      await loginWithQuickSwitch(page, 'ADMIN');
      await page.waitForTimeout(350);

      // 1. Desktop sidebar must be visible at 768px
      const desktopSidebar = page.locator('aside.hidden.md\\:flex');
      await expect(desktopSidebar, 'Desktop sidebar must be visible at 768px').toBeVisible();

      // 2. Desktop table header must be visible at 768px
      const desktopThead = page.locator('table thead').first();
      await expect(desktopThead, 'Desktop table header must be visible at 768px').toBeVisible();

      // 3. Mobile card container should NOT be visible at 768px
      const mobileCards = page.locator('.block.md\\:hidden').first();
      if (await mobileCards.count() > 0) {
        await expect(mobileCards, 'Mobile cards container should be hidden at 768px').not.toBeVisible();
      }

      // 4. Assert zero horizontal overflow
      await assertZeroHorizontalOverflow(page, 'Admin Moderation at 768px boundary');
    });
  });

  // =========================================================================
  // 3. SHORT SCREEN HEIGHT STRESS: 375x500px AND LANDSCAPE 667x375px
  // =========================================================================
  test.describe('3. Short Screen Height & Modal Stickiness Stress', () => {

    test('TC-ADV-05: Short height (375x500px) maintains sticky header/footer & vertical scrollability', async ({ page, request }) => {
      setupDialogHandler(page, 'accept');
      await ensurePendingListingExists(request);

      await setResponsiveViewport(page, { name: 'Short Height Portrait (375x500)', width: 375, height: 500, isMobile: true });
      await loginWithQuickSwitch(page, 'ADMIN');
      await page.waitForTimeout(350);

      const pendingTab = page.locator('button', { hasText: 'Chờ phê duyệt' }).first();
      if (await pendingTab.isVisible()) {
        await pendingTab.click();
        await page.waitForTimeout(300);
      }

      // Open Appraisal Preview Modal
      const appraisalBtn = page.getByRole('button', { name: 'Thẩm định', exact: true }).first();
      if (await appraisalBtn.isVisible()) {
        await appraisalBtn.click();
        await page.waitForTimeout(350);

        const modalContainer = page.locator('.fixed.inset-0 .max-w-2xl').first();
        await expect(modalContainer).toBeVisible();

        // 1. Verify modal container height is constrained (<= 90vh = 450px)
        const modalBox = await modalContainer.boundingBox();
        expect(modalBox).not.toBeNull();
        if (modalBox) {
          expect(modalBox.height).toBeLessThanOrEqual(500 * 0.95);
        }

        // 2. Verify sticky header is visible and pinned
        const header = modalContainer.locator('.sticky.top-0').first();
        await expect(header).toBeVisible();
        const headerBox = await header.boundingBox();
        expect(headerBox).not.toBeNull();

        // 3. Verify sticky footer is visible and pinned
        const footer = modalContainer.locator('.sticky.bottom-0').first();
        await expect(footer).toBeVisible();
        const footerBox = await footer.boundingBox();
        expect(footerBox).not.toBeNull();

        // 4. Verify modal body has overflow-y-auto and is vertically scrollable
        const modalBody = modalContainer.locator('.overflow-y-auto').first();
        await expect(modalBody).toBeVisible();

        const scrollMetrics = await modalBody.evaluate((el) => ({
          scrollHeight: el.scrollHeight,
          clientHeight: el.clientHeight,
          scrollTop: el.scrollTop,
        }));

        expect(scrollMetrics.scrollHeight).toBeGreaterThan(scrollMetrics.clientHeight);

        // Scroll down
        await modalBody.evaluate((el) => {
          el.scrollTop = 400;
        });
        await page.waitForTimeout(150);

        const scrolledMetrics = await modalBody.evaluate((el) => el.scrollTop);
        expect(scrolledMetrics).toBeGreaterThan(0);

        // Verify sticky header and footer are STILL visible after body scroll
        await expect(header).toBeVisible();
        await expect(footer).toBeVisible();

        // 5. Close modal
        const closeBtn = modalContainer.locator('button', { hasText: 'Đóng' })
          .or(modalContainer.locator('button').filter({ has: page.locator('svg') }))
          .first();
        await closeBtn.click();
        await page.waitForTimeout(300);
      }

      // Open Reject Reason Modal
      const rejectBtn = page.locator('.block.md\\:hidden button, table button').filter({ hasText: /^Từ chối$/ }).first()
        .or(page.locator('button:has-text("Từ chối"):not(:has-text("Đã từ chối"))').first());
      if (await rejectBtn.isVisible()) {
        await rejectBtn.click();
        await page.waitForTimeout(350);

        const rejectModal = page.locator('.fixed.inset-0 .max-w-lg').first();
        await expect(rejectModal).toBeVisible();

        // Verify reject modal header and footer buttons are visible
        const rejectHeader = rejectModal.locator('.border-b').first();
        const rejectFooter = rejectModal.locator('.border-t').first();
        await expect(rejectHeader).toBeVisible();
        await expect(rejectFooter).toBeVisible();

        const cancelBtn = rejectModal.locator('button', { hasText: 'Hủy bỏ' })
          .or(rejectModal.locator('button', { hasText: 'Hủy' })).first();
        await expect(cancelBtn).toBeVisible();
        await cancelBtn.click();
        await page.waitForTimeout(300);
      }
    });

    test('TC-ADV-06: Landscape ultra-short height (667x375px) modal sticky constraints & body scrolling', async ({ page, request }) => {
      setupDialogHandler(page, 'accept');
      await ensurePendingListingExists(request);

      // Landscape orientation on phone: height is only 375px!
      await setResponsiveViewport(page, { name: 'Landscape Ultra-Short (667x375)', width: 667, height: 375, isMobile: true });
      await loginWithQuickSwitch(page, 'ADMIN');
      await page.waitForTimeout(350);

      const pendingTab = page.locator('button', { hasText: 'Chờ phê duyệt' }).first();
      if (await pendingTab.isVisible()) {
        await pendingTab.click();
        await page.waitForTimeout(300);
      }

      // Open Appraisal Preview Modal
      const appraisalBtn = page.getByRole('button', { name: 'Thẩm định', exact: true }).first();
      if (await appraisalBtn.isVisible()) {
        await appraisalBtn.click();
        await page.waitForTimeout(350);

        const modalContainer = page.locator('.fixed.inset-0 .max-w-2xl').first();
        await expect(modalContainer).toBeVisible();

        // 1. Container height constrained to <= 375 * 0.95 = 356px
        const modalBox = await modalContainer.boundingBox();
        expect(modalBox).not.toBeNull();
        if (modalBox) {
          expect(modalBox.height).toBeLessThanOrEqual(375 * 0.95);
        }

        // 2. Sticky header and footer visible
        const header = modalContainer.locator('.sticky.top-0').first();
        const footer = modalContainer.locator('.sticky.bottom-0').first();
        await expect(header).toBeVisible();
        await expect(footer).toBeVisible();

        // 3. Body vertical scrolling on ultra-short screen
        const modalBody = modalContainer.locator('.overflow-y-auto').first();
        await expect(modalBody).toBeVisible();

        const scrollMetrics = await modalBody.evaluate((el) => ({
          scrollHeight: el.scrollHeight,
          clientHeight: el.clientHeight,
        }));
        expect(scrollMetrics.scrollHeight).toBeGreaterThan(scrollMetrics.clientHeight);

        // Scroll to middle and to bottom
        await modalBody.evaluate((el) => { el.scrollTop = 500; });
        await page.waitForTimeout(100);
        const scrolledTop = await modalBody.evaluate((el) => el.scrollTop);
        expect(scrolledTop).toBeGreaterThan(0);

        // Assert zero horizontal overflow during landscape modal inspection
        await assertZeroHorizontalOverflow(page, 'Admin Appraisal Modal in Landscape (667x375)');

        // Close modal
        const closeBtn = modalContainer.locator('button', { hasText: 'Đóng' }).first();
        if (await closeBtn.isVisible()) {
          await closeBtn.click();
        } else {
          await modalContainer.locator('button').filter({ has: page.locator('svg') }).first().click();
        }
        await page.waitForTimeout(300);
      }

      // Open Reject Modal in Landscape
      const rejectBtn = page.locator('.block.md\\:hidden button, table button').filter({ hasText: /^Từ chối$/ }).first()
        .or(page.locator('button:has-text("Từ chối"):not(:has-text("Đã từ chối"))').first());
      if (await rejectBtn.isVisible()) {
        await rejectBtn.click();
        await page.waitForTimeout(350);

        const rejectModal = page.locator('.fixed.inset-0 .max-w-lg').first();
        await expect(rejectModal).toBeVisible();

        await assertZeroHorizontalOverflow(page, 'Admin Reject Modal in Landscape (667x375)');

        const cancelBtn = rejectModal.locator('button', { hasText: 'Hủy bỏ' })
          .or(rejectModal.locator('button', { hasText: 'Hủy' })).first();
        await cancelBtn.click();
        await page.waitForTimeout(300);
      }
    });
  });

  // =========================================================================
  // 4. SELLER STUDIO (AiListingStudio) MOBILE STACKING STRESS
  // =========================================================================
  test.describe('4. Seller Studio (AiListingStudio) Mobile Stacking Stress', () => {

    test('TC-ADV-07: Seller Studio collapses to single-column stacking on 320px and 375px', async ({ page }) => {
      setupDialogHandler(page, 'accept');

      for (const vp of [
        { name: 'Ultra-Small (320px)', width: 320, height: 568, isMobile: true },
        { name: 'Standard Mobile (375px)', width: 375, height: 667, isMobile: true },
      ]) {
        // Force clear authentication state and reload to login screen
        await page.goto(BASE_URLS.WEB_ADMIN, { waitUntil: 'domcontentloaded' });
        await page.evaluate(() => {
          localStorage.removeItem('geo_portal_token');
          localStorage.removeItem('geo_portal_user');
        });
        await page.goto(BASE_URLS.WEB_ADMIN, { waitUntil: 'load' });
        await page.waitForTimeout(300);

        await setResponsiveViewport(page, vp);
        await loginWithQuickSwitch(page, 'SELLER');
        await page.waitForTimeout(400);

        // Navigate to AI Studio on mobile via hamburger drawer or desktop sidebar
        const directAiBtn = page.locator('button', { hasText: 'Tạo Tin Đăng Mới (AI)' })
          .or(page.locator('button', { hasText: 'Đăng Tin Mới' }))
          .or(page.locator('button', { hasText: 'AI Studio' }))
          .first();

        if (await directAiBtn.isVisible()) {
          await directAiBtn.click();
        } else {
          // Open mobile drawer
          const hamburger = page.locator('button[aria-label="Mở menu quản trị"], button:has(svg.lucide-menu)').first();
          await expect(hamburger, 'Mobile hamburger menu must be visible on mobile viewport').toBeVisible();
          await hamburger.click();
          await page.waitForTimeout(300);

          const drawerAiBtn = page.locator('aside button', { hasText: 'Đăng Tin Mới' })
            .or(page.locator('aside button', { hasText: 'Tạo Tin Đăng Mới' }))
            .or(page.locator('aside button', { hasText: 'AI Studio' }))
            .first();
          await expect(drawerAiBtn, 'AI Studio link inside mobile drawer must be visible').toBeVisible();
          await drawerAiBtn.click();
        }
        await page.waitForTimeout(500);

        // 1. Verify single column stacking: Section 1 (Raw Text) and Section 2 (Image Upload)
        const rawTextLabel = page.locator('label', { hasText: '1. Nội dung bài đăng' }).first();
        const imageUploadLabel = page.locator('label', { hasText: '2. Hình ảnh BĐS' }).first();

        await expect(rawTextLabel).toBeVisible();
        await expect(imageUploadLabel).toBeVisible();

        const rawTextContainer = rawTextLabel.locator('..').locator('..');
        const imageUploadContainer = imageUploadLabel.locator('..').locator('..');

        const rawBox = await rawTextContainer.boundingBox();
        const imgBox = await imageUploadContainer.boundingBox();

        expect(rawBox).not.toBeNull();
        expect(imgBox).not.toBeNull();

        if (rawBox && imgBox) {
          // In single-column layout, image upload MUST be positioned below raw text (y coordinate higher)
          expect(
            imgBox.y,
            `Image upload dropzone (y=${imgBox.y}) must be stacked vertically below raw text (y=${rawBox.y} + height=${rawBox.height}) on ${vp.name}`
          ).toBeGreaterThanOrEqual(rawBox.y + rawBox.height - 15);
        }

        // 2. Fill sample text and verify form controls adapt
        const sampleBtn = page.locator('button', { hasText: 'Chèn đoạn tin mẫu' }).first();
        if (await sampleBtn.isVisible()) {
          await sampleBtn.click();
          await page.waitForTimeout(200);
        }

        // 3. Assert zero horizontal overflow in Seller Studio
        await assertZeroHorizontalOverflow(page, `Seller Studio Form at ${vp.name}`);
      }
    });

    test('TC-ADV-08: Seller Mode RBAC queues maintain zero overflow across 320px and 375px', async ({ page }) => {
      setupDialogHandler(page, 'accept');

      for (const vp of [
        { name: 'Ultra-Small (320px)', width: 320, height: 568, isMobile: true },
        { name: 'Standard Mobile (375px)', width: 375, height: 667, isMobile: true },
      ]) {
        // Force clear authentication state and reload to login screen
        await page.goto(BASE_URLS.WEB_ADMIN, { waitUntil: 'domcontentloaded' });
        await page.evaluate(() => {
          localStorage.removeItem('geo_portal_token');
          localStorage.removeItem('geo_portal_user');
        });
        await page.goto(BASE_URLS.WEB_ADMIN, { waitUntil: 'load' });
        await page.waitForTimeout(300);

        await setResponsiveViewport(page, vp);
        await loginWithQuickSwitch(page, 'SELLER');
        await page.waitForTimeout(400);

        // Check Seller Tabs
        const sellerTabs = [
          'Chờ duyệt',
          'Đã duyệt',
          'Đã ẩn / Tạm gỡ',
          'Bị từ chối',
          'Tất cả tin của tôi',
        ];

        for (const tabName of sellerTabs) {
          const tabBtn = page.locator('button', { hasText: tabName }).first();
          if (await tabBtn.isVisible()) {
            await tabBtn.click();
            await page.waitForTimeout(250);
            await assertZeroHorizontalOverflow(page, `Seller Queue [${tabName}] at ${vp.name}`);
          }
        }
      }
    });
  });
});
