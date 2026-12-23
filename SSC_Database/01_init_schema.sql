IF DB_ID('ssc_database') IS NULL
BEGIN
    CREATE DATABASE ssc_database;
END
GO

USE ssc_database;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Bảng tài khoản (khớp Account.java — Giai đoạn 1 & 2)
IF OBJECT_ID('dbo.Accounts', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Accounts (
        id             INT IDENTITY(1,1) PRIMARY KEY,
        username       NVARCHAR(50)  NOT NULL,
        password       NVARCHAR(255) NOT NULL,
        role           VARCHAR(20)   NOT NULL,
        email          NVARCHAR(255) NULL,
        full_name      NVARCHAR(120) NULL,
        enabled        BIT           NOT NULL CONSTRAINT DF_Accounts_Enabled DEFAULT 1,
        email_verified BIT           NOT NULL CONSTRAINT DF_Accounts_EmailVerified DEFAULT 1,
        created_at     DATETIME2     NOT NULL CONSTRAINT DF_Accounts_CreatedAt DEFAULT GETDATE(),
        CONSTRAINT UQ_Accounts_Username UNIQUE (username),
        CONSTRAINT CK_Accounts_Role CHECK (role IN ('ROLE_CUSTOMER', 'ROLE_ADMIN', 'ROLE_SUPPLIER'))
    );
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'ux_accounts_email_not_null' AND object_id = OBJECT_ID('dbo.Accounts')
)
    CREATE UNIQUE INDEX ux_accounts_email_not_null
    ON dbo.Accounts (email)
    WHERE email IS NOT NULL;

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'ux_accounts_single_admin' AND object_id = OBJECT_ID('dbo.Accounts')
)
    CREATE UNIQUE INDEX ux_accounts_single_admin
    ON dbo.Accounts (role)
    WHERE role = 'ROLE_ADMIN';
GO

-- 2. Mẫu thiết bị chuẩn trên sàn (dùng chung cho nhiều xưởng)
IF OBJECT_ID('dbo.Product_Template', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Product_Template (
        Template_ID   INT IDENTITY(1,1) PRIMARY KEY,
        Template_Name NVARCHAR(255) NOT NULL,
        Category      NVARCHAR(100) NOT NULL,
        Base_Specs    NVARCHAR(MAX) NULL,
        Image_Url     NVARCHAR(500) NULL,
        Created_At    DATETIME2     NOT NULL DEFAULT GETDATE()
    );
END
GO

-- 3. SKU nguồn cung riêng của từng xưởng (C2M)
IF OBJECT_ID('dbo.Supplier_SKU', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Supplier_SKU (
        SKU_ID              INT IDENTITY(1,1) PRIMARY KEY,
        Template_ID         INT           NOT NULL,
        Supplier_Username   NVARCHAR(100) NULL,
        Supplier_Name       NVARCHAR(255) NOT NULL,
        Base_Cost           DECIMAL(18,2) NOT NULL CHECK (Base_Cost > 0),
        Available_Stock     INT           NOT NULL DEFAULT 0 CHECK (Available_Stock >= 0),
        In_Production_Stock INT           NOT NULL DEFAULT 0 CHECK (In_Production_Stock >= 0),
        Lead_Time_Days      INT           NOT NULL DEFAULT 1 CHECK (Lead_Time_Days >= 1),
        Image_Url           NVARCHAR(500) NULL,
        Last_Updated        DATETIME2     NOT NULL DEFAULT GETDATE(),
        CONSTRAINT FK_SupplierSKU_Template
            FOREIGN KEY (Template_ID) REFERENCES dbo.Product_Template(Template_ID)
    );
END
GO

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

-- 4. Đơn hàng cha (khớp Order.java)
IF OBJECT_ID('dbo.Orders', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Orders (
        Order_ID    INT IDENTITY(1,1) PRIMARY KEY,
        Customer_ID INT           NOT NULL,
        Total_Cost  DECIMAL(18,2) NOT NULL DEFAULT 0,
        Status      VARCHAR(30)   NOT NULL DEFAULT 'PENDING',
        Created_At  DATETIME2     NOT NULL DEFAULT GETDATE(),
        CONSTRAINT FK_Orders_Accounts
            FOREIGN KEY (Customer_ID) REFERENCES dbo.Accounts(id)
    );
END
GO

-- 5. Chi tiết từng lệnh gia công con (tách đơn đa xưởng & hủy theo mục)
IF OBJECT_ID('dbo.Order_Items', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Order_Items (
        Item_ID            INT IDENTITY(1,1) PRIMARY KEY,
        Order_ID           INT           NOT NULL,
        SKU_ID             INT           NOT NULL,
        Template_ID        INT           NOT NULL,
        Quantity           INT           NOT NULL CHECK (Quantity > 0),
        Max_Lead_Time_Days INT           NOT NULL CHECK (Max_Lead_Time_Days > 0),
        Unit_Cost          DECIMAL(18,2) NOT NULL,
        Subtotal           DECIMAL(18,2) NOT NULL,
        Item_Status        VARCHAR(30)   NOT NULL DEFAULT 'PENDING',
        Updated_At         DATETIME2     NOT NULL DEFAULT GETDATE(),
        CONSTRAINT FK_OrderItems_Orders   FOREIGN KEY (Order_ID)    REFERENCES dbo.Orders(Order_ID),
        CONSTRAINT FK_OrderItems_SKU      FOREIGN KEY (SKU_ID)      REFERENCES dbo.Supplier_SKU(SKU_ID),
        CONSTRAINT FK_OrderItems_Template FOREIGN KEY (Template_ID) REFERENCES dbo.Product_Template(Template_ID)
    );
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'IX_OrderItems_OrderId' AND object_id = OBJECT_ID('dbo.Order_Items')
)
    CREATE INDEX IX_OrderItems_OrderId ON dbo.Order_Items(Order_ID);

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'IX_OrderItems_SkuId' AND object_id = OBJECT_ID('dbo.Order_Items')
)
    CREATE INDEX IX_OrderItems_SkuId ON dbo.Order_Items(SKU_ID);
GO