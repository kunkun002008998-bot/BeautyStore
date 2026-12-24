
const { test, expect } = require('@playwright/test');

const {
    openHome,
    waitForProducts
} = require('./helpers');

test.describe('STORE UI - Kiểm thử giao diện cửa hàng', () => {

    test.beforeEach(async ({ page }) => {
        await openHome(page);
    });

    test('TC_UI_01 - Hiển thị trang chủ', async ({ page }) => {
        await expect(page).toHaveTitle(/.+/);

        await expect(page.locator('#productGrid')).toBeVisible();

        await waitForProducts(page);
    });

    test('TC_UI_02 - Hiển thị danh sách sản phẩm', async ({ page }) => {
        await waitForProducts(page);

        const products = page.locator('#productGrid .product-card');

        await expect(products.first()).toBeVisible();

        expect(await products.count()).toBeGreaterThan(0);
    });

    test('TC_UI_03 - Mở chi tiết sản phẩm', async ({ page }) => {
        await waitForProducts(page);

        await page.locator('#productGrid .product-card').first().click();

        await expect(page.locator('#productModal')).toHaveClass(/show/);

        await expect(page.locator('#productDetail')).toBeVisible();

        await expect(page.locator('#productDetail h2')).toBeVisible();
    });

    test('TC_UI_04 - Đóng modal chi tiết sản phẩm bằng nút X', async ({ page }) => {
        await waitForProducts(page);

        await page.locator('#productGrid .product-card').first().click();

        await expect(page.locator('#productModal')).toHaveClass(/show/);

        await page.locator('#productModal [data-close]').click();

        await expect(page.locator('#productModal')).not.toHaveClass(/show/);
    });

    test('TC_UI_05 - Mở thanh tìm kiếm', async ({ page }) => {
        await page.locator('#searchToggle').click();

        await expect(page.locator('#searchBar')).not.toHaveClass(/hidden/);
    });

    test('TC_UI_06 - Tìm kiếm sản phẩm', async ({ page }) => {
        await page.locator('#searchToggle').click();

        await page.locator('#searchInput').fill('son');

        await page.locator('#searchGo').click();

        await page.waitForTimeout(1000);

        await expect(page.locator('#productGrid')).toBeVisible();
    });

    test('TC_UI_07 - Lọc sản phẩm theo danh mục', async ({ page }) => {
        const categoryFilter = page.locator('#categoryFilter');

        await expect(categoryFilter).toBeVisible();

        const options = await categoryFilter.locator('option').count();

        if (options > 1) {
            await categoryFilter.selectOption({
                index: 1
            });

            await page.waitForTimeout(1000);

            await expect(page.locator('#productGrid')).toBeVisible();
        }
    });

    test('TC_UI_08 - Sắp xếp sản phẩm theo giá', async ({ page }) => {
        const sortFilter = page.locator('#sortFilter');

        await expect(sortFilter).toBeVisible();

        await sortFilter.selectOption('price-asc');

        await page.waitForTimeout(1000);

        await expect(page.locator('#productGrid')).toBeVisible();
    });

    test('TC_UI_09 - Mở giỏ hàng', async ({ page }) => {
        await page.locator('#cartBtn').click();

        await expect(page.locator('#cartDrawer')).toHaveClass(/open/);
    });

    test('TC_UI_10 - Mở giao diện đăng nhập', async ({ page }) => {
        await page.locator('#accountBtn').click();

        await expect(page.locator('#authModal')).toHaveClass(/show/);

        await expect(page.locator('#loginInput')).toBeVisible();

        await expect(page.locator('#loginPassword')).toBeVisible();
    });

});
