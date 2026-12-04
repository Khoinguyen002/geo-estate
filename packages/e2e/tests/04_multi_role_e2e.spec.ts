import { test, expect } from '@playwright/test';
import path from 'path';
import fs from 'fs';
import { BASE_URLS } from '../fixtures/test-data';
import { setupDialogHandler, loginWithQuickSwitch } from '../fixtures/auth';

const SAMPLE_IMAGE_PATH = fs.existsSync(path.resolve(__dirname, '../../../test_sample_images/01_hop_le_mat_tien_nha.jpg'))
  ? path.resolve(__dirname, '../../../test_sample_images/01_hop_le_mat_tien_nha.jpg')
  : path.resolve(process.cwd(), 'test_sample_images/01_hop_le_mat_tien_nha.jpg');

test.describe('04: Multi-Role End-to-End Integration (Seller -> Admin -> Buyer)', () => {

  test('TC-E2E-01: Full cross-app workflow: Seller creates listing on 3001 -> Admin approves on 3001 -> Buyer finds and inspects on 3000', async ({ browser }) => {
    test.setTimeout(120_000); // Generous timeout for multi-context cross-app flow

    const uniqueTimestamp = Date.now();
    const uniqueTitle = `[E2E-INTEGRATION-${uniqueTimestamp}] Căn hộ Landmark 81 View Sông 2PN Sang Trọng`;
    const priceBillionText = '8.50 Tỷ VNĐ';
    const rawPrice = '8500000000';
    const areaVal = '95';
    const addressVal = '720A Điện Biên Phủ, Phường 22, Bình Thạnh, TP.HCM';

    // ==========================================
    // PHASE 1: SELLER CREATES LISTING (PORT 3001)
    // ==========================================
    const sellerContext = await browser.newContext();
    const sellerPage = await sellerContext.newPage();
    setupDialogHandler(sellerPage, 'accept');

    await loginWithQuickSwitch(sellerPage, 'SELLER');

    // Go to AI Studio
    await sellerPage.locator('aside button', { hasText: 'Đăng Tin Mới (AI Studio)' }).click();
    await expect(sellerPage.getByRole('heading', { name: 'Đăng Tin Bất Động Sản Với AI Studio' })).toBeVisible();

    // Fill form details
    await sellerPage.locator('input[placeholder*="VD: Căn hộ cao cấp"]').fill(uniqueTitle);
    await sellerPage.locator('input[placeholder*="4200000000"]').fill(rawPrice);
    await sellerPage.locator('input[placeholder="VD: 75"]').fill(areaVal);
    await sellerPage.locator('input[placeholder*="159 Xa Lộ Hà Nội"]').fill(addressVal);
    await sellerPage.locator('textarea[placeholder*="Nội dung mô tả chi tiết"]').fill('Căn hộ cao cấp view trực diện sông Sài Gòn, đầy đủ tiện ích 5 sao tại Vinhomes Central Park.');

    // Upload sample image
    expect(fs.existsSync(SAMPLE_IMAGE_PATH)).toBeTruthy();
    await sellerPage.locator('input#top-file-upload-admin').setInputFiles(SAMPLE_IMAGE_PATH);

    // Wait for image to be inspected and attached
    await expect(sellerPage.locator('text=Ảnh Bìa').first()).toBeVisible({ timeout: 30_000 });

    // Submit form (Dialog alert is accepted automatically)
    await sellerPage.getByRole('button', { name: 'Đăng Tin BĐS Ngay' }).click();

    // Verify redirected to Seller listings table with PENDING status
    await expect(sellerPage.getByRole('heading', { name: 'Bảng Quản Lý Tin Đăng Của Bạn' })).toBeVisible({ timeout: 15_000 });
    const sellerRow = sellerPage.locator('table tbody tr', { hasText: uniqueTitle });
    await expect(sellerRow).toBeVisible({ timeout: 15_000 });
    await expect(sellerRow.locator('span', { hasText: 'Chờ thẩm định' })).toBeVisible();

    await sellerContext.close();

    // ==========================================
    // PHASE 2: BUYER CHECKS PRE-APPROVAL (PORT 3000)
    // ==========================================
    const buyerContext = await browser.newContext();
    const buyerPage = await buyerContext.newPage();

    // Buyer visits web-client home
    await buyerPage.goto(BASE_URLS.WEB_CLIENT, { waitUntil: 'networkidle' });
    await expect(buyerPage).toHaveTitle(/Geo-Estate/i);

    // Verify newly created pending listing is NOT visible publicly
    const publicCardBefore = buyerPage.locator('a', { hasText: uniqueTitle });
    await expect(publicCardBefore).toHaveCount(0);

    // ==========================================
    // PHASE 3: ADMIN APPROVES LISTING (PORT 3001)
    // ==========================================
    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    setupDialogHandler(adminPage, 'accept');

    await loginWithQuickSwitch(adminPage, 'ADMIN');

    // Make sure Admin is on Pending tab
    await adminPage.locator('button', { hasText: 'Chờ phê duyệt (Pending)' }).click();
    await adminPage.locator('button', { hasText: 'Làm mới' }).click();

    const pendingRow = adminPage.locator('table tbody tr', { hasText: uniqueTitle });
    await expect(pendingRow).toBeVisible({ timeout: 15_000 });

    // Admin clicks "Duyệt" (confirm and alert accepted via handler)
    const approveBtn = pendingRow.locator('button', { hasText: 'Duyệt' });
    await approveBtn.click();

    // Verify row removed from PENDING tab
    await expect(adminPage.locator('table tbody tr', { hasText: uniqueTitle })).toHaveCount(0);

    // Switch to PUBLISHED tab and verify presence
    await adminPage.locator('button', { hasText: 'Đã xuất bản (Published)' }).click();
    const publishedRow = adminPage.locator('table tbody tr', { hasText: uniqueTitle });
    await expect(publishedRow).toBeVisible({ timeout: 15_000 });

    await adminContext.close();

    // ==========================================
    // PHASE 4: BUYER FINDS & INSPECTS PUBLISHED LISTING (PORT 3000)
    // ==========================================
    // Buyer reloads home page with networkidle
    await buyerPage.goto(BASE_URLS.WEB_CLIENT, { waitUntil: 'networkidle' });

    // Buyer searches for the unique keyword
    const searchInput = buyerPage.locator('input[placeholder*="Mô tả BĐS"], input[placeholder*="Tìm"]');
    await expect(searchInput).toBeVisible({ timeout: 15_000 });
    await searchInput.fill(uniqueTitle);
    await buyerPage.getByRole('button', { name: 'Tìm kiếm AI' }).click();

    // Verify listing link appears in search results
    const detailLink = buyerPage.locator('a', { hasText: uniqueTitle }).first();
    await expect(detailLink).toBeVisible({ timeout: 20_000 });

    // Click on listing link to open detail page
    await detailLink.click();

    // Assert detail page loads with HTTP 200 without blocking banner
    await expect(buyerPage).toHaveURL(/\/listings\/.+/, { timeout: 15_000 });
    await expect(buyerPage.locator('h1')).toHaveText(uniqueTitle);
    await expect(buyerPage.getByText(priceBillionText).first()).toBeVisible();
    await expect(buyerPage.getByText(addressVal).first()).toBeVisible();
    await expect(buyerPage.getByRole('heading', { name: 'Tin Đăng Chưa Sẵn Sàng Hoặc Đang Chờ Duyệt' })).toHaveCount(0);

    // Verify POI section rendered
    await expect(buyerPage.getByText(/Tiện ích lân cận/i).first()).toBeVisible();

    await buyerContext.close();
  });

});
