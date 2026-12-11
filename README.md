# MakeupStore Beauty — New Project

Website bán mỹ phẩm phong cách beauty editorial, dùng Node.js/Express, SQL Server, Gemini AI và MoMo.

## 1. Yêu cầu
- Node.js 20+
- SQL Server 2019+ (hoặc Azure SQL)
- Tài khoản Google AI Studio có Gemini API key
- Tài khoản MoMo Developer/Sandbox

## 2. Cài đặt
```bash
npm install
copy .env.example .env
```
Sửa `.env` với thông tin SQL Server, Gemini và MoMo.

## 3. Tạo database
Mở `database/schema.sql` trong SSMS và Execute. Script tạo database `MakeupStoreBeauty`, bảng Categories, Brands, Products, Users, Orders, OrderItems và view `vw_StoreProducts`.

Cấu hình SQL Server Authentication trong `.env`. Nếu dùng Windows Authentication, cần thay phần cấu hình `src/db.js` bằng cấu hình `msnodesqlv8` phù hợp môi trường của bạn.

## 4. Tạo dữ liệu demo
```bash
npm run seed
```
Seed tạo tối đa 1.200 sản phẩm mã `MB-00001` đến `MB-01200`; có thể chạy lại mà không nhân bản mã SKU. Dữ liệu demo có 200 sản phẩm hết hàng, 200 tồn thấp, 800 còn hàng.

## 5. Chạy
```bash
npm run check
npm run dev
```
Mở http://localhost:3001

## 6. Gemini
Đặt `GEMINI_API_KEY` và `GEMINI_MODEL` trong `.env`. API key chỉ được sử dụng ở backend. AI lấy danh mục sản phẩm đang còn hàng từ `vw_StoreProducts` để gợi ý.

## 7. MoMo
Điền Partner Code, Access Key, Secret Key và URL Sandbox. `MOMO_IPN_URL` phải là URL HTTPS công khai mà MoMo gọi được; localhost không nhận IPN trực tiếp. Có thể dùng tunnel khi thử nghiệm.
**Quan trọng:** Kiểm tra lại quy tắc tạo chữ ký, payload và xác thực IPN theo đúng phiên bản tài liệu MoMo cấp cho merchant của bạn trước khi chạy production. Không dùng credentials sandbox trên production.

## 8. API chính
- `GET /api/health`
- `GET /api/products`, `GET /api/products/meta`, `GET /api/products/:id`
- `POST /api/auth/register`, `POST /api/auth/login`
- `POST /api/orders`, `GET /api/orders/mine`
- `POST /api/payments/momo/create`, `POST /api/payments/momo/ipn`
- `POST /api/ai/chat`

## 9. Ghi chú phạm vi
Đây là starter project chạy được sau khi cấu hình DB và credentials. Cần bổ sung tác vụ tự động hết hạn đơn chưa thanh toán để giải phóng tồn kho, kiểm thử tích hợp, phân quyền admin, quản lý địa chỉ, hoàn/huỷ đơn, email/OTP, đánh giá sản phẩm và rà soát bảo mật trước khi vận hành thương mại thực tế.
## dăng kí tài khoản ADMIN, code là ADMIN2026
