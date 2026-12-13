USE [MakeupStoreBeauty];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF NOT EXISTS (SELECT 1 FROM dbo.Categories)
    THROW 50001, N'Chua co Categories. Hay chay schema.sql truoc.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.Brands)
    THROW 50002, N'Chua co Brands. Hay chay schema.sql truoc.', 1;

/*
  Cap nhat 1.000 dong DEMO-SKU-0001..DEMO-SKU-1000:
  - Ten san pham duoc thay bang ten dong san pham co that.
  - Gan thuong hieu va danh muc theo tung san pham, khong gan luan phien.
  - Ca 1.000 san pham deu co image_url, anh duoc gan theo dung thuong hieu.
  - Khong can chay them file 02_add_images_1200.sql.
  - Script co the chay lai: UPDATE dong da co, INSERT dong con thieu; khong xoa san pham cu.

  LUU Y TRUNG THUC DU LIEU:
  Danh sach ben duoi gom 17 mau san pham thuoc 11 thuong hieu va URL anh tuong ung.
  1.000 dong demo duoc tao tu cac mau nay; moi dong nhan URL anh cua san pham/thuong hieu
  tuong ung. URL co the lap lai giua cac san pham cung thuong hieu; khong yeu cau 1.000 URL rieng.
  Cac URL moi duoc tim qua Google Hinh anh va dan tu trang nha ban/retailer;
  can kiem tra lai kha nang truy cap cua tung URL.
*/

DECLARE @Catalog TABLE
(
    product_no INT PRIMARY KEY,
    brand_name NVARCHAR(120),
    category_name NVARCHAR(120),
    product_name NVARCHAR(220),
    description NVARCHAR(1000),
    image_url NVARCHAR(1000),
    price_base DECIMAL(18,2)
);

INSERT INTO @Catalog VALUES
(1, N'The Ordinary', N'Chăm sóc da', N'Niacinamide 10% + Zinc 1% Serum', N'Tinh chất The Ordinary Niacinamide 10% + Zinc 1%.', N'https://static.thcdn.com/productimg/960/960/12243648-2075232038854080.jpg', 165000),
(2, N'COSRX', N'Chăm sóc da', N'Advanced Snail 96 Mucin Power Essence 100ml', N'Tinh chất COSRX Advanced Snail 96 Mucin Power Essence.', N'https://koreashopabc.com/cdn/shop/files/4012254934.jpg?v=1772283417&width=2000', 285000),
(3, N'CeraVe', N'Chăm sóc da', N'Foaming Facial Cleanser', N'Sữa rửa mặt CeraVe Foaming Facial Cleanser.', N'https://www.shecosmetics.pk/cdn/shop/files/readycera_1024x1024.png?v=1778613752', 295000),
(4, N'La Roche-Posay', N'Chăm sóc da', N'Anthelios UVMune 400 Invisible Fluid SPF50+', N'Kem chống nắng La Roche-Posay Anthelios UVMune 400 Invisible Fluid SPF50+.', N'https://b.cdnsbn.com/images/products/xl/27735308101-4.jpg', 425000),
(5, N'Neutrogena', N'Chăm sóc da', N'Hydro Boost Water Gel 50ml', N'Gel dưỡng ẩm Neutrogena Hydro Boost Water Gel.', N'https://bdpickup.com/public/uploads/images/17-01-2026/696b3497ed39d.jpeg', 320000),
(6, N'Maybelline', N'Trang điểm', N'Fit Me Matte + Poreless Foundation Makeup', N'Kem nền Maybelline Fit Me Matte + Poreless Foundation.', N'https://cdn.mos.cms.futurecdn.net/whowhatwear/posts/287670/best-drugstore-foundations-for-oily-skin-287670-1591808419699-main.jpg', 245000),
(7, N'SKIN1004', N'Chăm sóc da', N'Madagascar Centella Ampoule 55ml', N'Tinh chất SKIN1004 Madagascar Centella Ampoule.', N'https://www.adorebeauty.com.au/pim_media/000/545/887/SKIN1004_Madagascar_Centella_Ampoule_55ml001.png?fmt=webp&h=772&w=772', 295000),
(8, N'Beauty of Joseon', N'Chăm sóc da', N'Relief Sun: Rice + Probiotics SPF50+ PA++++', N'Kem chống nắng Beauty of Joseon Relief Sun Rice + Probiotics SPF50+ PA++++.', N'https://asianbestsellers.com/cdn/shop/files/beauty-of-joseon-relief-sun-rice-probiotics-beauty-of-joseon4-1735299005_jpg.png?v=1736762260&width=2000', 285000),
(9, N'Romand', N'Chăm sóc môi', N'Juicy Lasting Tint 03 Bare Grape', N'Son tint rom&nd Juicy Lasting Tint.', N'https://axiastation.ca/cdn/shop/files/1594.webp?v=1760725174&width=1000', 175000),
(10, N'Laneige', N'Chăm sóc môi', N'Lip Sleeping Mask Berry 20g', N'Mặt nạ ngủ môi Laneige Lip Sleeping Mask Berry.', N'https://allpicksus.com/cdn/shop/files/s1966258-main-zoom_jpg.webp?v=1748824991', 350000),
(11, N'Cetaphil', N'Chăm sóc da', N'Gentle Skin Cleanser 500ml', N'Sữa rửa mặt dịu nhẹ Cetaphil Gentle Skin Cleanser.', N'https://shop.annam-gourmet.com/pub/media/catalog/product/cache/ee0af4cad0f3673c5271df64bd520339/C/E/CETAPHIL_GENTLE_SKIN_CLEANSER_500ML___3499320013048_8ad8.png', 245000),
(12, N'Maybelline', N'Trang điểm', N'Lash Sensational Sky High Washable Mascara', N'Mascara Maybelline Lash Sensational Sky High.', N'https://www.dischem.co.za/api/catalog/product/3/0/30166967_ebaded4744c080b24f2df83333482050.jpg?image-type=image&store=default', 225000),
(13, N'The Ordinary', N'Chăm sóc da', N'Retinol 0.5% in Squalane 30ml', N'Tinh chất The Ordinary Retinol 0.5% in Squalane.', N'https://media.douglas.lt/medias/zxKayY015853-0-global.jpg?context=bWFzdGVyfGltYWdlc3w3MDI1NnxpbWFnZS9qcGVnfGFHVmxMMmc0TXk4Mk16VTBNVGt3TVRZNE9EZzJNaTk2ZUV0aGVWa3dNVFU0TlROZk1GOW5iRzlpWVd3dWFuQm58MjA0YTIzNjUyZDRiNTQ2MjBiNzExNjg1OWJhYjgwNGJjNzAwYTU2OGUyYjg5NGE5M2VhNzdhMjc3ZDIzOTM0Zg&grid=true', 295000),
(14, N'Laneige', N'Chăm sóc da', N'Water Sleeping Mask 70ml', N'Mặt nạ ngủ dưỡng ẩm Laneige Water Sleeping Mask.', N'https://static.thcdn.com/productimg/original/14685928-5205270410417635.jpg', 420000),
(15, N'La Roche-Posay', N'Chăm sóc da', N'Effaclar Duo+ Acne Corrective Care', N'Sản phẩm chăm sóc da La Roche-Posay Effaclar Duo+.', N'https://i.blogs.es/23b699/11091821-1194568553162186/original.jpeg', 390000),
(16, N'CeraVe', N'Chăm sóc da', N'Hydrating Facial Cleanser 237ml', N'Sữa rửa mặt CeraVe Hydrating Facial Cleanser dành cho da thường đến da khô.', N'https://rokbucket.rokomari.io/ProductNew20190903/260X372/CeraVe_Hydrating_Facial_Cleanser_237ml_U-Cerave-4b5ea-386651.png', 285000),
(17, N'CeraVe', N'Chăm sóc da', N'Moisturizing Cream 454g', N'Kem dưỡng ẩm CeraVe Moisturizing Cream cho da khô đến rất khô.', N'https://kalilaeg.com/cdn/shop/files/11798691-6724686227473584-cerave-new.jpg?v=1692483046', 365000);

DECLARE @Rows TABLE
(
    n INT PRIMARY KEY,
    category_id INT NOT NULL,
    brand_id INT NOT NULL,
    product_name NVARCHAR(220) NOT NULL,
    description NVARCHAR(1000) NOT NULL,
    image_url NVARCHAR(1000) NOT NULL,
    price DECIMAL(18,2) NOT NULL
);

;WITH Numbers AS
(
    SELECT TOP (1000) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n
    FROM sys.all_objects a CROSS JOIN sys.all_objects b
),
Chosen AS
(
    SELECT n.n, c.*
    FROM Numbers n
    JOIN @Catalog c ON c.product_no = ((n.n - 1) % 17) + 1
)
INSERT INTO @Rows (n, category_id, brand_id, product_name, description, image_url, price)
SELECT
    x.n,
    cat.id,
    br.id,
    x.product_name + N' - phiên bản ' + RIGHT(N'0000' + CONVERT(NVARCHAR(4), x.n), 4),
    x.description,
    x.image_url,
    x.price_base + ((x.n % 5) * 10000)
FROM Chosen x
JOIN dbo.Categories cat ON cat.name = x.category_name
JOIN dbo.Brands br ON br.name = x.brand_name;

-- Dung lai neu danh muc/thuong hieu trong DB khong khop ten mau, tranh tao thieu san pham.
IF (SELECT COUNT(*) FROM @Rows) <> 1000
    THROW 50003, N'Khong tao du 1.000 san pham. Hay kiem tra ten Categories va Brands trong database.', 1;

IF EXISTS (SELECT 1 FROM @Rows WHERE NULLIF(LTRIM(RTRIM(image_url)), N'') IS NULL)
    THROW 50004, N'Co san pham chua duoc gan anh.', 1;

-- Neu truoc day da tao 1.200 ma demo, vo hieu hoa cac ma 1001..1200.
-- Khong DELETE de tranh loi khoa ngoai voi dbo.OrderItems va giu nguyen lich su don hang.
UPDATE dbo.Products
SET is_active = 0
WHERE sku LIKE N'DEMO-SKU-[0-9][0-9][0-9][0-9]'
  AND TRY_CONVERT(INT, RIGHT(sku, 4)) BETWEEN 1001 AND 1200;

-- Cap nhat cac ma demo da ton tai, bao gom ca ten va anh cu.
UPDATE p
SET
    p.category_id = r.category_id,
    p.brand_id = r.brand_id,
    p.name = r.product_name,
    p.slug = CONCAT(N'real-product-', RIGHT(N'0000' + CONVERT(NVARCHAR(4), r.n), 4)),
    p.description = r.description,
    p.price = r.price,
    p.compare_at_price = r.price + 20000,
    p.image_url = r.image_url,
    p.stock_quantity = 5 + ((r.n * 13) % 196),
    p.is_featured = CASE WHEN r.n % 10 = 0 THEN 1 ELSE 0 END,
    p.is_active = 1
FROM dbo.Products p
JOIN @Rows r ON p.sku = CONCAT(N'DEMO-SKU-', RIGHT(N'0000' + CONVERT(NVARCHAR(4), r.n), 4));

-- Them cac ma demo chua co.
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
    CONCAT(N'real-product-', RIGHT(N'0000' + CONVERT(NVARCHAR(4), r.n), 4)),
    CONCAT(N'DEMO-SKU-', RIGHT(N'0000' + CONVERT(NVARCHAR(4), r.n), 4)),
    r.description,
    r.price,
    r.price + 20000,
    r.image_url,
    5 + ((r.n * 13) % 196),
    CASE WHEN r.n % 10 = 0 THEN 1 ELSE 0 END,
    1,
    DATEADD(DAY, -(r.n % 500), SYSUTCDATETIME())
FROM @Rows r
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.Products p
    WHERE p.sku = CONCAT(N'DEMO-SKU-', RIGHT(N'0000' + CONVERT(NVARCHAR(4), r.n), 4))
);

-- BO SUNG ANH CHO CAC SAN PHAM CU KHAC DANG THIEU ANH.
-- Chi gan anh theo dung thuong hieu da co trong @Catalog; khong ghi de anh san pham da co.
;WITH BrandImages AS
(
    SELECT
        b.id AS brand_id,
        c.image_url,
        ROW_NUMBER() OVER (PARTITION BY b.id ORDER BY c.product_no) AS rn
    FROM dbo.Brands b
    JOIN @Catalog c ON c.brand_name = b.name
    WHERE NULLIF(LTRIM(RTRIM(c.image_url)), N'') IS NOT NULL
)
UPDATE p
SET p.image_url = bi.image_url
FROM dbo.Products p
JOIN BrandImages bi ON bi.brand_id = p.brand_id AND bi.rn = 1
WHERE NULLIF(LTRIM(RTRIM(p.image_url)), N'') IS NULL;
GO

-- Kiem tra 1.000 san pham demo.
SELECT
    COUNT(*) AS demo_products,
    COUNT(DISTINCT name) AS distinct_demo_names,
    COUNT(image_url) AS products_with_image_url,
    COUNT(DISTINCT image_url) AS distinct_product_images,
    COUNT(DISTINCT brand_id) AS brands_with_products,
    SUM(CASE WHEN NULLIF(LTRIM(RTRIM(image_url)), N'') IS NULL THEN 1 ELSE 0 END) AS products_without_image
FROM dbo.Products
WHERE sku LIKE N'DEMO-SKU-[0-9][0-9][0-9][0-9]'
  AND TRY_CONVERT(INT, RIGHT(sku, 4)) BETWEEN 1 AND 1000;

-- Kiem tra cuoi cung: bat buoc ca 1.000 ma demo deu co URL anh.
IF (
    SELECT COUNT(*)
    FROM dbo.Products
    WHERE sku LIKE N'DEMO-SKU-[0-9][0-9][0-9][0-9]'
      AND TRY_CONVERT(INT, RIGHT(sku, 4)) BETWEEN 1 AND 1000
) <> 1000
    THROW 50005, N'Du lieu DEMO-SKU chua du 1.000 san pham.', 1;

IF EXISTS
(
    SELECT 1
    FROM dbo.Products
    WHERE sku LIKE N'DEMO-SKU-[0-9][0-9][0-9][0-9]'
      AND TRY_CONVERT(INT, RIGHT(sku, 4)) BETWEEN 1 AND 1000
      AND NULLIF(LTRIM(RTRIM(image_url)), N'') IS NULL
)
    THROW 50006, N'Van con san pham demo thieu image_url.', 1;

-- Liet ke san pham con thieu anh tren TOAN BO bang Products (ngoai 1.000 ma demo neu co).
SELECT
    p.id AS product_id,
    p.sku,
    p.name AS product_name,
    b.name AS brand_name
FROM dbo.Products p
LEFT JOIN dbo.Brands b ON b.id = p.brand_id
WHERE NULLIF(LTRIM(RTRIM(p.image_url)), N'') IS NULL
ORDER BY b.name, p.name;
GO
