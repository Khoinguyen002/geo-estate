import { test, expect } from '@playwright/test';
import { BASE_URLS, USERS } from '../fixtures/test-data';
import { setupDialogHandler, loginWithQuickSwitch } from '../fixtures/auth';

test.describe('03: Admin Moderation & Review Queue Lifecycle', () => {

  test.beforeEach(async ({ page }) => {
    setupDialogHandler(page, 'accept');
    await loginWithQuickSwitch(page, 'ADMIN');
  });

  test('TC-MOD-01: Admin can navigate review queue tabs (PENDING, PUBLISHED, REJECTED, ALL)', async ({ page }) => {
    const pendingTab = page.locator('button', { hasText: 'Chờ phê duyệt (Pending)' });
    const publishedTab = page.locator('button', { hasText: 'Đã xuất bản (Published)' });
    const rejectedTab = page.locator('button', { hasText: 'Đã từ chối (Rejected)' });
    const allTab = page.locator('button', { hasText: 'Tất cả tin sàn' });

    // Verify Pending Tab active by default
    await expect(pendingTab).toHaveClass(/bg-slate-900/);

    // Switch to Published
    await publishedTab.click();
    await expect(publishedTab).toHaveClass(/bg-slate-900/);
    await expect(page.locator('table thead')).toBeVisible();

    // Switch to Rejected
    await rejectedTab.click();
    await expect(rejectedTab).toHaveClass(/bg-slate-900/);

    // Switch to All
    await allTab.click();
    await expect(allTab).toHaveClass(/bg-slate-900/);
  });

  test('TC-MOD-02: Admin inspects pending listing via Appraisal Preview modal', async ({ page, request }) => {
    // Ensure at least one pending listing exists via API
    const loginRes = await request.post(`${BASE_URLS.CORE_API}/api/auth/login`, {
      data: { email: USERS.SELLER.email, password: USERS.SELLER.password },
    });
    const { token: sellerToken } = await loginRes.json();

    const listingTitle = `[INSPECT-TEST-${Date.now()}] Nhà Phố Thẩm Định Thử Nghiệm`;
    await request.post(`${BASE_URLS.CORE_API}/api/listings`, {
      headers: { Authorization: `Bearer ${sellerToken}` },
      data: {
        title: listingTitle,
        description: 'Mô tả thẩm định chi tiết đầy đủ',
        price: 5500000000,
        area: 80,
        bedrooms: 3,
        bathrooms: 2,
        address: '45 Lê Duẩn, Bến Nghé, Quận 1',
        latitude: 10.7769,
        longitude: 106.7009,
        propertyType: 'HOUSE',
        status: 'PENDING',
      },
    });

    // Reload pending tab
    await page.locator('button', { hasText: 'Chờ phê duyệt (Pending)' }).click();
    await page.locator('button', { hasText: 'Làm mới' }).click();

    const row = page.locator('table tbody tr', { hasText: listingTitle });
    await expect(row).toBeVisible({ timeout: 15_000 });

    // Click "Thẩm định"
    const appraisalBtn = row.locator('button', { hasText: 'Thẩm định' });
    await appraisalBtn.click();

    // Assert Appraisal Modal
    await expect(page.getByText('Hồ Sơ Thẩm Định Tin Đăng (Admin Appraisal)')).toBeVisible();
    await expect(page.locator('.fixed.inset-0').getByText(listingTitle)).toBeVisible();
    await expect(page.locator('.fixed.inset-0').getByText('5.50 Tỷ VNĐ')).toBeVisible();

    // Verify modal action buttons
    await expect(page.getByRole('button', { name: 'Từ chối tin này' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Phê duyệt ngay' })).toBeVisible();

    // Close modal
    await page.getByRole('button', { name: 'Đóng' }).click();
    await expect(page.getByText('Hồ Sơ Thẩm Định Tin Đăng (Admin Appraisal)')).toHaveCount(0);
  });

  test('TC-MOD-03: Admin rejects a pending listing with an audit reason', async ({ page, request }) => {
    // 1. Seed a pending listing
    const loginRes = await request.post(`${BASE_URLS.CORE_API}/api/auth/login`, {
      data: { email: USERS.SELLER.email, password: USERS.SELLER.password },
    });
    const { token: sellerToken } = await loginRes.json();

    const listingTitle = `[REJECT-TEST-${Date.now()}] Tin đăng sẽ bị từ chối kiểm duyệt`;
    await request.post(`${BASE_URLS.CORE_API}/api/listings`, {
      headers: { Authorization: `Bearer ${sellerToken}` },
      data: {
        title: listingTitle,
        description: 'Tin đăng vi phạm tiêu chuẩn cần từ chối',
        price: 2000000000,
        area: 50,
        address: '100 Hai Bà Trưng, Quận 1',
        latitude: 10.7769,
        longitude: 106.7009,
        propertyType: 'APARTMENT',
        status: 'PENDING',
      },
    });

    await page.locator('button', { hasText: 'Chờ phê duyệt (Pending)' }).click();
    await page.locator('button', { hasText: 'Làm mới' }).click();

    const row = page.locator('table tbody tr', { hasText: listingTitle });
    await expect(row).toBeVisible({ timeout: 15_000 });

    // Click "Từ chối" on row
    await row.locator('button', { hasText: 'Từ chối' }).click();

    // Assert Reject Modal opened
    await expect(page.getByText('Từ chối phê duyệt tin đăng')).toBeVisible();

    // Fill audit rejection reason
    const auditReason = `E2E-AUDIT: Ảnh bị mờ và thông tin pháp lý chưa rõ ràng [${Date.now()}]`;
    const reasonTextarea = page.locator('textarea[placeholder*="VD: Hình ảnh bị mờ"]');
    await reasonTextarea.fill(auditReason);

    // Submit rejection (dialog accepted via setupDialogHandler)
    await page.getByRole('button', { name: 'Xác nhận từ chối' }).click();

    // Verify row removed from PENDING tab
    await expect(page.locator('table tbody tr', { hasText: listingTitle })).toHaveCount(0);

    // Switch to REJECTED tab
    await page.locator('button', { hasText: 'Đã từ chối (Rejected)' }).click();
    const rejectedRow = page.locator('table tbody tr', { hasText: listingTitle });
    await expect(rejectedRow).toBeVisible({ timeout: 15_000 });

    // Assert rejection reason displayed
    await expect(rejectedRow.locator('text=Lý do từ chối:')).toBeVisible();
    await expect(rejectedRow.getByText(auditReason)).toBeVisible();
  });

  test('TC-MOD-04: Admin approves a pending listing into PUBLISHED status', async ({ page, request }) => {
    // 1. Seed a pending listing
    const loginRes = await request.post(`${BASE_URLS.CORE_API}/api/auth/login`, {
      data: { email: USERS.SELLER.email, password: USERS.SELLER.password },
    });
    const { token: sellerToken } = await loginRes.json();

    const listingTitle = `[APPROVE-TEST-${Date.now()}] Tin đăng chuẩn bị phê duyệt xuất bản`;
    await request.post(`${BASE_URLS.CORE_API}/api/listings`, {
      headers: { Authorization: `Bearer ${sellerToken}` },
      data: {
        title: listingTitle,
        description: 'Tin đăng đạt chuẩn để phê duyệt ngay',
        price: 6800000000,
        area: 90,
        address: '88 Đồng Khởi, Bến Nghé, Quận 1',
        latitude: 10.7769,
        longitude: 106.7009,
        propertyType: 'APARTMENT',
        status: 'PENDING',
      },
    });

    await page.locator('button', { hasText: 'Chờ phê duyệt (Pending)' }).click();
    await page.locator('button', { hasText: 'Làm mới' }).click();

    const row = page.locator('table tbody tr', { hasText: listingTitle });
    await expect(row).toBeVisible({ timeout: 15_000 });

    // Click "Duyệt" on row (setupDialogHandler will accept the confirm and the alert)
    const approveBtn = row.locator('button', { hasText: 'Duyệt' });
    await approveBtn.click();

    // Verify row removed from PENDING tab
    await expect(page.locator('table tbody tr', { hasText: listingTitle })).toHaveCount(0);

    // Switch to PUBLISHED tab
    await page.locator('button', { hasText: 'Đã xuất bản (Published)' }).click();
    const publishedRow = page.locator('table tbody tr', { hasText: listingTitle });
    await expect(publishedRow).toBeVisible({ timeout: 15_000 });

    // Assert status badge is green "Đã xuất bản"
    await expect(publishedRow.locator('span', { hasText: 'Đã xuất bản' })).toBeVisible();

    // Assert Admin can now "Gỡ tin" (Unpublish), not "Duyệt"
    await expect(publishedRow.locator('button', { hasText: 'Gỡ tin' })).toBeVisible();
  });

});
