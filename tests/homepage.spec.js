
const { test, expect } = require('@playwright/test');

test.describe('KIỂM THỬ TRANG CHỦ', () => {

    test.beforeEach(async ({ page }) => {
        await page.goto('/');
    });

    test('TC01 - Truy cập trang chủ thành công', async ({ page }) => {
        await expect(page).toHaveTitle(/.+/);
        await expect(page.locator('body')).toBeVisible();
    });

    test('TC02 - Trang chủ không bị lỗi JavaScript', async ({ page }) => {
        const errors = [];

        page.on('pageerror', error => {
            errors.push(error.message);
        });

        await page.reload();
        await page.waitForLoadState('domcontentloaded');

        expect(errors).toHaveLength(0);
    });

    test('TC03 - Hiển thị danh sách sản phẩm', async ({ page }) => {
        await expect(page.locator('#productGrid')).toBeVisible();

        await expect(
            page.locator('#productGrid .product-card').first()
        ).toBeVisible({ timeout: 15000 });
    });

    test('TC04 - Hiển thị bộ lọc sản phẩm', async ({ page }) => {
        await expect(page.locator('#categoryFilter')).toBeVisible();

        await expect(page.locator('#brandFilter')).toBeVisible();

        await expect(page.locator('#sortFilter')).toBeVisible();
    });

});
