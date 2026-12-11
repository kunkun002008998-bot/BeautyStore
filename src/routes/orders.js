const express = require("express");
const { getPool, sql } = require("../db");
const auth = require("../middleware/auth");

const router = express.Router();

const VALID_STATUSES = ["pending", "confirmed", "shipping", "delivered", "cancelled"];

function requireAdmin(req, res, next) {
  if (!req.user || String(req.user.role || "").toLowerCase() !== "admin") {
    return res.status(403).json({
      message: "Chỉ tài khoản Admin mới có quyền thực hiện thao tác này."
    });
  }
  next();
}

// Tạo đơn hàng mới (COD / MoMo)
router.post("/", auth(), async (req, res, next) => {
  const pool = await getPool();
  const transaction = new sql.Transaction(pool);

  try {
    const { shippingName, shippingPhone, shippingAddress, items } = req.body;
    const paymentMethod =
      String(req.body.paymentMethod || "cod").trim().toLowerCase() === "momo"
        ? "momo"
        : "cod";

    if (!shippingName || !shippingPhone || !shippingAddress) {
      return res.status(400).json({ message: "Vui lòng nhập đầy đủ thông tin giao hàng." });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Giỏ hàng đang trống." });
    }

    await transaction.begin();

    let totalAmount = 0;
    const orderLines = [];

    for (const rawItem of items) {
      const productId = Number(rawItem.productId);
      const quantity = Number(rawItem.quantity);

      if (!Number.isInteger(productId) || productId <= 0 || !Number.isInteger(quantity) || quantity <= 0) {
        throw Object.assign(new Error("Dữ liệu sản phẩm trong giỏ không hợp lệ."), { status: 400 });
      }

      const pRes = await new sql.Request(transaction)
        .input("pid", sql.Int, productId)
        .query("SELECT id, name, price, stock_quantity FROM dbo.Products WITH (UPDLOCK, HOLDLOCK) WHERE id = @pid");

      const product = pRes.recordset[0];
      if (!product) {
        throw Object.assign(new Error(`Sản phẩm #${productId} không tồn tại.`), { status: 404 });
      }
      if (Number(product.stock_quantity) < quantity) {
        throw Object.assign(new Error(`Sản phẩm "${product.name}" không đủ số lượng tồn kho.`), { status: 400 });
      }

      const unitPrice = Number(product.price);
      totalAmount += unitPrice * quantity;
      orderLines.push({ productId, quantity, unitPrice });

      // Trừ tồn kho khi giữ hàng cho đơn
      await new sql.Request(transaction)
        .input("pid", sql.Int, productId)
        .input("qty", sql.Int, quantity)
        .query("UPDATE dbo.Products SET stock_quantity = stock_quantity - @qty WHERE id = @pid");
    }

    const orderInsert = await new sql.Request(transaction)
      .input("uid", sql.UniqueIdentifier, req.user.id)
      .input("total", sql.Decimal(18, 2), totalAmount)
      .input("payment_method", sql.VarChar(20), paymentMethod)
      .input("sname", sql.NVarChar(150), String(shippingName).trim())
      .input("sphone", sql.VarChar(30), String(shippingPhone).trim())
      .input("saddr", sql.NVarChar(500), String(shippingAddress).trim())
      .query(`
        INSERT INTO dbo.Orders (
          user_id, total_amount, status, payment_status, payment_method,
          shipping_name, shipping_phone, shipping_address, inventory_reserved
        )
        OUTPUT INSERTED.id
        VALUES (
          @uid, @total, 'pending', 'unpaid', @payment_method,
          @sname, @sphone, @saddr, 1
        )
      `);

    const orderId = orderInsert.recordset[0].id;

    for (const line of orderLines) {
      await new sql.Request(transaction)
        .input("oid", sql.UniqueIdentifier, orderId)
        .input("pid", sql.Int, line.productId)
        .input("qty", sql.Int, line.quantity)
        .input("price", sql.Decimal(18, 2), line.unitPrice)
        .query(`
          INSERT INTO dbo.OrderItems (order_id, product_id, quantity, unit_price)
          VALUES (@oid, @pid, @qty, @price)
        `);
    }

    await transaction.commit();
    res.status(201).json({ orderId, totalAmount, paymentMethod });
  } catch (err) {
    if (transaction._aborted === false) {
      try { await transaction.rollback(); } catch {}
    }
    if (err.status) {
      return res.status(err.status).json({ message: err.message });
    }
    next(err);
  }
});

// Lấy danh sách đơn hàng của khách đang đăng nhập
router.get("/mine", auth(), async (req, res, next) => {
  try {
    const pool = await getPool();
    const r = await pool
      .request()
      .input("uid", sql.UniqueIdentifier, req.user.id)
      .query(`
        SELECT o.*
        FROM dbo.Orders o
        WHERE o.user_id = @uid
        ORDER BY o.created_at DESC
      `);

    res.json(r.recordset);
  } catch (e) {
    next(e);
  }
});

// [ADMIN] Lấy toàn bộ đơn hàng kèm thông tin khách & danh sách sản phẩm trong đơn
router.get("/admin/all", auth(), requireAdmin, async (req, res, next) => {
  try {
    const pool = await getPool();
    const ordersRes = await pool.request().query(`
      SELECT
        o.*,
        u.full_name AS customer_name,
        u.email AS customer_email
      FROM dbo.Orders o
      LEFT JOIN dbo.Users u ON u.id = o.user_id
      ORDER BY o.created_at DESC
    `);

    const itemsRes = await pool.request().query(`
      SELECT
        oi.order_id,
        oi.product_id,
        oi.quantity,
        p.name AS product_name,
        p.price AS product_price
      FROM dbo.OrderItems oi
      LEFT JOIN dbo.Products p ON p.id = oi.product_id
    `);

    const itemsByOrder = new Map();
    for (const item of itemsRes.recordset) {
      const key = String(item.order_id);
      if (!itemsByOrder.has(key)) itemsByOrder.set(key, []);
      itemsByOrder.get(key).push(item);
    }

    const data = ordersRes.recordset.map((o) => ({
      ...o,
      items: itemsByOrder.get(String(o.id)) || []
    }));

    res.json(data);
  } catch (e) {
    next(e);
  }
});

// [ADMIN] Xác nhận đơn hàng / Cập nhật trạng thái đơn
router.patch("/:id/status", auth(), requireAdmin, async (req, res, next) => {
  const pool = await getPool();
  const transaction = new sql.Transaction(pool);

  try {
    const orderId = req.params.id;
    const nextStatus = String(req.body.status || "").trim().toLowerCase();

    if (!VALID_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ message: "Trạng thái đơn hàng không hợp lệ." });
    }

    await transaction.begin();

    const currentRes = await new sql.Request(transaction)
      .input("id", sql.UniqueIdentifier, orderId)
      .query(`
        SELECT id, status, payment_status, payment_method, inventory_reserved
        FROM dbo.Orders WITH (UPDLOCK, HOLDLOCK)
        WHERE id = @id
      `);

    const current = currentRes.recordset[0];
    if (!current) {
      await transaction.rollback();
      return res.status(404).json({ message: "Không tìm thấy đơn hàng." });
    }

    // Nếu Admin hủy đơn mà đơn trước đó chưa hủy -> hoàn trả số lượng vào kho
    if (nextStatus === "cancelled" && current.status !== "cancelled") {
      await new sql.Request(transaction)
        .input("id", sql.UniqueIdentifier, orderId)
        .query(`
          UPDATE p
          SET p.stock_quantity = p.stock_quantity + oi.quantity
          FROM dbo.Products p
          JOIN dbo.OrderItems oi ON oi.product_id = p.id
          WHERE oi.order_id = @id
        `);
    }

    // Nếu Admin khôi phục lại đơn từ trạng thái đã hủy -> trừ lại tồn kho
    if (current.status === "cancelled" && nextStatus !== "cancelled") {
      await new sql.Request(transaction)
        .input("id", sql.UniqueIdentifier, orderId)
        .query(`
          UPDATE p
          SET p.stock_quantity = CASE WHEN p.stock_quantity >= oi.quantity THEN p.stock_quantity - oi.quantity ELSE 0 END
          FROM dbo.Products p
          JOIN dbo.OrderItems oi ON oi.product_id = p.id
          WHERE oi.order_id = @id
        `);
    }

    await new sql.Request(transaction)
      .input("id", sql.UniqueIdentifier, orderId)
      .input("status", sql.VarChar(30), nextStatus)
      .query(`
        UPDATE dbo.Orders
        SET
          status = @status,
          inventory_reserved = CASE WHEN @status IN ('confirmed', 'shipping', 'delivered', 'cancelled') THEN 0 ELSE inventory_reserved END,
          payment_status = CASE
            WHEN @status = 'delivered' AND payment_method = 'cod' THEN 'paid'
            ELSE payment_status
          END,
          paid_at = CASE
            WHEN @status = 'delivered' AND payment_method = 'cod' AND paid_at IS NULL THEN SYSUTCDATETIME()
            ELSE paid_at
          END
        WHERE id = @id
      `);

    await transaction.commit();
    res.json({ id: orderId, status: nextStatus });
  } catch (e) {
    if (transaction._aborted === false) {
      try { await transaction.rollback(); } catch {}
    }
    next(e);
  }
});

module.exports = router;
