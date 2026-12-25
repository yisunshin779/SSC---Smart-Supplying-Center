# Smart Supplying Center (SSC)

Hệ thống Cung ứng Hàng điện tử Thông minh theo mô hình **C2M (Customer-to-Manufacturer)**, hỗ trợ khách hàng đặt thiết bị cấu hình từ nhiều xưởng sản xuất, tự động định tuyến/tách lệnh gia công theo từng nhà cung ứng và tích hợp xác thực bảo mật bằng **JWT + Redis + OTP qua email**.

## Tính năng chính

- **Khách hàng (`ROLE_CUSTOMER`):** xem danh mục sản phẩm (cache Redis), xem trước báo giá theo tồn kho/thời gian giao/đơn giá, quản lý giỏ hàng tạm trên Redis, đặt đơn tự động tách `Orders` / `Order_Items` đa xưởng và hủy mục còn hợp lệ.
- **Nhà cung ứng (`ROLE_SUPPLIER`):** quản lý SKU nguồn cung (giá, tồn kho khả dụng, hạn giao, ảnh sản phẩm), tiếp nhận, chuyển trạng thái sản xuất, hoàn tất hoặc từ chối lệnh gia công được giao.
- **Hệ thống (`ROLE_ADMIN`):** trung tâm điều hành gồm 2 tab con:
  - **Điều hành C2M:** thêm mẫu thiết bị chuẩn, đăng ký SKU cho xưởng, nhập kho nhanh, giám sát toàn bộ đơn hàng và hủy khẩn cấp hoàn kho.
  - **Quản lý tài khoản:** tìm kiếm/lọc, tạo mới tài khoản `Khách hàng`/`Nhà cung ứng`, khóa hoặc mở khóa tài khoản tức thời (khóa cứng duy nhất 1 tài khoản `ROLE_ADMIN` ở cả backend lẫn ràng buộc DB).
- **Xác thực & Bảo mật tài khoản:** đăng ký bắt buộc xác thực **OTP 6 chữ số** qua email trước khi đăng nhập (áp dụng cho cả `ROLE_CUSTOMER` và `ROLE_SUPPLIER`), luồng quên mật khẩu 3 bước (`EMAIL` → `OTP` → `NEW_PASSWORD` qua `resetToken` ngắn hạn), trang hồ sơ cá nhân (`/profile`) đổi tên/email/mật khẩu.

## Công nghệ sử dụng

| Tầng | Công nghệ / Thư viện | Phiên bản / Ghi chú |
| :--- | :--- | :--- |
| **Backend** | Java, Spring Boot, Maven | Java 25, Spring Boot 4.1.2 (`mvnw.cmd`) |
| **Web & JSON** | Spring Web MVC, Jackson | `jackson-datatype-jsr310`, upload tối đa 5MB/file |
| **ORM & CSDL** | Spring Data JPA (Hibernate), Microsoft SQL Server 2022 | `mssql-jdbc`, `SQLServerDialect` |
| **Bảo mật** | Spring Security, JJWT, BCrypt | JJWT `0.12.6`, kiểm tra JWT blacklist + trạng thái DB |
| **Cache & Bộ nhớ tạm** | Spring Data Redis, Spring Cache | Cache danh mục (TTL 10 phút), giỏ hàng, blacklist JWT, OTP băm |
| **Email / OTP** | `spring-boot-starter-mail` (`JavaMailSender`) | Mailpit (`:1025` / `:8025`) hoặc Gmail SMTP (`:587`) |
| **Frontend** | React, TypeScript, Vite | `react-router-dom`, Axios, Tailwind CSS, `lucide-react` |
| **Hạ tầng** | Docker & Docker Compose | Chạy SQL Server / Redis (`ssc-cache`) / Mailpit (`ssc-mailpit`) |

## Cấu trúc thư mục

```text
SSC---Smart-Supplying-Center/
├── SSC_Backend/
│   └── backend/            # Mã nguồn Spring Boot (pom.xml, mvnw.cmd, src/)
├── SSC_Frontend/           # Mã nguồn React + TypeScript + Vite (src/, package.json)
├── docker-compose.yml      # Cấu hình container cục bộ (Redis, Mailpit, ...)
├── .env                    # Biến môi trường cục bộ (KHÔNG commit lên Git)
└── README.md
```

## Hướng dẫn cài đặt và chạy Local

### Yêu cầu môi trường
- JDK **25**
- Node.js & npm
- Docker Desktop (để chạy Redis, Mailpit)
- Microsoft SQL Server 2022 (mặc định đang cấu hình ở `127.0.0.1:1435`, database `ssc_database`)

### Bước 1: Tạo file `.env` ở thư mục gốc
Tạo file `.env` cùng cấp với `docker-compose.yml` (đảm bảo `.env` đã có trong `.gitignore`).

**Chế độ test nhanh với Mailpit (xem thư tại `http://localhost:8025`):**
```properties
MAIL_HOST=localhost
MAIL_PORT=1025
MAIL_USERNAME=
MAIL_PASSWORD=
MAIL_SMTP_AUTH=false
MAIL_SMTP_STARTTLS=false
MAIL_FROM=no-reply@ssc.local
```

**Chế độ gửi email thật qua Gmail SMTP (cần bật Xác minh 2 bước và dùng App Password 16 ký tự viết liền):**
```properties
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=your-email@gmail.com
MAIL_PASSWORD=your-16-char-app-password
MAIL_SMTP_AUTH=true
MAIL_SMTP_STARTTLS=true
MAIL_FROM=your-email@gmail.com
```

### Bước 2: Khởi động Docker services và database
Tại thư mục gốc dự án:
```powershell
docker compose up -d
```
*(Nếu dùng Gmail SMTP thật, tạm dừng Mailpit bằng `docker stop ssc-mailpit` để tránh gửi nhầm về hộp thư giả.)*

Sau đó trên SQL Server (`ssc_database`):
1. Chạy file `01_init_schema.sql` để tạo 5 bảng (`dbo.Accounts`, `dbo.Product_Template`, `dbo.Supplier_SKU`, `dbo.Orders`, `dbo.Order_Items`) cùng các index và ràng buộc `CHECK` / filtered unique index (`ux_accounts_email_not_null`, `ux_accounts_single_admin`).
2. Nếu nâng cấp từ database cũ thiếu cột `full_name`, `enabled`, `email_verified`, `created_at`, chạy thêm `02_migrate_existing_db.sql`.
3. Chạy script seed dữ liệu mẫu (tài khoản `admin_ssc`, các xưởng `supplier_*`, danh mục `Product_Template` và `Supplier_SKU`).

### Bước 3: Chạy Backend (cổng `8080`)
```powershell
cd SSC_Backend\backend
.\mvnw.cmd clean spring-boot:run
```
Kiểm tra cấu hình kết nối DB/Redis trong `SSC_Backend/backend/src/main/resources/application.properties` (các biến `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `REDIS_HOST`, `REDIS_PORT`, `APP_CORS_ALLOWED_ORIGINS` đều có giá trị mặc định cho môi trường local).

### Bước 4: Chạy Frontend (cổng `5173`)
Mở terminal mới tại `SSC_Frontend`:
```powershell
cd SSC_Frontend
npm install
npm run dev
```
Truy cập ứng dụng tại **`http://localhost:5173`** (và Mailpit tại **`http://localhost:8025`** nếu dùng chế độ test mail local).

Để kiểm tra lỗi TypeScript / đóng gói bản production phía Frontend:
```powershell
npm run build
```

## Các đường dẫn giao diện (Frontend Routes)

| Đường dẫn | Quyền truy cập | Mô tả |
| :--- | :--- | :--- |
| `/` | Công khai / `ROLE_CUSTOMER` | Trang đặt hàng C2M, xem trước báo giá và giỏ hàng Redis |
| `/supplier` | `ROLE_SUPPLIER` | Bảng điều phối đơn hàng và quản lý SKU / ảnh của xưởng |
| `/admin` | `ROLE_ADMIN` | Trung tâm Điều hành Hệ thống (`Điều hành C2M` & `Quản lý tài khoản`) |
| `/profile` | Cả 3 vai trò | Xem/sửa thông tin cá nhân và đổi mật khẩu |
| `/login`, `/register` | Chưa đăng nhập | Đăng nhập và đăng ký tài khoản (`Khách hàng` / `Nhà cung ứng`) |
| `/verify-email` | Chưa đăng nhập | Nhập mã OTP 6 chữ số kích hoạt tài khoản sau đăng ký |
| `/forgot-password` | Chưa đăng nhập | Khôi phục mật khẩu 3 bước qua OTP email |

## Các nhóm API chính

- **Xác thực & OTP (`/api/auth`):** `POST /register`, `/verify-email`, `/resend-verification-otp`, `/login`, `/logout`, `/forgot-password`, `/verify-reset-otp`, `/reset-password`
- **Tài khoản cá nhân (`/api/account`):** `GET/PUT /me`, `PUT /me/password`
- **Quản trị tài khoản (`/api/admin/accounts`):** `GET`, `POST`, `PUT /{id}/status`
- **Sản phẩm & Giỏ hàng:** `GET /api/products`, `GET /api/products/categories`, `GET/DELETE /api/cart`, `POST /api/cart/items`, `DELETE /api/cart/items/{itemKey}`, `POST /api/cart/checkout`
- **Đơn hàng C2M:** `POST /api/orders/preview`, `POST /api/orders`, `GET /api/orders/my`, `PUT /api/orders/items/{itemId}/cancel`
- **Nhà cung ứng:** `/api/orders/supplier/**`, `/api/supplier/catalog/**` (kể cả upload ảnh `POST /api/supplier/catalog/images`)
- **Điều hành Admin:** `/api/admin/orders/**`, `/api/admin/products`, `/api/admin/skus/**`

## Bảo mật và lưu ý khi triển khai

- Mã OTP 6 chữ số được sinh bằng `SecureRandom`, băm **SHA-256** kèm `purpose` (`REGISTER_VERIFY` / `PASSWORD_RESET`) và email trước khi lưu Redis (TTL 5 phút, tối đa 5 lần sai, cooldown gửi lại 60 giây).
- JWT Blacklist lưu trên Redis theo đúng thời gian sống còn lại của token; `JwtAuthenticationFilter` vẫn đối chiếu `enabled`, `email_verified` và `role` thực tế trong SQL Server ở mỗi request được bảo vệ.
- Không commit file `.env`, Gmail App Password, mật khẩu SQL Server hay khóa `JWT_SECRET` lên Git. Khi deploy production, cấu hình `VITE_API_URL` cho Frontend, thêm rule SPA rewrite (`vercel.json` hoặc Nginx/Caddy) để reload không bị `404`, và cập nhật `APP_CORS_ALLOWED_ORIGINS` khớp domain HTTPS.

## Ảnh chụp màn hình (tùy chọn)

Có thể lưu ảnh giao diện vào thư mục `docs/screenshots/` và chèn tại đây theo cú pháp:
```markdown
![Trang đặt hàng Khách hàng](docs/screenshots/customer-storefront.png)
```
