
const { getPool, sql } = require("../db");
const config = require("../config");

function toJson(value) {
  return {
    resultJson: JSON.stringify(value)
  };
}

function toPositiveInt(value, fallback) {
  const number = Number(value);

  return Number.isInteger(number) && number > 0
    ? number
    : fallback;
}

const storeSoapService = {
  MakeupStoreBeautyService: {
    MakeupStoreBeautyPort: {

      async GetCatalogMeta() {
        const pool = await getPool();

        const [categories, brands] = await Promise.all([
          pool.request().query(
            "SELECT id, name FROM dbo.Categories ORDER BY name"
          ),
          pool.request().query(
            "SELECT id, name FROM dbo.Brands ORDER BY name"
          )
        ]);

        return toJson({
          categories: categories.recordset,
          brands: brands.recordset
        });
      },

      async GetProducts(args = {}) {
        const page = toPositiveInt(args.page, 1);
        const limit = Math.min(
          50,
          toPositiveInt(args.limit, 24)
        );

        const offset = (page - 1) * limit;
        const search = String(args.search || "").trim();

        const categoryId = toPositiveInt(
          args.categoryId,
          null
        );

        const brandId = toPositiveInt(
          args.brandId,
          null
        );

        const pool = await getPool();

        const request = pool.request()
          .input("offset", sql.Int, offset)
          .input("limit", sql.Int, limit);

        const conditions = ["1 = 1"];

        if (search) {
          request.input(
            "search",
            sql.NVarChar(200),
            `%${search}%`
          );

          conditions.push(
            "(p.name LIKE @search OR b.name LIKE @search)"
          );
        }

        if (categoryId) {
          request.input("category", sql.Int, categoryId);
          conditions.push("p.category_id = @category");
        }

        if (brandId) {
          request.input("brand", sql.Int, brandId);
          conditions.push("p.brand_id = @brand");
        }

        const result = await request.query(`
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
          WHERE ${conditions.join(" AND ")}
          ORDER BY p.is_featured DESC, p.id DESC
          OFFSET @offset ROWS
          FETCH NEXT @limit ROWS ONLY
        `);

        return toJson({
          items: result.recordset,
          page,
          limit
        });
      },

      async GetProductById(args = {}) {
        const id = toPositiveInt(args.id, null);

        if (!id) {
          return toJson(null);
        }

        const pool = await getPool();

        const result = await pool.request()
          .input("id", sql.Int, id)
          .query(`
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
            WHERE p.id = @id
          `);

        return toJson(result.recordset[0] || null);
      },

      // Tạo đơn hàng bằng transaction.
      async CreateOrder(args = {}) {
        if (
          String(args.token || "") !==
          config.soapInternalToken
        ) {
          return toJson({
            success: false,
            status: 403,
            message: "Không có quyền gọi SOAP operation này."
          });
        }

        const userId = String(args.userId || "").trim();

        const shippingName = String(
          args.shippingName || ""
        ).trim();

        const shippingPhone = String(
          args.shippingPhone || ""
        ).trim();

        const shippingAddress = String(
          args.shippingAddress || ""
        ).trim();

        const paymentMethod =
          String(args.paymentMethod || "cod").toLowerCase() === "momo"
            ? "momo"
            : "cod";

        let items;

        try {
          items = JSON.parse(String(args.itemsJson || "[]"));
        } catch {
          return toJson({
            success: false,
            status: 400,
            message: "Dữ liệu giỏ hàng không hợp lệ."
          });
        }

        if (
          !userId ||
          !shippingName ||
          !shippingPhone ||
          !shippingAddress
        ) {
          return toJson({
            success: false,
            status: 400,
            message: "Vui lòng nhập đầy đủ thông tin giao hàng."
          });
        }

        if (!Array.isArray(items) || items.length === 0) {
          return toJson({
            success: false,
            status: 400,
            message: "Giỏ hàng đang trống."
          });
        }

        let transaction;

        try {
          const pool = await getPool();

          transaction = new sql.Transaction(pool);
          await transaction.begin();

          let totalAmount = 0;
          const orderLines = [];

          for (const rawItem of items) {
            const productId = Number(rawItem.productId);
            const quantity = Number(rawItem.quantity);

            if (
              !Number.isInteger(productId) ||
              productId <= 0 ||
              !Number.isInteger(quantity) ||
              quantity <= 0
            ) {
              const error = new Error(
                "Dữ liệu sản phẩm trong giỏ không hợp lệ."
              );

              error.status = 400;
              throw error;
            }

            const productResult = await new sql.Request(transaction)
              .input("pid", sql.Int, productId)
              .query(`
                SELECT
                  id,
                  name,
                  price,
                  stock_quantity
                FROM dbo.Products WITH (UPDLOCK, HOLDLOCK)
                WHERE id = @pid
              `);

            const product = productResult.recordset[0];

            if (!product) {
              const error = new Error(
                `Sản phẩm #${productId} không tồn tại.`
              );

              error.status = 404;
              throw error;
            }

            if (Number(product.stock_quantity) < quantity) {
              const error = new Error(
                `Sản phẩm "${product.name}" không đủ số lượng tồn kho.`
              );

              error.status = 400;
              throw error;
            }

            const unitPrice = Number(product.price);

            totalAmount += unitPrice * quantity;

            orderLines.push({
              productId,
              quantity,
              unitPrice
            });

            await new sql.Request(transaction)
              .input("pid", sql.Int, productId)
              .input("qty", sql.Int, quantity)
              .query(`
                UPDATE dbo.Products
                SET stock_quantity = stock_quantity - @qty
                WHERE id = @pid
              `);
          }

          const orderInsert = await new sql.Request(transaction)
            .input("uid", sql.UniqueIdentifier, userId)
            .input("total", sql.Decimal(18, 2), totalAmount)
            .input("payment_method", sql.VarChar(20), paymentMethod)
            .input("sname", sql.NVarChar(150), shippingName)
            .input("sphone", sql.VarChar(30), shippingPhone)
            .input("saddr", sql.NVarChar(500), shippingAddress)
            .query(`
              INSERT INTO dbo.Orders (
                user_id,
                total_amount,
                status,
                payment_status,
                payment_method,
                shipping_name,
                shipping_phone,
                shipping_address,
                inventory_reserved
              )
              OUTPUT INSERTED.id
              VALUES (
                @uid,
                @total,
                'pending',
                'unpaid',
                @payment_method,
                @sname,
                @sphone,
                @saddr,
                1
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
                INSERT INTO dbo.OrderItems (
                  order_id,
                  product_id,
                  quantity,
                  unit_price
                )
                VALUES (
                  @oid,
                  @pid,
                  @qty,
                  @price
                )
              `);
          }

          await transaction.commit();

          return toJson({
            success: true,
            orderId,
            totalAmount,
            paymentMethod
          });

        } catch (error) {
          if (transaction) {
            try {
              await transaction.rollback();
            } catch {}
          }

          return toJson({
            success: false,
            status: Number(error.status) || 500,
            message: error.message || "Không thể tạo đơn hàng."
          });
        }
      },

      // Lấy lịch sử đơn hàng theo người dùng đang đăng nhập.
      async GetMyOrders(args = {}) {
        if (
          String(args.token || "") !==
          config.soapInternalToken
        ) {
          return toJson({
            success: false,
            status: 403,
            message: "Không có quyền gọi SOAP operation này."
          });
        }

        const userId = String(args.userId || "").trim();

        if (!userId) {
          return toJson([]);
        }

        const pool = await getPool();

        const result = await pool.request()
          .input("uid", sql.UniqueIdentifier, userId)
          .query(`
            SELECT o.*
            FROM dbo.Orders o
            WHERE o.user_id = @uid
            ORDER BY o.created_at DESC
          `);

        return toJson(result.recordset);
      }
    }
  }
};

module.exports = { storeSoapService };
