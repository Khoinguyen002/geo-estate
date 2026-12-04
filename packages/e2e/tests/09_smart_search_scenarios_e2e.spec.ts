import { test, expect, Page } from '@playwright/test';
import { BASE_URLS } from '../fixtures/test-data';

/**
 * Helper function: Types query into the Web Client Search Bar, triggers search,
 * and intercepts the backend /api/search response for end-to-end assertions.
 */
async function performNaturalSearch(page: Page, queryText: string) {
  const searchInput = page.locator('input[placeholder*="Mô tả BĐS"]');
  await expect(searchInput).toBeVisible({ timeout: 15_000 });
  await searchInput.fill(queryText);

  const searchResponsePromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/search/hybrid') && res.status() === 200,
    { timeout: 60_000 }
  );

  const submitBtn = page.locator('button[type="submit"]');
  await submitBtn.click();

  const response = await searchResponsePromise;
  const data = await response.json();
  return data;
}

test.describe('09: Smart Search Scenarios & AI Consultant E2E', () => {

  test.beforeEach(async ({ page }) => {
    // Automatically unlock SessionGate for automated E2E testing
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem('TTTN_SESSION_AUTH', 'TTTN_2026');
      } catch {}
    });
    await page.goto(BASE_URLS.WEB_CLIENT, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toContainText('Tìm tổ ấm lý tưởng', { timeout: 20_000 });
  });

  test('TC-SEARCH-01: Generic POI (School) with 15% price tolerance window & Apple Pill badge', async ({ page }) => {
    test.setTimeout(90_000);

    const data = await performNaturalSearch(page, 'tìm căn hộ 5 tỷ gần trường học');

    // 1. Verify Backend JSON extracted filters
    expect(data.extracted_filters.property_type).toBe('APARTMENT');
    expect(data.extracted_filters.target_price).toBe(5_000_000_000);
    // Tolerance window must be 15% (4.25 tỷ - 5.75 tỷ)
    expect(data.extracted_filters.min_price).toBe(4_250_000_000);
    expect(data.extracted_filters.max_price).toBe(5_750_000_000);
    expect(data.extracted_filters.poi_categories).toContain('SCHOOL');

    // 2. Verify UI AI Filter Banner
    const filterBanner = page.locator('text=Bộ lọc AI:');
    await expect(filterBanner).toBeVisible();
    await expect(filterBanner).toContainText('Căn hộ');

    // 3. Verify Listing card renders School POI Apple Pill badge with distance in meters or km
    if (data.results.length > 0) {
      const schoolBadge = page.locator('span:has-text("🎓")').first();
      await expect(schoolBadge).toBeVisible();
      const badgeText = await schoolBadge.innerText();
      expect(badgeText).toMatch(/\(\d+(?:\.\d+)?(?:m|km)\)/);
    }
  });

  test('TC-SEARCH-02: Multi-POI (School and Hospital) multi-category query', async ({ page }) => {
    test.setTimeout(90_000);

    const data = await performNaturalSearch(page, 'tìm chung cư gần trường học và bệnh viện');

    expect(data.extracted_filters.property_type).toBe('APARTMENT');
    expect(data.extracted_filters.poi_categories).toEqual(expect.arrayContaining(['SCHOOL', 'HOSPITAL']));

    // Verify at least one result contains nearest POI data for the requested categories
    if (data.results.length > 0) {
      const firstResult = data.results[0];
      expect(firstResult.nearest_pois).toBeDefined();
      expect(firstResult.nearest_pois.length).toBeGreaterThan(0);

      // Verify UI renders Apple Pill badges for POIs
      const poiBadges = page.locator('.flex.flex-wrap.items-center.gap-1\\.5 span');
      await expect(poiBadges.first()).toBeVisible();
    }
  });

  test('TC-SEARCH-03: Specific Named Landmark (Bệnh viện Chợ Rẫy)', async ({ page }) => {
    test.setTimeout(90_000);

    const data = await performNaturalSearch(page, 'nhà dưới 8 tỷ gần bệnh viện Chợ Rẫy');

    expect(data.extracted_filters.property_type).toBe('HOUSE');
    expect(data.extracted_filters.max_price).toBeLessThanOrEqual(8_000_000_000);
    expect(data.extracted_filters.poi_name?.toLowerCase()).toContain('chợ rẫy');

    // Verify UI reflects House filter
    const activeTab = page.locator('button.bg-white.font-extrabold', { hasText: 'Nhà phố' });
    await expect(activeTab).toBeVisible();
  });

  test('TC-SEARCH-04: Project Name / Brand keyword search (Masteri Thảo Điền Quận 2)', async ({ page }) => {
    test.setTimeout(90_000);

    const data = await performNaturalSearch(page, 'Căn hộ Masteri Thảo Điền Quận 2');

    expect(data.extracted_filters.property_type).toBe('APARTMENT');
    expect(data.extracted_filters.district).toBe('Quận 2');
    expect(data.results.length).toBeGreaterThanOrEqual(1);

    // Verify cards display matching titles
    const firstTitle = page.locator('a[href^="/listings/"]').first();
    await expect(firstTitle).toBeVisible();
  });

  test('TC-SEARCH-05: Negative Exclusion guard (nhà phố không lấy chung cư)', async ({ page }) => {
    test.setTimeout(90_000);

    const data = await performNaturalSearch(page, 'nhà phố dưới 6 tỷ không lấy chung cư');

    expect(data.extracted_filters.property_type).toBe('HOUSE');
    expect(data.extracted_filters.excluded_property_type).toBe('APARTMENT');
    expect(data.extracted_filters.max_price).toBeLessThanOrEqual(6_000_000_000);

    // Verify 100% of returned items are HOUSE, zero APARTMENT
    for (const item of data.results) {
      expect(item.property_type).toBe('HOUSE');
    }
  });

  test('TC-SEARCH-06: Disjunctive OR Condition across districts with target price tolerance', async ({ page }) => {
    test.setTimeout(90_000);

    const data = await performNaturalSearch(page, 'căn hộ 2PN ở Bình Thạnh hoặc 3PN ở Gò Vấp tầm 4 tỷ');

    expect(data.extracted_filters.intent_type).toBe('DISJUNCTIVE_OR');
    expect(data.extracted_filters.target_price).toBe(4_000_000_000);
    // 15% tolerance of 4 billion = 3.4 tỷ - 4.6 tỷ
    expect(data.extracted_filters.min_price).toBe(3_400_000_000);
    expect(data.extracted_filters.max_price).toBe(4_600_000_000);
  });

  test('TC-SEARCH-07: Vietnamese Slang Currency & Budget (4 tỏi rưỡi 2 phòng ngủ)', async ({ page }) => {
    test.setTimeout(90_000);

    const data = await performNaturalSearch(page, 'căn hộ 4 tỏi rưỡi 2 phòng ngủ');

    expect(data.extracted_filters.property_type).toBe('APARTMENT');
    expect(data.extracted_filters.bedrooms).toBe(2);
    expect(data.extracted_filters.target_price).toBe(4_500_000_000);
    // 15% tolerance of 4.5 billion = 3.825 tỷ - 5.175 tỷ
    expect(data.extracted_filters.min_price).toBe(3_825_000_000);
    expect(data.extracted_filters.max_price).toBe(5_175_000_000);
  });

  test('TC-SEARCH-08: Feng Shui Orientation (Hướng Đông Nam)', async ({ page }) => {
    test.setTimeout(90_000);

    const data = await performNaturalSearch(page, 'căn hộ hướng Đông Nam dưới 5 tỷ');

    expect(data.extracted_filters.property_type).toBe('APARTMENT');
    expect(data.extracted_filters.direction).toBe('DONG_NAM');
    expect(data.extracted_filters.max_price).toBeLessThanOrEqual(5_000_000_000);
  });

  test('TC-SEARCH-09: Legal Status (Sổ hồng)', async ({ page }) => {
    test.setTimeout(90_000);

    const data = await performNaturalSearch(page, 'nhà phố có sổ hồng dưới 7 tỷ');

    expect(data.extracted_filters.property_type).toBe('HOUSE');
    expect(data.extracted_filters.legal_status).toBe('SO_HONG');
    expect(data.extracted_filters.max_price).toBeLessThanOrEqual(7_000_000_000);
  });

  test('TC-SEARCH-10: Out-of-Domain / Troll input (Xe máy Honda Vision)', async ({ page }) => {
    test.setTimeout(90_000);

    const data = await performNaturalSearch(page, 'giá xe máy Honda Vision 2024');

    expect(data.extracted_filters.intent_type).toBe('OUT_OF_DOMAIN');
    expect(data.results.length).toBe(0);

    // Verify UI shows zero results empty state without crashing or showing database jargon
    await expect(page.getByText(/Không tìm thấy bất động sản nào phù hợp/i)).toBeVisible();
    const pageText = await page.locator('body').innerText();
    expect(pageText).not.toMatch(/ST_DWithin|PostGIS|pgvector|SQL error/i);
  });

  test('TC-SEARCH-11: AI Consultant Chat Drawer - Live conversational RAG consultation', async ({ page }) => {
    test.setTimeout(90_000);

    // Open Floating AI Consultant Drawer
    const aiTriggerBtn = page.getByRole('button', { name: /Tư vấn|Hỏi AI/i }).first();
    await expect(aiTriggerBtn).toBeVisible({ timeout: 15_000 });
    await aiTriggerBtn.click();

    // Verify drawer opened
    const drawerHeading = page.locator('text=AI Real Estate Consultant');
    try {
      await expect(drawerHeading).toBeVisible({ timeout: 5000 });
    } catch {
      await aiTriggerBtn.click();
      await expect(drawerHeading).toBeVisible({ timeout: 15_000 });
    }

    // Input advice query into AI Consultant
    const chatInput = page.locator('input[placeholder*="Nhập câu hỏi tư vấn, ngân sách"]');
    await expect(chatInput).toBeVisible();
    await chatInput.fill('Tôi có ngân sách 5 tỷ, muốn tìm căn hộ gần trường học ở TP.HCM');
    await page.getByRole('button', { name: 'Gửi' }).click();

    // Verify user bubble appears
    await expect(page.getByText('Tôi có ngân sách 5 tỷ, muốn tìm căn hộ gần trường học ở TP.HCM')).toBeVisible();

    // Wait for AI response bubble with RAG evidence to appear
    const drawer = page.locator('#ai-consultant-drawer');
    await expect(drawer.locator('h3, strong, p').filter({ hasText: /Gần trường|trường học|Vạn Đô|Lucky Palace|ngân sách/i }).first()).toBeVisible({ timeout: 60_000 });

    // Close drawer
    await page.getByRole('button', { name: 'Đóng trợ lý AI' }).click();
  });
});
