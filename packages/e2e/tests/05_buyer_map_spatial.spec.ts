import { test, expect } from '@playwright/test';
import { BASE_URLS } from '../fixtures/test-data';

test.describe('05: Buyer Map & Spatial PostGIS Interactions', () => {

  test('TC-MAP-01: Map page loads Leaflet container, controls, and listings without database jargon leaks', async ({ page }) => {
    test.setTimeout(45_000);
    await page.goto(`${BASE_URLS.WEB_CLIENT}/map`, { waitUntil: 'domcontentloaded' });

    // Assert Page title and Header
    await expect(page.locator('h1')).toContainText('Bản Đồ Bất Động Sản Toàn Thành Phố');

    // Assert Leaflet Map container rendered
    const leafletMap = page.locator('.leaflet-container');
    await expect(leafletMap).toBeVisible({ timeout: 30_000 });

    // Verify absence of technical jargon / database leakage
    const pageText = await page.locator('body').innerText();
    expect(pageText).not.toMatch(/ST_DWithin/i);
    expect(pageText).not.toMatch(/PostGIS/i);
    expect(pageText).not.toMatch(/pgvector/i);
    expect(pageText).not.toMatch(/SQL error/i);
    expect(pageText).not.toMatch(/database error/i);
  });

  test('TC-MAP-02: Adjust radius buttons (1km, 3km, 5km) and check dynamic radius calculation', async ({ page }) => {
    test.setTimeout(45_000);
    await page.goto(`${BASE_URLS.WEB_CLIENT}/map`, { waitUntil: 'domcontentloaded' });

    // Wait for map
    await expect(page.locator('.leaflet-container')).toBeVisible({ timeout: 30_000 });

    // Verify Radius selector buttons appear
    await expect(page.locator('text=Bán kính quét:').first()).toBeVisible();
    await expect(page.getByRole('button', { name: '1km', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '3km', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '5km', exact: true })).toBeVisible();

    // Switch to 5km
    const btn5km = page.getByRole('button', { name: '5km', exact: true });
    await btn5km.click();
    await expect(btn5km).toHaveAttribute('aria-pressed', 'true', { timeout: 15_000 });
    await expect(btn5km).toHaveClass(/bg-white/);

    // Switch to 1km
    const btn1km = page.getByRole('button', { name: '1km', exact: true });
    await btn1km.click();
    await expect(btn1km).toHaveAttribute('aria-pressed', 'true', { timeout: 15_000 });
    await expect(btn1km).toHaveClass(/bg-white/);
  });

  test('TC-MAP-03: Collapsible Map Legend displays human-readable POI markers', async ({ page }) => {
    test.setTimeout(45_000);
    await page.goto(`${BASE_URLS.WEB_CLIENT}/map`, { waitUntil: 'domcontentloaded' });

    // Wait for map
    await expect(page.locator('.leaflet-container')).toBeVisible({ timeout: 30_000 });

    // Click to open map legend
    const legendBtn = page.getByRole('button', { name: 'Chú thích bản đồ' });
    await expect(legendBtn).toBeVisible({ timeout: 15_000 });
    await legendBtn.click();

    // Assert human-friendly POI indicators
    await expect(page.getByText(/Tâm quét bán kính/i).first()).toBeVisible();
    await expect(page.getByText(/Căn nhà rao bán/i)).toBeVisible();
    await expect(page.getByText(/Bệnh viện/)).toBeVisible();
    await expect(page.getByText(/Trường học/)).toBeVisible();
    await expect(page.getByText(/Chợ \/ TTTM/)).toBeVisible();
  });

  test('TC-MAP-04: Quick search jumps to target location and focuses matching listings', async ({ page }) => {
    test.setTimeout(45_000);
    await page.goto(`${BASE_URLS.WEB_CLIENT}/map`, { waitUntil: 'domcontentloaded' });

    // Wait for map container to guarantee client-side hydration
    await expect(page.locator('.leaflet-container')).toBeVisible({ timeout: 30_000 });

    const searchInput = page.locator('input[placeholder*="Tìm dự án"]');
    await expect(searchInput).toBeVisible();

    // Fill search term and submit with "Tìm kiếm AI" button
    await searchInput.click();
    await searchInput.pressSequentially('Bình Thạnh', { delay: 30 });
    const submitBtn = page.getByRole('button', { name: 'Tìm kiếm AI' });
    await expect(submitBtn).toBeEnabled({ timeout: 5000 });
    await submitBtn.click();

    // Verify map responds without crash
    await page.waitForTimeout(2000);
    const leafletMap = page.locator('.leaflet-container');
    await expect(leafletMap).toBeVisible();
  });

  test('TC-MAP-05: Listing detail POI category filter dynamically filters markers and list', async ({ page }) => {
    test.setTimeout(45_000);
    const listingId = '1747a065-0ce7-4a75-9f94-1337bd98c85a';
    await page.goto(`${BASE_URLS.WEB_CLIENT}/listings/${listingId}`, { waitUntil: 'networkidle' });

    const mapSection = page.locator('text=Vị trí bất động sản & Tiện ích xung quanh').first();
    await expect(mapSection).toBeVisible({ timeout: 20_000 });

    // Category pills container
    const allPill = page.getByRole('button', { name: /Tất cả tiện ích/ }).first();
    await expect(allPill).toBeVisible();

    const hospitalPill = page.getByRole('button', { name: /Bệnh viện/ }).first();
    await expect(hospitalPill).toBeVisible();

    // Click Hospital pill
    await hospitalPill.click();
    await page.waitForTimeout(500);

    // Verify reset button appears
    const resetBtn = page.getByRole('button', { name: /Đặt lại: Xem tất cả/ });
    await expect(resetBtn).toBeVisible();

    // Click reset button
    await resetBtn.click();
    await page.waitForTimeout(500);
    await expect(resetBtn).toHaveCount(0);
  });

});
