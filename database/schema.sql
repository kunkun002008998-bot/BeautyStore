IF DB_ID(N'MakeupStoreBeauty') IS NULL
    CREATE DATABASE MakeupStoreBeauty;
GO
USE MakeupStoreBeauty;
GO

IF OBJECT_ID('dbo.Categories','U') IS NULL
CREATE TABLE dbo.Categories(
 id INT IDENTITY(1,1) PRIMARY KEY,
 name NVARCHAR(120) NOT NULL,
 slug NVARCHAR(140) NOT NULL UNIQUE,
 sort_order INT NOT NULL DEFAULT 0,
 is_active BIT NOT NULL DEFAULT 1
);
IF OBJECT_ID('dbo.Brands','U') IS NULL
CREATE TABLE dbo.Brands(
 id INT IDENTITY(1,1) PRIMARY KEY,
 name NVARCHAR(120) NOT NULL UNIQUE,
 slug NVARCHAR(140) NOT NULL UNIQUE,
 logo_url NVARCHAR(500) NULL,
 is_active BIT NOT NULL DEFAULT 1
);
IF OBJECT_ID('dbo.Products','U') IS NULL
CREATE TABLE dbo.Products(
 id INT IDENTITY(1,1) PRIMARY KEY,
 category_id INT NOT NULL REFERENCES dbo.Categories(id),
 brand_id INT NOT NULL REFERENCES dbo.Brands(id),
 name NVARCHAR(220) NOT NULL,
 slug NVARCHAR(240) NOT NULL UNIQUE,
 sku NVARCHAR(60) NOT NULL UNIQUE,
 description NVARCHAR(MAX) NULL,
 price DECIMAL(18,2) NOT NULL CHECK(price>=0),
 compare_at_price DECIMAL(18,2) NULL,
 image_url NVARCHAR(1000) NULL,
 stock_quantity INT NOT NULL DEFAULT 0 CHECK(stock_quantity>=0),
 is_featured BIT NOT NULL DEFAULT 0,
 is_active BIT NOT NULL DEFAULT 1,
 created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
IF OBJECT_ID('dbo.Users','U') IS NULL
CREATE TABLE dbo.Users(
 id UNIQUEIDENTIFIER NOT NULL PRIMARY KEY,
 full_name NVARCHAR(150) NOT NULL,
 email NVARCHAR(255) NOT NULL UNIQUE,
 password_hash NVARCHAR(255) NOT NULL,
 phone NVARCHAR(30) NULL,
 role NVARCHAR(20) NOT NULL DEFAULT 'customer',
 is_active BIT NOT NULL DEFAULT 1,
 created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
IF OBJECT_ID('dbo.Orders','U') IS NULL
CREATE TABLE dbo.Orders(
 id UNIQUEIDENTIFIER NOT NULL PRIMARY KEY,
 user_id UNIQUEIDENTIFIER NOT NULL REFERENCES dbo.Users(id),
 total_amount DECIMAL(18,2) NOT NULL,
 shipping_name NVARCHAR(150) NOT NULL,
 shipping_phone NVARCHAR(30) NOT NULL,
 shipping_address NVARCHAR(500) NOT NULL,
 status NVARCHAR(30) NOT NULL DEFAULT 'pending',
 payment_status NVARCHAR(30) NOT NULL DEFAULT 'unpaid',
 payment_method NVARCHAR(30) NULL,
 inventory_reserved BIT NOT NULL DEFAULT 0,
 paid_at DATETIME2 NULL,
 created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
IF OBJECT_ID('dbo.OrderItems','U') IS NULL
CREATE TABLE dbo.OrderItems(
 id BIGINT IDENTITY(1,1) PRIMARY KEY,
 order_id UNIQUEIDENTIFIER NOT NULL REFERENCES dbo.Orders(id),
 product_id INT NOT NULL REFERENCES dbo.Products(id),
 quantity INT NOT NULL CHECK(quantity>0),
 unit_price DECIMAL(18,2) NOT NULL
);
GO

CREATE OR ALTER VIEW dbo.vw_StoreProducts AS
SELECT p.*, b.name AS brand_name, c.name AS category_name
FROM dbo.Products p
JOIN dbo.Brands b ON b.id=p.brand_id
JOIN dbo.Categories c ON c.id=p.category_id;
GO

IF NOT EXISTS(SELECT 1 FROM dbo.Categories)
BEGIN
 INSERT dbo.Categories(name,slug,sort_order) VALUES
 (N'Chăm sóc da','skincare',1),(N'Trang điểm','makeup',2),(N'Chăm sóc tóc','haircare',3),
 (N'Nước hoa','fragrance',4),(N'Chăm sóc cơ thể','body-care',5),(N'Chăm sóc môi','lip-care',6);
END;
IF NOT EXISTS(SELECT 1 FROM dbo.Brands)
BEGIN
 INSERT dbo.Brands(name,slug) VALUES
 (N'The Ordinary','the-ordinary'),(N'COSRX','cosrx'),(N'CeraVe','cerave'),
 (N'La Roche-Posay','la-roche-posay'),(N'Neutrogena','neutrogena'),
 (N'Fit Me','fit-me'),(N'SKIN1004','skin1004'),(N'Beauty of Joseon','beauty-of-joseon'),
 (N'Romand','romand'),(N'Laneige','laneige'),(N'Cetaphil','cetaphil'),(N'Maybelline','maybelline');
END;
GO
