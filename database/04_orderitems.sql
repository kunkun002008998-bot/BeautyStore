USE [MakeupStoreBeauty];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF (SELECT COUNT(*) FROM dbo.Orders o
    JOIN dbo.Users u ON u.id = o.user_id
    WHERE u.email LIKE N'demo.user%@demo.makeupstore.local') < 1200
    THROW 50021, N'Can co 1.200 don hang demo. Hay chay 03_orders.sql truoc.', 1;

;WITH N AS
(
    SELECT TOP (1200) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n
    FROM sys.all_objects a CROSS JOIN sys.all_objects b
),
L AS
(
    SELECT n.n, v.line_no,
           CONVERT(UNIQUEIDENTIFIER, HASHBYTES('MD5', CONCAT('DEMO-ORDER-', n.n))) AS order_id,
           CONCAT(
               N'DEMO-SKU-',
               RIGHT(CONCAT(N'0000', (((n.n * 3 + v.line_no - 2) % 1200) + 1)), 4)
           ) AS sku,
           1 + ((n.n + v.line_no) % 3) AS quantity
    FROM N n
    CROSS JOIN (VALUES (1), (2), (3)) v(line_no)
)
INSERT INTO dbo.OrderItems(order_id, product_id, quantity, unit_price)
SELECT
    l.order_id,
    p.id,
    l.quantity,
    p.price
FROM L l
JOIN dbo.Orders o ON o.id = l.order_id
JOIN dbo.Products p ON p.sku = l.sku
WHERE NOT EXISTS
(
    SELECT 1
    FROM dbo.OrderItems oi
    WHERE oi.order_id = l.order_id
      AND oi.product_id = p.id
);
GO

-- Kiem tra: moi don demo co 3 dong chi tiet; tong tien chi tiet khop Orders.total_amount.
SELECT
    COUNT(DISTINCT o.id) AS demo_orders,
    COUNT(oi.id) AS demo_order_items,
    SUM(CASE WHEN x.item_total = o.total_amount THEN 0 ELSE 1 END) AS orders_with_total_mismatch
FROM dbo.Orders o
JOIN dbo.Users u ON u.id = o.user_id
JOIN dbo.OrderItems oi ON oi.order_id = o.id
CROSS APPLY
(
    SELECT SUM(CAST(oi2.quantity * oi2.unit_price AS DECIMAL(18,2))) AS item_total
    FROM dbo.OrderItems oi2
    WHERE oi2.order_id = o.id
) x
WHERE u.email LIKE N'demo.user%@demo.makeupstore.local';
GO
