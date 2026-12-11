const express = require("express");
const { getPool, sql } = require("../db");
const auth = require("../middleware/auth");
const { createPayment, verifyIpn } = require("../services/momo");

const router = express.Router();

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

async function finalizeOrderPayment(localOrderId, isSuccess) {
  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();

  try {
    const orderRes = await new sql.Request(transaction)
      .input("id", sql.UniqueIdentifier, localOrderId)
      .query(
        "SELECT id, payment_status, inventory_reserved FROM dbo.Orders WITH (UPDLOCK,HOLDLOCK) WHERE id=@id"
      );

    const currentOrder = orderRes.recordset[0];
    if (!currentOrder) throw new Error("Không tìm thấy đơn hàng.");

    if (isSuccess && currentOrder.payment_status !== "paid") {
      await new sql.Request(transaction)
        .input("id", sql.UniqueIdentifier, localOrderId)
        .query(
          "UPDATE dbo.Orders SET payment_status='paid', status='confirmed', inventory_reserved=0, paid_at=SYSUTCDATETIME() WHERE id=@id"
        );
    } else if (!isSuccess && currentOrder.payment_status !== "paid") {
      if (currentOrder.inventory_reserved) {
        await new sql.Request(transaction)
          .input("id", sql.UniqueIdentifier, localOrderId)
          .query(`
            UPDATE p SET p.stock_quantity = p.stock_quantity + oi.quantity
            FROM dbo.Products p
            JOIN dbo.OrderItems oi ON oi.product_id = p.id
            WHERE oi.order_id = @id
          `);
      }

      await new sql.Request(transaction)
        .input("id", sql.UniqueIdentifier, localOrderId)
        .query(
          "UPDATE dbo.Orders SET payment_status='failed', status='cancelled', inventory_reserved=0 WHERE id=@id AND payment_status<>'paid'"
        );
    }

    await transaction.commit();
  } catch (e) {
    await transaction.rollback();
    throw e;
  }
}

// Tạo mã QR & giao dịch MoMo
router.post("/momo/create", auth(), async (req, res, next) => {
  try {
    const { orderId } = req.body;
    if (!orderId) {
      return res.status(400).json({ message: "Thiếu mã đơn hàng." });
    }

    const pool = await getPool();
    const r = await pool
      .request()
      .input("id", sql.UniqueIdentifier, orderId)
      .input("uid", sql.UniqueIdentifier, req.user.id)
      .query(
        "SELECT id, total_amount, payment_status FROM dbo.Orders WHERE id=@id AND user_id=@uid"
      );

    const order = r.recordset[0];
    if (!order) {
      return res.status(404).json({ message: "Không tìm thấy đơn hàng." });
    }
    if (order.payment_status === "paid") {
      return res.status(409).json({ message: "Đơn hàng đã thanh toán." });
    }

    const amount = Math.round(Number(order.total_amount));
    const momoOrderId = `${order.id}_${Date.now()}`;
    const data = await createPayment({
      orderId: momoOrderId,
      amount,
      orderInfo: `Thanh toan don hang ${order.id}`
    });

    await pool
      .request()
      .input("id", sql.UniqueIdentifier, orderId)
      .query("UPDATE dbo.Orders SET payment_method='momo' WHERE id=@id");

    res.json({
      orderId: order.id,
      amount,
      payUrl: data.payUrl,
      qrCodeUrl: data.qrCodeUrl || data.payUrl,
      deeplink: data.deeplink || data.payUrl,
      mockMode: Boolean(data.mockMode)
    });
  } catch (e) {
    next(e);
  }
});

// Kiểm tra trạng thái thanh toán (dùng để auto-detect khi khách quét mã QR)
router.get("/momo/status/:orderId", auth(), async (req, res, next) => {
  try {
    const pool = await getPool();
    const r = await pool
      .request()
      .input("id", sql.UniqueIdentifier, req.params.orderId)
      .input("uid", sql.UniqueIdentifier, req.user.id)
      .query(
        "SELECT id, payment_status, status FROM dbo.Orders WHERE id=@id AND user_id=@uid"
      );

    const order = r.recordset[0];
    if (!order) {
      return res.status(404).json({ message: "Không tìm thấy đơn hàng." });
    }

    res.json({
      orderId: order.id,
      paymentStatus: order.payment_status,
      status: order.status
    });
  } catch (e) {
    next(e);
  }
});

// Webhook IPN nhận kết quả từ MoMo thật
router.post("/momo/ipn", async (req, res) => {
  try {
    const body = req.body;
    if (!verifyIpn(body)) {
      return res.status(400).json({ message: "Invalid signature" });
    }

    const localOrderId = String(body.orderId || "").split("_")[0];
    await finalizeOrderPayment(localOrderId, Number(body.resultCode) === 0);

    res.status(204).end();
  } catch (e) {
    console.error("MoMo IPN:", e.message);
    res.status(500).json({ message: "IPN processing failed" });
  }
});

// Xác nhận thanh toán trực tiếp từ hộp thoại QR (chế độ Sandbox)
router.post("/momo/mock-confirm", auth(), async (req, res, next) => {
  try {
    const { orderId, action } = req.body;
    if (!orderId) {
      return res.status(400).json({ message: "Thiếu mã đơn hàng." });
    }

    const pool = await getPool();
    const check = await pool
      .request()
      .input("id", sql.UniqueIdentifier, orderId)
      .input("uid", sql.UniqueIdentifier, req.user.id)
      .query("SELECT id FROM dbo.Orders WHERE id=@id AND user_id=@uid");

    if (!check.recordset[0]) {
      return res.status(404).json({ message: "Không tìm thấy đơn hàng." });
    }

    const isSuccess = action !== "cancel";
    await finalizeOrderPayment(orderId, isSuccess);

    res.json({
      orderId,
      paymentStatus: isSuccess ? "paid" : "failed",
      status: isSuccess ? "confirmed" : "cancelled"
    });
  } catch (e) {
    next(e);
  }
});

// Trang cổng thanh toán dự phòng khi quét mã từ điện thoại
router.get("/momo/mock-pay", (req, res) => {
  const orderId = String(req.query.orderId || "");
  const shortId = escapeHtml(orderId.split("_")[0]);
  const amount = Number(req.query.amount || 0).toLocaleString("vi-VN");

  res.type("html").send(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>MoMo QR Sandbox</title>
  <style>
    body{font-family:system-ui,sans-serif;background:#f5f0f4;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
    .card{background:#fff;padding:28px;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.08);max-width:400px;width:90%;text-align:center}
    .badge{background:#a50064;color:#fff;padding:6px 14px;border-radius:20px;font-weight:700;font-size:13px;display:inline-block}
    h2{margin:14px 0 6px;color:#222}
    .amount{font-size:26px;font-weight:700;color:#a50064;margin:14px 0}
    .btn{display:block;width:100%;padding:12px;border:0;border-radius:8px;font-weight:600;cursor:pointer;margin-top:10px;font-size:15px}
    .ok{background:#a50064;color:#fff}
    .cancel{background:#eee;color:#333}
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">MOMO QR SANDBOX</span>
    <h2>Thanh toán đơn hàng</h2>
    <div style="font-size:13px;color:#666">Mã đơn: ${shortId}</div>
    <div class="amount">${amount} ₫</div>
    <form method="POST" action="/api/payments/momo/mock-complete">
      <input type="hidden" name="orderId" value="${escapeHtml(orderId)}">
      <button class="btn ok" type="submit" name="action" value="success">Xác nhận thanh toán</button>
      <button class="btn cancel" type="submit" name="action" value="cancel">Hủy giao dịch</button>
    </form>
  </div>
</body>
</html>`);
});

router.post("/momo/mock-complete", express.urlencoded({ extended: false }), async (req, res, next) => {
  try {
    const localOrderId = String(req.body.orderId || "").split("_")[0];
    const isSuccess = req.body.action === "success";
    await finalizeOrderPayment(localOrderId, isSuccess);

    const redirectBase = (process.env.MOMO_REDIRECT_URL || "http://localhost:3001").trim();
    const sep = redirectBase.includes("?") ? "&" : "?";
    res.redirect(`${redirectBase}${sep}resultCode=${isSuccess ? "0" : "1006"}&orderId=${encodeURIComponent(localOrderId)}`);
  } catch (e) {
    next(e);
  }
});

module.exports = router;
