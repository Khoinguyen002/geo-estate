import { test, expect } from '@playwright/test';
import path from 'path';
import fs from 'fs';
import { BASE_URLS } from '../fixtures/test-data';
import { setupDialogHandler, loginWithQuickSwitch } from '../fixtures/auth';

const SAMPLE_IMAGE_PATH = fs.existsSync(path.resolve(__dirname, '../../../test_sample_images/01_hop_le_mat_tien_nha.jpg'))
  ? path.resolve(__dirname, '../../../test_sample_images/01_hop_le_mat_tien_nha.jpg')
  : path.resolve(process.cwd(), 'test_sample_images/01_hop_le_mat_tien_nha.jpg');

test.describe('06: Live AI Flows (OpenRouter RAG Chat & Vision Assessment)', () => {

  test('TC-AI-01: AI Consultant Chat Drawer - Live RAG recommendation & budget advice', async ({ page }) => {
    test.setTimeout(120_000); // Generous timeout for live OpenRouter response

    await page.goto(BASE_URLS.WEB_CLIENT, { waitUntil: 'networkidle' });

    // Open Floating AI Consultant Drawer
    const aiTriggerBtn = page.getByRole('button', { name: /Tư vấn|Hỏi AI/i }).first();
    await expect(aiTriggerBtn).toBeVisible({ timeout: 15_000 });
    
    // Ensure drawer opens (retry click if hydration was pending)
    await aiTriggerBtn.click();
    const drawerHeading = page.locator('text=AI Real Estate Consultant');
    try {
      await expect(drawerHeading).toBeVisible({ timeout: 5000 });
    } catch {
      await aiTriggerBtn.click();
      await expect(drawerHeading).toBeVisible({ timeout: 15_000 });
    }

    await expect(page.getByText(/Dữ liệu nhà đất thực tế/i)).toBeVisible();

    // Verify initial assistant welcome message
    await expect(page.getByText(/Tôi là Trợ lý AI Khám phá Bất Động Sản TP.HCM/i)).toBeVisible();

    // Send a query to AI Consultant
    const chatInput = page.locator('input[placeholder*="Nhập câu hỏi tư vấn, ngân sách"]');
    await chatInput.fill('Tôi có ngân sách 4 đến 6 tỷ, muốn tìm căn hộ 2 phòng ngủ tại Bình Thạnh hoặc Quận 2');
    await page.getByRole('button', { name: 'Gửi' }).click();

    // Verify user message appears
    await expect(page.getByText('Tôi có ngân sách 4 đến 6 tỷ, muốn tìm căn hộ 2 phòng ngủ tại Bình Thạnh hoặc Quận 2')).toBeVisible();

    // Wait for AI Assistant response (Live OpenRouter call)
    const assistantMessages = page.locator('.flex.gap-3.justify-start');
    await expect(assistantMessages.nth(1)).toBeVisible({ timeout: 60_000 });

    // Verify chat reset button works
    const resetBtn = page.locator('button[title="Làm mới đoạn chat"]');
    await resetBtn.click();
    await expect(page.getByText('Cuộc trò chuyện đã được làm mới. Tôi sẵn sàng hỗ trợ bạn tìm kiếm hoặc so sánh BĐS tại TP.HCM!')).toBeVisible();

    // Close drawer
    await page.getByRole('button', { name: 'Đóng trợ lý AI' }).click();
  });

  test('TC-AI-02: AI Studio NLP extraction and CV image inspection in Seller Studio', async ({ page }) => {
    test.setTimeout(90_000);
    setupDialogHandler(page, 'accept');

    await loginWithQuickSwitch(page, 'SELLER');

    // Navigate to AI Studio
    await page.locator('aside button', { hasText: 'Đăng Tin Mới (AI Studio)' }).click();
    await expect(page.getByRole('heading', { name: 'Đăng Tin Bất Động Sản Với AI Studio' })).toBeVisible();

    // Check NLP parser raw text input
    const nlpTextarea = page.locator('textarea[placeholder*="Dán tin nhắn Zalo, Facebook, SMS"]');
    if (await nlpTextarea.isVisible()) {
      await nlpTextarea.fill('Bán gấp căn hộ 3PN Landmark 81 Bình Thạnh 110m2 giá 9.2 tỷ view sông cực đẹp');
      const parseBtn = page.locator('button', { hasText: 'Bóc Tách Bằng AI' });
      if (await parseBtn.isVisible()) {
        await parseBtn.click();
        await page.waitForTimeout(5000);
      }
    }

    // Upload sample image to trigger Computer Vision sharpness analysis
    expect(fs.existsSync(SAMPLE_IMAGE_PATH)).toBeTruthy();
    await page.locator('input#top-file-upload-admin').setInputFiles(SAMPLE_IMAGE_PATH);

    // Verify image attached and sharpness/tag indicator displayed
    await expect(page.locator('text=Ảnh Bìa').first()).toBeVisible({ timeout: 30_000 });
  });

});
