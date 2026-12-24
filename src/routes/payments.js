"use strict";

const express = require("express");
const fs = require("fs");
const path = require("path");

const { getPool, sql } = require("../db");
const auth = require("../middleware/auth");

const router = express.Router();

const QR_IMAGE_URL = "/images/momo-receive-qr.jpg";

const QR_IMAGE_PATH = path.resolve(
    __dirname,
    "../../public/images/momo-receive-qr.jpg"
);

function isValidOrderId(value) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
        .test(String(value || ""));
}

/* =====================================================
   TẠO THÔNG TIN THANH TOÁN MOMO

   POST /api/payments/momo/create
===================================================== */

router.post("/momo/create", auth(), async (req, res, next) => {
    try {
        const orderId = String(req.body?.orderId || "");

        if (!isValidOrderId(orderId)) {
            return res.status(400).json({
                success: false,
                message: "Mã đơn hàng không hợp lệ."
            });
        }

        // Kiểm tra ảnh QR.
        if (!fs.existsSync(QR_IMAGE_PATH)) {
            console.error("Không tìm thấy QR:", QR_IMAGE_PATH);

            return res.status(500).json({
                success: false,
                message:
                    "Không tìm thấy ảnh QR. Kiểm tra public/images/momo-receive-qr.jpg."
            });
        }

        const pool = await getPool();

        // Chỉ cho phép thanh toán đơn của chính khách hàng.
        const result = await pool
            .request()
            .input("id", sql.UniqueIdentifier, orderId)
            .input("uid", sql.UniqueIdentifier, req.user.id)
            .query(`
                SELECT
                    id,
                    total_amount,
                    payment_status,
                    payment_method,
                    status
                FROM dbo.Orders
                WHERE id = @id
                  AND user_id = @uid
            `);

        const order = result.recordset[0];

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy đơn hàng."
            });
        }

        if (
            String(order.status || "").toLowerCase() === "cancelled"
        ) {
            return res.status(409).json({
                success: false,
                message: "Đơn hàng đã bị hủy, không thể thanh toán."
            });
        }

        if (
            String(order.payment_status || "").toLowerCase() === "paid"
        ) {
            return res.status(409).json({
                success: false,
                message: "Đơn hàng đã được thanh toán."
            });
        }

        const amount = Math.round(Number(order.total_amount));

        if (!Number.isFinite(amount) || amount <= 0) {
            return res.status(400).json({
                success: false,
                message: "Số tiền thanh toán không hợp lệ."
            });
        }

        // Chỉ cập nhật phương thức thanh toán.
        // Không tự động đánh dấu đã thanh toán.
        await pool
            .request()
            .input("id", sql.UniqueIdentifier, orderId)
            .input("uid", sql.UniqueIdentifier, req.user.id)
            .query(`
                UPDATE dbo.Orders
                SET payment_method = 'momo'
                WHERE id = @id
                  AND user_id = @uid
                  AND payment_status <> 'paid'
            `);

        return res.json({
            success: true,
            orderId: String(order.id),
            amount: amount,
            paymentMethod: "momo",
            paymentStatus: order.payment_status,
            qrImage: QR_IMAGE_URL,
            qrCodeUrl: QR_IMAGE_URL,
            message: "Lấy mã QR thanh toán thành công."
        });

    } catch (error) {
        console.error("MOMO CREATE ERROR:", error);
        next(error);
    }
});

/* =====================================================
   KIỂM TRA TRẠNG THÁI THANH TOÁN

   GET /api/payments/momo/status/:orderId
===================================================== */

router.get("/momo/status/:orderId", auth(), async (req, res, next) => {
    try {
        const orderId = String(req.params.orderId || "");

        if (!isValidOrderId(orderId)) {
            return res.status(400).json({
                success: false,
                message: "Mã đơn hàng không hợp lệ."
            });
        }

        const pool = await getPool();

        const result = await pool
            .request()
            .input("id", sql.UniqueIdentifier, orderId)
            .input("uid", sql.UniqueIdentifier, req.user.id)
            .query(`
                SELECT
                    id,
                    payment_method,
                    payment_status,
                    status
                FROM dbo.Orders
                WHERE id = @id
                  AND user_id = @uid
            `);

        const order = result.recordset[0];

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy đơn hàng."
            });
        }

        return res.json({
            success: true,
            orderId: String(order.id),
            paymentMethod: order.payment_method,
            paymentStatus: order.payment_status,
            status: order.status
        });

    } catch (error) {
        console.error("MOMO STATUS ERROR:", error);
        next(error);
    }
});

module.exports = router;