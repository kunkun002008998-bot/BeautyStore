USE [MakeupStoreBeauty];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF NOT EXISTS (SELECT 1 FROM dbo.Categories)
    THROW 50001, N'Chua co Categories. Hay chay schema.sql truoc.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.Brands)
    THROW 50002, N'Chua co Brands. Hay chay schema.sql truoc.', 1;

/*
  Ban sua 02_products_2.sql:
  - Giu du 1.200 ma DEMO-SKU-0001..DEMO-SKU-1200 (is_active = 1), khop 03_orders.sql va 04_orderitems.sql.
  - Gan 10 mau san pham that + URL anh nguyen ven (loai bo 7 URL bi cat dau ba cham).
  - Thuong hieu & danh muc khop chinh xac voi schema.sql.
  - Dung n % 11 = 0 cho is_featured de cac the dau trang chu khong trung nhau.
*/

DECLARE @Catalog TABLE
(
    product_no    INT PRIMARY KEY,
    brand_name    NVARCHAR(120)  NOT NULL,
    category_name NVARCHAR(120)  NOT NULL,
    product_name  NVARCHAR(220)  NOT NULL,
    description   NVARCHAR(1000) NOT NULL,
    image_url     NVARCHAR(1000) NOT NULL,
    price_base    DECIMAL(18,2)  NOT NULL
);

INSERT INTO @Catalog
(
    product_no, brand_name, category_name, product_name, description, image_url, price_base
)
VALUES
(1,  N'The Ordinary',   N'Chăm sóc da',  N'Niacinamide 10% + Zinc 1% Serum',             N'Tinh chất The Ordinary Niacinamide 10% + Zinc 1%.',                          N'https://static.thcdn.com/productimg/960/960/12243648-2075232038854080.jpg', 165000),
(2,  N'COSRX',          N'Chăm sóc da',  N'Advanced Snail 96 Mucin Power Essence 100ml', N'Tinh chất COSRX Advanced Snail 96 Mucin Power Essence.',                     N'https://koreashopabc.com/cdn/shop/files/4012254934.jpg?v=1772283417&width=2000', 285000),
(3,  N'CeraVe',         N'Chăm sóc da',  N'Foaming Facial Cleanser',                     N'Sữa rửa mặt CeraVe Foaming Facial Cleanser.',                                N'https://www.shecosmetics.pk/cdn/shop/files/readycera_1024x1024.png?v=1778613752', 295000),
(4,  N'La Roche-Posay', N'Chăm sóc da',  N'Anthelios UVMune 400 Invisible Fluid SPF50+', N'Kem chống nắng La Roche-Posay Anthelios UVMune 400 Invisible Fluid SPF50+.', N'https://b.cdnsbn.com/images/products/xl/27735308101-4.jpg', 425000),
(5,  N'Neutrogena',     N'Chăm sóc da',  N'Hydro Boost Water Gel 50ml',                  N'Gel dưỡng ẩm Neutrogena Hydro Boost Water Gel.',                             N'https://bdpickup.com/public/uploads/images/17-01-2026/696b3497ed39d.jpeg', 320000),
(6,  N'Romand',         N'Chăm sóc môi', N'Juicy Lasting Tint 03 Bare Grape',            N'Son tint rom&nd Juicy Lasting Tint.',                                        N'https://axiastation.ca/cdn/shop/files/1594.webp?v=1760725174&width=1000', 175000),
(7,  N'Laneige',        N'Chăm sóc môi', N'Lip Sleeping Mask Berry 20g',                 N'Mặt nạ ngủ môi Laneige Lip Sleeping Mask Berry.',                            N'https://allpicksus.com/cdn/shop/files/s1966258-main-zoom_jpg.webp?v=1748824991', 350000),
(8,  N'CeraVe',         N'Chăm sóc da',  N'Moisturizing Cream 454g',                     N'Kem dưỡng ẩm CeraVe Moisturizing Cream cho da khô đến rất khô.',             N'https://kalilaeg.com/cdn/shop/files/11798691-6724686227473584-cerave-new.jpg?v=1692483046', 365000),
(9,  N'La Roche-Posay', N'Chăm sóc da',  N'Effaclar Duo+ Acne Corrective Care',          N'Sản phẩm chăm sóc da La Roche-Posay Effaclar Duo+.',                         N'https://i.blogs.es/23b699/11091821-1194568553162186/original.jpeg', 390000),
(10, N'Laneige',        N'Chăm sóc da',  N'Water Sleeping Mask 70ml',                    N'Mặt nạ ngủ dưỡng ẩm Laneige Water Sleeping Mask.',                           N'https://static.thcdn.com/productimg/original/14685928-5205270410417635.jpg', 420000);

-- Kiem tra khong co URL rong hoac bi rut gon ('…' = NCHAR(8230) / '...')
IF EXISTS
(
    SELECT 1
    FROM @Catalog
    WHERE NULLIF(LTRIM(RTRIM(image_url)), N'') IS NULL
       OR image_url LIKE N'%' + NCHAR(8230) + N'%'
       OR image_url LIKE N'%...%'
)
    THROW 50004, N'Co URL anh trong @Catalog bi rong hoac bi rut gon.', 1;

DECLARE @CatalogCount INT = (SELECT COUNT(*) FROM @Catalog);

DECLARE @Rows TABLE
(
    n             INT PRIMARY KEY,
    sku           NVARCHAR(60)   NOT NULL,
    slug          NVARCHAR(240)  NOT NULL,
    category_id   INT            NOT NULL,
    brand_id      INT            NOT NULL,
    product_name  NVARCHAR(220)  NOT NULL,
    description   NVARCHAR(1000) NOT NULL,
    image_url     NVARCHAR(1000) NOT NULL,
    price         DECIMAL(18,2)  NOT NULL
);

;WITH Numbers AS
(
    SELECT TOP (1200) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n
    FROM sys.all_objects a CROSS JOIN sys.all_objects b
),
CatalogNumbered AS
(
    SELECT
        ROW_NUMBER() OVER (ORDER BY product_no) AS rn,
        brand_name, category_name, product_name,
        description, image_url, price_base
    FROM @Catalog
)
INSERT INTO @Rows
(
    n, sku, slug, category_id, brand_id,
    product_name, description, image_url, price
)
SELECT
    n.n,
    CONCAT(N'DEMO-SKU-', RIGHT(CONCAT(N'0000', n.n), 4)),
    CONCAT(N'demo-product-', RIGHT(CONCAT(N'0000', n.n), 4)),
    cat.id,
    br.id,
    CONCAT(c.product_name, N' phiên bản ', RIGHT(CONCAT(N'0000', n.n), 4)),
    c.description,
    c.image_url,
    CAST(c.price_base + ((n.n % 5) * 10000) AS DECIMAL(18,2))
FROM Numbers n
JOIN CatalogNumbered c ON c.rn = ((n.n - 1) % @CatalogCount) + 1
JOIN dbo.Categories cat ON cat.name = c.category_name
JOIN dbo.Brands br ON br.name = c.brand_name;

IF (SELECT COUNT(*) FROM @Rows) <> 1200
    THROW 50003, N'Khong tao du 1.200 san pham. Kiem tra lai ten Categories va Brands trong schema.sql.', 1;

BEGIN TRANSACTION;

-- 1. Cap nhat cac ma DEMO-SKU-0001..1200 da co (bat lai is_active = 1 va gan du anh, hang, danh muc)
UPDATE p
SET
    p.category_id      = r.category_id,
    p.brand_id         = r.brand_id,
    p.name             = r.product_name,
    p.slug             = r.slug,
    p.description      = r.description,
    p.price            = r.price,
    p.compare_at_price = r.price + 20000,
    p.image_url        = r.image_url,
    p.stock_quantity   = 5 + ((r.n * 13) % 196),
    p.is_featured      = CASE WHEN r.n % 11 = 0 THEN 1 ELSE 0 END,
    p.is_active        = 1
FROM dbo.Products p
JOIN @Rows r ON p.sku = r.sku;

-- 2. Them cac ma DEMO-SKU-0001..1200 con thieu (khi nap DB moi)
INSERT INTO dbo.Products
(
    category_id, brand_id, name, slug, sku, description,
    price, compare_at_price, image_url, stock_quantity,
    is_featured, is_active, created_at
)
SELECT
    r.category_id,
    r.brand_id,
    r.product_name,
    r.slug,
    r.sku,
    r.description,
    r.price,
    r.price + 20000,
    r.image_url,
    5 + ((r.n * 13) % 196),
    CASE WHEN r.n % 11 = 0 THEN 1 ELSE 0 END,
    1,
    DATEADD(DAY, -(r.n % 500), SYSUTCDATETIME())
FROM @Rows r
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.Products p WHERE p.sku = r.sku
);

-- 3. Bo sung anh cho cac san pham khac (ngoai 1.200 ma demo) neu bi NULL/rong/URL bi cat
;WITH BrandImages AS
(
    SELECT
        b.id AS brand_id,
        c.image_url,
        ROW_NUMBER() OVER (PARTITION BY b.id ORDER BY c.product_no) AS rn
    FROM dbo.Brands b
    JOIN @Catalog c ON c.brand_name = b.name
)
UPDATE p
SET p.image_url = bi.image_url
FROM dbo.Products p
JOIN BrandImages bi ON bi.brand_id = p.brand_id AND bi.rn = 1
WHERE NULLIF(LTRIM(RTRIM(p.image_url)), N'') IS NULL
   OR p.image_url LIKE N'%' + NCHAR(8230) + N'%'
   OR p.image_url LIKE N'%...%';

COMMIT TRANSACTION;
GO

-- Kiem tra tong hop 1.200 san pham demo
SELECT
    COUNT(*) AS demo_products,
    COUNT(DISTINCT image_url) AS distinct_product_images,
    COUNT(DISTINCT brand_id) AS brands_with_products,
    SUM(CASE WHEN is_featured = 1 THEN 1 ELSE 0 END) AS featured_products,
    SUM(CASE WHEN NULLIF(LTRIM(RTRIM(image_url)), N'') IS NULL
               OR image_url LIKE N'%' + NCHAR(8230) + N'%'
               OR image_url LIKE N'%...%' THEN 1 ELSE 0 END) AS products_with_invalid_image
FROM dbo.Products
WHERE sku LIKE N'DEMO-SKU-[0-9][0-9][0-9][0-9]'
  AND TRY_CONVERT(INT, RIGHT(sku, 4)) BETWEEN 1 AND 1200;

IF (
    SELECT COUNT(*)
    FROM dbo.Products
    WHERE sku LIKE N'DEMO-SKU-[0-9][0-9][0-9][0-9]'
      AND TRY_CONVERT(INT, RIGHT(sku, 4)) BETWEEN 1 AND 1200
) <> 1200
    THROW 50005, N'Du lieu DEMO-SKU chua du 1.200 san pham.', 1;

IF EXISTS
(
    SELECT 1
    FROM dbo.Products
    WHERE sku LIKE N'DEMO-SKU-[0-9][0-9][0-9][0-9]'
      AND TRY_CONVERT(INT, RIGHT(sku, 4)) BETWEEN 1 AND 1200
      AND (NULLIF(LTRIM(RTRIM(image_url)), N'') IS NULL
           OR image_url LIKE N'%' + NCHAR(8230) + N'%'
           OR image_url LIKE N'%...%')
)
    THROW 50006, N'Van con san pham demo thieu hoac sai dinh dang image_url.', 1;

-- Xem thu 12 san pham hien thi dau tien tren trang chu
SELECT TOP 12
    id, sku, name, price, is_featured, image_url
FROM dbo.Products
WHERE sku LIKE N'DEMO-SKU-%'
ORDER BY is_featured DESC, id DESC;
GO
