import { test, expect } from '@playwright/test';
import path from 'path';
import fs from 'fs';
import { BASE_URLS } from '../fixtures/test-data';
import { setupDialogHandler, loginWithQuickSwitch } from '../fixtures/auth';

// Robust path to sample image
const SAMPLE_IMAGE_PATH = fs.existsSync(path.resolve(__dirname, '../../../test_sample_images/01_hop_le_mat_tien_nha.jpg'))
  ? path.resolve(__dirname, '../../../test_sample_images/01_hop_le_mat_tien_nha.jpg')
  : path.resolve(process.cwd(), 'test_sample_images/01_hop_le_mat_tien_nha.jpg');

test.describe('02: Seller Full Lifecycle & Multimodal AI Studio', () => {

  test.beforeEach(async ({ page }) => {
    setupDialogHandler(page, 'accept');
  });

  test('TC-SELLER-01: Client route /seller/create redirects gracefully to web-admin portal (port 3001)', async ({ page }) => {
    await page.goto(`${BASE_URLS.WEB_CLIENT}/seller/create`, { waitUntil: 'domcontentloaded' });

    // Verify information banner
    await expect(page.getByRole('heading', { name: 'Không Gian Đăng Tin Đã Chuyển Sang Cổng Quản Trị & Môi Giới' })).toBeVisible();

    // Click redirect link
    const redirectLink = page.getByRole('link', { name: 'Mở Cổng Quản Trị & Môi Giới' });
    await expect(redirectLink).toBeVisible();
    await redirectLink.click();

    // Wait for URL to land on port 3001
    await page.waitForURL((url) => url.port === '3001' || url.href.includes(':3001'), { timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Cổng Quản Trị & Đối Tác' })).toBeVisible();
  });

  test('TC-SELLER-02: Seller creates a listing via AI Studio with NLP extraction and image upload, resulting in PENDING status', async ({ page }) => {
    test.setTimeout(90_000); // Extended timeout for live AI flows

    // Step 1: Login as Seller
    await loginWithQuickSwitch(page, 'SELLER');

    // Step 2: Navigate to AI Studio Tab
    const aiStudioNavBtn = page.locator('aside button', { hasText: 'Đăng Tin Mới (AI Studio)' });
    await aiStudioNavBtn.click();

    await expect(page.getByRole('heading', { name: 'Đăng Tin Bất Động Sản Với AI Studio' })).toBeVisible();

    // Step 3: Use Template Text and Trigger AI NLP
    const insertTemplateBtn = page.getByRole('button', { name: '+ Chèn đoạn tin mẫu' });
    await expect(insertTemplateBtn).toBeVisible();
    await insertTemplateBtn.click();

    const rawTextarea = page.locator('textarea[placeholder*="Dán đoạn tin rao vặt vào đây"]');
    await expect(rawTextarea).toHaveValue(/Masteri Thảo Điền/);

    // Trigger AI NLP extraction
    const extractBtn = page.locator('button', { hasText: 'AI Phân Tích & Điền Tin' });
    await extractBtn.click();

    // Wait for AI to complete extraction and populate form fields
    const titleInput = page.locator('input[placeholder*="VD: Căn hộ cao cấp"]');
    await expect(titleInput).not.toHaveValue('', { timeout: 60_000 });
    await expect(page.locator('input[placeholder*="4200000000"]')).toHaveValue('4200000000');
    await expect(page.locator('input[placeholder="VD: 75"]')).toHaveValue('75');

    // Step 4: Upload Sample Real Estate Image & Wait for Computer Vision
    expect(fs.existsSync(SAMPLE_IMAGE_PATH)).toBeTruthy();
    const fileInput = page.locator('input#top-file-upload-admin');
    await fileInput.setInputFiles(SAMPLE_IMAGE_PATH);

    // Wait for inspection strip to render photo item
    const photoCard = page.locator('.grid img[alt*="01_hop_le_mat_tien_nha"]').or(page.locator('.grid .group img').first());
    await expect(photoCard).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('text=Ảnh Bìa').first()).toBeVisible({ timeout: 30_000 });

    // Step 5: Customize Unique Title to Prevent Collision
    const uniqueTitle = `[E2E-SELLER-${Date.now()}] Căn hộ cao cấp Masteri Thảo Điền 2PN 2WC View Sông`;
    await titleInput.fill(uniqueTitle);

    // Step 6: Submit Listing (Dialog will be accepted automatically by setupDialogHandler)
    const submitBtn = page.getByRole('button', { name: 'Đăng Tin BĐS Ngay' });
    await submitBtn.click();

    // Step 7: Verify Redirected to Listings Table and Status is PENDING
    await expect(page.getByRole('heading', { name: 'Bảng Quản Lý Tin Đăng Của Bạn' })).toBeVisible({ timeout: 15_000 });

    // Switch to Pending tab or All tab
    const pendingTab = page.locator('button', { hasText: 'Chờ duyệt' });
    await pendingTab.click();

    // Locate the row with the unique title
    const listingRow = page.locator('table tbody tr', { hasText: uniqueTitle });
    await expect(listingRow).toBeVisible({ timeout: 15_000 });

    // Assert status badge text
    const statusBadge = listingRow.locator('span', { hasText: 'Chờ thẩm định' });
    await expect(statusBadge).toBeVisible();
    await expect(statusBadge).toHaveClass(/bg-amber-100/);
  });

});
