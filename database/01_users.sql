USE [MakeupStoreBeauty];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;

-- Tao them 1.200 tai khoan demo. Email @demo.makeupstore.local la du lieu gia lap.
-- password_hash la chuoi placeholder, khong phai mat khau bcrypt hop le de dang nhap.
;WITH N AS
(
    SELECT TOP (1200) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n
    FROM sys.all_objects a CROSS JOIN sys.all_objects b
)
INSERT INTO dbo.Users
(
    id, full_name, email, password_hash, phone, role, is_active, created_at
)
SELECT
    NEWID(),
    CONCAT(
        CASE (n % 12)
            WHEN 0 THEN N'Nguyễn' WHEN 1 THEN N'Trần' WHEN 2 THEN N'Lê'
            WHEN 3 THEN N'Phạm' WHEN 4 THEN N'Hoàng' WHEN 5 THEN N'Phan'
            WHEN 6 THEN N'Vũ' WHEN 7 THEN N'Đặng' WHEN 8 THEN N'Bùi'
            WHEN 9 THEN N'Đỗ' WHEN 10 THEN N'Ngô' ELSE N'Dương'
        END,
        N' ',
        CASE (n % 10)
            WHEN 0 THEN N'Minh' WHEN 1 THEN N'Anh' WHEN 2 THEN N'Hoàng'
            WHEN 3 THEN N'Thảo' WHEN 4 THEN N'Ngọc' WHEN 5 THEN N'Tuấn'
            WHEN 6 THEN N'Phương' WHEN 7 THEN N'Hương' WHEN 8 THEN N'Gia'
            ELSE N'Khánh'
        END,
        N' ',
        CASE (n % 15)
            WHEN 0 THEN N'An' WHEN 1 THEN N'Bình' WHEN 2 THEN N'Chi'
            WHEN 3 THEN N'Dũng' WHEN 4 THEN N'Giang' WHEN 5 THEN N'Hà'
            WHEN 6 THEN N'Lan' WHEN 7 THEN N'Long' WHEN 8 THEN N'Mai'
            WHEN 9 THEN N'Nam' WHEN 10 THEN N'Phúc' WHEN 11 THEN N'Quỳnh'
            WHEN 12 THEN N'Sơn' WHEN 13 THEN N'Trang' ELSE N'Vy'
        END
    ),
    CONCAT(N'demo.user', RIGHT(CONCAT(N'0000', n), 4), N'@demo.makeupstore.local'),
    N'DEMO_ONLY_NOT_A_VALID_BCRYPT_HASH',
    CONCAT('09', RIGHT(CONCAT('00000000', 10000000 + n), 8)),
    N'customer',
    CASE WHEN n % 23 = 0 THEN 0 ELSE 1 END,
    DATEADD(DAY, -(n % 730), SYSUTCDATETIME())
FROM N
WHERE NOT EXISTS
(
    SELECT 1
    FROM dbo.Users u
    WHERE u.email = CONCAT(N'demo.user', RIGHT(CONCAT(N'0000', n), 4), N'@demo.makeupstore.local')
);
GO

SELECT COUNT(*) AS demo_users
FROM dbo.Users
WHERE email LIKE N'demo.user%@demo.makeupstore.local';
GO
