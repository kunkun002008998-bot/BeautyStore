
const { test, expect } = require('@playwright/test');

test.describe('KIỂM THỬ QUẢN LÝ ĐƠN HÀNG', () => {

    
test('TC20 - Kiểm tra API danh sách đơn hàng', async ({ request }) => {
    const response = await request.get('/api/orders/mine');

    console.log('TC20 Status:', response.status());

    expect(
        [200, 401, 403],
        'API phải trả về 200 nếu đã đăng nhập hoặc 401/403 nếu chưa đăng nhập'
    ).toContain(response.status());
});


    test('TC21 - Không cho hủy đơn khi chưa đăng nhập', async ({ request }) => {
        const response = await request.patch(
            '/api/orders/00000000-0000-0000-0000-000000000000/cancel'
        );

        expect([401, 403]).toContain(response.status());
    });

    test('TC22 - Không cho hủy mã đơn không tồn tại', async ({ request }) => {
        const response = await request.patch(
            '/api/orders/00000000-0000-0000-0000-000000000000/cancel'
        );

        expect([401, 403, 404]).toContain(response.status());
    });

});
