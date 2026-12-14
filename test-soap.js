
"use strict";

require("dotenv").config();

const soap = require("soap");
const readline = require("readline");

// =====================================================
// 1. CẤU HÌNH KIỂM THỬ
// =====================================================

const PORT = Number(process.env.PORT || 3001);

const BASE_URL = String(
    process.env.BASE_URL ||
    process.env.APP_BASE_URL ||
    `http://localhost:${PORT}`
).replace(/\/$/, "");

const WSDL_URL = `${BASE_URL}/soap?wsdl`;
const SOAP_ENDPOINT = `${BASE_URL}/soap`;

// Token nội bộ dùng để xác thực SOAP.
// Đây KHÔNG phải JWT Token của người dùng.
const SOAP_INTERNAL_TOKEN =
    process.env.SOAP_INTERNAL_TOKEN || "";

// ID tài khoản khách hàng trong bảng dbo.Users.
// Đây phải là UUID thật.
const USER_ID = process.env.TEST_USER_ID || "";

// Thông tin giao hàng thử nghiệm
const SHIPPING_INFO = {
    shippingName: "Khách hàng kiểm thử SOAP",
    shippingPhone: "0900000000",
    shippingAddress: "Hà Nội, Việt Nam"
};

// Phương thức thanh toán
const PAYMENT_METHOD = "cod";

// Sản phẩm thử nghiệm
const TEST_ITEMS = [
    {
        productId: 1200,
        quantity: 1
    }
];

// =====================================================
// 2. HÀM HỖ TRỢ
// =====================================================

function printTitle(title) {
    console.log("\n");
    console.log("=".repeat(65));
    console.log(title);
    console.log("=".repeat(65));
}

function parseResult(result) {
    if (!result || typeof result.resultJson !== "string") {
        throw new Error(
            "SOAP Server không trả về resultJson hợp lệ."
        );
    }

    try {
        return JSON.parse(result.resultJson);
    } catch (error) {
        throw new Error(
            `Không thể phân tích JSON: ${error.message}`
        );
    }
}

function printResult(result) {
    console.log(JSON.stringify(result, null, 2));
}

function createQuestion() {
    return readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });
}

function ask(question) {
    const rl = createQuestion();

    return new Promise((resolve) => {
        rl.question(question, (answer) => {
            rl.close();
            resolve(answer.trim());
        });
    });
}

function isValidUuid(value) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
        .test(value);
}

// Kiểm tra cấu hình dùng chung cho các operation cần xác thực.
function checkSoapAuthenticationConfig() {
    if (!SOAP_INTERNAL_TOKEN) {
        console.log("Thiếu SOAP_INTERNAL_TOKEN trong file .env.");
        return false;
    }

    if (!USER_ID) {
        console.log("Thiếu TEST_USER_ID trong file .env.");
        return false;
    }

    if (!isValidUuid(USER_ID)) {
        console.log("TEST_USER_ID không đúng định dạng UUID.");
        return false;
    }

    return true;
}

// =====================================================
// 3. GET CATALOG META
// =====================================================

async function testGetCatalogMeta(client) {
    printTitle("1. TEST GET CATALOG META");

    try {
        const [response] = await client.GetCatalogMetaAsync({});

        const data = parseResult(response);

        if (
            !data ||
            !Array.isArray(data.categories) ||
            !Array.isArray(data.brands)
        ) {
            throw new Error("Dữ liệu danh mục hoặc thương hiệu không hợp lệ.");
        }

        console.log("Lấy danh mục và thương hiệu thành công!");

        console.log("Số danh mục:", data.categories.length);
        console.log("Số thương hiệu:", data.brands.length);

        printResult(data);

        return true;
    } catch (error) {
        console.error("GetCatalogMeta thất bại:", error.message);
        return false;
    }
}

// =====================================================
// 4. GET PRODUCTS
// =====================================================

async function testGetProducts(client) {
    printTitle("2. TEST GET PRODUCTS");

    try {
        const [response] = await client.GetProductsAsync({
            page: "1",
            limit: "5",
            search: "",
            categoryId: "",
            brandId: ""
        });

        const data = parseResult(response);

        if (!data || !Array.isArray(data.items)) {
            throw new Error("Danh sách sản phẩm trả về không hợp lệ.");
        }

        console.log("Lấy danh sách sản phẩm thành công!");
        console.log("Số sản phẩm nhận được:", data.items.length);

        printResult(data);

        return true;
    } catch (error) {
        console.error("GetProducts thất bại:", error.message);
        return false;
    }
}

// =====================================================
// 5. GET PRODUCT BY ID
// =====================================================

async function testGetProductById(client) {
    printTitle("3. TEST GET PRODUCT BY ID");

    try {
        const productId = await ask(
            "Nhập ID sản phẩm muốn kiểm tra (mặc định 1200): "
        );

        const id = productId || "1200";

        const [response] = await client.GetProductByIdAsync({
            id: String(id)
        });

        const data = parseResult(response);

        if (!data) {
            console.log("Không tìm thấy sản phẩm có ID:", id);
            return false;
        }

        console.log("Lấy chi tiết sản phẩm thành công!");

        printResult(data);

        return true;
    } catch (error) {
        console.error("GetProductById thất bại:", error.message);
        return false;
    }
}

// =====================================================
// 6. CREATE ORDER
// =====================================================

async function testCreateOrder(client) {
    printTitle("4. TEST CREATE ORDER");

    if (!checkSoapAuthenticationConfig()) {
        console.log("Bỏ qua kiểm thử CreateOrder.");
        return null;
    }

    console.log("\nThông tin đơn hàng thử nghiệm:");
    console.log("User ID:", USER_ID);
    console.log("Sản phẩm:", TEST_ITEMS);
    console.log("Phương thức thanh toán:", PAYMENT_METHOD);
    console.log("Giao hàng:", SHIPPING_INFO);

    console.log("\nCẢNH BÁO:");
    console.log("- Chức năng này sẽ tạo đơn hàng thật trong database.");
    console.log("- Số lượng tồn kho sản phẩm sẽ bị giảm.");
    console.log("- Không xác nhận nếu bạn chỉ muốn kiểm tra kết nối.");

    const confirm = await ask(
        "\nBạn có muốn tạo đơn hàng thử nghiệm thật không? (y/n): "
    );

    if (confirm.toLowerCase() !== "y") {
        console.log("Đã bỏ qua CreateOrder.");
        return null;
    }

    try {
        const [response] = await client.CreateOrderAsync({
            token: SOAP_INTERNAL_TOKEN,
            userId: USER_ID,

            shippingName: SHIPPING_INFO.shippingName,
            shippingPhone: SHIPPING_INFO.shippingPhone,
            shippingAddress: SHIPPING_INFO.shippingAddress,

            paymentMethod: PAYMENT_METHOD,
            itemsJson: JSON.stringify(TEST_ITEMS)
        });

        const data = parseResult(response);

        console.log("\nKết quả CreateOrder:");
        printResult(data);

        if (!data || data.success !== true) {
            console.log("Tạo đơn hàng không thành công.");
            return false;
        }

        console.log("Tạo đơn hàng thành công!");
        console.log("Order ID:", data.orderId);
        console.log("Tổng tiền:", data.totalAmount);

        return true;
    } catch (error) {
        console.error("CreateOrder thất bại:", error.message);
        return false;
    }
}

// =====================================================
// 7. GET MY ORDERS
// =====================================================

async function testGetMyOrders(client) {
    printTitle("5. TEST GET MY ORDERS");

    if (!checkSoapAuthenticationConfig()) {
        console.log("Bỏ qua kiểm thử GetMyOrders.");
        return null;
    }

    try {
        const [response] = await client.GetMyOrdersAsync({
            token: SOAP_INTERNAL_TOKEN,
            userId: USER_ID
        });

        const data = parseResult(response);

        // SOAP Service có thể trả về object lỗi thay vì danh sách.
        if (!Array.isArray(data)) {
            console.log("Không lấy được lịch sử đơn hàng.");

            printResult(data);

            return false;
        }

        console.log("Lấy lịch sử đơn hàng thành công!");
        console.log("Số đơn hàng:", data.length);

        printResult(data);

        return true;
    } catch (error) {
        console.error("GetMyOrders thất bại:", error.message);
        return false;
    }
}

// =====================================================
// 8. CHƯƠNG TRÌNH CHÍNH
// =====================================================

async function main() {
    printTitle("MAKEUPSTORE BEAUTY - SOAP WEB SERVICE TEST");

    let client;

    try {
        // Kiểm tra cấu hình địa chỉ SOAP
        console.log("SOAP WSDL:", WSDL_URL);

        // Kết nối SOAP Server
        console.log("\nĐang kết nối SOAP Server...");

        client = await soap.createClientAsync(WSDL_URL);

        client.setEndpoint(SOAP_ENDPOINT);

        console.log("SOAP Client kết nối thành công!");

        console.log("\nCác operation:");

        console.log(
            Object.keys(client).filter((key) =>
                key.endsWith("Async")
            )
        );

        // Kiểm tra cấu hình token
        console.log("\nKiểm tra cấu hình xác thực:");

        console.log(
            "SOAP_INTERNAL_TOKEN:",
            SOAP_INTERNAL_TOKEN ? "Đã cấu hình" : "Chưa cấu hình"
        );

        console.log(
            "TEST_USER_ID:",
            USER_ID ? "Đã cấu hình" : "Chưa cấu hình"
        );

        // Chạy lần lượt 5 operation
        const results = {};

        results.GetCatalogMeta =
            await testGetCatalogMeta(client);

        results.GetProducts =
            await testGetProducts(client);

        results.GetProductById =
            await testGetProductById(client);

        results.CreateOrder =
            await testCreateOrder(client);

        results.GetMyOrders =
            await testGetMyOrders(client);

        // Tổng kết
        printTitle("KẾT QUẢ KIỂM THỬ SOAP");

        let successCount = 0;
        let failedCount = 0;
        let skippedCount = 0;

        for (const [name, result] of Object.entries(results)) {
            let status;

            if (result === true) {
                status = "THÀNH CÔNG";
                successCount++;
            } else if (result === null) {
                status = "ĐÃ BỎ QUA";
                skippedCount++;
            } else {
                status = "THẤT BẠI";
                failedCount++;
            }

            console.log(`${name}: ${status}`);
        }

        console.log("\nTỔNG KẾT:");
        console.log("Thành công:", successCount);
        console.log("Thất bại:", failedCount);
        console.log("Đã bỏ qua:", skippedCount);
        console.log("Tổng số operation:", Object.keys(results).length);

    } catch (error) {
        console.error("\nKhông thể kết nối SOAP Server!");
        console.error(error.message);
    }
}

// Chạy chương trình
main();
