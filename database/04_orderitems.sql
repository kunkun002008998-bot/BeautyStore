
USE [MakeupStoreBeauty];
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;

-- =============================================
-- 1. KIEM TRA 1.200 DON HANG DEMO
-- =============================================

DECLARE @N TABLE
(
    n INT PRIMARY KEY
);

INSERT INTO @N (n)
SELECT TOP (1200)
    ROW_NUMBER() OVER (ORDER BY (SELECT NULL))
FROM sys.all_objects a
CROSS JOIN sys.all_objects b;

IF
(
    SELECT COUNT(*)
    FROM @N n
    JOIN dbo.Orders o
        ON o.id = CONVERT(
            UNIQUEIDENTIFIER,
            HASHBYTES('MD5', CONCAT('DEMO-ORDER-', n.n))
        )
    JOIN dbo.Users u
        ON u.id = o.user_id
    WHERE u.email = CONCAT(
        N'demo.user',
        RIGHT(CONCAT(N'0000', n.n), 4),
        N'@demo.makeupstore.local'
    )
) <> 1200
    THROW 50021, N'Can co du 1.200 don hang demo. Hay chay 03_orders.sql truoc.', 1;


-- =============================================
-- 2. KIEM TRA 55 SAN PHAM DEMO DANG HOAT DONG
-- SKU: DEMO-SKU-0001 DEN DEMO-SKU-0055
-- =============================================

IF
(
    SELECT COUNT(*)
    FROM dbo.Products
    WHERE sku LIKE N'DEMO-SKU-[0-9][0-9][0-9][0-9]'
      AND TRY_CONVERT(INT, RIGHT(sku, 4)) BETWEEN 1 AND 55
      AND is_active = 1
) <> 55
    THROW 50022, N'Can co du 55 san pham demo dang hoat dong. Hay chay 02_products.sql truoc.', 1;


-- =============================================
-- 3. TAO DANH SACH 1.200 DON HANG DEMO
-- =============================================

DECLARE @DemoOrders TABLE
(
    n INT PRIMARY KEY,
    order_id UNIQUEIDENTIFIER NOT NULL UNIQUE
);

INSERT INTO @DemoOrders
(
    n,
    order_id
)
SELECT
    n.n,
    CONVERT(
        UNIQUEIDENTIFIER,
        HASHBYTES('MD5', CONCAT('DEMO-ORDER-', n.n))
    )
FROM @N n
JOIN dbo.Orders o
    ON o.id = CONVERT(
        UNIQUEIDENTIFIER,
        HASHBYTES('MD5', CONCAT('DEMO-ORDER-', n.n))
    );


-- =============================================
-- 4. TAO 3 SAN PHAM CHO MOI DON HANG
-- CHI SU DUNG SKU 0001 DEN 0055
-- =============================================

DECLARE @OrderLines TABLE
(
    order_id UNIQUEIDENTIFIER NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(18,2) NOT NULL
);

INSERT INTO @OrderLines
(
    order_id,
    product_id,
    quantity,
    unit_price
)
SELECT
    d.order_id,
    p.id,

    1 + ((d.n + v.line_no) % 3),

    p.price

FROM @DemoOrders d

CROSS JOIN
(
    VALUES (1), (2), (3)
) v(line_no)

JOIN dbo.Products p
    ON p.sku = CONCAT(
        N'DEMO-SKU-',
        RIGHT(
            CONCAT(
                N'0000',
                (((d.n * 3 + v.line_no - 2) % 55) + 1)
            ),
            4
        )
    )
    AND p.is_active = 1;


-- =============================================
-- 5. KIEM TRA 3.600 DONG CHI TIET
-- =============================================

IF (SELECT COUNT(*) FROM @OrderLines) <> 3600
    THROW 50023, N'Khong tao du 3.600 dong chi tiet don hang.', 1;

IF EXISTS
(
    SELECT order_id
    FROM @OrderLines
    GROUP BY order_id
    HAVING COUNT(*) <> 3
        OR COUNT(DISTINCT product_id) <> 3
)
    THROW 50024, N'Moi don hang phai co dung 3 san pham khac nhau.', 1;


-- =============================================
-- 6. CAP NHAT CHI TIET DON HANG
-- XOA CHI TIET CU CUA DON DEMO VA TAO LAI
-- =============================================

BEGIN TRY

    BEGIN TRANSACTION;

    -- Xoa chi tiet cu cua 1.200 don demo
    DELETE oi
    FROM dbo.OrderItems oi
    JOIN @DemoOrders d
        ON d.order_id = oi.order_id;

    -- Them 3 san pham cho moi don
    INSERT INTO dbo.OrderItems
    (
        order_id,
        product_id,
        quantity,
        unit_price
    )
    SELECT
        order_id,
        product_id,
        quantity,
        unit_price
    FROM @OrderLines;

    -- Cap nhat tong tien theo chi tiet don hang
    UPDATE o
    SET o.total_amount = x.item_total
    FROM dbo.Orders o
    JOIN
    (
        SELECT
            order_id,
            SUM(
                CAST(
                    quantity * unit_price
                    AS DECIMAL(18,2)
                )
            ) AS item_total
        FROM @OrderLines
        GROUP BY order_id
    ) x
        ON x.order_id = o.id;

    COMMIT TRANSACTION;

END TRY
BEGIN CATCH

    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;

    THROW;

END CATCH;


-- =============================================
-- 7. KIEM TRA KET QUA
-- MOI DON PHAI CO 3 DONG CHI TIET
-- TONG TIEN PHAI KHOP VOI ORDERS
-- =============================================

;WITH DemoOrders AS
(
    SELECT
        o.id,
        o.total_amount
    FROM dbo.Orders o
    JOIN @DemoOrders d
        ON d.order_id = o.id
),

OrderTotals AS
(
    SELECT
        d.id AS order_id,
        d.total_amount,

        COUNT(oi.order_id) AS item_count,

        COUNT(DISTINCT oi.product_id) AS distinct_products,

        COALESCE(
            SUM(
                CAST(
                    oi.quantity * oi.unit_price
                    AS DECIMAL(18,2)
                )
            ),
            0
        ) AS item_total

    FROM DemoOrders d

    LEFT JOIN dbo.OrderItems oi
        ON oi.order_id = d.id

    GROUP BY
        d.id,
        d.total_amount
)

SELECT
    COUNT(*) AS demo_orders,

    SUM(item_count) AS demo_order_items,

    SUM(
        CASE
            WHEN item_count = 3
             AND distinct_products = 3
            THEN 0
            ELSE 1
        END
    ) AS orders_not_having_3_distinct_items,

    SUM(
        CASE
            WHEN item_total = total_amount
            THEN 0
            ELSE 1
        END
    ) AS orders_with_total_mismatch

FROM OrderTotals;


-- =============================================
-- 8. XEM CHI TIET 10 DON HANG DEMO
-- =============================================

SELECT TOP 10
    o.id AS order_id,
    o.total_amount,

    p.sku,
    p.name AS product_name,

    oi.quantity,
    oi.unit_price,

    oi.quantity * oi.unit_price AS line_total

FROM dbo.Orders o

JOIN @DemoOrders d
    ON d.order_id = o.id

JOIN dbo.OrderItems oi
    ON oi.order_id = o.id

JOIN dbo.Products p
    ON p.id = oi.product_id

ORDER BY
    o.created_at DESC,
    o.id;

GO
