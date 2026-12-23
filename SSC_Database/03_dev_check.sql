USE ssc_database;
GO

-- 1. Kiểm tra toàn bộ bảng, cột, kiểu dữ liệu thực tế trong DB
SELECT
    t.name AS TableName,
    c.column_id AS ColOrder,
    c.name AS ColumnName,
    ty.name AS DataType,
    c.max_length AS MaxLength,
    c.is_nullable AS IsNullable
FROM sys.tables t
JOIN sys.columns c ON t.object_id = c.object_id
JOIN sys.types ty ON c.user_type_id = ty.user_type_id
ORDER BY t.name, c.column_id;
GO

-- 2. Kiểm tra danh sách tài khoản (không in password hash)
SELECT id, username, role, email
FROM dbo.Accounts
ORDER BY id;
GO

-- 3. Kiểm tra mẫu sản phẩm và ảnh đại diện chung
SELECT Template_ID, Template_Name, Category, Image_Url, Created_At
FROM dbo.Product_Template
ORDER BY Template_ID;
GO

-- 4. Kiểm tra SKU, tồn kho, giá, hạn giao và ảnh riêng
SELECT SKU_ID, Template_ID, Supplier_Name, Supplier_Username,
       Base_Cost, Available_Stock, In_Production_Stock, Lead_Time_Days, Image_Url
FROM dbo.Supplier_SKU
ORDER BY Template_ID, SKU_ID;
GO

-- 5. Kiểm tra đơn hàng kèm tài khoản khách và các lệnh gia công con
SELECT
    o.Order_ID,
    o.Customer_ID,
    a.username AS Customer_Username,
    o.Status AS Order_Status,
    o.Total_Cost,
    oi.Item_ID,
    p.Template_Name,
    s.Supplier_Name,
    s.Supplier_Username,
    oi.Quantity,
    oi.Max_Lead_Time_Days,
    oi.Unit_Cost,
    oi.Subtotal,
    oi.Item_Status
FROM dbo.Orders o
LEFT JOIN dbo.Accounts a ON a.id = o.Customer_ID
LEFT JOIN dbo.Order_Items oi ON oi.Order_ID = o.Order_ID
LEFT JOIN dbo.Supplier_SKU s ON s.SKU_ID = oi.SKU_ID
LEFT JOIN dbo.Product_Template p ON p.Template_ID = oi.Template_ID
ORDER BY o.Order_ID DESC, oi.Item_ID ASC;
GO

-- 6. Kiểm tra index hiện có (xác nhận ux_accounts_email_not_null có HasFilter = 1)
SELECT
    t.name AS TableName,
    i.name AS IndexName,
    i.is_unique AS IsUnique,
    i.has_filter AS HasFilter,
    i.filter_definition AS FilterDef
FROM sys.indexes i
JOIN sys.tables t ON i.object_id = t.object_id
WHERE i.name IS NOT NULL
ORDER BY t.name, i.name;
GO

USE ssc_database;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH('dbo.Accounts', 'email') IS NULL
    ALTER TABLE dbo.Accounts ADD email NVARCHAR(255) NULL;

IF COL_LENGTH('dbo.Accounts', 'full_name') IS NULL
    ALTER TABLE dbo.Accounts ADD full_name NVARCHAR(120) NULL;

IF COL_LENGTH('dbo.Accounts', 'enabled') IS NULL
    ALTER TABLE dbo.Accounts
        ADD enabled BIT NOT NULL CONSTRAINT DF_Accounts_Enabled DEFAULT 1;

IF COL_LENGTH('dbo.Accounts', 'created_at') IS NULL
    ALTER TABLE dbo.Accounts
        ADD created_at DATETIME2 NOT NULL CONSTRAINT DF_Accounts_CreatedAt DEFAULT GETDATE();
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'ux_accounts_email_not_null' AND object_id = OBJECT_ID('dbo.Accounts')
)
    CREATE UNIQUE INDEX ux_accounts_email_not_null
    ON dbo.Accounts (email)
    WHERE email IS NOT NULL;
GO

-- Gán email cho admin (kiểm tra trước nếu username admin khác 'admin')
UPDATE dbo.Accounts
SET email = N'anhuydao77@gmail.com'
WHERE role = 'ROLE_ADMIN'
  AND username = N'admin'
  AND NOT EXISTS (
      SELECT 1 FROM dbo.Accounts WHERE email = N'anhuydao77@gmail.com'
  );
GO

SELECT id, username, full_name, role, email, enabled, created_at
FROM dbo.Accounts
ORDER BY id;
GO

USE ssc_database;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH('dbo.Accounts', 'email_verified') IS NULL
    ALTER TABLE dbo.Accounts
        ADD email_verified BIT NOT NULL
            CONSTRAINT DF_Accounts_EmailVerified DEFAULT 1;
GO

SELECT id, username, role, email, enabled, email_verified
FROM dbo.Accounts
ORDER BY id;
GO

USE ssc_database;
SELECT id, username, role, email, enabled, email_verified
FROM dbo.Accounts
ORDER BY id;

BEGIN TRY
    BEGIN TRAN;

    -- Gỡ email khỏi tài khoản ROLE_CUSTOMER đang chiếm giữ
    UPDATE dbo.Accounts
    SET email = NULL
    WHERE email = N'anhuydao77@gmail.com'
      AND role = 'ROLE_CUSTOMER';

    -- Gán lại email và xác nhận đã xác thực cho admin_ssc
    UPDATE dbo.Accounts
    SET email = N'anhuydao77@gmail.com',
        email_verified = 1
    WHERE username = N'admin_ssc'
      AND role = 'ROLE_ADMIN';

    IF @@ROWCOUNT = 0
        THROW 50001, N'Không tìm thấy tài khoản ROLE_ADMIN có username là admin_ssc.', 1;

    COMMIT TRAN;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRAN;
    THROW;
END CATCH;
GO

-- Đối chiếu lại toàn bộ thay đổi
SELECT id, username, role, email, enabled, email_verified
FROM dbo.Accounts
WHERE role = 'ROLE_ADMIN'
   OR username = N'admin_ssc'
   OR email = N'anhuydao77@gmail.com';
GO