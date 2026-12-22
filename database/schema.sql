
USE master;
GO

IF DB_ID(N'MakeupStoreBeauty') IS NOT NULL
BEGIN
    ALTER DATABASE MakeupStoreBeauty
    SET SINGLE_USER WITH ROLLBACK IMMEDIATE;

    DROP DATABASE MakeupStoreBeauty;
END
GO

CREATE DATABASE MakeupStoreBeauty;
GO

USE MakeupStoreBeauty;
GO

-- 1. DANH MỤC
CREATE TABLE dbo.Categories (
    id         INT IDENTITY(1,1) PRIMARY KEY,
    name       NVARCHAR(120) NOT NULL,
    slug       NVARCHAR(140) NOT NULL UNIQUE,
    sort_order INT NOT NULL DEFAULT 0,
    is_active  BIT NOT NULL DEFAULT 1
);

-- 2. THƯƠNG HIỆU
CREATE TABLE dbo.Brands (
    id        INT IDENTITY(1,1) PRIMARY KEY,
    name      NVARCHAR(120) NOT NULL UNIQUE,
    slug      NVARCHAR(140) NOT NULL UNIQUE,
    logo_url  NVARCHAR(500) NULL,
    is_active BIT NOT NULL DEFAULT 1
);

-- 3. SẢN PHẨM
CREATE TABLE dbo.Products (
    id               INT IDENTITY(1,1) PRIMARY KEY,
    category_id      INT NOT NULL REFERENCES dbo.Categories(id),
    brand_id         INT NOT NULL REFERENCES dbo.Brands(id),
    name             NVARCHAR(220) NOT NULL,
    slug             NVARCHAR(240) NOT NULL UNIQUE,
    sku              NVARCHAR(60) NOT NULL UNIQUE,
    description      NVARCHAR(MAX) NULL,
    price            DECIMAL(18,2) NOT NULL CHECK (price >= 0),
    compare_at_price DECIMAL(18,2) NULL,
    image_url        NVARCHAR(1000) NULL,
    stock_quantity   INT NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    is_featured      BIT NOT NULL DEFAULT 0,
    is_active        BIT NOT NULL DEFAULT 1,
    created_at       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

-- 4. NGƯỜI DÙNG
CREATE TABLE dbo.Users (
    id             UNIQUEIDENTIFIER NOT NULL
                   CONSTRAINT DF_Users_id DEFAULT NEWID() PRIMARY KEY,
    full_name      NVARCHAR(150) NOT NULL,
    email          NVARCHAR(255) NOT NULL UNIQUE,
    username       NVARCHAR(30) NULL,
    password_hash  NVARCHAR(255) NOT NULL,
    phone          NVARCHAR(30) NULL,
    role           NVARCHAR(20) NOT NULL
                   CONSTRAINT DF_Users_role DEFAULT 'customer',
    is_active      BIT NOT NULL DEFAULT 1,
    email_verified BIT NOT NULL
                   CONSTRAINT DF_Users_email_verified DEFAULT 1,
    created_at     DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE UNIQUE INDEX UX_Users_username
ON dbo.Users(username)
WHERE username IS NOT NULL;

-- 5. CHỜ XÁC MINH OTP ĐĂNG KÝ
CREATE TABLE dbo.PendingRegistrations (
    email          NVARCHAR(255) NOT NULL PRIMARY KEY,
    username       NVARCHAR(30) NULL,
    full_name      NVARCHAR(150) NOT NULL,
    password_hash  NVARCHAR(255) NOT NULL,
    phone          NVARCHAR(30) NULL,
    role           NVARCHAR(20) NOT NULL
                   CONSTRAINT DF_PendingRegistrations_role DEFAULT 'customer',
    otp_hash       NVARCHAR(64) NOT NULL,
    otp_expires_at DATETIME2 NOT NULL,
    attempts       INT NOT NULL DEFAULT 0,
    created_at     DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE UNIQUE INDEX UX_PendingRegistrations_username
ON dbo.PendingRegistrations(username)
WHERE username IS NOT NULL;

-- 6. ĐƠN HÀNG
CREATE TABLE dbo.Orders (
    id                 UNIQUEIDENTIFIER NOT NULL
                       CONSTRAINT DF_Orders_id DEFAULT NEWID() PRIMARY KEY,
    user_id            UNIQUEIDENTIFIER NOT NULL
                       REFERENCES dbo.Users(id),
    total_amount       DECIMAL(18,2) NOT NULL,
    shipping_name      NVARCHAR(150) NOT NULL,
    shipping_phone     NVARCHAR(30) NOT NULL,
    shipping_address   NVARCHAR(500) NOT NULL,
    status             NVARCHAR(30) NOT NULL DEFAULT 'pending',
    payment_status     NVARCHAR(30) NOT NULL DEFAULT 'unpaid',
    payment_method     NVARCHAR(30) NULL,
    inventory_reserved BIT NOT NULL DEFAULT 0,
    paid_at            DATETIME2 NULL,
    created_at         DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

-- 7. CHI TIẾT ĐƠN HÀNG
CREATE TABLE dbo.OrderItems (
    id         BIGINT IDENTITY(1,1) PRIMARY KEY,
    order_id   UNIQUEIDENTIFIER NOT NULL
               REFERENCES dbo.Orders(id),
    product_id INT NOT NULL
               REFERENCES dbo.Products(id),
    quantity   INT NOT NULL CHECK (quantity > 0),
    unit_price DECIMAL(18,2) NOT NULL
);
GO

-- 8. VIEW SẢN PHẨM CỬA HÀNG
CREATE OR ALTER VIEW dbo.vw_StoreProducts AS
SELECT
    p.*,
    b.name AS brand_name,
    c.name AS category_name
FROM dbo.Products p
JOIN dbo.Brands b ON b.id = p.brand_id
JOIN dbo.Categories c ON c.id = p.category_id;
GO

-- 9. DỮ LIỆU DANH MỤC
INSERT dbo.Categories(name, slug, sort_order) VALUES
(N'Chăm sóc da', 'skincare', 1),
(N'Trang điểm', 'makeup', 2),
(N'Chăm sóc tóc', 'haircare', 3),
(N'Nước hoa', 'fragrance', 4),
(N'Chăm sóc cơ thể', 'body-care', 5),
(N'Chăm sóc môi', 'lip-care', 6);

-- 10. DỮ LIỆU THƯƠNG HIỆU
-- Không tạo Fit Me hoặc 3CE.
-- Fit Me là dòng sản phẩm thuộc Maybelline.
INSERT dbo.Brands(name, slug) VALUES
(N'The Ordinary', 'the-ordinary'),
(N'COSRX', 'cosrx'),
(N'CeraVe', 'cerave'),
(N'La Roche-Posay', 'la-roche-posay'),
(N'Neutrogena', 'neutrogena'),
(N'SKIN1004', 'skin1004'),
(N'Beauty of Joseon', 'beauty-of-joseon'),
(N'Romand', 'romand'),
(N'Laneige', 'laneige'),
(N'Cetaphil', 'cetaphil'),
(N'Maybelline', 'maybelline');
GO

-- 11. KIỂM TRA THƯƠNG HIỆU
SELECT id, name, slug
FROM dbo.Brands
ORDER BY id;
GO
