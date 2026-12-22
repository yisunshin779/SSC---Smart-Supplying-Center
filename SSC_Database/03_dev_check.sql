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