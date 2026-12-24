
const { test, expect } = require('@playwright/test');

test.describe('KIỂM THỬ ĐĂNG NHẬP', () => {

    test('TC14 - Kiểm tra API đăng nhập khi thiếu dữ liệu', async ({ request }) => {
        const response = await request.post('/api/auth/login', {
            data: {}
        });

        expect(response.status()).toBeGreaterThanOrEqual(400);
    });

    test('TC15 - Kiểm tra API đăng xuất', async ({ request }) => {
        const response = await request.post('/api/auth/logout');

        expect(response.status()).toBeLessThan(500);
    });

    test('TC16 - Kiểm tra API thông tin tài khoản', async ({ request }) => {
        const response = await request.get('/api/auth/me');

        expect([200, 401, 403]).toContain(response.status());
    });

});
