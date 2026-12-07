const express = require("express");
const { v4: uuid } = require("uuid");
const auth = require("../middleware/auth");
const { getPool, sql } = require("../db");
const router = express.Router();

router.post("/", auth(), async (req, res, next) => {
  const transaction = new sql.Transaction(await getPool());
  try {
    const { items, shippingName, shippingPhone, shippingAddress } = req.body;
    if (!Array.isArray(items) || !items.length || !shippingName || !shippingPhone || !shippingAddress)
      return res.status(400).json({ message: "Thiếu sản phẩm hoặc thông tin giao hàng." });

    await transaction.begin();
    const orderId = uuid();
    let total = 0;
    const normalized = [];
    for (const item of items) {
      const id = Number(item.productId);
      const qty = Math.max(1, Math.min(20, Number(item.quantity) || 1));
      const r = await new sql.Request(transaction).input("id", sql.Int, id)
        .query("SELECT id,name,price,stock_quantity FROM dbo.Products WITH (UPDLOCK,HOLDLOCK) WHERE id=@id AND is_active=1");
      const product = r.recordset[0];
      if (!product || product.stock_quantity < qty) throw new Error(`Sản phẩm ${product?.name || id} không đủ tồn kho.`);
      total += Number(product.price) * qty;
      normalized.push({ product, qty });
    }

    await new sql.Request(transaction).input("id", sql.UniqueIdentifier, orderId)
      .input("user", sql.UniqueIdentifier, req.user.id).input("total", sql.Decimal(18,2), total)
      .input("name", sql.NVarChar(150), shippingName).input("phone", sql.NVarChar(30), shippingPhone)
      .input("address", sql.NVarChar(500), shippingAddress)
      .query("INSERT dbo.Orders(id,user_id,total_amount,shipping_name,shipping_phone,shipping_address,status,payment_status,inventory_reserved) VALUES(@id,@user,@total,@name,@phone,@address,'pending','unpaid',1)");

    for (const { product, qty } of normalized) {
      await new sql.Request(transaction).input("oid", sql.UniqueIdentifier, orderId)
        .input("pid", sql.Int, product.id).input("qty", sql.Int, qty)
        .input("price", sql.Decimal(18,2), product.price)
        .query("INSERT dbo.OrderItems(order_id,product_id,quantity,unit_price) VALUES(@oid,@pid,@qty,@price); UPDATE dbo.Products SET stock_quantity=stock_quantity-@qty WHERE id=@pid");
    }
    await transaction.commit();
    res.status(201).json({ orderId, amount: total, message: "Đã tạo đơn và tạm giữ tồn kho trong khi chờ thanh toán." });
  } catch (e) {
    try { await transaction.rollback(); } catch {}
    next(e);
  }
});

router.get("/mine", auth(), async (req, res, next) => {
  try {
    const pool = await getPool();
    const r = await pool.request().input("uid", sql.UniqueIdentifier, req.user.id)
      .query("SELECT id,total_amount,status,payment_status,created_at FROM dbo.Orders WHERE user_id=@uid ORDER BY created_at DESC");
    res.json(r.recordset);
  } catch (e) { next(e); }
});
module.exports = router;
