
const { expect } = require('@playwright/test');

/**
 * Truy cập website.
 */
async function openHome(page) {
    await page.goto('/');
    await expect(page.locator('#productGrid')).toBeVisible();
}

/**
 * Đăng nhập bằng tài khoản khách hàng.
 *
 * Cần khai báo:
 * E2E_EMAIL
 * E2E_PASSWORD
 */
async function loginAsCustomer(page) {
    const email = process.env.E2E_EMAIL;
    const password = process.env.E2E_PASSWORD;

    if (!email || !password) {
        throw new Error(
            'Vui lòng khai báo E2E_EMAIL và E2E_PASSWORD trước khi chạy test.'
        );
    }

    await openHome(page);

    await page.locator('#accountBtn').click();

    const authModal = page.locator('#authModal');
    const accountModal = page.locator('#accountHubModal');

    // Nếu đã đăng nhập thì không cần đăng nhập lại.
    if (await accountModal.isVisible().catch(() => false)) {
        return;
    }

    await expect(authModal).toBeVisible();

    await page.locator('#loginInput').fill(email);
    await page.locator('#loginPassword').fill(password);

    await page.locator('#loginForm button[type="submit"]').click();

    // Chờ đăng nhập hoàn tất.
    await expect(authModal).not.toHaveClass(/show/, {
        timeout: 15000
    });
}

/**
 * Chờ danh sách sản phẩm tải xong.
 */
async function waitForProducts(page) {
    await expect(page.locator('#productGrid')).toBeVisible();

    await expect.poll(async () => {
        return page.locator('#productGrid .product-card').count();
    }, {
        timeout: 15000
    }).toBeGreaterThan(0);
}

/**
 * Mở giỏ hàng.
 */
async function openCart(page) {
    await page.locator('#cartBtn').click();

    await expect(page.locator('#cartDrawer')).toHaveClass(/open/);
}

/**
 * Mở tài khoản khách hàng.
 */
async function openCustomerAccount(page) {
    await page.locator('#accountBtn').click();

    await expect(page.locator('#accountHubModal')).toBeVisible();
}

module.exports = {
    openHome,
    loginAsCustomer,
    waitForProducts,
    openCart,
    openCustomerAccount
};
