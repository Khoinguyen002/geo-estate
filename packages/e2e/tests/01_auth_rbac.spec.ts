import { test, expect } from '@playwright/test';
import { BASE_URLS, USERS } from '../fixtures/test-data';
import { setupDialogHandler, logout } from '../fixtures/auth';

test.describe('01: Authentication & Role-Based Access Control (RBAC)', () => {

  test.beforeEach(async ({ page }) => {
    setupDialogHandler(page, 'accept');
  });

  // 1. Admin 1-Click Login
  test('TC-AUTH-01: Admin 1-click quick login authenticates and renders admin dashboard', async ({ page }) => {
    await page.goto(BASE_URLS.WEB_ADMIN, { waitUntil: 'domcontentloaded' });
    
    // Verify login screen header
    await expect(page.getByRole('heading', { name: 'Cổng Quản Trị & Đối Tác' })).toBeVisible();

    // Click 1-Click ADMIN button
    const adminQuickBtn = page.locator('button', { hasText: USERS.ADMIN.quickButtonLabel });
    await expect(adminQuickBtn).toBeVisible();
    await adminQuickBtn.click();

    // Verify token stored in localStorage
    await page.waitForFunction(() => !!localStorage.getItem('geo_portal_token'));
    const token = await page.evaluate(() => localStorage.getItem('geo_portal_token'));
    expect(token).toBeTruthy();

    // Verify Admin Role Badge & Name
    await expect(page.locator('aside').getByText('ADMIN (Quản trị)')).toBeVisible();
    await expect(page.locator('aside').getByText(USERS.ADMIN.name).first()).toBeVisible();

    // Verify Admin Review Queue heading
    await expect(page.getByRole('heading', { name: 'Quản Lý & Kiểm Duyệt Tin Đăng Sàn BĐS' })).toBeVisible();

    // Clean up logout
    await page.locator('button[title="Đăng xuất"]').click();
    await expect(page.getByRole('heading', { name: 'Cổng Quản Trị & Đối Tác' })).toBeVisible();
  });

  // 2. Seller 1-Click Login
  test('TC-AUTH-02: Seller 1-click quick login authenticates and displays seller workspace', async ({ page }) => {
    await page.goto(BASE_URLS.WEB_ADMIN, { waitUntil: 'domcontentloaded' });

    // Click 1-Click SELLER button
    const sellerQuickBtn = page.locator('button', { hasText: USERS.SELLER.quickButtonLabel });
    await expect(sellerQuickBtn).toBeVisible();
    await sellerQuickBtn.click();

    // Verify token stored
    await page.waitForFunction(() => !!localStorage.getItem('geo_portal_token'));

    // Verify Seller Role Badge & Identity
    await expect(page.locator('aside').getByText('SELLER (Môi giới)')).toBeVisible();
    await expect(page.locator('aside').getByText(USERS.SELLER.name).first()).toBeVisible();

    // Verify Seller Notice Banner
    await expect(page.getByText('Không gian Môi Giới:')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Bảng Quản Lý Tin Đăng Của Bạn' })).toBeVisible();

    // Clean up logout
    await page.locator('button[title="Đăng xuất"]').click();
    await expect(page.getByRole('heading', { name: 'Cổng Quản Trị & Đối Tác' })).toBeVisible();
  });

  // 3. Manual Login with Valid Credentials
  test('TC-AUTH-03: Manual login with valid email and password succeeds', async ({ page }) => {
    await page.goto(BASE_URLS.WEB_ADMIN, { waitUntil: 'domcontentloaded' });

    // Fill form
    await page.locator('input[type="email"]').fill(USERS.ADMIN.email);
    await page.locator('input[type="password"]').fill(USERS.ADMIN.password);
    await page.getByRole('button', { name: 'Đăng nhập hệ thống' }).click();

    // Verify successful login
    await page.waitForFunction(() => !!localStorage.getItem('geo_portal_token'));
    await expect(page.locator('aside').getByText('ADMIN (Quản trị)')).toBeVisible();

    await logout(page);
  });

  // 4. Manual Login with Invalid Credentials
  test('TC-AUTH-04: Manual login with invalid password triggers shake animation and error', async ({ page }) => {
    await page.goto(BASE_URLS.WEB_ADMIN, { waitUntil: 'domcontentloaded' });

    await page.locator('input[type="email"]').fill(USERS.ADMIN.email);
    await page.locator('input[type="password"]').fill('WrongPassword123');
    await page.getByRole('button', { name: 'Đăng nhập hệ thống' }).click();

    // Verify error notification
    const errorBox = page.locator('.animate-shake');
    await expect(errorBox).toBeVisible();
    await expect(errorBox).toContainText(/không thành công|Invalid email or password/i);

    // Verify no token saved
    const token = await page.evaluate(() => localStorage.getItem('geo_portal_token'));
    expect(token).toBeNull();
  });

  // 5. Unauthenticated access to admin portal shows LoginScreen
  test('TC-AUTH-05: Unauthenticated access to portal displays login screen strictly', async ({ browser }) => {
    const freshContext = await browser.newContext();
    const freshPage = await freshContext.newPage();

    await freshPage.goto(BASE_URLS.WEB_ADMIN, { waitUntil: 'domcontentloaded' });

    // Assert LoginScreen is rendered and main workspace is completely absent
    await expect(freshPage.getByRole('heading', { name: 'Cổng Quản Trị & Đối Tác' })).toBeVisible();
    await expect(freshPage.locator('aside')).toHaveCount(0);
    await expect(freshPage.locator('table')).toHaveCount(0);

    await freshContext.close();
  });

  // 6. Block Self-Registration with ADMIN Role (API & Security Constraint)
  test('TC-AUTH-06: Self-registration with role ADMIN is strictly blocked with HTTP 403', async ({ request }) => {
    const maliciousEmail = `attacker_${Date.now()}@test.com`;
    const response = await request.post(`${BASE_URLS.CORE_API}/api/auth/register`, {
      data: {
        email: maliciousEmail,
        password: 'password123',
        fullName: 'Fake Super Admin',
        role: 'ADMIN',
      },
    });

    expect(response.status()).toBe(403);
    const body = await response.json();
    expect(body.error).toContain('Bạn không thể tự đăng ký tài khoản với quyền Quản trị viên (ADMIN)');
  });

  // 7. Non-admin / Unauthenticated Access to Pending Listings Blocked
  test('TC-AUTH-07: Unauthenticated access to pending listings is blocked on API and Client Detail Page', async ({ request, page }) => {
    // 7A: API check without token -> 403
    const apiRes = await request.get(`${BASE_URLS.CORE_API}/api/listings?status=PENDING`);
    expect(apiRes.status()).toBe(403);
    const apiBody = await apiRes.json();
    expect(apiBody.error).toContain('Bạn không có quyền xem danh sách tin đăng ở trạng thái này');

    // 7B: Create a dummy pending listing via Seller token to verify client page shielding
    const loginRes = await request.post(`${BASE_URLS.CORE_API}/api/auth/login`, {
      data: { email: USERS.SELLER.email, password: USERS.SELLER.password },
    });
    const { token: sellerToken } = await loginRes.json();

    const createRes = await request.post(`${BASE_URLS.CORE_API}/api/listings`, {
      headers: { Authorization: `Bearer ${sellerToken}` },
      data: {
        title: `[RBAC-TEST-PENDING-${Date.now()}] Căn hộ thử nghiệm quyền hạn`,
        description: 'Mô tả bài test bảo mật RBAC',
        price: 3000000000,
        area: 60,
        address: '123 Nguyễn Thị Minh Khai, Quận 1',
        latitude: 10.7769,
        longitude: 106.7009,
        propertyType: 'APARTMENT',
        status: 'PENDING',
      },
    });
    expect(createRes.status()).toBe(201);
    const { id: pendingListingId } = await createRes.json();

    // 7C: Public user visits /listings/[id] on web-client (port 3000)
    await page.goto(`${BASE_URLS.WEB_CLIENT}/listings/${pendingListingId}`, { waitUntil: 'domcontentloaded' });

    // Assert client shielding screen
    await expect(page.getByRole('heading', { name: 'Tin Đăng Chưa Sẵn Sàng Hoặc Đang Chờ Duyệt' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Quay lại trang chủ' })).toBeVisible();
    await expect(page.locator('h1')).toHaveCount(0); // Listing title not exposed
  });

});
