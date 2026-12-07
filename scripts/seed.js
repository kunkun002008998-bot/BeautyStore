require("dotenv").config();
const { getPool, sql } = require("../src/db");
const slugify = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
(async () => {
  const pool = await getPool();
  const categories = (await pool.request().query("SELECT id,name FROM dbo.Categories")).recordset;
  const brands = (await pool.request().query("SELECT id,name FROM dbo.Brands")).recordset;
  const templates = [
    ["Sữa rửa mặt dịu nhẹ", "skincare", 189000, "Làm sạch nhẹ nhàng, phù hợp quy trình chăm sóc da hằng ngày."],
    ["Serum cấp ẩm Hyaluronic", "skincare", 329000, "Serum cấp ẩm cho làn da mềm mại, căng mượt."],
    ["Kem chống nắng SPF50+", "skincare", 279000, "Bảo vệ da trước tác động của tia UV."],
    ["Nước tẩy trang dịu nhẹ", "skincare", 219000, "Làm sạch lớp trang điểm và bụi bẩn."],
    ["Kem dưỡng phục hồi", "skincare", 359000, "Hỗ trợ duy trì hàng rào ẩm tự nhiên."],
    ["Son tint bóng", "makeup", 199000, "Màu son tươi tắn với lớp finish bóng nhẹ."],
    ["Kem nền mịn lì", "makeup", 319000, "Lớp nền tự nhiên, dễ tán."],
    ["Phấn má hồng", "makeup", 229000, "Tạo hiệu ứng ửng hồng tự nhiên."],
    ["Dầu gội chăm sóc tóc", "haircare", 249000, "Làm sạch tóc và da đầu."],
    ["Nước hoa Eau de Parfum", "fragrance", 899000, "Hương thơm thanh lịch dùng hằng ngày."],
    ["Sữa dưỡng thể", "body-care", 269000, "Dưỡng ẩm cho làn da cơ thể."],
    ["Son dưỡng môi", "lip-care", 159000, "Dưỡng môi mềm mại."]
  ];
  const catMap = Object.fromEntries(categories.map(c=>[c.name,c.id]));
  const catSlugMap = {skincare:catMap["Chăm sóc da"],makeup:catMap["Trang điểm"],haircare:catMap["Chăm sóc tóc"],fragrance:catMap["Nước hoa"],"body-care":catMap["Chăm sóc cơ thể"],"lip-care":catMap["Chăm sóc môi"]};
  let inserted = 0;
  for (let i=1;i<=1200;i++) {
    const t=templates[(i-1)%templates.length], brand=brands[(i-1)%brands.length];
    const name = `${t[0]} phiên bản ${String(i).padStart(4,"0")}`;
    const sku = `MB-${String(i).padStart(5,"0")}`;
    const slug = `${slugify(name)}-${i}`;
    const exists=await pool.request().input("sku",sql.NVarChar(60),sku).query("SELECT id FROM dbo.Products WHERE sku=@sku");
    if (exists.recordset.length) continue;
    const categoryId=catSlugMap[t[1]];
    const stock=i<=200?0:(i<=400?3+(i%7):25+(i%76));
    await pool.request().input("cat",sql.Int,categoryId).input("brand",sql.Int,brand.id)
      .input("name",sql.NVarChar(220),name).input("slug",sql.NVarChar(240),slug).input("sku",sql.NVarChar(60),sku)
      .input("desc",sql.NVarChar(sql.MAX),t[3]).input("price",sql.Decimal(18,2),t[2]+((i%9)*1000))
      .input("compare",sql.Decimal(18,2),t[2]*1.15).input("stock",sql.Int,stock)
      .input("featured",sql.Bit,i<=24?1:0)
      .query(`INSERT dbo.Products(category_id,brand_id,name,slug,sku,description,price,compare_at_price,image_url,stock_quantity,is_featured)
              VALUES(@cat,@brand,@name,@slug,@sku,@desc,@price,@compare,
              'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=800',@stock,@featured)`);
    inserted++;
  }
  console.log(`Seed complete. Added ${inserted} products.`);
  await pool.close();
})().catch(e=>{console.error(e);process.exit(1);});
