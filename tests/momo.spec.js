
const { test, expect } = require('@playwright/test');

test.describe('KIỂM THỬ GIAO DIỆN MOMO', () => {

    test('TC17 - Kiểm tra ảnh QR MoMo', async ({ page }) => {
        await page.goto('/');

        const response = await page.request.get(
            '/images/momo-receive-qr.jpg'
        );

        expect(response.ok()).toBeTruthy();
    });

    test('TC18 - Kiểm tra nút đóng modal MoMo', async ({ page }) => {
        await page.goto('/');

        const modal = page.locator('#momoQrModal');

        if (await modal.count()) {
            const closeButton = modal.locator('.modal-close');

            if (await closeButton.count()) {
                await expect(closeButton).toBeVisible();

                const position = await closeButton.evaluate(element => {
                    const rect = element.getBoundingClientRect();
                    const parent = element.closest('.modal-box')
                        .getBoundingClientRect();

                    return {
                        right: Math.abs(parent.right - rect.right),
                        top: Math.abs(parent.top - rect.top)
                    };
                });

                expect(position.right).toBeLessThan(10);
                expect(position.top).toBeLessThan(10);
            }
        }
    });

    test('TC19 - Kiểm tra QR nằm giữa khung', async ({ page }) => {
        await page.goto('/');

        const qr = page.locator('#momoPersonalQrImage');

        if (await qr.count()) {
            const position = await qr.evaluate(element => {
                const image = element.getBoundingClientRect();
                const frame = element.parentElement.getBoundingClientRect();

                return Math.abs(
                    (image.left + image.right) / 2 -
                    (frame.left + frame.right) / 2
                );
            });

            expect(position).toBeLessThan(5);
        }
    });

});
