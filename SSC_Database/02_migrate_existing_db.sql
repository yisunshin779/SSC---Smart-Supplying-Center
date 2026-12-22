USE ssc_database;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Thêm cột email vào dbo.Accounts
IF COL_LENGTH('dbo.Accounts', 'email') IS NULL
    ALTER TABLE dbo.Accounts ADD email NVARCHAR(255) NULL;
GO

-- 2. Tạo filtered unique index (chạy ở batch riêng sau khi cột email đã tồn tại)
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'ux_accounts_email_not_null' AND object_id = OBJECT_ID('dbo.Accounts')
)
    CREATE UNIQUE INDEX ux_accounts_email_not_null
    ON dbo.Accounts (email)
    WHERE email IS NOT NULL;
GO

-- 3. Đảm bảo Product_Template và Supplier_SKU có đủ cột mới
IF COL_LENGTH('dbo.Product_Template', 'Image_Url') IS NULL
    ALTER TABLE dbo.Product_Template ADD Image_Url NVARCHAR(500) NULL;

IF COL_LENGTH('dbo.Supplier_SKU', 'Image_Url') IS NULL
    ALTER TABLE dbo.Supplier_SKU ADD Image_Url NVARCHAR(500) NULL;

IF COL_LENGTH('dbo.Supplier_SKU', 'Supplier_Username') IS NULL
    ALTER TABLE dbo.Supplier_SKU ADD Supplier_Username NVARCHAR(100) NULL;
GO

-- 4. Bổ sung index phục vụ định tuyến và tra cứu SKU theo xưởng
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'IX_SupplierSKU_Routing' AND object_id = OBJECT_ID('dbo.Supplier_SKU')
)
    CREATE INDEX IX_SupplierSKU_Routing
    ON dbo.Supplier_SKU(Template_ID, Available_Stock, Lead_Time_Days, Base_Cost);

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'IX_SupplierSKU_SupplierUsername' AND object_id = OBJECT_ID('dbo.Supplier_SKU')
)
    CREATE INDEX IX_SupplierSKU_SupplierUsername
    ON dbo.Supplier_SKU(Supplier_Username);
GO

-- 5. Gắn khóa ngoại Orders.Customer_ID -> Accounts.id (chỉ thêm nếu không có dữ liệu mồ côi)
IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = 'FK_Orders_Accounts' AND parent_object_id = OBJECT_ID('dbo.Orders')
)
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM dbo.Orders o
        WHERE NOT EXISTS (SELECT 1 FROM dbo.Accounts a WHERE a.id = o.Customer_ID)
    )
    BEGIN
        ALTER TABLE dbo.Orders
        ADD CONSTRAINT FK_Orders_Accounts
        FOREIGN KEY (Customer_ID) REFERENCES dbo.Accounts(id);
        PRINT N'Đã thêm khóa ngoại FK_Orders_Accounts.';
    END
    ELSE
    BEGIN
        PRINT N'Bỏ qua FK_Orders_Accounts: đang có đơn hàng chứa Customer_ID không tồn tại trong dbo.Accounts.';
    END
END
GO