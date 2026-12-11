# HƯỚNG DẪN CẤU HÌNH & QUY HOẠCH 0Đ: SUPABASE (DB CÓ SẴN) ➔ RENDER FREE WEB SERVICE ➔ VERCEL

Tài liệu này được thiết kế **chính xác cho hạ tầng 0đ/tháng (không dùng Render Blueprint tốn phí)** và tương thích tuyệt đối với **Supabase Database dùng chung đang có sẵn bảng của dự án khác**.

---

## KIẾN TRÚC TỔNG THỂ (0Đ / THÁNG — TỐI ƯU HIỆU NĂNG)

```text
[GitHub: https://github.com/linhgotech/congnghebdsvn.git (main)]
      │
      ├──► 1. SUPABASE (ap-southeast-1 Singapore — DB dùng chung có sẵn)
      │       • 11 bảng mới hoàn toàn độc lập mang tiếp đầu ngữ `cnbds_*`
      │       • Không đụng chạm bảng của dự án cũ (đã baseline `_prisma_migrations`)
      │       • PostGIS + pgvector + RLS + Supabase Realtime (4 bảng cnbds_*)
      │
      ├──► 2. RENDER (New -> Web Service, gói FREE $0/tháng, vùng Singapore)
      │       • Chạy 1 dịch vụ duy nhất `propflow-api` (KHÔNG cần Blueprint / Worker rời)
      │       • Không cần Redis trả phí (tự động fallback In-Memory + Inline Worker,
      │         hoặc tùy chọn gắn Upstash Redis Free `rediss://...` chạy BullMQ in-process)
      │
      └──► 3. VERCEL (Hobby Plan $0/tháng — Root Directory: `apps/web`)
              • Next.js 15 Client Portal SEO (ISR) + Admin Command Center Realtime
              • Kết nối API Render (timeout chịu cold-start 45s) + WebSocket Supabase Realtime
```

---

## PHẦN 1: QUY HOẠCH & ĐƯA DATABASE LÊN SUPABASE (DB ĐÃ CÓ SẴN)

### 1.1. Nguyên tắc Bảo mật Biến Môi trường (Rất quan trọng)
- **KHÔNG điền mật khẩu DB thật vào `apps/api/.env.example`** vì file `.env.example` được Git theo dõi và đẩy lên GitHub công khai.
- **CHỈ điền chuỗi kết nối thật vào `apps/api/.env`** (đã có trong `.gitignore`, chỉ tồn tại ở máy local) và bảng **Environment Variables** trên Render / GitHub Secrets.

### 1.2. Cách lấy đúng 4 thông số trên Supabase Dashboard
1. Mở project Supabase của bạn (vùng `ap-southeast-1` Singapore) ➔ bấm nút **Connect** ➔ chọn tab **ORMs** ➔ **Prisma**:
   - **`DATABASE_URL`** *(Transaction Pooler — cổng `6543`, bắt buộc có `?pgbouncer=true`)*:
     ```env
     postgresql://postgres.<PROJECT_REF>:<DB_PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=15
     ```
   - **`DIRECT_URL`** *(Session Pooler / Direct Connection — cổng `5432`, dùng cho Prisma Migrate)*:
     ```env
     postgresql://postgres.<PROJECT_REF>:<DB_PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
     ```
2. Vào **Project Settings ➔ API**:
   - Copy **Project URL** ➔ dùng cho `NEXT_PUBLIC_SUPABASE_URL`.
   - Copy **anon public** key ➔ dùng cho `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

### 1.3. Quy trình Đưa Schema `cnbds_*` lên Supabase Đang Có Sẵn Bảng Khác (Tránh lỗi `P3005`)
> **Lưu ý khi DB đã có bảng từ dự án cũ:** KHÔNG chạy `rename_existing_to_cnbds.sql` trên DB của dự án khác (chỉ dùng script đó nếu DB cũ từng cài bản PropFlow chưa có tiền tố `cnbds_`).

Quy trình chuẩn gồm 4 lệnh (đã thực thi và xác nhận thành công trực tiếp trên Supabase của bạn):
```powershell
# Bước 1: Tạo 11 bảng cnbds_*, PostGIS trigger, HNSW vector index, RLS và Supabase Realtime
npm --workspace=@propflow/api exec -- prisma db execute --file prisma/migrations/20260101000000_init/migration.sql --schema prisma/schema.prisma

# Bước 2: Đánh dấu baseline migration lần đầu vào bảng _prisma_migrations (giải quyết triệt để lỗi P3005)
npm --workspace=@propflow/api exec -- prisma migrate resolve --applied 20260101000000_init

# Bước 3: Xác minh Prisma Migrate đã đồng bộ (sẽ báo "No pending migrations to apply")
npm run prisma:migrate

# Bước 4: Nạp dữ liệu Seed TP. Cần Thơ (15 BĐS, 14 phường/xã, 10 khách CRM 360°) + khung 34 tỉnh/thành
npm run prisma:seed
```
Từ lần phát sinh bảng `cnbds_*` mới tiếp theo trở về sau, bạn chỉ cần chạy `npm run prisma:migrate` — hoàn toàn không bao giờ gặp lỗi `P3005` nữa.

### 1.4. Kiểm tra Xác nhận trên Supabase Dashboard
1. **Table Editor / Database ➔ Tables:** Gõ `cnbds_` vào ô lọc, xác nhận có đủ **11 bảng** (`cnbds_admin_units` có 48 dòng: 34 tỉnh + 14 phường/xã Cần Thơ; `cnbds_properties` có 15 BĐS; `cnbds_customers` có 10 khách hàng; `cnbds_users` có 3 tài khoản) và tất cả hiện nhãn **RLS Enabled**.
2. **Database ➔ Publications ➔ `supabase_realtime`:** Xác nhận 4 bảng sau đang bật xanh:
   - `cnbds_properties`
   - `cnbds_channel_posts`
   - `cnbds_customers`
   - `cnbds_post_analytics_events`
3. **Storage (tùy chọn upload ảnh mới):** Vào **Storage ➔ New Bucket** ➔ tạo bucket Public tên `cnbds-property-images`.

---

## PHẦN 2: CẤU HÌNH CHI TIẾT TRÊN RENDER (`New + ➔ Web Service` — GÓI FREE 0Đ)

Bạn **KHÔNG dùng Blueprint** (vì Blueprint sẽ tạo thêm Redis & Background Worker tính phí). Thay vào đó, tạo **duy nhất 1 Web Service Free** — mã nguồn `apps/api` đã được tối ưu tự động gộp API + Syndication Worker in-process + fallback bộ nhớ cho Anti-Bot Tracking khi chưa gắn Redis.

### 2.1. Bước 1: Tạo Web Service thủ công
1. Đăng nhập [Render Dashboard](https://dashboard.render.com) ➔ bấm **New +** ➔ chọn **Web Service**.
2. Kết nối GitHub và chọn repository **`linhgotech/congnghebdsvn`**.
3. Điền chính xác từng mục cấu hình như bảng sau:

| Mục trên giao diện Render | Giá trị điền chính xác | Ghi chú quan trọng |
| :--- | :--- | :--- |
| **Name** | `cnbds-propflow-api` | Sẽ tạo URL `https://cnbds-propflow-api.onrender.com` |
| **Language / Runtime** | **`Docker`** *(Khuyến nghị)* hoặc **`Node`** | Chọn **Docker** (ổn định nhất) hoặc **Node** (build nhanh hơn) |
| **Branch** | `main` | Tự động deploy khi push lên `main` |
| **Region** | **`Singapore (Southeast Asia)`** | Bắt buộc chọn Singapore để cùng vùng Supabase `ap-southeast-1` |
| **Root Directory** | *(ĐỂ TRỐNG)* | **TUYỆT ĐỐI KHÔNG điền `apps/api`** vì Monorepo cần đọc `packages/shared` |
| **Instance Type** | **`Free ($0/month)`** | 512MB RAM — đã gắn sẵn `NODE_OPTIONS=--max-old-space-size=384` chống tràn RAM |

**Nếu bạn chọn Runtime = `Docker` (Khuyến nghị — chạy ngay với mặc định Render):**
- **Dockerfile Path:** `./Dockerfile` *(mặc định của Render, đã có sẵn file `Dockerfile` ở thư mục gốc repo)*
- **Docker Build Context Directory:** `.`
- **Docker Command:** *(để trống)*

**Nếu bạn chọn Runtime = `Node` (Thay thế nếu muốn build nhanh hơn trên Free tier):**
- **Build Command:** `npm install && npm run build:shared && npm run prisma:generate && npm run build:api`
- **Start Command:** `node apps/api/dist/main.js`

### 2.2. Bước 2: Điền Environment Variables trên Render Web Service
Bấm **Add Environment Variable** (hoặc **Add from .env**) và điền các khóa sau:

*(Chạy lệnh sau trên máy local để sinh sẵn 4 chuỗi bí mật ngẫu nhiên cực mạnh trước khi dán vào Render)*:
```powershell
node -e "const c=require('crypto'); console.log('JWT_ACCESS_SECRET='+c.randomBytes(32).toString('hex')); console.log('JWT_REFRESH_SECRET='+c.randomBytes(32).toString('hex')); console.log('CHANNEL_ENCRYPTION_KEY='+c.randomBytes(32).toString('hex')); console.log('WEBHOOK_HMAC_SECRET='+c.randomBytes(32).toString('hex'));"
```

| Key | Value | Bắt buộc |
| :--- | :--- | :---: |
| `NODE_ENV` | `production` | Có |
| `NODE_OPTIONS` | `--max-old-space-size=384` | Khuyến nghị (Free 512MB) |
| `DATABASE_URL` | Chuỗi Supabase Pooler cổng **`6543`** (`?pgbouncer=true&connection_limit=15`) | Có |
| `DIRECT_URL` | Chuỗi Supabase Direct/Session cổng **`5432`** | Có |
| `REDIS_URL` | *(ĐỂ TRỐNG để chạy 0đ in-memory, HOẶC dán URL Upstash Redis Free `rediss://...`)* | Tùy chọn |
| `DISABLE_BULLMQ_WORKER` | `false` *(chạy gộp Worker ngay trong Web Service nếu có Upstash Redis)* | Có |
| `JWT_ACCESS_SECRET` | Chuỗi 64 ký tự vừa sinh ở lệnh trên | Có |
| `JWT_REFRESH_SECRET` | Chuỗi 64 ký tự vừa sinh ở lệnh trên | Có |
| `CHANNEL_ENCRYPTION_KEY` | Chuỗi 64 ký tự hex (32 bytes) vừa sinh ở lệnh trên | Có |
| `WEBHOOK_HMAC_SECRET` | Chuỗi 64 ký tự vừa sinh ở lệnh trên | Có |
| `ENABLE_34_PROVINCES` | `false` *(Phase 1 TP. Cần Thơ — đổi `true` khi mở toàn quốc 34 tỉnh)* | Có |
| `DEFAULT_PROVINCE_CODE` | `92` | Có |
| `CORS_ORIGIN` | Tạm điền `http://localhost:3000` *(sẽ cập nhật domain Vercel ở Phần 3.3)* | Có |
| `APP_BASE_URL` | Tạm điền `http://localhost:3000` *(sẽ cập nhật domain Vercel ở Phần 3.3)* | Có |
| `GEMINI_API_KEY` | *(Tùy chọn)* API Key Google AI Studio (để trống vẫn chạy AI RAG & Copywriter chuẩn từ DB) | Tùy chọn |

> **KHÔNG cần điền `PORT`:** Render tự động cấp biến `PORT=10000` và `apps/api/src/main.ts` + `Dockerfile` đã tự đọc `${PORT:-4000}`.

### 2.3. Bước 3: Cấu hình Advanced & Deploy
1. Mở mục **Advanced** ở cuối trang:
   - **Health Check Path:** `/health`
   - **Auto-Deploy:** `Yes` (tự động rebuild mỗi khi bạn push code lên `main`)
2. Bấm **Create Web Service** và đợi khoảng 3–5 phút để build xong.
3. **Kiểm tra thành công:** Mở trình duyệt truy cập:
   - `https://<ten-service-render>.onrender.com/health`
   - Kết quả chuẩn: `{"success":true,"data":{"status":"ok","dependencies":{"database":"up",...}}}`
   - Kiểm tra dữ liệu Cần Thơ thật từ Supabase: `https://<ten-service-render>.onrender.com/api/v1/properties?provinceSlug=can-tho` ➔ trả về 15/13 BĐS Cần Thơ!

### 2.4. Mẹo Chống Ngủ (Cold-Start) Hoàn Toàn Miễn Phí cho Render Free
Gói Render Free sẽ đưa server vào trạng thái ngủ sau 15 phút không có truy cập (khiến request đầu tiên mất ~30 giây đánh thức). Để API luôn phản hồi tức thì 24/7:
1. Đăng ký tài khoản miễn phí tại [cron-job.org](https://cron-job.org) hoặc [UptimeRobot](https://uptimerobot.com).
2. Tạo 1 lịch ping `GET https://<ten-service-render>.onrender.com/health` định kỳ mỗi **14 phút**.

---

## PHẦN 3: CẤU HÌNH CHI TIẾT TRÊN VERCEL (SAU KHI XONG SUPABASE & RENDER)

Sau khi đã có URL API xanh trên Render (VD: `https://cnbds-propflow-api.onrender.com`) và thông số Supabase ở Phần 1, tiến hành deploy Frontend Next.js 15 lên Vercel (gói Hobby 0đ):

### 3.1. Bước 1: Import Monorepo trên Vercel
1. Truy cập [Vercel Dashboard](https://vercel.com/new) ➔ bấm **Add New... ➔ Project**.
2. Chọn Git repository **`linhgotech/congnghebdsvn`** ➔ bấm **Import**.
3. Điền chính xác các mục cấu hình:

| Mục trên giao diện Vercel | Giá trị điền chính xác | Ghi chú |
| :--- | :--- | :--- |
| **Project Name** | `congnghebdsvn` | Tạo domain dạng `https://congnghebdsvn.vercel.app` |
| **Framework Preset** | `Next.js` | Tự nhận diện Next.js 15 |
| **Root Directory** | Bấm **Edit** ➔ chọn **`apps/web`** | **Bắt buộc!** Vercel sẽ tự đọc `apps/web/vercel.json` |
| **Build and Output Settings** | Giữ nguyên mặc định *(đã cấu hình trong `apps/web/vercel.json`)* | Tự chạy `cd ../.. && npm install` và `build:shared` + `build:web` |

### 3.2. Bước 2: Điền Environment Variables trên Vercel
Mở mục **Environment Variables**, thêm đúng 5 biến sau (tick chọn cả **Production** và **Preview**):

| Key | Value (Thay bằng giá trị thật của bạn) | Lưu ý |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | `https://<ten-service-render>.onrender.com` | **KHÔNG có dấu `/` ở cuối** |
| `NEXT_PUBLIC_SITE_URL` | `https://bds.lamthutuc.vn` | **KHÔNG có dấu `/` ở cuối** (dùng tên miền chính thức để Canonical SEO & Sitemap trỏ chuẩn) |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<PROJECT_REF>.supabase.co` | Lấy ở Supabase ➔ Project Settings ➔ API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJhbGciOi...` *(anon public key)* | Lấy ở Supabase ➔ Project Settings ➔ API |
| `NEXT_PUBLIC_ENABLE_34_PROVINCES` | `false` | Đổi `true` khi muốn mở rộng 34 tỉnh/thành |

Bấm **Deploy** và đợi ~2 phút để Vercel xuất bản xong bản Production.

### 3.3. Bước 3 (BẮT BUỘC): Khóa Đồng bộ 2 Chiều Vercel ↔ Render (CORS & SEO URL)
Ngay khi Vercel deploy xong và trỏ tên miền **`https://bds.lamthutuc.vn`** + **`https://congnghebdsvn.vercel.app`**:
1. Quay lại **Render Dashboard ➔ `cnbds-propflow-api` ➔ Environment**.
2. Sửa 2 biến:
   - `CORS_ORIGIN` = `https://bds.lamthutuc.vn,https://congnghebdsvn.vercel.app` *(liệt kê cả 2 domain, cách nhau bằng dấu phẩy, không khoảng trắng, không `/` cuối)*
   - `APP_BASE_URL` = `https://bds.lamthutuc.vn`
3. Bấm **Save Changes** trên Render để API áp dụng CORS mới (~30 giây).

---

## PHẦN 4: KIỂM CHỨNG GO-LIVE TOÀN TRÌNH (5 PHÚT)

| # | Màn hình / Endpoint kiểm tra | Kỳ vọng đạt chuẩn |
| :---: | :--- | :--- |
| 1 | `https://<render-api>/health` | Trả HTTP 200, `database: "up"` |
| 2 | `https://<vercel-domain>/` | Hiển thị 6 BĐS nổi bật TP. Cần Thơ lấy trực tiếp từ Supabase, biểu đồ giá Cần Thơ, nút Mascot AI 3D |
| 3 | `https://<vercel-domain>/can-tho/ban-nha-pho/ninh-kieu` | Hiển thị Split-View danh sách + Bản đồ tương tác + FAQ SEO |
| 4 | `https://<vercel-domain>/bds/ban-nha-pho-mat-tien-mau-than-ninh-kieu-ct00113` | Trả **HTTP 200** (Zero-404), hiện banner *"Đã giao dịch"* (`SoldOut`) + 6 căn thay thế ±15% giá, KHÔNG lộ SĐT thô trước khi bấm Reveal |
| 5 | `https://<vercel-domain>/admin/login` | Đăng nhập `admin@propflow.vn` / `PropFlow@2026` ➔ vào `/admin/dashboard` thấy đèn xanh **Live Realtime**, `/admin/inventory` (15 BĐS), `/admin/syndication`, `/admin/crm` (10 khách 3 thời điểm **Quá khứ · Hiện tại · Tương lai**) |

> **Khuyến nghị bảo mật sau Go-Live:** Sau khi đăng nhập kiểm tra thành công, hãy đổi mật khẩu tài khoản `admin@propflow.vn` (và cân nhắc bật 2FA trên Supabase/Render/Vercel/GitHub).

---

## PHẦN 5: TỰ ĐỘNG HÓA ĐỒNG BỘ MỖI KHI PUSH CODE (TÙY CHỌN GITHUB ACTIONS)

Vì cả **Render** và **Vercel** đều đã liên kết trực tiếp với GitHub `linhgotech/congnghebdsvn` (nhánh `main`), mỗi lần bạn `git push origin main`:
- **Render** tự động build lại Backend API.
- **Vercel** tự động build lại Frontend Next.js 15.
- Nếu muốn **GitHub Actions** (`.github/workflows/deploy.yml`) tự động chạy `prisma migrate deploy` lên Supabase mỗi khi có bảng `cnbds_*` mới, chỉ cần thêm 2 Secrets vào `https://github.com/linhgotech/congnghebdsvn/settings/secrets/actions`:
  - `DATABASE_URL` (Supabase cổng `6543`)
  - `DIRECT_URL` (Supabase cổng `5432`)
- *(Tùy chọn)* Thêm `RENDER_API_DEPLOY_HOOK_URL`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` nếu muốn GitHub Actions điều phối thứ tự deploy; có thể **bỏ trống** `RENDER_WORKER_DEPLOY_HOOK_URL` vì bạn không dùng Worker trả phí.

---

## PHẦN 6: KÍCH HOẠT ĐĂNG NHẬP OAUTH (GOOGLE / FACEBOOK / ZALO) & GỬI OTP GMAIL THỰC TẾ TRÊN RENDER

Hệ thống **Công Nghệ Bất Động Sản - Cần Thơ & 34 Tỉnh Thành** đã tích hợp sẵn luồng OAuth thực tế, đăng ký Gmail, gửi mã OTP 6 số qua Gmail khi quên mật khẩu, khóa 5 giây + CAPTCHA sau 3 lần nhập sai. Để bật đủ 4 dịch vụ trên **Render Dashboard ➔ `cnbds-propflow-api` ➔ Environment**, bổ sung các biến sau:

### 6.1. Gửi OTP thực tế qua Gmail (App Password)
1. Vào [Google Account Security](https://myaccount.google.com/security) ➔ Bật **Xác minh 2 bước (2-Step Verification)** ➔ Tạo **Mật khẩu ứng dụng (App Password)** 16 ký tự.
2. Thêm vào Render Environment:
   - `SMTP_HOST` = `smtp.gmail.com`
   - `SMTP_PORT` = `465`
   - `SMTP_USER` = `<tai-khoan-gmail-cua-ban>@gmail.com`
   - `SMTP_PASS` = `<app-password-16-ky-tu>`
   - `SMTP_FROM` = `"Công Nghệ Bất Động Sản" <<tai-khoan-gmail-cua-ban>@gmail.com>`

### 6.2. Đăng nhập liên kết Google (Gmail)
1. Vào [Google Cloud Console ➔ Credentials](https://console.cloud.google.com/apis/credentials) ➔ **Create OAuth Client ID (Web Application)**.
2. **Authorized redirect URI:** `https://<ten-service-render>.onrender.com/api/v1/auth/oauth/google/callback`
3. Thêm vào Render Environment:
   - `API_BASE_URL` = `https://<ten-service-render>.onrender.com`
   - `GOOGLE_CLIENT_ID` = `<client-id>`
   - `GOOGLE_CLIENT_SECRET` = `<client-secret>`

### 6.3. Đăng nhập liên kết Facebook
1. Vào [Meta for Developers](https://developers.facebook.com/apps) ➔ Tạo App **Facebook Login** ➔ **Valid OAuth Redirect URIs:** `https://<ten-service-render>.onrender.com/api/v1/auth/oauth/facebook/callback`
2. Thêm vào Render Environment:
   - `FACEBOOK_CLIENT_ID` = `<app-id>`
   - `FACEBOOK_CLIENT_SECRET` = `<app-secret>`

### 6.4. Đăng nhập liên kết Zalo
1. Vào [Zalo Developers](https://developers.zalo.me/) ➔ Tạo ứng dụng ➔ **Callback URL:** `https://<ten-service-render>.onrender.com/api/v1/auth/oauth/zalo/callback`
2. Thêm vào Render Environment:
   - `ZALO_APP_ID` = `<zalo-app-id>`
   - `ZALO_APP_SECRET` = `<zalo-app-secret>`

> **Mẹo bảo mật:** Thêm `CAPTCHA_SECRET` (chuỗi ngẫu nhiên >= 32 ký tự) trên Render để ký số mã CAPTCHA SVG độc lập với `JWT_ACCESS_SECRET`.
