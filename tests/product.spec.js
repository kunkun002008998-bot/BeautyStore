
const { test, expect } = require('@playwright/test');

test.describe('KIỂM THỬ SẢN PHẨM', () => {

    test.beforeEach(async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('#productGrid .product-card').first())
            .toBeVisible({ timeout: 15000 });
    });

    test('TC05 - Tìm kiếm sản phẩm', async ({ page }) => {
        const search = page.locator('#productSearch');

        await search.fill('serum');

        await search.press('Enter');

        await expect(
            page.locator('#productGrid')
        ).toBeVisible();
    });

    test('TC06 - Lọc sản phẩm theo danh mục', async ({ page }) => {
        const filter = page.locator('#categoryFilter');

        const options = await filter.locator('option').count();

        expect(options).toBeGreaterThan(1);

        await filter.selectOption({
            index: 1
        });
    });

    test('TC07 - Lọc sản phẩm theo thương hiệu', async ({ page }) => {
        const filter = page.locator('#brandFilter');

        const options = await filter.locator('option').count();

        expect(options).toBeGreaterThan(1);

        await filter.selectOption({
            index: 1
        });
    });

    test('TC08 - Sắp xếp sản phẩm theo giá tăng dần', async ({ page }) => {
        await page.locator('#sortFilter').selectOption('price-asc');

        await expect(page.locator('#productGrid')).toBeVisible();
    });

    test('TC09 - Sắp xếp sản phẩm theo giá giảm dần', async ({ page }) => {
        await page.locator('#sortFilter').selectOption('price-desc');

        await expect(page.locator('#productGrid')).toBeVisible();
    });

    test('TC10 - Nút xem thêm sản phẩm', async ({ page }) => {
        const button = page.locator('#loadMore');

        if (await button.isVisible()) {
            const before = await page.locator(
                '#productGrid .product-card'
            ).count();

            await button.click();

            await expect.poll(async () => {
                return page.locator(
                    '#productGrid .product-card'
                ).count();
            }).toBeGreaterThan(before);
        }
    });

});
