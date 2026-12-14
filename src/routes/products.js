
"use strict";

const express = require("express");
const crypto = require("crypto");

const { getPool, sql } = require("../db");
const auth = require("../middleware/auth");
const { callStoreSoap } = require("../services/soapClient");

const router = express.Router();

/* =====================================================
   1. HÀM HỖ TRỢ
===================================================== */

// Tạo slug không dấu từ tên sản phẩm.
function createProductSlug(value) {
    const base = String(value || "san-pham")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 180) || "san-pham";

    const suffix =
        Date.now().toString(36) +
        "-" +
        crypto.randomBytes(3).toString("hex");

    return `${base}-${suffix}`;
}

// Tạo SKU riêng cho từng sản phẩm.
function createProductSku() {
    return (
        "MS-" +
        Date.now().toString(36).toUpperCase() +
        "-" +
        crypto.randomBytes(3).toString("hex").toUpperCase()
    );
}

// Kiểm tra ID hợp lệ.
function isValidId(value) {
    const id = Number(value);

    return Number.isInteger(id) && id > 0;
}

// Chuyển giá trị về số nguyên không âm.
function parseStock(value) {
    const stock = Number(value);

    if (!Number.isFinite(stock)) {
        return null;
    }

    if (!Number.isInteger(stock) || stock < 0) {
        return null;
    }

    return stock;
}

// Middleware kiểm tra quyền Admin.
function requireAdmin(req, res, next) {
    if (
        !req.user ||
        String(req.user.role || "").toLowerCase() !== "admin"
    ) {
        return res.status(403).json({
            message: "Chỉ tài khoản Admin mới có quyền quản lý kho và sản phẩm."
        });
    }

    next();
}

// Kiểm tra dữ liệu sản phẩm khi thêm hoặc sửa.
function validateProductBody(body) {
    const name = String(body.name || "").trim();
    const price = Number(body.price);

    const stockQuantity = parseStock(
        body.stock_quantity ?? 0
    );

    const brandId = Number(body.brand_id);
    const categoryId = Number(body.category_id);

    if (!name) {
        return {
            error: "Vui lòng nhập tên sản phẩm."
        };
    }

    if (!Number.isFinite(price) || price < 0) {
        return {
            error: "Giá sản phẩm không hợp lệ."
        };
    }

    if (!Number.isInteger(brandId) || brandId <= 0) {
        return {
            error: "Vui lòng chọn thương hiệu sản phẩm."
        };
    }

    if (!Number.isInteger(categoryId) || categoryId <= 0) {
        return {
            error: "Vui lòng chọn danh mục sản phẩm."
        };
    }

    if (stockQuantity === null) {
        return {
            error: "Số lượng tồn kho phải là số nguyên không âm."
        };
    }

    return {
        data: {
            name,
            price,
            stockQuantity,
            brandId,
            categoryId,
            imageUrl:
                String(body.image_url || "").trim() || null,
            description:
                String(body.description || "").trim() || null,
            isFeatured:
                body.is_featured === true ||
                body.is_featured === 1 ||
                body.is_featured === "1" ||
                body.is_featured === "true"
                    ? 1
                    : 0
        }
    };
}

/* =====================================================
   2. DANH MỤC VÀ THƯƠNG HIỆU
   GET /api/products/meta

   Sử dụng SOAP Web Service.
===================================================== */

router.get("/meta", async (req, res, next) => {
    try {
        const result = await callStoreSoap(
            "GetCatalogMeta"
        );

        return res.json({
            categories: result.categories || [],
            brands: result.brands || []
        });

    } catch (error) {
        next(error);
    }
});

/* =====================================================
   3. ADMIN - LẤY TOÀN BỘ SẢN PHẨM TRONG KHO

   GET /api/products/admin/all

   Dùng trực tiếp SQL để phục vụ quản trị.
===================================================== */

router.get(
    "/admin/all",
    auth(),
    requireAdmin,
    async (req, res, next) => {
        try {
            const pool = await getPool();

            const result = await pool.request().query(`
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
                LEFT JOIN dbo.Brands b
                    ON b.id = p.brand_id
                LEFT JOIN dbo.Categories c
                    ON c.id = p.category_id
                ORDER BY p.id DESC
            `);

            return res.json(result.recordset);

        } catch (error) {
            next(error);
        }
    }
);

/* =====================================================
   4. DANH SÁCH SẢN PHẨM CÔNG KHAI

   GET /api/products?page=1&limit=24
   GET /api/products?search=son
   GET /api/products?category=1
   GET /api/products?brand=2

   Sử dụng SOAP Web Service.
===================================================== */

router.get("/", async (req, res, next) => {
    try {
        const page = Math.max(
            1,
            Math.floor(Number(req.query.page) || 1)
        );

        const limit = Math.min(
            50,
            Math.max(
                1,
                Math.floor(Number(req.query.limit) || 24)
            )
        );

        const search = String(
            req.query.search || ""
        ).trim();

        const category = Number(req.query.category) || null;
        const brand = Number(req.query.brand) || null;

        if (category !== null && (!Number.isInteger(category) || category <= 0)) {
            return res.status(400).json({
                message: "Danh mục sản phẩm không hợp lệ."
            });
        }

        if (brand !== null && (!Number.isInteger(brand) || brand <= 0)) {
            return res.status(400).json({
                message: "Thương hiệu sản phẩm không hợp lệ."
            });
        }

        const result = await callStoreSoap(
            "GetProducts",
            {
                page: String(page),
                limit: String(limit),
                search,
                categoryId: category ? String(category) : "",
                brandId: brand ? String(brand) : ""
            }
        );

        return res.json({
            items: Array.isArray(result.items)
                ? result.items
                : [],
            page: result.page || page,
            limit: result.limit || limit
        });

    } catch (error) {
        next(error);
    }
});

/* =====================================================
   5. CHI TIẾT SẢN PHẨM

   GET /api/products/:id

   Sử dụng SOAP Web Service.
===================================================== */

router.get("/:id", async (req, res, next) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: "ID sản phẩm không hợp lệ."
            });
        }

        const product = await callStoreSoap(
            "GetProductById",
            {
                id: String(id)
            }
        );

        if (!product) {
            return res.status(404).json({
                message: "Không tìm thấy sản phẩm."
            });
        }

        return res.json({
            product
        });

    } catch (error) {
        next(error);
    }
});

/* =====================================================
   6. ADMIN - THÊM SẢN PHẨM

   POST /api/products

   Tự động tạo slug và SKU.
===================================================== */

router.post(
    "/",
    auth(),
    requireAdmin,
    async (req, res, next) => {
        try {
            const validation = validateProductBody(req.body);

            if (validation.error) {
                return res.status(400).json({
                    message: validation.error
                });
            }

            const {
                name,
                price,
                stockQuantity,
                brandId,
                categoryId,
                imageUrl,
                description,
                isFeatured
            } = validation.data;

            const slug = createProductSlug(name);
            const sku = createProductSku();

            const pool = await getPool();

            const result = await pool.request()
                .input("name", sql.NVarChar(255), name)
                .input("slug", sql.NVarChar(240), slug)
                .input("sku", sql.NVarChar(60), sku)
                .input("brand_id", sql.Int, brandId)
                .input("category_id", sql.Int, categoryId)
                .input("price", sql.Decimal(18, 2), price)
                .input("stock_quantity", sql.Int, stockQuantity)
                .input("image_url", sql.NVarChar(1000), imageUrl)
                .input("description", sql.NVarChar(sql.MAX), description)
                .input("is_featured", sql.Bit, isFeatured)
                .query(`
                    INSERT INTO dbo.Products (
                        name,
                        slug,
                        sku,
                        brand_id,
                        category_id,
                        price,
                        stock_quantity,
                        image_url,
                        description,
                        is_featured
                    )
                    OUTPUT INSERTED.*
                    VALUES (
                        @name,
                        @slug,
                        @sku,
                        @brand_id,
                        @category_id,
                        @price,
                        @stock_quantity,
                        @image_url,
                        @description,
                        @is_featured
                    )
                `);

            return res.status(201).json({
                message: "Thêm sản phẩm thành công.",
                product: result.recordset[0]
            });

        } catch (error) {
            next(error);
        }
    }
);

/* =====================================================
   7. ADMIN - CẬP NHẬT TOÀN BỘ THÔNG TIN SẢN PHẨM

   PUT /api/products/:id
===================================================== */

router.put(
    "/:id",
    auth(),
    requireAdmin,
    async (req, res, next) => {
        try {
            const id = Number(req.params.id);

            if (!Number.isInteger(id) || id <= 0) {
                return res.status(400).json({
                    message: "ID sản phẩm không hợp lệ."
                });
            }

            const validation = validateProductBody(req.body);

            if (validation.error) {
                return res.status(400).json({
                    message: validation.error
                });
            }

            const {
                name,
                price,
                stockQuantity,
                brandId,
                categoryId,
                imageUrl,
                description,
                isFeatured
            } = validation.data;

            const pool = await getPool();

            const result = await pool.request()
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

            if (!result.recordset.length) {
                return res.status(404).json({
                    message: "Không tìm thấy sản phẩm để cập nhật."
                });
            }

            return res.json({
                message: "Cập nhật sản phẩm thành công.",
                product: result.recordset[0]
            });

        } catch (error) {
            next(error);
        }
    }
);

/* =====================================================
   8. ADMIN - CẬP NHẬT NHANH TỒN KHO

   PATCH /api/products/:id/stock
===================================================== */

router.patch(
    "/:id/stock",
    auth(),
    requireAdmin,
    async (req, res, next) => {
        try {
            const id = Number(req.params.id);
            const stockQuantity = parseStock(
                req.body.stock_quantity
            );

            if (!Number.isInteger(id) || id <= 0) {
                return res.status(400).json({
                    message: "ID sản phẩm không hợp lệ."
                });
            }

            if (stockQuantity === null) {
                return res.status(400).json({
                    message: "Số lượng tồn kho phải là số nguyên không âm."
                });
            }

            const pool = await getPool();

            const result = await pool.request()
                .input("id", sql.Int, id)
                .input("stock_quantity", sql.Int, stockQuantity)
                .query(`
                    UPDATE dbo.Products
                    SET stock_quantity = @stock_quantity
                    OUTPUT
                        INSERTED.id,
                        INSERTED.stock_quantity
                    WHERE id = @id
                `);

            if (!result.recordset.length) {
                return res.status(404).json({
                    message: "Không tìm thấy sản phẩm."
                });
            }

            return res.json({
                message: "Cập nhật tồn kho thành công.",
                ...result.recordset[0]
            });

        } catch (error) {
            next(error);
        }
    }
);

/* =====================================================
   9. ADMIN - XÓA SẢN PHẨM

   DELETE /api/products/:id

   Không cho xóa sản phẩm đã có trong lịch sử đơn hàng.
===================================================== */

router.delete(
    "/:id",
    auth(),
    requireAdmin,
    async (req, res, next) => {
        try {
            const id = Number(req.params.id);

            if (!Number.isInteger(id) || id <= 0) {
                return res.status(400).json({
                    message: "ID sản phẩm không hợp lệ."
                });
            }

            const pool = await getPool();

            // Kiểm tra sản phẩm đã phát sinh trong đơn hàng.
            const usedCheck = await pool.request()
                .input("id", sql.Int, id)
                .query(`
                    SELECT TOP 1
                        1 AS used
                    FROM dbo.OrderItems
                    WHERE product_id = @id
                `);

            if (usedCheck.recordset.length > 0) {
                return res.status(409).json({
                    message:
                        "Sản phẩm đã có trong lịch sử đơn hàng nên không thể xóa vĩnh viễn. Bạn hãy chỉnh tồn kho về 0."
                });
            }

            const result = await pool.request()
                .input("id", sql.Int, id)
                .query(`
                    DELETE FROM dbo.Products
                    WHERE id = @id
                `);

            if (!result.rowsAffected[0]) {
                return res.status(404).json({
                    message: "Không tìm thấy sản phẩm để xóa."
                });
            }

            return res.json({
                message: "Xóa sản phẩm thành công.",
                deletedId: id
            });

        } catch (error) {
            next(error);
        }
    }
);

/* =====================================================
   10. EXPORT ROUTER
===================================================== */

module.exports = router;
