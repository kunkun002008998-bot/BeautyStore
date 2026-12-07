USE MakeupStoreBeauty;
GO

-- Thêm username cho tài khoản
IF COL_LENGTH('dbo.Users', 'username') IS NULL
BEGIN
    ALTER TABLE dbo.Users
    ADD username NVARCHAR(50) NULL;
END;
GO

-- Đánh dấu email đã xác minh.
-- Tài khoản cũ được mặc định là đã xác minh.
IF COL_LENGTH('dbo.Users', 'email_verified') IS NULL
BEGIN
    ALTER TABLE dbo.Users
    ADD email_verified BIT NOT NULL
        CONSTRAINT DF_Users_email_verified DEFAULT 1;
END;
GO

-- Tạo unique index cho username
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'UX_Users_username'
      AND object_id = OBJECT_ID('dbo.Users')
)
BEGIN
    CREATE UNIQUE INDEX UX_Users_username
    ON dbo.Users(username)
    WHERE username IS NOT NULL;
END;
GO

-- Bảng lưu thông tin đăng ký đang chờ xác minh
IF OBJECT_ID('dbo.PendingRegistrations', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PendingRegistrations (
        email NVARCHAR(255) NOT NULL PRIMARY KEY,
        username NVARCHAR(50) NOT NULL,
        full_name NVARCHAR(150) NOT NULL,
        password_hash NVARCHAR(255) NOT NULL,
        phone NVARCHAR(30) NULL,

        otp_hash NVARCHAR(64) NOT NULL,
        otp_expires_at DATETIME2 NOT NULL,

        attempts INT NOT NULL DEFAULT 0,
        created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

        CONSTRAINT UQ_PendingRegistrations_username
            UNIQUE(username)
    );
END;
GO