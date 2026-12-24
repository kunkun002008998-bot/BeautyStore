
const { test, expect } = require('@playwright/test');

const {
    loginAsCustomer,
    waitForProducts,
    openCart,
    openCustomerAccount
} = require('./helpers');

test.describe('CUSTOMER ACTIONS - Thao tác khách hàng', () => {

    test.beforeEach(async ({ page }) => {
        await loginAsCustomer(page);
        await waitForProducts(page);
    });

    test('TC_CA_01 - Thêm sản phẩm vào giỏ hàng', async ({ page }) => {
        const firstProduct = page.locator(
            '#productGrid .product-card'
        ).first();

        await expect(firstProduct).toBeVisible();

        const addButton = firstProduct.locator('[data-add]');

        await expect(addButton).toBeVisible();

        await addButton.click();

        await expect.poll(async () => {
            return Number(
                await page.locator('#cartCount').innerText()
            );
        }).toBeGreaterThan(0);
    });

    test('TC_CA_02 - Kiểm tra sản phẩm trong giỏ hàng', async ({ page }) => {
        const firstProduct = page.locator(
            '#productGrid .product-card'
        ).first();

        await firstProduct.locator('[data-add]').click();

        await openCart(page);

        await expect(page.locator('#cartItems')).toBeVisible();

        await expect(page.locator('#cartItems .cart-line').first())
            .toBeVisible();
    });

    test('TC_CA_03 - Mở trang tài khoản khách hàng', async ({ page }) => {
        await openCustomerAccount(page);

        await expect(page.locator('#hubUserTitle')).toBeVisible();

        await expect(page.locator('#btnMyOrders')).toBeVisible();

        await expect(page.locator('#btnHubLogout')).toBeVisible();
    });

    test('TC_CA_04 - Xem lịch sử đơn hàng', async ({ page }) => {
        await openCustomerAccount(page);

        await page.locator('#btnMyOrders').click();

        await expect(page.locator('#hubContent')).toBeVisible();

        // Chờ nội dung lịch sử đơn hàng được tải.
        await expect.poll(async () => {
            return (await page.locator('#hubContent').innerText()).length;
        }, {
            timeout: 15000
        }).toBeGreaterThan(0);
    });

    test('TC_CA_05 - Mở giao diện thanh toán', async ({ page }) => {
        const firstProduct = page.locator(
            '#productGrid .product-card'
        ).first();

        await firstProduct.locator('[data-add]').click();

        await openCart(page);

        await page.locator('#checkoutBtn').click();

        await expect(page.locator('#checkoutForm')).toBeVisible();
    });

    test('TC_CA_06 - Nhập thông tin giao hàng', async ({ page }) => {
        const firstProduct = page.locator(
            '#productGrid .product-card'
        ).first();

        await firstProduct.locator('[data-add]').click();

        await openCart(page);

        await page.locator('#checkoutBtn').click();

        await expect(page.locator('#checkoutForm')).toBeVisible();

        await page.locator('#shippingName').fill('Nguyen Van A');

        await page.locator('#shippingPhone').fill('0987654321');

        await page.locator('#shippingAddress').fill(
            '123 Nguyen Trai, Ha Noi'
        );

        await expect(page.locator('#shippingName'))
            .toHaveValue('Nguyen Van A');

        await expect(page.locator('#shippingPhone'))
            .toHaveValue('0987654321');

        await expect(page.locator('#shippingAddress'))
            .toHaveValue('123 Nguyen Trai, Ha Noi');
    });

    test('TC_CA_07 - Chọn phương thức thanh toán COD', async ({ page }) => {
        const firstProduct = page.locator(
            '#productGrid .product-card'
        ).first();

        await firstProduct.locator('[data-add]').click();

        await openCart(page);

        await page.locator('#checkoutBtn').click();

        await expect(page.locator('#checkoutForm')).toBeVisible();

        const codOption = page.locator(
            '[data-payment-card="cod"]'
        );

        await expect(codOption).toBeVisible();

        await codOption.click();

        // Không nhấn nút xác nhận đặt hàng.
    });

    test('TC_CA_08 - Chọn phương thức thanh toán MoMo', async ({ page }) => {
        const firstProduct = page.locator(
            '#productGrid .product-card'
        ).first();

        await firstProduct.locator('[data-add]').click();

        await openCart(page);

        await page.locator('#checkoutBtn').click();

        await expect(page.locator('#checkoutForm')).toBeVisible();

        const momoOption = page.locator(
            '[data-payment-card="momo"]'
        );

        await expect(momoOption).toBeVisible();

        await momoOption.click();

        // Không nhấn nút xác nhận đặt hàng.
        // Không thực hiện chuyển tiền MoMo.
    });

});
