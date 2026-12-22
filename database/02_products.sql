
USE [MakeupStoreBeauty];
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    --------------------------------------------------
    -- 1. KIỂM TRA BRANDS VÀ CATEGORIES
    --------------------------------------------------

    IF NOT EXISTS (SELECT 1 FROM dbo.Brands)
        THROW 50001, N'Bảng Brands chưa có dữ liệu.', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.Categories)
        THROW 50002, N'Bảng Categories chưa có dữ liệu.', 1;


    --------------------------------------------------
    -- 2. DANH SÁCH 55 SẢN PHẨM
    -- image_url: giữ nguyên 10 link đầu, các link còn lại để trống
    -- description: mô tả riêng cho từng sản phẩm
    --------------------------------------------------

    DECLARE @Catalog TABLE (
        id INT IDENTITY(1,1) PRIMARY KEY,
        brand_slug NVARCHAR(100),
        category_slug NVARCHAR(100),
        product_name NVARCHAR(255),
        base_price DECIMAL(18,2),
        image_url NVARCHAR(1000),
        description NVARCHAR(MAX)
    );

    INSERT INTO @Catalog (
        brand_slug,
        category_slug,
        product_name,
        base_price,
        image_url,
        description
    )
    VALUES

    -- THE ORDINARY
    (N'the-ordinary', N'skincare', N'Niacinamide 10% + Zinc 1% Serum', 165000,
     N'https://product.hstatic.net/200000617989/product/anh-03_d8b36e207c6e49209b3742eae52822a6_1024x1024.png',
     N'Serum chứa Niacinamide 10% và Zinc 1%, hỗ trợ kiểm soát dầu thừa, cải thiện vẻ ngoài của lỗ chân lông và giúp da trông đều màu hơn. Phù hợp hơn với da dầu, da hỗn hợp và da có xu hướng nổi mụn. Kết cấu serum lỏng nhẹ. Da nhạy cảm nên thử trước trên vùng da nhỏ.'),

    (N'the-ordinary', N'skincare', N'Hyaluronic Acid 2% + B5 Serum', 190000,
     N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRZ23_w-Gr5Rrs-ivnJwJWpV_EcUhBfHgEsoZ3Ys11Uhg&s=10',
     N'Serum cấp ẩm với Hyaluronic Acid và Vitamin B5, giúp da mềm mại và hạn chế cảm giác khô căng. Phù hợp với da thường, da khô và da thiếu nước. Kết cấu serum hơi sánh, nên dùng trên da hơi ẩm và khóa ẩm bằng kem dưỡng.'),

    (N'the-ordinary', N'skincare', N'Glycolic Acid 7% Exfoliating Toner', 280000,
     N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRdkRtavfVoP-hNbXZSLJLWSh8Lhl8rT9TMzY4cYfp4vg&s=10',
     N'Toner tẩy tế bào chết hóa học chứa Glycolic Acid 7%, hỗ trợ loại bỏ tế bào chết trên bề mặt và cải thiện vẻ ngoài của làn da xỉn màu. Phù hợp hơn với da thường, da hỗn hợp và da dầu đã quen với acid. Không nên dùng quá thường xuyên; cần chống nắng ban ngày và tránh dùng trên da đang kích ứng.'),

    (N'the-ordinary', N'skincare', N'Salicylic Acid 2% Solution', 210000,
     N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSJLFTDj1BS49YLJwuLBXQ5-P314UgfDu5bIus7WnuzmA&s=10',
     N'Serum chứa Salicylic Acid 2%, hỗ trợ làm sạch lỗ chân lông và cải thiện tình trạng mụn đầu đen, mụn do bít tắc. Phù hợp hơn với da dầu và da hỗn hợp thiên dầu. Có thể gây khô hoặc châm chích ở da nhạy cảm; nên bắt đầu với tần suất thấp.'),

    (N'the-ordinary', N'skincare', N'Natural Moisturizing Factors + HA', 220000,
     N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSIPY4Bpy-hrMYmqcgOrAE6ynlnAD3rncwTvGR6-5QZIg&s=10',
     N'Kem dưỡng chứa các thành phần giữ ẩm tự nhiên và Hyaluronic Acid, giúp bổ sung độ ẩm và duy trì hàng rào bảo vệ da. Phù hợp với da thường, da hỗn hợp và da khô nhẹ. Kết cấu kem dưỡng dễ sử dụng hằng ngày.'),

    -- COSRX
    (N'cosrx', N'skincare', N'Advanced Snail 96 Mucin Power Essence', 285000,
     N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSYJf0Uw0X4ZGhFKPYbxpnG95KkOq-o__2mrV8Dn9059g&s=10',
     N'Tinh chất chứa 96% dịch nhầy ốc sên, hỗ trợ cấp ẩm, làm mềm và cải thiện cảm giác da khô ráp. Phù hợp với da thường, da khô và da thiếu nước. Kết cấu hơi dai và có độ nhớt đặc trưng, thấm dần trên da.'),

    (N'cosrx', N'skincare', N'Low pH Good Morning Gel Cleanser', 190000,
     N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR9eK5U03LW2hOty68O7_poi3JLemA-cUzyWBYpaWqbtQ&s=10',
     N'Sữa rửa mặt dạng gel có độ pH thấp, giúp làm sạch bụi bẩn và dầu thừa trên da. Phù hợp hơn với da thường, da dầu và da hỗn hợp. Da khô hoặc nhạy cảm nên chú ý cảm giác căng sau khi rửa và điều chỉnh tần suất nếu cần.'),

    (N'cosrx', N'skincare', N'BHA Blackhead Power Liquid', 320000,
     N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSJaUN2ajvppfztwqKaG36nIEAnbCyqJpaeLsN7vib2fA&s',
     N'Tinh chất tẩy tế bào chết chứa BHA, hỗ trợ làm sạch lỗ chân lông và cải thiện mụn đầu đen, bề mặt da sần. Phù hợp hơn với da dầu và da hỗn hợp thiên dầu. Nên bắt đầu từ tần suất thấp, dưỡng ẩm đầy đủ và sử dụng kem chống nắng.'),

    (N'cosrx', N'skincare', N'Aloe Soothing Sun Cream SPF50+', 230000,
     N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRMIzKlWCUZByOjv3VE8g8HgVA-TVaX_FGqM3YZD-NB6A&s',
     N'Kem chống nắng SPF50+ có chiết xuất lô hội, hỗ trợ bảo vệ da trước tác động của tia UV và bổ sung cảm giác ẩm dịu. Phù hợp với da thường và da khô; da dầu nên thử kết cấu thực tế trước khi dùng. Cần thoa đủ lượng và thoa lại khi cần.'),

    (N'cosrx', N'skincare', N'Advanced Snail 92 All in One Cream', 310000,
     N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSfjnGGJJobthtirOx2XXgfPNA_qHi-nQhYtAe0mCMB0g&s=10',
     N'Kem dưỡng chứa 92% dịch nhầy ốc sên, hỗ trợ cấp ẩm và làm mềm bề mặt da. Phù hợp với da thường, da khô và da thiếu nước. Kết cấu dạng gel-cream hơi dai, có thể dùng trong chu trình dưỡng da sáng hoặc tối.'),

    -- CERAVE
    (N'cerave', N'skincare', N'Foaming Facial Cleanser', 295000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRYI5bJlwExEtQDavgxSDEHOZHtnIUCEqiPtc69ndeOKg&s=10',
     N'Sữa rửa mặt tạo bọt với Ceramides và Niacinamide, giúp làm sạch dầu thừa và bụi bẩn mà vẫn hỗ trợ duy trì hàng rào bảo vệ da. Phù hợp hơn với da thường, da dầu và da hỗn hợp. Da khô có thể cần thêm kem dưỡng sau khi rửa.'),

    (N'cerave', N'skincare', N'Hydrating Facial Cleanser', 295000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSBkalT8XWaMLZgfeapuefcxIxhSSP0uk3TgZW7EjoRvQ&s=10',
     N'Sữa rửa mặt dịu nhẹ với Ceramides và Hyaluronic Acid, giúp làm sạch mà không tạo cảm giác khô căng quá mức. Phù hợp hơn với da thường đến da khô và da thiếu nước. Kết cấu dạng kem, ít tạo bọt.'),

    (N'cerave', N'skincare', N'SA Smoothing Cleanser', 350000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSHdjJ71Zv7lBX9xy6MSEX2Z6N9U-n295wgCwQLGAazOA&s=10',
     N'Sữa rửa mặt chứa Salicylic Acid và Ceramides, hỗ trợ làm sạch tế bào chết và cải thiện cảm giác da sần. Phù hợp hơn với da dầu, da hỗn hợp và da có bề mặt thô ráp. Da nhạy cảm nên thử trước và tránh kết hợp quá nhiều sản phẩm tẩy tế bào chết.'),

    (N'cerave', N'skincare', N'Moisturising Cream', 380000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR5LVMHkxLuCu_JsuJlI52itGuMYCEQ2ymR7gnYeP5TWg&s=10',
     N'Kem dưỡng giàu độ ẩm với Ceramides và Hyaluronic Acid, hỗ trợ củng cố hàng rào bảo vệ da và giảm cảm giác khô ráp. Phù hợp với da khô, da rất khô và vùng da dễ mất nước. Kết cấu kem tương đối đặc.'),

    (N'cerave', N'skincare', N'PM Facial Moisturising Lotion', 390000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSnDlv1O1BuSjCIVH_xr1EI3OECFdb_xND0B-asPziwIA&s=10',
     N'Kem dưỡng ban đêm dạng lotion với Ceramides, Hyaluronic Acid và Niacinamide, hỗ trợ cấp ẩm và duy trì hàng rào bảo vệ da. Phù hợp với da thường, da hỗn hợp và da dầu thiếu ẩm. Kết cấu tương đối nhẹ, dễ dùng vào buổi tối.'),

    -- LA ROCHE-POSAY
    (N'la-roche-posay', N'skincare', N'Cicaplast Baume B5+', 420000, N'https://cdn.nhathuoclongchau.com.vn/unsafe/2560x0/filters:quality(90):format(webp)/IMG_9630_68718cffd2.jpg',
     N'Kem dưỡng phục hồi với Panthenol và Madecassoside, hỗ trợ làm dịu cảm giác khô căng và chăm sóc vùng da bị tổn thương nhẹ. Phù hợp với da khô, da nhạy cảm hoặc da đang cần chăm sóc hàng rào bảo vệ. Kết cấu balm khá đặc, nên thoa lượng vừa đủ.'),

    (N'la-roche-posay', N'skincare', N'Effaclar Duo+M', 450000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQnAyXqr__uN6Da2SZO_OEd0Odg7KKDK-PaQaeRuSlgkoqSzf-BfAYESHY&s=10',
     N'Sản phẩm chăm sóc da mụn, hỗ trợ cải thiện tình trạng bít tắc, nốt mụn và vết thâm sau mụn. Phù hợp hơn với da dầu, da hỗn hợp và da có xu hướng nổi mụn. Da nhạy cảm nên thử trước trên vùng nhỏ và kết hợp dưỡng ẩm phù hợp.'),

    (N'la-roche-posay', N'skincare', N'Anthelios UVMune 400 Invisible Fluid SPF50+', 490000, N'https://images.clinikally.com/prod/medusa/9827722428663-50226106532087-1-01KT91H5SERZZVX18GGKHSVMFA.jpg',
     N'Kem chống nắng dạng fluid SPF50+ với khả năng bảo vệ da trước tia UVA và UVB. Phù hợp với người cần chống nắng hằng ngày; kết cấu lỏng nhẹ, dễ tán. Nên lắc đều trước khi dùng, thoa đủ lượng và thoa lại khi tiếp xúc nắng kéo dài.'),

    (N'la-roche-posay', N'skincare', N'Toleriane Dermo-Cleanser', 390000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT8C-zq0vT1KK9ck4O6K5FLPJmEfb8pXHVKwULzUVXUF2zlUa4qOys9184&s=10',
     N'Sản phẩm làm sạch dịu nhẹ dành cho làn da dễ nhạy cảm, giúp loại bỏ bụi bẩn và lớp trang điểm nhẹ. Phù hợp hơn với da khô, da thường và da nhạy cảm. Kết cấu dạng sữa, không tạo bọt nhiều.'),

    (N'la-roche-posay', N'skincare', N'Effaclar Purifying Foaming Gel', 390000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRHzvheekG8L5ba83RQb7Jk8RelruEGBhmUqNfVE-pP7IsqVmlEhQBS_1w&s=10',
     N'Gel rửa mặt tạo bọt giúp làm sạch dầu thừa và bụi bẩn trên da. Phù hợp hơn với da dầu và da hỗn hợp thiên dầu. Sau khi rửa nên dùng kem dưỡng để hạn chế cảm giác khô căng.'),

    -- NEUTROGENA
    (N'neutrogena', N'skincare', N'Hydro Boost Water Gel', 320000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQceE-TNuWNNmPDVzK3f1Wfb6qP1E7Wd01X8Apm0p8s8Q&s=10',
     N'Kem dưỡng dạng gel chứa Hyaluronic Acid, hỗ trợ cấp nước và giúp da mềm mại, căng mịn hơn. Phù hợp với da thường, da hỗn hợp và da dầu thiếu nước. Kết cấu gel mỏng nhẹ, dễ thoa và phù hợp sử dụng ban ngày.'),

    (N'neutrogena', N'skincare', N'Hydro Boost Hyaluronic Acid Water Gel Cleanser', 260000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSrZeCFIadifD4RGRISMZAjFVldKrJMwjhpt8aMFrAHWQ&s',
     N'Gel rửa mặt kết hợp Hyaluronic Acid, giúp làm sạch bụi bẩn và hỗ trợ duy trì độ ẩm cho da. Phù hợp với da thường, da hỗn hợp và da thiếu nước. Nên dùng thêm kem dưỡng nếu da vẫn có cảm giác khô sau khi rửa.'),

    (N'neutrogena', N'skincare', N'Ultra Sheer Dry-Touch Sunscreen SPF55', 280000, N'https://down-vn.img.susercontent.com/file/sg-11134201-824il-mphtlamvn9qj20',
     N'Kem chống nắng SPF55 với kết cấu hướng đến cảm giác khô thoáng sau khi thoa. Phù hợp hơn với da thường và da dầu thích lớp chống nắng ít bóng. Cần thoa đủ lượng và thoa lại định kỳ khi hoạt động ngoài trời.'),

    (N'neutrogena', N'skincare', N'Norwegian Formula Hand Cream', 120000, N'https://i5.walmartimages.com/seo/Neutrogena-Norwegian-Formula-Hand-Cream-Fragrance-Free-2-Ounce_e5b00147-f369-470e-8aa5-5407e805aeef.40487d91c367333f1de1f447b7cd4a90.jpeg',
     N'Kem dưỡng tay tập trung cấp ẩm, giúp chăm sóc vùng da tay khô ráp và dễ bong tróc. Phù hợp với mọi loại da tay, đặc biệt là da khô. Kết cấu cô đặc, chỉ cần sử dụng một lượng nhỏ mỗi lần.'),

    (N'neutrogena', N'skincare', N'Rapid Wrinkle Repair Retinol Regenerating Cream', 480000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTSwsCkTTMA5DRbfx6rD3oYhg-ACdCqjn_3bCU7YXnKUw&s=10',
     N'Kem dưỡng chứa Retinol, hỗ trợ cải thiện vẻ ngoài của nếp nhăn và bề mặt da không đồng đều. Phù hợp hơn với người có làn da đã quen sử dụng Retinol. Nên bắt đầu với tần suất thấp, dùng buổi tối, dưỡng ẩm đầy đủ và chống nắng vào ban ngày.'),

    -- SKIN1004
    (N'skin1004', N'skincare', N'Madagascar Centella Ampoule', 310000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRhrynQfG4Bj4oKpG2CD0v7kK_L11WDt90HCN_hOnnC5g&s=10',
     N'Tinh chất rau má Madagascar Centella, hỗ trợ làm dịu và cấp ẩm cho làn da. Phù hợp với da thường, da hỗn hợp và da dễ có cảm giác nhạy cảm. Kết cấu lỏng nhẹ, dễ kết hợp với các bước dưỡng da khác.'),

    (N'skin1004', N'skincare', N'Madagascar Centella Tone Brightening Capsule Ampoule', 390000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ9b4AcvgG0QSJ5pDoNfeIbUDpEt397eguYXs-BhYHqjw&s=10',
     N'Tinh chất chứa chiết xuất rau má và các thành phần hỗ trợ cải thiện vẻ ngoài da xỉn màu, không đều màu. Phù hợp với da thường, da hỗn hợp và da có dấu hiệu thâm sau mụn. Nên kết hợp chống nắng đều đặn vào ban ngày.'),

    (N'skin1004', N'skincare', N'Madagascar Centella Hyalu-Cica Water-Fit Sun Serum SPF50+', 350000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTWrKSP0Mp75S-IwF2nLvDJkUtjVZMeSHluhdUg-NCKyw&s=10',
     N'Kem chống nắng dạng serum SPF50+ kết hợp Hyaluronic Acid và chiết xuất rau má, hỗ trợ bảo vệ da và bổ sung độ ẩm. Phù hợp với da thường, da khô và da hỗn hợp. Kết cấu mỏng nhẹ, cần thoa đủ lượng và thoa lại khi cần.'),

    (N'skin1004', N'skincare', N'Madagascar Centella Poremizing Fresh Ampoule', 330000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTcMBJ4MUkgzA6t43dN64BGKEeNPblk8urdgh4SWKqHqQ&s=10',
     N'Tinh chất rau má hướng đến làn da dầu và lỗ chân lông dễ nhìn thấy, hỗ trợ cấp ẩm nhẹ và cải thiện cảm giác da kém mịn. Phù hợp hơn với da dầu và da hỗn hợp. Kết cấu nhẹ, nên kết hợp kem dưỡng tùy theo nhu cầu độ ẩm.'),

    (N'skin1004', N'skincare', N'Madagascar Centella Probio-Cica Intensive Ampoule', 390000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTigoLx3FH6RoE6fV1Z3xFXEAZMmUn4HPr7sun30S0sFA&s=10',
     N'Tinh chất chăm sóc da với rau má và các thành phần hỗ trợ dưỡng ẩm, làm dịu và chăm sóc hàng rào bảo vệ da. Phù hợp hơn với da khô, da thường và da dễ nhạy cảm. Kết cấu dưỡng ẩm, thích hợp dùng trong chu trình phục hồi.'),

    -- BEAUTY OF JOSEON
    (N'beauty-of-joseon', N'skincare', N'Relief Sun Rice + Probiotics SPF50+', 275000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRFKLETDqXxiiIApHf6PLMmw5TXf2BFtiyh-jLLpOlJPw&s=10',
     N'Kem chống nắng SPF50+ kết hợp chiết xuất gạo và thành phần lên men, hỗ trợ bảo vệ da trước tia UV và tạo cảm giác ẩm mượt. Phù hợp với da thường, da khô và da hỗn hợp. Nên thoa đủ lượng và thoa lại khi cần.'),

    (N'beauty-of-joseon', N'skincare', N'Glow Serum Propolis + Niacinamide', 290000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS6kjRK0VlVguu2d2Dy8JMWGy5H_ut5Qq1xxE6lRTb1zw&s=10',
     N'Serum kết hợp Propolis và Niacinamide, hỗ trợ cấp ẩm, cải thiện vẻ ngoài da xỉn màu và giúp da trông đều màu hơn. Phù hợp với da thường, da hỗn hợp và da dầu. Da nhạy cảm nên thử trước khi sử dụng toàn mặt.'),

    (N'beauty-of-joseon', N'skincare', N'Dynasty Cream', 390000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQK9q6IoTjtJaibta6yLlnPoiCGxfCgw4kt4yPYx0yq7w&s=10',
     N'Kem dưỡng kết hợp các thành phần dưỡng ẩm và chiết xuất thực vật, giúp nuôi dưỡng và duy trì độ mềm mại của da. Phù hợp với da thường, da khô và da hỗn hợp thiên khô. Kết cấu kem giàu dưỡng, có thể dùng sáng hoặc tối.'),

    (N'beauty-of-joseon', N'skincare', N'Ginseng Essence Water', 320000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSZhYPRlsKq-9695qLOWdSxlHplbxrjliW7otFFO051Kw&s=10',
     N'Nước dưỡng chứa chiết xuất nhân sâm, hỗ trợ cấp ẩm và chăm sóc làn da thiếu sức sống. Phù hợp với da thường, da khô và da hỗn hợp. Kết cấu lỏng nhẹ, dùng sau bước làm sạch.'),

    (N'beauty-of-joseon', N'skincare', N'Revive Eye Serum Ginseng + Retinal', 330000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSRds3c48ffZPktvS2xbK4tn9fjpHeYsMATxo4h0ddMTg&s',
     N'Serum mắt kết hợp nhân sâm và Retinal, hỗ trợ chăm sóc vùng da quanh mắt và cải thiện vẻ ngoài của nếp nhăn nhỏ. Phù hợp với người muốn bổ sung sản phẩm chăm sóc mắt chuyên biệt. Retinal có thể gây kích ứng; nên bắt đầu từ từ và tránh để sản phẩm tiếp xúc trực tiếp với mắt.'),

    -- ROMAND
    (N'romand', N'lip-care', N'Juicy Lasting Tint - Figfig', 175000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTcn_zmh_lhy5v-mxN1brOReKd8YdV9OyM_VavJX7nGHw&s=10',
     N'Son tint bóng với tông Figfig thiên hồng mận, tạo hiệu ứng môi căng bóng và sắc môi tươi tắn. Phù hợp với người thích phong cách trang điểm nhẹ nhàng, trẻ trung. Có thể điều chỉnh độ đậm bằng cách thoa nhiều lớp.'),

    (N'romand', N'lip-care', N'Juicy Lasting Tint - Jujube', 175000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT_mGAVxE9z4u8zZibDMMRyE23tO4oh9MTABEX7riBYBA&s=10',
     N'Son tint bóng tông Jujube thiên đỏ nâu nhẹ, mang lại vẻ ngoài ấm áp và tự nhiên. Phù hợp với nhiều phong cách trang điểm hằng ngày. Nên dưỡng môi trước nếu môi khô hoặc có nhiều vảy da chết.'),

    (N'romand', N'lip-care', N'Juicy Lasting Tint - Nucadamia', 175000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTw6IfUiEMfwCQlPqLShucal8p2cX0J-pSmV1cypIYjtA&s=10',
     N'Son tint bóng tông Nucadamia thiên nâu nude pha sắc hồng, tạo cảm giác trang điểm tự nhiên và thanh lịch. Phù hợp với người thích màu môi trầm nhẹ. Có thể phối cùng lớp son lòng môi để tạo hiệu ứng chuyển màu.'),

    (N'romand', N'lip-care', N'Juicy Lasting Tint - Bare Grape', 175000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSBkLqXtIoEtIBQqwYafS8tippYlBQ4Wry7LCqgmc6Dkg&s=10',
     N'Son tint bóng tông Bare Grape thiên hồng tím nhẹ, tạo vẻ ngoài trong trẻo và dịu dàng. Phù hợp với phong cách trang điểm tự nhiên. Màu son thực tế có thể thay đổi tùy sắc môi ban đầu.'),

    (N'romand', N'lip-care', N'Juicy Lasting Tint - Pomelo Skin', 175000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQZMM-f6iOxgk7Xfy7n9u0oirgaIzHTHnvAwl-oPi51GA&s=10',
     N'Son tint bóng tông Pomelo Skin thiên cam đào pha sắc nude, tạo cảm giác tươi tắn và nhẹ nhàng. Phù hợp với phong cách trang điểm hằng ngày. Nên dưỡng môi để lớp son lên màu mượt hơn.'),

    -- LANEIGE
    (N'laneige', N'lip-care', N'Lip Sleeping Mask - Berry', 350000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT-eRG3xQoz2JtLpCUc_nKbTzfRRbVPJEY8kJNrQT3Zyg&s=10',
     N'Mặt nạ ngủ môi hương Berry, hỗ trợ làm mềm môi và giảm cảm giác khô ráp khi thức dậy. Phù hợp với môi khô, môi dễ bong tróc. Có thể sử dụng một lớp vừa đủ vào buổi tối.'),

    (N'laneige', N'lip-care', N'Lip Sleeping Mask - Gummy Bear', 350000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT38OLHWAyqL5OlhQjumIMQe9oMViII7pOw3IBuKFDoXQ&s=10',
     N'Mặt nạ ngủ môi hương Gummy Bear, giúp bổ sung độ ẩm và chăm sóc đôi môi khô. Phù hợp với người thường xuyên gặp tình trạng môi khô hoặc thiếu ẩm. Dùng vào buổi tối hoặc khi môi cần được dưỡng thêm.'),

    (N'laneige', N'lip-care', N'Lip Glowy Balm - Berry', 280000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQzPcQTwrJvh1KVR5U3epf77IijlgKgFzjae5ZGt3pIcA&s=10',
     N'Son dưỡng môi dạng balm hương Berry, giúp môi mềm mại và tạo độ bóng nhẹ. Phù hợp với môi thường đến môi khô và người thích lớp dưỡng tiện lợi khi ra ngoài. Có thể dùng riêng hoặc trước son màu.'),

    (N'laneige', N'skincare', N'Water Sleeping Mask', 520000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT9hKoX3e-HflTJQKWoyxgxWF-jjWZb7N9NdF90QJcnNg&s=10',
     N'Mặt nạ ngủ cấp ẩm dùng vào bước cuối của chu trình dưỡng da buổi tối, hỗ trợ giúp da mềm mại và hạn chế cảm giác thiếu nước. Phù hợp với da thường, da khô và da hỗn hợp thiếu ẩm. Dùng một lớp vừa đủ, không cần rửa ngay sau khi thoa.'),

    (N'laneige', N'skincare', N'Water Bank Blue Hyaluronic Cream Moisturizer', 690000, N'https://luxiface.com/cdn/shop/files/Laneige-Water-Bank-Blue-Hyaluronic-Cream-Moisturizer-50ml.jpg?v=1734788092',
     N'Kem dưỡng chứa Blue Hyaluronic Acid, hỗ trợ cấp ẩm và duy trì độ mềm mại cho da. Phù hợp với da thường, da khô và da hỗn hợp thiên khô. Kết cấu kem dưỡng, dùng sau serum để khóa ẩm.'),

    -- CETAPHIL
    (N'cetaphil', N'skincare', N'Gentle Skin Cleanser', 265000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTy6E7Cm59ml9BVcDxbDpK-VMGW8YhvIpLhEvBjvp6rdQ&s=10',
     N'Sữa rửa mặt dịu nhẹ giúp loại bỏ bụi bẩn và dầu thừa mà không làm sạch quá mạnh. Phù hợp với da thường, da khô và da nhạy cảm. Kết cấu dạng sữa, thích hợp cho chu trình làm sạch hằng ngày.'),

    (N'cetaphil', N'skincare', N'Daily Facial Cleanser', 280000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQxq1oaO_2ZzeZpWnMT51OkNbk0FsUEmweVO_NyJzbWQHp_4uAEfMK-tdpU&s=10',
     N'Sữa rửa mặt dùng hằng ngày giúp làm sạch bụi bẩn, dầu thừa và tạp chất trên da. Phù hợp hơn với da thường, da hỗn hợp và da dầu. Nên dưỡng ẩm sau khi rửa để duy trì cảm giác dễ chịu.'),

    (N'cetaphil', N'skincare', N'Moisturizing Cream', 350000, N'https://cdn.nhathuoclongchau.com.vn/unsafe/2560x0/filters:quality(90):format(webp)/00502233_kem_duong_am_danh_cho_da_kho_cerave_moisturising_cream_mb112202_340g_7326_6346_large_5b19f96f40.jpg',
     N'Kem dưỡng ẩm có kết cấu giàu dưỡng, hỗ trợ chăm sóc vùng da khô và duy trì độ mềm mại. Phù hợp với da khô, da rất khô và những vùng da dễ bong tróc. Có thể dùng cho mặt hoặc cơ thể theo hướng dẫn sản phẩm.'),

    (N'cetaphil', N'skincare', N'Moisturizing Lotion', 320000, N'https://cdn.nhathuoclongchau.com.vn/unsafe/2560x0/filters:quality(90):format(webp)/00503097_5d8db9dc8d.jpg',
     N'Lotion dưỡng ẩm giúp bổ sung độ ẩm và làm mềm da, phù hợp sử dụng hằng ngày. Phù hợp với da thường, da khô và da nhạy cảm. Kết cấu lotion dễ tán, nhẹ hơn dạng kem đặc.'),

    (N'cetaphil', N'skincare', N'Bright Healthy Radiance Brightening Day Protection Cream SPF15', 390000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT4aTRbyoV6sbpg2nJjyNe0yt_EqQ7TthS2Z0HSAAWN0g&s=10',
     N'Kem dưỡng ban ngày kết hợp SPF15, hỗ trợ dưỡng ẩm và chăm sóc làn da không đều màu. Phù hợp với da thường đến da khô. SPF15 không thay thế hoàn toàn kem chống nắng chuyên dụng khi hoạt động ngoài trời lâu.'),

    -- MAYBELLINE
    (N'maybelline', N'makeup', N'Fit Me Matte + Poreless Foundation', 250000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQAXVkPE3RuSmiOMw8Q2wyetIGsyLsiYi-dM2TCAJLPeA&s=10',
     N'Kem nền hiệu ứng lì tự nhiên, hỗ trợ tạo lớp nền mịn và giảm cảm giác bóng dầu. Phù hợp hơn với da thường, da hỗn hợp và da dầu. Nên chọn tông màu phù hợp với sắc da và dưỡng ẩm trước khi trang điểm.'),

    (N'maybelline', N'makeup', N'Fit Me Dewy + Smooth Foundation', 250000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQYdK3mD7sTTw7iWvx6_67Zb8RNCDsOdhXBrB01MKY5aw&s=10',
     N'Kem nền hiệu ứng căng bóng tự nhiên, giúp lớp nền trông mềm mại và có độ ẩm. Phù hợp hơn với da thường và da khô. Da dầu nên cân nhắc lượng dùng và phủ phấn ở vùng dễ đổ dầu.'),

    (N'maybelline', N'makeup', N'Instant Age Rewind Eraser Concealer', 220000, N'https://cdn.hstatic.net/products/1000006063/z6992424829927_7b07dd9c916f705a9b2af879d0e66611_9bee27d3b16945ee9611858406b3233c_1024x1024.jpg',
     N'Kem che khuyết điểm dạng lỏng với đầu mút tiện dụng, hỗ trợ che quầng thâm và các vùng da không đều màu. Phù hợp với nhiều loại da tùy cách dưỡng và cố định lớp nền. Nên chọn màu phù hợp với mục đích che khuyết điểm hoặc làm sáng.'),

    (N'maybelline', N'makeup', N'Lash Sensational Sky High Mascara', 260000, N'https://www.guardian.com.vn/media/catalog/product/cache/207e23213cf636ccdef205098cf3c8a3/3/0/3026634_8w2ebhectddv1hyj.jpg',
     N'Mascara giúp làm dài và tạo độ tơi cho hàng mi, hỗ trợ tạo hiệu ứng mi cong và nổi bật hơn. Phù hợp với người muốn nhấn mạnh hàng mi khi trang điểm. Nên tẩy trang mắt nhẹ nhàng sau khi sử dụng.'),

    (N'maybelline', N'makeup', N'SuperStay Matte Ink Liquid Lipstick', 230000, N'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSgXK4zCiK06Hn6D8QhyceG9ijxPTRg1r0rsqEOzpeRS2s0a5D7hvg5i9Y&s=10',
     N'Son kem lì có độ lên màu đậm, tạo lớp màu nổi bật và lâu trôi. Phù hợp với người yêu thích phong cách trang điểm sắc nét. Nên dưỡng môi trước khi thoa và tẩy trang kỹ vào cuối ngày.');


    --------------------------------------------------
    -- 3. KIỂM TRA SỐ LƯỢNG SẢN PHẨM
    --------------------------------------------------

    IF (SELECT COUNT(*) FROM @Catalog) <> 55
        THROW 50003, N'Danh sách Catalog không đủ 55 sản phẩm.', 1;

    IF (SELECT COUNT(DISTINCT product_name) FROM @Catalog) <> 55
        THROW 50004, N'Tên sản phẩm đang bị trùng.', 1;


    --------------------------------------------------
    -- 4. KIỂM TRA BRAND VÀ CATEGORY
    --------------------------------------------------

    IF EXISTS (
        SELECT 1
        FROM @Catalog c
        LEFT JOIN dbo.Brands b ON b.slug = c.brand_slug
        WHERE b.id IS NULL
    )
        THROW 50005, N'Có brand_slug không tồn tại trong bảng Brands.', 1;

    IF EXISTS (
        SELECT 1
        FROM @Catalog c
        LEFT JOIN dbo.Categories cat ON cat.slug = c.category_slug
        WHERE cat.id IS NULL
    )
        THROW 50006, N'Có category_slug không tồn tại trong bảng Categories.', 1;


    --------------------------------------------------
    -- 5. ÁNH XẠ DỮ LIỆU
    --------------------------------------------------

    DECLARE @Rows TABLE (
        sku NVARCHAR(100) PRIMARY KEY,
        slug NVARCHAR(255),
        brand_id INT,
        category_id INT,
        product_name NVARCHAR(255),
        price DECIMAL(18,2),
        image_url NVARCHAR(1000),
        description NVARCHAR(MAX)
    );

    INSERT INTO @Rows (
        sku,
        slug,
        brand_id,
        category_id,
        product_name,
        price,
        image_url,
        description
    )
    SELECT
        CONCAT(N'DEMO-SKU-', RIGHT(CONCAT(N'0000', c.id), 4)),
        CONCAT(N'demo-product-', RIGHT(CONCAT(N'0000', c.id), 4)),
        b.id,
        cat.id,
        c.product_name,
        c.base_price,
        c.image_url,
        c.description
    FROM @Catalog c
    INNER JOIN dbo.Brands b
        ON b.slug = c.brand_slug
    INNER JOIN dbo.Categories cat
        ON cat.slug = c.category_slug;


    --------------------------------------------------
    -- 6. CẬP NHẬT SẢN PHẨM ĐÃ TỒN TẠI
    --------------------------------------------------

    UPDATE p
    SET
        p.category_id = r.category_id,
        p.brand_id = r.brand_id,
        p.name = r.product_name,
        p.slug = r.slug,
        p.price = r.price,
        p.image_url = r.image_url,
        p.description = r.description,
        p.is_active = 1
    FROM dbo.Products p
    INNER JOIN @Rows r
        ON p.sku = r.sku;


    --------------------------------------------------
    -- 7. THÊM SẢN PHẨM CHƯA CÓ
    --------------------------------------------------

    INSERT INTO dbo.Products (
        category_id,
        brand_id,
        name,
        slug,
        sku,
        description,
        price,
        compare_at_price,
        image_url,
        stock_quantity,
        is_featured,
        is_active
    )
    SELECT
        r.category_id,
        r.brand_id,
        r.product_name,
        r.slug,
        r.sku,
        r.description,
        r.price,
        NULL,
        r.image_url,
        100,
        0,
        1
    FROM @Rows r
    WHERE NOT EXISTS (
        SELECT 1
        FROM dbo.Products p
        WHERE p.sku = r.sku
    );


    --------------------------------------------------
    -- 8. COMMIT VÀ KIỂM TRA KẾT QUẢ
    --------------------------------------------------

    COMMIT TRANSACTION;

    SELECT
        p.sku,
        p.name AS product_name,
        b.name AS brand_name,
        cat.name AS category_name,
        p.price,
        p.description,
        p.image_url,
        CASE
            WHEN p.image_url IS NULL OR LTRIM(RTRIM(p.image_url)) = N''
                THEN N'CHƯA CÓ LINK ẢNH'
            ELSE N'ĐÃ CÓ LINK ẢNH'
        END AS image_status
    FROM dbo.Products p
    LEFT JOIN dbo.Brands b
        ON b.id = p.brand_id
    LEFT JOIN dbo.Categories cat
        ON cat.id = p.category_id
    WHERE p.sku LIKE N'DEMO-SKU-%'
      AND TRY_CONVERT(INT, RIGHT(p.sku, 4)) BETWEEN 1 AND 55
    ORDER BY p.sku;


    --------------------------------------------------
    -- 9. THỐNG KÊ
    --------------------------------------------------

    SELECT
        COUNT(*) AS total_products,
        SUM(CASE
            WHEN image_url IS NOT NULL AND LTRIM(RTRIM(image_url)) <> N''
            THEN 1 ELSE 0
        END) AS products_with_image_url,
        SUM(CASE
            WHEN image_url IS NULL OR LTRIM(RTRIM(image_url)) = N''
            THEN 1 ELSE 0
        END) AS products_without_image_url,
        SUM(CASE
            WHEN description IS NOT NULL AND LTRIM(RTRIM(description)) <> N''
            THEN 1 ELSE 0
        END) AS products_with_description
    FROM dbo.Products
    WHERE sku LIKE N'DEMO-SKU-%'
      AND TRY_CONVERT(INT, RIGHT(sku, 4)) BETWEEN 1 AND 55;

END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;

    THROW;
END CATCH;
GO
