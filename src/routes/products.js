const express = require("express");
const router = express.Router();
const { query, sql } = require("../db");

router.get("/", async (req, res, next) => {
  try {
    const search = String(req.query.search || "").slice(0, 100);
    const category = req.query.category ? Number(req.query.category) : null;
    const brand = req.query.brand ? Number(req.query.brand) : null;
    const min = req.query.min ? Number(req.query.min) : null;
    const max = req.query.max ? Number(req.query.max) : null;
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(48, Math.max(1, Number(req.query.limit) || 24));
    const pool = await require("../db").getPool();
    const request = pool.request()
      .input("search", sql.NVarChar(100), `%${search}%`)
      .input("category", sql.Int, category)
      .input("brand", sql.Int, brand)
      .input("min", sql.Decimal(18,2), min)
      .input("max", sql.Decimal(18,2), max)
      .input("offset", sql.Int, (page - 1) * pageSize)
      .input("limit", sql.Int, pageSize);
    const result = await request.query(`
      SELECT p.id, p.name, p.slug, p.sku, p.brand_id, p.brand_name,
             p.category_id, p.category_name, p.price, p.compare_at_price,
             p.image_url, p.description, p.stock_quantity, p.is_featured
      FROM dbo.vw_StoreProducts p
      WHERE p.is_active = 1
        AND (@search = '%%' OR p.name LIKE @search OR p.brand_name LIKE @search OR p.sku LIKE @search)
        AND (@category IS NULL OR p.category_id = @category)
        AND (@brand IS NULL OR p.brand_id = @brand)
        AND (@min IS NULL OR p.price >= @min)
        AND (@max IS NULL OR p.price <= @max)
      ORDER BY p.is_featured DESC, p.created_at DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY;
    `);
    res.json({ items: result.recordset, page, limit: pageSize });
  } catch (e) { next(e); }
});
router.get("/meta", async (req, res, next) => {
  try {
    const pool = await require("../db").getPool();
    const [categories, brands] = await Promise.all([
      pool.request().query("SELECT id, name, slug FROM dbo.Categories WHERE is_active=1 ORDER BY sort_order, name"),
      pool.request().query("SELECT id, name, slug FROM dbo.Brands WHERE is_active=1 ORDER BY name")
    ]);
    res.json({ categories: categories.recordset, brands: brands.recordset });
  } catch (e) { next(e); }
});
router.get("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ message: "ID không hợp lệ." });
    const pool = await require("../db").getPool();
    const result = await pool.request().input("id", sql.Int, id).query("SELECT * FROM dbo.vw_StoreProducts WHERE id=@id AND is_active=1");
    if (!result.recordset[0]) return res.status(404).json({ message: "Không tìm thấy sản phẩm." });
    res.json(result.recordset[0]);
  } catch (e) { next(e); }
});
module.exports = router;
