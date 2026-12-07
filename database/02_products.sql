USE [MakeupStoreBeauty];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF NOT EXISTS (SELECT 1 FROM dbo.Categories)
    THROW 50001, N'Chua co Categories. Hay chay schema.sql truoc.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.Brands)
    THROW 50002, N'Chua co Brands. Hay chay schema.sql truoc.', 1;

;WITH N AS
(
    SELECT TOP (1200) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n
    FROM sys.all_objects a CROSS JOIN sys.all_objects b
),
C AS
(
    SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS rn, COUNT(*) OVER () AS total
    FROM dbo.Categories
),
B AS
(
    SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS rn, COUNT(*) OVER () AS total
    FROM dbo.Brands
),
T AS
(
    SELECT *
    FROM (VALUES
        (1, N'Sữa rửa mặt dịu nhẹ'),
        (2, N'Toner cấp ẩm'),
        (3, N'Serum dưỡng da'),
        (4, N'Kem dưỡng ẩm'),
        (5, N'Kem chống nắng SPF50+'),
        (6, N'Mặt nạ dưỡng da'),
        (7, N'Nước tẩy trang'),
        (8, N'Tẩy tế bào chết'),
        (9, N'Son môi dưỡng ẩm'),
        (10, N'Kem nền trang điểm'),
        (11, N'Dầu gội chăm sóc tóc'),
        (12, N'Sữa dưỡng thể')
    ) v(type_no, product_name)
)
INSERT INTO dbo.Products
(
    category_id, brand_id, name, slug, sku, description,
    price, compare_at_price, image_url, stock_quantity,
    is_featured, is_active, created_at
)
SELECT
    c.id,
    b.id,
    CONCAT(t.product_name, N' phiên bản ', RIGHT(CONCAT(N'0000', n.n), 4)),
    CONCAT(N'demo-product-', RIGHT(CONCAT(N'0000', n.n), 4)),
    CONCAT(N'DEMO-SKU-', RIGHT(CONCAT(N'0000', n.n), 4)),
    CONCAT(N'Sản phẩm demo phục vụ kiểm thử cửa hàng mỹ phẩm. Mã sản phẩm: ', n.n),
    CAST(79000 + ((n.n * 7919) % 920000) AS DECIMAL(18,2)),
    CAST(99000 + ((n.n * 7919) % 920000) AS DECIMAL(18,2)),
    NULL,
    5 + ((n.n * 13) % 196),
    CASE WHEN n.n % 10 = 0 THEN 1 ELSE 0 END,
    1,
    DATEADD(DAY, -(n.n % 500), SYSUTCDATETIME())
FROM N n
JOIN T t ON t.type_no = ((n.n - 1) % 12) + 1
JOIN C c ON c.rn = ((n.n - 1) % c.total) + 1
JOIN B b ON b.rn = ((n.n - 1) % b.total) + 1
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.Products p
    WHERE p.sku = CONCAT(N'DEMO-SKU-', RIGHT(CONCAT(N'0000', n.n), 4))
);
GO

SELECT COUNT(*) AS demo_products
FROM dbo.Products
WHERE sku LIKE N'DEMO-SKU-%';
GO
