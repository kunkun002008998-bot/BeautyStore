
"use strict";

const express = require("express");

const { getPool, sql } = require("../db");
const auth = require("../middleware/auth");
const { callStoreSoap } = require("../services/soapClient");

const router = express.Router();

/* =====================================================
   1. CẤU HÌNH
===================================================== */

const VALID_STATUSES = [
    "pending",
    "confirmed",
    "shipping",
    "delivered",
    "cancelled"
];

/* =====================================================
   2. MIDDLEWARE KIỂM TRA ADMIN
===================================================== */

function requireAdmin(req, res, next) {
    if (
        !req.user ||
        String(req.user.role || "").toLowerCase() !== "admin"
    ) {
        return res.status(403).json({
            message: "Chỉ tài khoản Admin mới có quyền thực hiện thao tác này."
        });
    }

    next();
}

/* =====================================================
   3. HÀM HỖ TRỢ
===================================================== */

function isValidOrderId(value) {
    // SQL Server UNIQUEIDENTIFIER.
    const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    return uuidRegex.test(String(value || ""));
}

function normalizeText(value) {
    return String(value || "").trim();
}

/* =====================================================
   4. KHÁCH HÀNG - TẠO ĐƠN HÀNG

   POST /api/orders

   Thanh toán:
   - COD
   - MoMo

   Xử lý nghiệp vụ thông qua SOAP Web Service.
===================================================== */

router.post("/", auth(), async (req, res, next) => {
    try {
        const shippingName = normalizeText(
            req.body.shippingName
        );

        const shippingPhone = normalizeText(
            req.body.shippingPhone
        );

        const shippingAddress = normalizeText(
            req.body.shippingAddress
        );

        const paymentMethod =
            String(req.body.paymentMethod || "cod")
                .trim()
                .toLowerCase() === "momo"
                ? "momo"
                : "cod";

        const items = req.body.items;

        // Kiểm tra thông tin giao hàng.
        if (
            !shippingName ||
            !shippingPhone ||
            !shippingAddress
        ) {
            return res.status(400).json({
                message: "Vui lòng nhập đầy đủ thông tin giao hàng."
            });
        }

        // Kiểm tra giỏ hàng.
        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({
                message: "Giỏ hàng đang trống."
            });
        }

        // Kiểm tra dữ liệu từng sản phẩm trước khi gọi SOAP.
        for (const item of items) {
            const productId = Number(item.productId);
            const quantity = Number(item.quantity);

            if (
                !Number.isInteger(productId) ||
                productId <= 0 ||
                !Number.isInteger(quantity) ||
                quantity <= 0
            ) {
                return res.status(400).json({
                    message: "Dữ liệu sản phẩm trong giỏ không hợp lệ."
                });
            }
        }

        /*
         * Gọi SOAP CreateOrder.
         *
         * SOAP Service chịu trách nhiệm:
         * 1. Kiểm tra sản phẩm.
         * 2. Kiểm tra tồn kho.
         * 3. Tính tổng tiền từ giá trong database.
         * 4. Trừ tồn kho.
         * 5. Tạo đơn hàng.
         * 6. Lưu chi tiết đơn hàng.
         * 7. Commit hoặc rollback transaction.
         */

        const result = await callStoreSoap(
            "CreateOrder",
            {
                userId: String(req.user.id),

                shippingName,
                shippingPhone,
                shippingAddress,

                paymentMethod,

                itemsJson: JSON.stringify(items)
            }
        );

        // SOAP trả về lỗi nghiệp vụ.
        if (!result || result.success !== true) {
            return res.status(
                Number(result && result.status) || 500
            ).json({
                message:
                    result && result.message
                        ? result.message
                        : "Không thể tạo đơn hàng."
            });
        }

        // Tạo đơn thành công.
        return res.status(201).json({
            message: "Tạo đơn hàng thành công.",
            orderId: result.orderId,
            totalAmount: result.totalAmount,
            paymentMethod: result.paymentMethod
        });

    } catch (error) {
        next(error);
    }
});

/* =====================================================
   5. KHÁCH HÀNG - LẤY LỊCH SỬ ĐƠN HÀNG

   GET /api/orders/mine

   Xử lý thông qua SOAP Web Service.
===================================================== */

router.get("/mine", auth(), async (req, res, next) => {
    try {
        const result = await callStoreSoap(
            "GetMyOrders",
            {
                userId: String(req.user.id)
            }
        );

        if (result && result.success === false) {
            return res.status(
                Number(result.status) || 500
            ).json({
                message: result.message || "Không thể lấy lịch sử đơn hàng."
            });
        }

        return res.json(
            Array.isArray(result) ? result : []
        );

    } catch (error) {
        next(error);
    }
});

/* =====================================================
   6. ADMIN - LẤY TOÀN BỘ ĐƠN HÀNG

   GET /api/orders/admin/all

   Bao gồm:
   - Thông tin đơn hàng.
   - Thông tin khách hàng.
   - Danh sách sản phẩm trong đơn.
===================================================== */

router.get(
    "/admin/all",
    auth(),
    requireAdmin,
    async (req, res, next) => {
        try {
            const pool = await getPool();

            // Lấy danh sách đơn hàng và thông tin khách hàng.
            const ordersRes = await pool.request().query(`
                SELECT
                    o.*,
                    u.full_name AS customer_name,
                    u.email AS customer_email
                FROM dbo.Orders o
                LEFT JOIN dbo.Users u
                    ON u.id = o.user_id
                ORDER BY o.created_at DESC
            `);

            // Lấy toàn bộ chi tiết đơn hàng.
            const itemsRes = await pool.request().query(`
                SELECT
                    oi.order_id,
                    oi.product_id,
                    oi.quantity,
                    oi.unit_price,
                    p.name AS product_name,
                    p.price AS product_price
                FROM dbo.OrderItems oi
                LEFT JOIN dbo.Products p
                    ON p.id = oi.product_id
            `);

            // Gom sản phẩm theo từng đơn hàng.
            const itemsByOrder = new Map();

            for (const item of itemsRes.recordset) {
                const key = String(item.order_id);

                if (!itemsByOrder.has(key)) {
                    itemsByOrder.set(key, []);
                }

                itemsByOrder.get(key).push(item);
            }

            // Ghép danh sách sản phẩm vào từng đơn.
            const data = ordersRes.recordset.map((order) => ({
                ...order,
                items:
                    itemsByOrder.get(String(order.id)) || []
            }));

            return res.json(data);

        } catch (error) {
            next(error);
        }
    }
);

/* =====================================================
   7. KHÁCH HÀNG - HỦY ĐƠN CHƯA THANH TOÁN

   PATCH /api/orders/:id/cancel

   Quy tắc:
   - Chỉ chủ đơn hàng mới được hủy.
   - Chỉ hủy đơn đang pending.
   - Không cho hủy đơn đã thanh toán.
   - Hoàn tồn kho trong cùng transaction nếu đơn đã giữ hàng.
===================================================== */

router.patch(
    "/:id/cancel",
    auth(),
    async (req, res, next) => {
        let transaction;

        try {
            const orderId = String(req.params.id);

            if (!isValidOrderId(orderId)) {
                return res.status(400).json({
                    success: false,
                    message: "Mã đơn hàng không hợp lệ."
                });
            }

            const pool = await getPool();
            transaction = new sql.Transaction(pool);
            await transaction.begin();

            // Khóa bản ghi và xác minh đơn thuộc về người đang đăng nhập.
            const orderRes = await new sql.Request(transaction)
                .input("id", sql.UniqueIdentifier, orderId)
                .input("userId", sql.UniqueIdentifier, req.user.id)
                .query(`
                    SELECT
                        id,
                        user_id,
                        status,
                        payment_status,
                        inventory_reserved
                    FROM dbo.Orders WITH (UPDLOCK, HOLDLOCK)
                    WHERE id = @id
                      AND user_id = @userId
                `);

            const order = orderRes.recordset[0];

            if (!order) {
                await transaction.rollback();
                return res.status(404).json({
                    success: false,
                    message: "Không tìm thấy đơn hàng hoặc bạn không có quyền hủy đơn này."
                });
            }

            const currentStatus = String(order.status || "")
                .trim()
                .toLowerCase();
            const paymentStatus = String(order.payment_status || "")
                .trim()
                .toLowerCase();

            if (currentStatus === "cancelled") {
                await transaction.rollback();
                return res.status(409).json({
                    success: false,
                    message: "Đơn hàng này đã được hủy trước đó."
                });
            }

            if (currentStatus !== "pending") {
                await transaction.rollback();
                return res.status(409).json({
                    success: false,
                    message: "Chỉ có thể hủy đơn hàng đang chờ xác nhận."
                });
            }

            if (paymentStatus === "paid") {
                await transaction.rollback();
                return res.status(409).json({
                    success: false,
                    message: "Đơn hàng đã thanh toán nên không thể hủy tại đây."
                });
            }

            // Hoàn kho đúng một lần nếu đơn đã giữ tồn kho khi tạo.
            if (order.inventory_reserved) {
                await new sql.Request(transaction)
                    .input("id", sql.UniqueIdentifier, orderId)
                    .query(`
                        UPDATE p
                        SET p.stock_quantity =
                            p.stock_quantity + items.total_quantity
                        FROM dbo.Products p
                        INNER JOIN (
                            SELECT
                                product_id,
                                SUM(quantity) AS total_quantity
                            FROM dbo.OrderItems
                            WHERE order_id = @id
                            GROUP BY product_id
                        ) items ON items.product_id = p.id
                    `);
            }

            await new sql.Request(transaction)
                .input("id", sql.UniqueIdentifier, orderId)
                .query(`
                    UPDATE dbo.Orders
                    SET
                        status = 'cancelled',
                        inventory_reserved = 0
                    WHERE id = @id
                `);

            await transaction.commit();

            return res.json({
                success: true,
                message: "Hủy đơn hàng thành công.",
                id: orderId,
                status: "cancelled"
            });

        } catch (error) {
            if (transaction) {
                try {
                    await transaction.rollback();
                } catch (rollbackError) {
                    // Transaction có thể đã rollback hoặc commit.
                }
            }
            next(error);
        }
    }
);

/* =====================================================
   8. ADMIN - CẬP NHẬT TRẠNG THÁI ĐƠN HÀNG

   PATCH /api/orders/:id/status

   Các trạng thái:
   - pending
   - confirmed
   - shipping
   - delivered
   - cancelled

   Xử lý:
   - Hủy đơn: hoàn trả tồn kho.
   - Khôi phục đơn đã hủy: kiểm tra và trừ lại tồn kho.
   - Đơn COD giao thành công: cập nhật đã thanh toán.
===================================================== */

router.patch(
    "/:id/status",
    auth(),
    requireAdmin,
    async (req, res, next) => {
        let transaction;

        try {
            const orderId = String(req.params.id);

            const nextStatus = String(
                req.body.status || ""
            ).trim().toLowerCase();

            // Kiểm tra mã đơn hàng.
            if (!isValidOrderId(orderId)) {
                return res.status(400).json({
                    message: "Mã đơn hàng không hợp lệ."
                });
            }

            // Kiểm tra trạng thái.
            if (!VALID_STATUSES.includes(nextStatus)) {
                return res.status(400).json({
                    message: "Trạng thái đơn hàng không hợp lệ."
                });
            }

            const pool = await getPool();

            transaction = new sql.Transaction(pool);

            await transaction.begin();

            // Lấy thông tin đơn hàng hiện tại.
            const currentRes = await new sql.Request(transaction)
                .input("id", sql.UniqueIdentifier, orderId)
                .query(`
                    SELECT
                        id,
                        status,
                        payment_status,
                        payment_method,
                        inventory_reserved
                    FROM dbo.Orders WITH (UPDLOCK, HOLDLOCK)
                    WHERE id = @id
                `);

            const current = currentRes.recordset[0];

            if (!current) {
                await transaction.rollback();

                return res.status(404).json({
                    message: "Không tìm thấy đơn hàng."
                });
            }

            const currentStatus = String(
                current.status || ""
            ).toLowerCase();

            // Nếu trạng thái không thay đổi, không xử lý kho lần nữa.
            if (currentStatus === nextStatus) {
                await transaction.rollback();

                return res.json({
                    message: "Đơn hàng đang ở trạng thái này.",
                    id: orderId,
                    status: nextStatus
                });
            }

            /* -----------------------------------------
               7.1. HỦY ĐƠN HÀNG
               
               Chỉ hoàn trả kho khi đơn chuyển từ
               trạng thái khác sang cancelled.
            ----------------------------------------- */

            if (
                nextStatus === "cancelled" &&
                currentStatus !== "cancelled"
            ) {
                await new sql.Request(transaction)
                    .input("id", sql.UniqueIdentifier, orderId)
                    .query(`
                        UPDATE p
                        SET
                            p.stock_quantity =
                                p.stock_quantity + items.total_quantity
                        FROM dbo.Products p
                        INNER JOIN (
                            SELECT
                                product_id,
                                SUM(quantity) AS total_quantity
                            FROM dbo.OrderItems
                            WHERE order_id = @id
                            GROUP BY product_id
                        ) items
                            ON items.product_id = p.id
                    `);
            }

            /* -----------------------------------------
               7.2. KHÔI PHỤC ĐƠN HÀNG ĐÃ HỦY

               Kiểm tra tồn kho trước khi trừ lại.
               Không đủ hàng thì rollback.
            ----------------------------------------- */

            if (
                currentStatus === "cancelled" &&
                nextStatus !== "cancelled"
            ) {
                // Khóa các sản phẩm liên quan và kiểm tra tồn kho.
                const stockCheck = await new sql.Request(transaction)
                    .input("id", sql.UniqueIdentifier, orderId)
                    .query(`
                        SELECT
                            p.id AS product_id,
                            p.name AS product_name,
                            p.stock_quantity,
                            items.total_quantity
                        FROM dbo.Products p WITH (UPDLOCK, HOLDLOCK)
                        INNER JOIN (
                            SELECT
                                product_id,
                                SUM(quantity) AS total_quantity
                            FROM dbo.OrderItems
                            WHERE order_id = @id
                            GROUP BY product_id
                        ) items
                            ON items.product_id = p.id
                    `);

                // Kiểm tra sản phẩm có còn tồn tại không.
                const itemsCount = await new sql.Request(transaction)
                    .input("id", sql.UniqueIdentifier, orderId)
                    .query(`
                        SELECT COUNT(*) AS total
                        FROM (
                            SELECT product_id
                            FROM dbo.OrderItems
                            WHERE order_id = @id
                            GROUP BY product_id
                        ) items
                    `);

                if (
                    stockCheck.recordset.length !==
                    Number(itemsCount.recordset[0].total)
                ) {
                    await transaction.rollback();

                    return res.status(409).json({
                        message:
                            "Không thể khôi phục đơn hàng vì có sản phẩm không còn tồn tại trong kho."
                    });
                }

                // Kiểm tra số lượng từng sản phẩm.
                const insufficientProducts =
                    stockCheck.recordset.filter((item) => {
                        return (
                            Number(item.stock_quantity) <
                            Number(item.total_quantity)
                        );
                    });

                if (insufficientProducts.length > 0) {
                    await transaction.rollback();

                    return res.status(409).json({
                        message:
                            "Không đủ hàng tồn kho để khôi phục đơn hàng.",
                        products: insufficientProducts.map((item) => ({
                            productId: item.product_id,
                            productName: item.product_name,
                            currentStock: item.stock_quantity,
                            requiredQuantity: item.total_quantity
                        }))
                    });
                }

                // Trừ lại tồn kho sau khi đã kiểm tra đủ hàng.
                await new sql.Request(transaction)
                    .input("id", sql.UniqueIdentifier, orderId)
                    .query(`
                        UPDATE p
                        SET
                            p.stock_quantity =
                                p.stock_quantity - items.total_quantity
                        FROM dbo.Products p
                        INNER JOIN (
                            SELECT
                                product_id,
                                SUM(quantity) AS total_quantity
                            FROM dbo.OrderItems
                            WHERE order_id = @id
                            GROUP BY product_id
                        ) items
                            ON items.product_id = p.id
                    `);
            }

            /* -----------------------------------------
               7.3. CẬP NHẬT TRẠNG THÁI ĐƠN HÀNG

               COD giao thành công:
               - payment_status = paid
               - paid_at = thời điểm thanh toán

               Các trạng thái khác giữ nguyên payment_status.
            ----------------------------------------- */

            await new sql.Request(transaction)
                .input("id", sql.UniqueIdentifier, orderId)
                .input("status", sql.VarChar(30), nextStatus)
                .query(`
                    UPDATE dbo.Orders
                    SET
                        status = @status,

                        inventory_reserved =
                            CASE
                                WHEN @status IN (
                                    'confirmed',
                                    'shipping',
                                    'delivered',
                                    'cancelled'
                                )
                                THEN 0
                                ELSE inventory_reserved
                            END,

                        payment_status =
                            CASE
                                WHEN
                                    @status = 'delivered'
                                    AND payment_method = 'cod'
                                THEN 'paid'
                                ELSE payment_status
                            END,

                        paid_at =
                            CASE
                                WHEN
                                    @status = 'delivered'
                                    AND payment_method = 'cod'
                                    AND paid_at IS NULL
                                THEN SYSUTCDATETIME()
                                ELSE paid_at
                            END

                    WHERE id = @id
                `);

            await transaction.commit();

            return res.json({
                message: "Cập nhật trạng thái đơn hàng thành công.",
                id: orderId,
                status: nextStatus
            });

        } catch (error) {
            if (transaction) {
                try {
                    await transaction.rollback();
                } catch (rollbackError) {
                    // Transaction có thể đã rollback hoặc commit.
                }
            }

            next(error);
        }
    }
);

/* =====================================================
   9. EXPORT ROUTER
===================================================== */

module.exports = router;
