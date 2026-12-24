
const { defineConfig, devices } = require('@playwright/test');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3001';

module.exports = defineConfig({

    // Thư mục chứa các file kiểm thử
    testDir: './tests',

    // Không chạy song song để tránh xung đột dữ liệu
    fullyParallel: false,

    // Không cho phép test.only khi chạy CI
    forbidOnly: !!process.env.CI,

    // Số lần chạy lại nếu test thất bại
    retries: process.env.CI ? 2 : 0,

    // Số worker
    workers: process.env.CI ? 1 : undefined,

    // Thời gian tối đa cho mỗi test
    timeout: 45 * 1000,

    // Thời gian chờ mặc định cho expect
    expect: {
        timeout: 10000
    },

    // Hiển thị kết quả kiểm thử
    reporter: [
        ['list'],
        [
            'html',
            {
                outputFolder: 'playwright-report',
                open: 'never'
            }
        ]
    ],

    // Cấu hình trình duyệt
    use: {
        baseURL: BASE_URL,

        // Chromium
        ...devices['Desktop Chrome'],

        // Hiển thị trình duyệt khi HEADED=1
        headless: process.env.HEADED !== '1',

        // Kích thước cửa sổ
        viewport: {
            width: 1440,
            height: 900
        },

        // Thời gian chờ thao tác
        actionTimeout: 10000,

        // Thời gian chờ điều hướng
        navigationTimeout: 20000,

        // Ghi lại trace khi test chạy lại
        trace: 'on-first-retry',

        // Chụp ảnh khi test thất bại
        screenshot: 'only-on-failure',

        // Quay video khi test thất bại
        video: 'retain-on-failure',

        // Giữ phiên đăng nhập trong cùng browser context
        ignoreHTTPSErrors: true
    },

    // Các trình duyệt kiểm thử
    projects: [
        {
            name: 'chromium',

            use: {
                ...devices['Desktop Chrome']
            }
        }
    ],

    // Tự động khởi động website
    webServer: {
        command: 'npm start',

        url: BASE_URL,

        reuseExistingServer: !process.env.CI,

        timeout: 120000,

        stdout: 'pipe',

        stderr: 'pipe'
    }

});
