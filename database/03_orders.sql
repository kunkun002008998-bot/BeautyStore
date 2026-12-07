USE [MakeupStoreBeauty];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF (SELECT COUNT(*) FROM dbo.Users WHERE email LIKE N'demo.user%@demo.makeupstore.local') < 1200
    THROW 50011, N'Can co it nhat 1.200 user demo. Hay chay 01_users.sql truoc.', 1;
IF (SELECT COUNT(*) FROM dbo.Products WHERE sku LIKE N'DEMO-SKU-%') < 1200
    THROW 50012, N'Can co it nhat 1.200 product demo. Hay chay 02_products.sql truoc.', 1;

;WITH N AS
(
    SELECT TOP (1200) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n
    FROM sys.all_objects a CROSS JOIN sys.all_objects b
),
DemoOrderRows AS
(
    SELECT
        n.n,
        u.id AS user_id,
        CONVERT(UNIQUEIDENTIFIER, HASHBYTES('MD5', CONCAT('DEMO-ORDER-', n.n))) AS order_id
    FROM N n
    JOIN dbo.Users u
      ON u.email = CONCAT(N'demo.user', RIGHT(CONCAT(N'0000', n.n), 4), N'@demo.makeupstore.local')
),
Amounts AS
(
    SELECT
        d.n, d.user_id, d.order_id,
        SUM(CAST(p.price * CAST(1 + ((d.n + v.line_no) % 3) AS DECIMAL(18,2)) AS DECIMAL(18,2))) AS total_amount
    FROM DemoOrderRows d
    CROSS JOIN (VALUES (1), (2), (3)) v(line_no)
    JOIN dbo.Products p
      ON p.sku = CONCAT(
          N'DEMO-SKU-',
          RIGHT(CONCAT(N'0000', (((d.n * 3 + v.line_no - 2) % 1200) + 1)), 4)
      )
    GROUP BY d.n, d.user_id, d.order_id
)
INSERT INTO dbo.Orders
(
    id, user_id, total_amount, shipping_name, shipping_phone,
    shipping_address, status, payment_status, payment_method,
    inventory_reserved, paid_at, created_at
)
SELECT
    a.order_id,
    a.user_id,
    a.total_amount,
    u.full_name,
    COALESCE(u.phone, CONCAT('09', RIGHT(CONCAT('00000000', 10000000 + a.n), 8))),
    CONCAT(
        N'Số ', 10 + (a.n % 200), N' đường ',
        CASE a.n % 6
            WHEN 0 THEN N'Nguyễn Trãi'
            WHEN 1 THEN N'Lê Lợi'
            WHEN 2 THEN N'Trần Hưng Đạo'
            WHEN 3 THEN N'Phan Chu Trinh'
            WHEN 4 THEN N'Điện Biên Phủ'
            ELSE N'Võ Văn Tần'
        END,
        N', ',
        CASE a.n % 5
            WHEN 0 THEN N'Quận 1, TP. Hồ Chí Minh'
            WHEN 1 THEN N'Quận Cầu Giấy, Hà Nội'
            WHEN 2 THEN N'Quận Hải Châu, Đà Nẵng'
            WHEN 3 THEN N'TP. Thủ Đức, TP. Hồ Chí Minh'
            ELSE N'Quận Ninh Kiều, Cần Thơ'
        END
    ),
    CASE a.n % 5
        WHEN 0 THEN N'pending'
        WHEN 1 THEN N'confirmed'
        WHEN 2 THEN N'shipping'
        WHEN 3 THEN N'completed'
        ELSE N'cancelled'
    END,
    CASE a.n % 5
        WHEN 0 THEN N'unpaid'
        WHEN 1 THEN N'paid'
        WHEN 2 THEN N'paid'
        WHEN 3 THEN N'paid'
        ELSE N'refunded'
    END,
    CASE a.n % 3
        WHEN 0 THEN N'cod'
        WHEN 1 THEN N'momo'
        ELSE N'bank_transfer'
    END,
    CASE WHEN a.n % 5 IN (1,2,3) THEN 1 ELSE 0 END,
    CASE WHEN a.n % 5 IN (1,2,3)
         THEN DATEADD(DAY, -(a.n % 180), SYSUTCDATETIME())
         ELSE NULL END,
    DATEADD(DAY, -(a.n % 365), SYSUTCDATETIME())
FROM Amounts a
JOIN dbo.Users u ON u.id = a.user_id
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.Orders o WHERE o.id = a.order_id
);
GO

SELECT COUNT(*) AS demo_orders
FROM dbo.Orders o
JOIN dbo.Users u ON u.id = o.user_id
WHERE u.email LIKE N'demo.user%@demo.makeupstore.local';
GO
