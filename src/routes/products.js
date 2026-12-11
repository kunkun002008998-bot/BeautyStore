const express = require("express");
const { getPool, sql } = require("../db");
const auth = require("../middleware/auth");

const router = express.Router();

function requireAdmin(req, res, next) {
  if (!req.user || String(req.user.role || "").toLowerCase() !== "admin") {
    return res.status(403).json({
      message: "Chỉ tài khoản Admin mới có quyền quản lý kho và sản phẩm."
    });
  }
  next();
}

// Danh mục & thương hiệu
router.get("/meta", async (req, res, next) => {
  try {
    const pool = await getPool();
    const [categories, brands] = await Promise.all([
      pool.request().query("SELECT id, name FROM dbo.Categories ORDER BY name"),
      pool.request().query("SELECT id, name FROM dbo.Brands ORDER BY name")
    ]);

    res.json({
      categories: categories.recordset,
      brands: brands.recordset
    });
  } catch (e) {
    next(e);
  }
});

// [ADMIN] Lấy toàn bộ danh sách sản phẩm trong kho (CRUD)
router.get("/admin/all", auth(), requireAdmin, async (req, res, next) => {
  try {
    const pool = await getPool();
    const r = await pool.request().query(`
      SELECT
        p.id,
        p.name,
        p.brand_id,
        b.name AS brand_name,
        p.category_id,
        c.name AS category_name,
        p.price,
        p.stock_quantity,
        p.image_url,
        p.description,
        p.is_featured
      FROM dbo.Products p
      LEFT JOIN dbo.Brands b ON b.id = p.brand_id
      LEFT JOIN dbo.Categories c ON c.id = p.category_id
      ORDER BY p.id DESC
    `);

    res.json(r.recordset);
  } catch (e) {
    next(e);
  }
});

// Danh sách sản phẩm công khai (có phân trang & lọc)
router.get("/", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 24));
    const offset = (page - 1) * limit;
    const search = String(req.query.search || "").trim();
    const category = Number(req.query.category) || null;
    const brand = Number(req.query.brand) || null;

    const pool = await getPool();
    const request = pool.request()
      .input("offset", sql.Int, offset)
      .input("limit", sql.Int, limit);

    const conditions = ["1 = 1"];
    if (search) {
      request.input("search", sql.NVarChar(200), `%${search}%`);
      conditions.push("(p.name LIKE @search OR b.name LIKE @search)");
    }
    if (category) {
      request.input("category", sql.Int, category);
      conditions.push("p.category_id = @category");
    }
    if (brand) {
      request.input("brand", sql.Int, brand);
      conditions.push("p.brand_id = @brand");
    }

    const r = await request.query(`
      SELECT
        p.id, p.name, p.brand_id, b.name AS brand_name,
        p.category_id, c.name AS category_name,
        p.price, p.stock_quantity, p.image_url, p.description, p.is_featured
      FROM dbo.Products p
      LEFT JOIN dbo.Brands b ON b.id = p.brand_id
      LEFT JOIN dbo.Categories c ON c.id = p.category_id
      WHERE ${conditions.join(" AND ")}
      ORDER BY p.is_featured DESC, p.id DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `);

    res.json({ items: r.recordset, page, limit });
  } catch (e) {
    next(e);
  }
});

// Chi tiết 1 sản phẩm
router.get("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID sản phẩm không hợp lệ." });
    }

    const pool = await getPool();
    const r = await pool.request()
      .input("id", sql.Int, id)
      .query(`
        SELECT
          p.id, p.name, p.brand_id, b.name AS brand_name,
          p.category_id, c.name AS category_name,
          p.price, p.stock_quantity, p.image_url, p.description, p.is_featured
        FROM dbo.Products p
        LEFT JOIN dbo.Brands b ON b.id = p.brand_id
        LEFT JOIN dbo.Categories c ON c.id = p.category_id
        WHERE p.id = @id
      `);

    if (!r.recordset[0]) {
      return res.status(404).json({ message: "Không tìm thấy sản phẩm." });
    }

    res.json({ product: r.recordset[0] });
  } catch (e) {
    next(e);
  }
});

// [ADMIN] CREATE — Thêm sản phẩm mới vào kho
router.post("/", auth(), requireAdmin, async (req, res, next) => {
  try {
    const name = String(req.body.name || "").trim();
    const price = Number(req.body.price);
    const stockQuantity = Math.max(0, Math.floor(Number(req.body.stock_quantity ?? 0)));
    const brandId = Number(req.body.brand_id) || null;
    const categoryId = Number(req.body.category_id) || null;
    const imageUrl = String(req.body.image_url || "").trim() || null;
    const description = String(req.body.description || "").trim() || null;
    const isFeatured = req.body.is_featured ? 1 : 0;

    if (!name) {
      return res.status(400).json({ message: "Vui lòng nhập tên sản phẩm." });
    }
    if (!Number.isFinite(price) || price < 0) {
      return res.status(400).json({ message: "Giá sản phẩm không hợp lệ." });
    }

    const pool = await getPool();
    const r = await pool.request()
      .input("name", sql.NVarChar(255), name)
      .input("brand_id", sql.Int, brandId)
      .input("category_id", sql.Int, categoryId)
      .input("price", sql.Decimal(18, 2), price)
      .input("stock_quantity", sql.Int, stockQuantity)
      .input("image_url", sql.NVarChar(1000), imageUrl)
      .input("description", sql.NVarChar(sql.MAX), description)
      .input("is_featured", sql.Bit, isFeatured)
      .query(`
        INSERT INTO dbo.Products (
          name, brand_id, category_id, price, stock_quantity, image_url, description, is_featured
        )
        OUTPUT INSERTED.*
        VALUES (
          @name, @brand_id, @category_id, @price, @stock_quantity, @image_url, @description, @is_featured
        )
      `);

    res.status(201).json({ product: r.recordset[0] });
  } catch (e) {
    next(e);
  }
});

// [ADMIN] UPDATE — Sửa toàn bộ thông tin sản phẩm
router.put("/:id", auth(), requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID sản phẩm không hợp lệ." });
    }

    const name = String(req.body.name || "").trim();
    const price = Number(req.body.price);
    const stockQuantity = Math.max(0, Math.floor(Number(req.body.stock_quantity ?? 0)));
    const brandId = Number(req.body.brand_id) || null;
    const categoryId = Number(req.body.category_id) || null;
    const imageUrl = String(req.body.image_url || "").trim() || null;
    const description = String(req.body.description || "").trim() || null;
    const isFeatured = req.body.is_featured ? 1 : 0;

    if (!name) {
      return res.status(400).json({ message: "Tên sản phẩm không được để trống." });
    }
    if (!Number.isFinite(price) || price < 0) {
      return res.status(400).json({ message: "Giá sản phẩm không hợp lệ." });
    }

    const pool = await getPool();
    const r = await pool.request()
      .input("id", sql.Int, id)
      .input("name", sql.NVarChar(255), name)
      .input("brand_id", sql.Int, brandId)
      .input("category_id", sql.Int, categoryId)
      .input("price", sql.Decimal(18, 2), price)
      .input("stock_quantity", sql.Int, stockQuantity)
      .input("image_url", sql.NVarChar(1000), imageUrl)
      .input("description", sql.NVarChar(sql.MAX), description)
      .input("is_featured", sql.Bit, isFeatured)
      .query(`
        UPDATE dbo.Products
        SET
          name = @name,
          brand_id = @brand_id,
          category_id = @category_id,
          price = @price,
          stock_quantity = @stock_quantity,
          image_url = @image_url,
          description = @description,
          is_featured = @is_featured
        OUTPUT INSERTED.*
        WHERE id = @id
      `);

    if (!r.recordset[0]) {
      return res.status(404).json({ message: "Không tìm thấy sản phẩm để cập nhật." });
    }

    res.json({ product: r.recordset[0] });
  } catch (e) {
    next(e);
  }
});

// [ADMIN] UPDATE STOCK — Cập nhật nhanh số lượng tồn kho
router.patch("/:id/stock", auth(), requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const stockQuantity = Math.floor(Number(req.body.stock_quantity));

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID sản phẩm không hợp lệ." });
    }
    if (!Number.isFinite(stockQuantity) || stockQuantity < 0) {
      return res.status(400).json({ message: "Số lượng tồn kho phải >= 0." });
    }

    const pool = await getPool();
    const r = await pool.request()
      .input("id", sql.Int, id)
      .input("stock_quantity", sql.Int, stockQuantity)
      .query(`
        UPDATE dbo.Products
        SET stock_quantity = @stock_quantity
        OUTPUT INSERTED.id, INSERTED.stock_quantity
        WHERE id = @id
      `);

    if (!r.recordset[0]) {
      return res.status(404).json({ message: "Không tìm thấy sản phẩm." });
    }

    res.json(r.recordset[0]);
  } catch (e) {
    next(e);
  }
});

// [ADMIN] DELETE — Xóa sản phẩm khỏi kho
router.delete("/:id", auth(), requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID sản phẩm không hợp lệ." });
    }

    const pool = await getPool();

    // Kiểm tra xem sản phẩm đã phát sinh trong đơn hàng chưa
    const usedCheck = await pool.request()
      .input("id", sql.Int, id)
      .query("SELECT TOP 1 1 AS used FROM dbo.OrderItems WHERE product_id = @id");

    if (usedCheck.recordset.length > 0) {
      return res.status(409).json({
        message: "Sản phẩm đã có trong lịch sử đơn hàng nên không thể xóa vĩnh viễn. Bạn hãy chỉnh tồn kho về 0."
      });
    }

    const r = await pool.request()
      .input("id", sql.Int, id)
      .query("DELETE FROM dbo.Products WHERE id = @id");

    if (!r.rowsAffected[0]) {
      return res.status(404).json({ message: "Không tìm thấy sản phẩm để xóa." });
    }

    res.json({ deletedId: id });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
