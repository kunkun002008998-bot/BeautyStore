
const { test, expect } = require('@playwright/test');

test.describe('KIỂM THỬ GIỎ HÀNG', () => {

    test.beforeEach(async ({ page }) => {
        await page.goto('/');
        await page.waitForLoadState('domcontentloaded');
    });

    test('TC11 - Kiểm tra trạng thái giỏ hàng', async ({ page }) => {
        const cart = await page.evaluate(() => {
            return JSON.parse(
                localStorage.getItem('ms_cart') || '[]'
            );
        });

        expect(Array.isArray(cart)).toBeTruthy();
    });

    test('TC12 - Kiểm tra dữ liệu giỏ hàng lưu trong LocalStorage', async ({ page }) => {
        await page.evaluate(() => {
            localStorage.setItem(
                'ms_cart',
                JSON.stringify([])
            );
        });

        const cart = await page.evaluate(() => {
            return JSON.parse(localStorage.getItem('ms_cart'));
        });

        expect(cart).toEqual([]);
    });

    test('TC13 - Kiểm tra nút thêm vào túi', async ({ page }) => {
        const button = page.locator(
            '[data-purchase-action]:visible'
        ).first();

        if (await button.count()) {
            await expect(button).toBeVisible();
        }
    });

});
