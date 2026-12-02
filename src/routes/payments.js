const express = require("express");
const { getPool, sql } = require("../db");
const auth = require("../middleware/auth");
const { createPayment, verifyIpn } = require("../services/momo");
const router = express.Router();

router.post("/momo/create", auth(), async (req, res, next) => {
  try {
    const { orderId } = req.body;
    const pool = await getPool();
    const r = await pool.request().input("id", sql.UniqueIdentifier, orderId).input("uid", sql.UniqueIdentifier, req.user.id)
      .query("SELECT id,total_amount,payment_status FROM dbo.Orders WHERE id=@id AND user_id=@uid");
    const order = r.recordset[0];
    if (!order) return res.status(404).json({ message: "Không tìm thấy đơn hàng." });
    if (order.payment_status === "paid") return res.status(409).json({ message: "Đơn hàng đã thanh toán." });
    const data = await createPayment({ orderId, amount: Math.round(order.total_amount), orderInfo: `Thanh toan don hang ${orderId}` });
    await pool.request().input("id", sql.UniqueIdentifier, orderId).query("UPDATE dbo.Orders SET payment_method='momo' WHERE id=@id");
    res.json({ payUrl: data.payUrl, deeplink: data.deeplink, qrCodeUrl: data.qrCodeUrl });
  } catch (e) { next(e); }
});
router.post("/momo/ipn", async (req, res) => {
  try {
    const body = req.body;
    if (!verifyIpn(body)) return res.status(400).json({ message: "Invalid signature" });
    const pool = await getPool();
    const transaction = new sql.Transaction(pool);
    await transaction.begin();
    try {
      const order = await new sql.Request(transaction).input("id", sql.UniqueIdentifier, body.orderId)
        .query("SELECT id,payment_status FROM dbo.Orders WITH (UPDLOCK,HOLDLOCK) WHERE id=@id");
      if (!order.recordset[0]) throw new Error("Order not found");
      if (Number(body.resultCode) === 0 && order.recordset[0].payment_status !== "paid") {
        await new sql.Request(transaction).input("id", sql.UniqueIdentifier, body.orderId)
          .query("UPDATE dbo.Orders SET payment_status='paid',status='confirmed',inventory_reserved=0,paid_at=SYSUTCDATETIME() WHERE id=@id");
      } else if (Number(body.resultCode) !== 0 && order.recordset[0].payment_status !== "paid") {
        const reserved = await new sql.Request(transaction).input("id", sql.UniqueIdentifier, body.orderId)
          .query("SELECT inventory_reserved FROM dbo.Orders WHERE id=@id");
        if (reserved.recordset[0]?.inventory_reserved) {
          await new sql.Request(transaction).input("id", sql.UniqueIdentifier, body.orderId)
            .query(`UPDATE p SET p.stock_quantity=p.stock_quantity+oi.quantity
                    FROM dbo.Products p JOIN dbo.OrderItems oi ON oi.product_id=p.id WHERE oi.order_id=@id`);
        }
        await new sql.Request(transaction).input("id", sql.UniqueIdentifier, body.orderId)
          .query("UPDATE dbo.Orders SET payment_status='failed',status='cancelled',inventory_reserved=0 WHERE id=@id AND payment_status<>'paid'");
      }
      await transaction.commit();
    } catch (e) { await transaction.rollback(); throw e; }
    res.json({ message: "Received" });
  } catch (e) { console.error("MoMo IPN:", e.message); res.status(500).json({ message: "IPN processing failed" }); }
});
module.exports = router;
