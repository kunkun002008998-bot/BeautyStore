# MakeupStore Beauty — New Project

Website bán mỹ phẩm theo phong cách **Beauty Editorial**, được xây dựng với Node.js, Express, SQL Server, tích hợp Gemini AI hỗ trợ tư vấn sản phẩm và MoMo hỗ trợ thanh toán trực tuyến.

## 1. Công nghệ sử dụng

- **Backend:** Node.js 20+, Express.js
- **Database:** Microsoft SQL Server 2019+ hoặc Azure SQL
- **Frontend:** HTML, CSS, JavaScript
- **AI:** Google Gemini API
- **Thanh toán:** MoMo Developer/Sandbox
- **Web Service:** SOAP Web Service và REST API
- **Email:** Gmail OAuth2 hỗ trợ gửi mã OTP xác minh tài khoản

## 2. Yêu cầu hệ thống

Trước khi cài đặt, cần chuẩn bị:

- Node.js phiên bản 20 trở lên.
- SQL Server 2019+ hoặc Azure SQL.
- SQL Server Management Studio (SSMS).
- Tài khoản Google AI Studio và Gemini API Key.
- Tài khoản MoMo Developer/Sandbox.
- Tài khoản Gmail dùng để gửi email xác minh và cấu hình OAuth2.

## 3. Cài đặt dự án

Clone hoặc tải source code về máy, mở Terminal tại thư mục dự án và chạy:

```bash
npm install
```

Sao chép file cấu hình môi trường mẫu:

```bash
copy .env.example .env
```

Mở file `.env` và cấu hình các thông tin cần thiết:

- Thông tin kết nối SQL Server.
- Gemini API Key và tên model.
- Thông tin MoMo Sandbox.
- Thông tin Gmail OAuth2.
- JWT Secret và các biến cấu hình bảo mật khác.

**Lưu ý:** Không chia sẻ file `.env` và không đưa các API Key, Secret Key, Refresh Token hoặc thông tin đăng nhập lên GitHub.

## 4. Tạo cơ sở dữ liệu

1. Mở SQL Server Management Studio (SSMS).
2. Kết nối đến SQL Server.
3. Mở file `database/schema.sql`.
4. Nhấn Execute để thực thi script.

Script sẽ tạo cơ sở dữ liệu `MakeupStoreBeauty` cùng các bảng:

- `Categories`: Danh mục sản phẩm.
- `Brands`: Thương hiệu mỹ phẩm.
- `Products`: Thông tin sản phẩm.
- `Users`: Thông tin tài khoản người dùng.
- `Orders`: Thông tin đơn hàng.
- `OrderItems`: Chi tiết đơn hàng.

Ngoài ra, hệ thống tạo view `vw_StoreProducts` để hỗ trợ truy vấn và hiển thị sản phẩm.

**Cấu hình kết nối database:**

- Nếu sử dụng SQL Server Authentication, cấu hình tài khoản và mật khẩu trong `.env`.
- Nếu sử dụng Windows Authentication, cần cấu hình `src/db.js` bằng driver `msnodesqlv8` phù hợp với môi trường máy tính.

## 5. Tạo dữ liệu demo

Chạy lệnh:

```bash
npm run seed
```

Script seed tạo tối đa 1.200 sản phẩm với mã SKU từ `MB-00001` đến `MB-01200`.

Phân bổ dữ liệu sản phẩm demo:

| Trạng thái tồn kho | Số lượng |
|---|---:|
| Hết hàng | 200 |
| Tồn kho thấp | 200 |
| Còn hàng | 800 |
| **Tổng cộng** | **1.200** |

Có thể chạy lại seed mà không tạo trùng mã SKU sản phẩm.

## 6. Đăng ký và đăng nhập tài khoản

Hệ thống hỗ trợ đăng ký tài khoản khách hàng và đăng nhập để sử dụng các chức năng mua sắm.

### 6.1. Đăng ký tài khoản khách hàng

Người dùng nhập các thông tin đăng ký theo biểu mẫu trên website.

Quy trình đăng ký:

1. Nhập thông tin tài khoản và địa chỉ Gmail.
2. Hệ thống gửi mã OTP đến Gmail đã đăng ký.
3. Người dùng nhập mã OTP để xác minh email.
4. Sau khi xác minh thành công, hệ thống tạo tài khoản.
5. Người dùng có thể đăng nhập và sử dụng các chức năng mua sắm.

### 6.2. Đăng ký tài khoản Admin

Hệ thống hỗ trợ đăng ký tài khoản quản trị viên bằng mã kích hoạt Admin.

**Mã đăng ký Admin: `ADMIN2026`**

Các bước thực hiện:

1. Truy cập chức năng đăng ký tài khoản.
2. Nhập đầy đủ thông tin cá nhân và thông tin đăng nhập.
3. Nhập mã kích hoạt Admin `ADMIN2026` tại trường mã đăng ký Admin (nếu giao diện có trường này).
4. Xác minh Gmail bằng mã OTP theo quy trình đăng ký.
5. Sau khi đăng ký thành công, tài khoản được cấp quyền Admin nếu mã kích hoạt hợp lệ.
6. Đăng nhập để truy cập các chức năng quản trị hệ thống.

**Lưu ý bảo mật:** Mã kích hoạt Admin cần được kiểm tra ở backend, không chỉ kiểm tra ở frontend. Nên cấu hình mã này bằng biến môi trường trong `.env`, giới hạn quyền sử dụng và không công khai mã trong môi trường production.

## 7. Khởi chạy dự án

Kiểm tra cấu hình và mã nguồn:

```bash
npm run check
```

Khởi động ứng dụng:

```bash
npm run dev
```

Truy cập website tại:

```text
http://localhost:3001
```

Kiểm tra trạng thái server thông qua API:

```text
GET http://localhost:3001/api/health
```

## 8. Tích hợp Gemini AI

Hệ thống sử dụng Gemini API để xây dựng trợ lý tư vấn mỹ phẩm.

Cấu hình trong `.env`:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=your_gemini_model
```

Các chức năng chính:

- Tiếp nhận câu hỏi và nhu cầu chăm sóc sắc đẹp của khách hàng.
- Tư vấn và gợi ý sản phẩm phù hợp.
- Truy xuất dữ liệu sản phẩm từ view `vw_StoreProducts`.
- Chỉ sử dụng các sản phẩm đang hoạt động và còn hàng để đề xuất.
- Hiển thị danh sách sản phẩm được gợi ý ngay trong giao diện chat.

API Key chỉ được sử dụng ở backend, không đưa trực tiếp vào mã nguồn frontend.

## 9. Tích hợp thanh toán MoMo

Hệ thống tích hợp MoMo để hỗ trợ thanh toán trực tuyến.

Cần cấu hình các thông tin trong `.env`:

- Partner Code.
- Access Key.
- Secret Key.
- URL Sandbox.
- Return URL.
- IPN URL.

**Lưu ý quan trọng:**

- `MOMO_IPN_URL` phải là địa chỉ HTTPS công khai để máy chủ MoMo có thể gửi thông báo thanh toán.
- Địa chỉ localhost không thể nhận IPN trực tiếp; có thể sử dụng tunnel khi kiểm thử.
- Cần kiểm tra quy tắc tạo chữ ký, payload và xác thực IPN theo đúng phiên bản tài liệu MoMo được cấp cho merchant.
- Không sử dụng thông tin Sandbox trong môi trường Production.

## 10. Tích hợp Gmail OAuth2 và xác minh OTP

Hệ thống sử dụng Gmail OAuth2 để gửi mã OTP xác minh email khi đăng ký tài khoản.

Cấu hình trong `.env`:

```env
GMAIL_USER=your_sender@gmail.com
GMAIL_OAUTH_CLIENT_ID=your_client_id
GMAIL_OAUTH_CLIENT_SECRET=your_client_secret
GMAIL_OAUTH_REFRESH_TOKEN=your_refresh_token
```

Cơ chế hoạt động:

- Gmail của cửa hàng được sử dụng làm tài khoản gửi email.
- Người dùng có thể đăng ký bằng nhiều địa chỉ Gmail khác nhau.
- Mã OTP được gửi đến chính địa chỉ Gmail mà người dùng nhập khi đăng ký.
- Mỗi lần xác minh sử dụng mã OTP tương ứng với yêu cầu đăng ký.

Không cần tạo OAuth2 riêng cho từng người dùng đăng ký.

## 11. Các API chính

| Phương thức | API | Chức năng |
|---|---|---|
| GET | `/api/health` | Kiểm tra trạng thái hệ thống |
| GET | `/api/products` | Lấy danh sách sản phẩm |
| GET | `/api/products/meta` | Lấy dữ liệu danh mục và thương hiệu |
| GET | `/api/products/:id` | Lấy thông tin chi tiết sản phẩm |
| POST | `/api/auth/register` | Đăng ký tài khoản |
| POST | `/api/auth/login` | Đăng nhập |
| POST | `/api/orders` | Tạo đơn hàng |
| GET | `/api/orders/mine` | Lấy danh sách đơn hàng của người dùng |
| POST | `/api/payments/momo/create` | Tạo yêu cầu thanh toán MoMo |
| POST | `/api/payments/momo/ipn` | Tiếp nhận thông báo thanh toán MoMo |
| POST | `/api/ai/chat` | Chat với trợ lý Gemini AI |

## 12. Phạm vi và hướng phát triển

Đây là phiên bản starter project, có thể chạy sau khi hoàn tất cấu hình database và các dịch vụ tích hợp.

Một số chức năng cần tiếp tục hoàn thiện trước khi vận hành thương mại thực tế:

- Tự động xử lý đơn hàng hết hạn thanh toán và giải phóng tồn kho.
- Kiểm thử tích hợp toàn bộ REST API và SOAP Web Service.
- Hoàn thiện phân quyền Admin và bảo vệ các API quản trị.
- Quản lý địa chỉ giao hàng.
- Bổ sung chức năng hoàn tiền, hủy đơn và xử lý khiếu nại.
- Hoàn thiện đánh giá và nhận xét sản phẩm.
- Rà soát bảo mật, xác thực và phân quyền.
- Kiểm thử quy trình thanh toán MoMo trên môi trường Production.

---

**MakeupStore Beauty — Beauty for Every You.**