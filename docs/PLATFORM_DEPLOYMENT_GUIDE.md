# HƯỚNG DẪN CẤU HÌNH & ĐỒNG BỘ 4 NỀN TẢNG PRODUCTION (PROPFLOW VN / CNBDS)

Tài liệu này hướng dẫn chi tiết từng bước thiết lập và **đồng bộ tự động toàn trình** giữa 4 nền tảng:
**GitHub (`linhgotech/congnghebdsvn`) ➔ Supabase (PostgreSQL 16 + PostGIS + pgvector + Realtime) ➔ Render (NestJS API + BullMQ Worker + Redis) ➔ Vercel (Next.js 15)**.

---

## 0. Kiến trúc Luồng Đồng bộ Tự động (CI/CD & Runtime)

```text
[Developer / AI Agent]
        │  git push origin main
        ▼
┌────────────────────────────────────────────────────────────────────┐
│ 1. GITHUB (https://github.com/linhgotech/congnghebdsvn.git)       │
│    GitHub Actions (.github/workflows/deploy.yml):                  │
│    ① verify:db-prefix (chặn mọi bảng thiếu cnbds_)                │
│    ② lint -> typecheck -> test (TC-01..TC-07) -> build -> audit   │
└───────┬──────────────────────────┬──────────────────────────┬──────┘
        │ prisma migrate deploy    │ POST Deploy Hook URLs    │ vercel deploy --prod
        ▼                          ▼                          ▼
┌──────────────────┐     ┌───────────────────────┐   ┌───────────────────────┐
│ 2. SUPABASE      │◄────┤ 3. RENDER (Singapore) │◄──┤ 4. VERCEL (Edge/CDN)  │
│  • 11 bảng cnbds_│     │  • propflow-api       │   │  • Client Portal SEO  │
│  • PostGIS/Vector│     │  • propflow-worker    │   │  • Admin Command Ctr  │
│  • RLS + Realtime├────►│  • propflow-redis     │   │  • Supabase Realtime  │
└──────────────────┘     └───────────────────────┘   └───────────────────────┘
        └─────────────────── WebSocket Realtime (cnbds_*) ───────────▲
```

> **Thứ tự cấu hình chuẩn (tránh vòng lặp biến môi trường):**
> **Bước 1: Supabase** ➔ **Bước 2: Render** ➔ **Bước 3: Vercel** ➔ **Bước 4: Cập nhật CORS/URL trên Render & GitHub Actions Secrets**.

---

## BƯỚC 1: CẤU HÌNH SUPABASE (CSDL `cnbds_*`, PostGIS, `pgvector`, RLS & Realtime)

### 1.1. Khởi tạo Project
1. Truy cập [Supabase Dashboard](https://supabase.com/dashboard) ➔ bấm **New Project**.
2. Chọn Organization, đặt tên `cnbds-propflow-prod`, đặt **Database Password** mạnh (lưu lại mật khẩu này — tránh dùng ký tự đặc biệt như `@`, `#`, `?` trong mật khẩu hoặc phải URL-encode).
3. Chọn **Region:** `Southeast Asia (Singapore)` (tối ưu độ trễ cho TP. Cần Thơ & Việt Nam).

### 1.2. Lấy 4 thông số kết nối cốt lõi
1. Bấm nút **Connect** trên thanh trên cùng ➔ chọn tab **ORMs** ➔ **Prisma**:
   - **`DATABASE_URL`** (Transaction Pooler — cổng `6543`):
     ```env
     postgresql://postgres.<PROJECT_REF>:<DB_PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=15
     ```
   - **`DIRECT_URL`** (Session Pooler hoặc Direct Connection — cổng `5432`, bắt buộc dùng cho Prisma Migrate):
     ```env
     postgresql://postgres.<PROJECT_REF>:<DB_PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
     ```
2. Vào **Project Settings ➔ API**:
   - Sao chép **Project URL** ➔ dùng cho `NEXT_PUBLIC_SUPABASE_URL`.
   - Sao chép **anon public key** ➔ dùng cho `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

### 1.3. Khởi tạo 11 bảng `cnbds_*` & Nạp dữ liệu Seed TP. Cần Thơ + 34 Tỉnh
Tại thư mục dự án trên máy local (hoặc qua GitHub Actions):
```powershell
# Điền DATABASE_URL và DIRECT_URL của Supabase vào apps/api/.env
Copy-Item apps/api/.env.example apps/api/.env

# Chạy migration (tự động bật postgis, vector, pgcrypto, tạo 11 bảng cnbds_*, RLS & Realtime)
npm run prisma:migrate

# Nạp dữ liệu mẫu TP. Cần Thơ (15 BĐS, 10 khách hàng 360°, 4 kênh) + khung 34 tỉnh/thành
npm run prisma:seed
```
> **Lưu ý nếu DB Supabase cũ đã từng tạo bảng chưa có tiền tố `cnbds_`:** Mở **Supabase SQL Editor**, dán và chạy file `apps/api/prisma/sql/rename_existing_to_cnbds.sql` trước khi chạy `prisma:migrate`.

### 1.4. Kiểm tra xác nhận trên Supabase Dashboard
- **Database ➔ Tables:** Đủ 11 bảng mang tiếp đầu ngữ `cnbds_` (`cnbds_admin_units`, `cnbds_users`, `cnbds_properties`, `cnbds_property_audit_logs`, `cnbds_distribution_channels`, `cnbds_channel_posts`, `cnbds_post_analytics_events`, `cnbds_customers`, `cnbds_customer_demands`, `cnbds_lead_activities`, `cnbds_knowledge_chunks`), tất cả đều hiện trạng thái **RLS Enabled**.
- **Database ➔ Publications ➔ `supabase_realtime`:** Xác nhận 4 bảng sau đã bật tick xanh:
  - `cnbds_properties`
  - `cnbds_channel_posts`
  - `cnbds_customers`
  - `cnbds_post_analytics_events`
- **Storage (khuyến nghị):** Tạo bucket Public tên `cnbds-property-images` để lưu ảnh dự án & sổ hồng watermark.

---

## BƯỚC 2: CẤU HÌNH RENDER (NestJS API + BullMQ Worker + Redis)

Dự án đã tích hợp sẵn file Infrastructure-as-Code [`render.yaml`](../render.yaml) để triển khai đồng bộ 3 dịch vụ chỉ với 1 lần kết nối.

### 2.1. Sinh khóa mã hóa AES-256-GCM trước khi tạo Blueprint
Chạy lệnh sau trên máy local để tạo chuỗi **64 ký tự hex (32 bytes)** cho biến `CHANNEL_ENCRYPTION_KEY`:
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 2.2. Khởi tạo Blueprint trên Render
1. Truy cập [Render Dashboard](https://dashboard.render.com) ➔ bấm **New +** ➔ **Blueprint**.
2. Kết nối tài khoản GitHub và chọn repository **`linhgotech/congnghebdsvn`** (nhánh `main`).
3. Render sẽ tự đọc `render.yaml` và chuẩn bị tạo đồng thời 3 tài nguyên tại vùng **Singapore**:
   - `propflow-redis` (Managed Redis 7 — tự động cấp `REDIS_URL` cho API & Worker).
   - `propflow-api` (Web Service Docker, health check `/health`).
   - `propflow-syndication-worker` (Background Worker chạy `node apps/api/dist/worker.js`).

### 2.3. Điền biến môi trường (`sync: false`) trên Render
Điền chính xác bảng sau cho **`propflow-api`** và **`propflow-syndication-worker`**:

| Biến môi trường | Áp dụng cho | Giá trị mẫu / Hướng dẫn |
| :--- | :---: | :--- |
| `DATABASE_URL` | API + Worker | Chuỗi Transaction Pooler Supabase (cổng `6543`, `?pgbouncer=true`) |
| `DIRECT_URL` | API + Worker | Chuỗi Direct/Session Supabase (cổng `5432`) |
| `CHANNEL_ENCRYPTION_KEY` | API + Worker | Chuỗi 64 ký tự hex vừa sinh ở mục 2.1 (phải giống nhau giữa API & Worker) |
| `CORS_ORIGIN` | API | Domain Vercel Production (VD: `https://congnghebdsvn.vercel.app,https://propflow.vn`) — **không có dấu `/` cuối** |
| `APP_BASE_URL` | API + Worker | Domain chính của Client Portal (VD: `https://congnghebdsvn.vercel.app`) |
| `ENABLE_34_PROVINCES` | API | `false` (Phase 1 TP. Cần Thơ) — đổi thành `true` khi bật toàn quốc 34 tỉnh |
| `GEMINI_API_KEY` | API | (Tùy chọn) API Key Google AI Studio cho AI Copywriter & AI CSKH 24/7 |
| `FACEBOOK_PAGE_ACCESS_TOKEN` | Worker | (Tùy chọn) Token đăng tin Facebook Page thật (để trống sẽ chạy Dry-Run + Export 1-click) |
| `ZALO_OA_ACCESS_TOKEN` | Worker | (Tùy chọn) Token Zalo OA thật |
| `TELEGRAM_BOT_TOKEN` & `TELEGRAM_ALERT_CHAT_ID` | API | (Tùy chọn) Bắn cảnh báo HOT Lead (>= 80 điểm) về nhóm Sale trong < 5 phút |
| `SENTRY_DSN` | API + Worker | (Tùy chọn) DSN Sentry giám sát lỗi Production |

> `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `WEBHOOK_HMAC_SECRET` được `render.yaml` tự sinh an toàn (`generateValue: true`), và `REDIS_URL` tự liên kết từ `propflow-redis`.

### 2.4. Lấy URL API và 2 Deploy Hook URLs
1. Sau khi `propflow-api` deploy xanh, sao chép URL (VD: `https://propflow-api.onrender.com`) và kiểm tra:
   - Mở `https://propflow-api.onrender.com/health` ➔ phải trả `{"success":true,"data":{"status":"ok",...}}`.
2. Vào **Settings ➔ Deploy Hook** của **`propflow-api`** ➔ sao chép URL làm `RENDER_API_DEPLOY_HOOK_URL`.
3. Vào **Settings ➔ Deploy Hook** của **`propflow-syndication-worker`** ➔ sao chép URL làm `RENDER_WORKER_DEPLOY_HOOK_URL`.

---

## BƯỚC 3: CẤU HÌNH VERCEL (Next.js 15 Client Portal & Admin Command Center)

### 3.1. Import Monorepo vào Vercel
1. Truy cập [Vercel Dashboard](https://vercel.com/new) ➔ **Import Git Repository** ➔ chọn **`linhgotech/congnghebdsvn`**.
2. Tại mục **Root Directory**, bấm **Edit** và chọn đúng thư mục: **`apps/web`**.
3. **Framework Preset:** `Next.js` (Vercel tự đọc [`apps/web/vercel.json`](../apps/web/vercel.json) đã cấu hình sẵn `installCommand`, `buildCommand`, Security Headers và ISR Cache-Control).

### 3.2. Điền Environment Variables trên Vercel
Vào **Project Settings ➔ Environment Variables** (chọn Production & Preview):

| Biến môi trường | Giá trị |
| :--- | :--- |
| `NEXT_PUBLIC_API_URL` | URL Render API ở Bước 2.4 (VD: `https://propflow-api.onrender.com`) |
| `NEXT_PUBLIC_SITE_URL` | Domain Production Vercel hoặc custom domain (VD: `https://congnghebdsvn.vercel.app`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL từ Supabase (Bước 1.2) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public `anon` key từ Supabase (Bước 1.2) |
| `NEXT_PUBLIC_ENABLE_34_PROVINCES` | `false` (Phase 1 Cần Thơ) hoặc `true` (34 tỉnh) |
| `NEXT_PUBLIC_SENTRY_DSN` | (Tùy chọn) Sentry DSN cho Frontend |

### 3.3. Khóa đồng bộ 2 chiều Vercel ↔ Render
1. Bấm **Deploy** trên Vercel và lấy domain live (VD: `https://congnghebdsvn.vercel.app`).
2. Quay lại **Render ➔ `propflow-api` ➔ Environment**, cập nhật `CORS_ORIGIN` và `APP_BASE_URL` đúng domain Vercel vừa nhận (nhớ không có `/` ở cuối), sau đó bấm **Save & Redeploy**.
3. Để gắn GitHub Actions deploy Vercel tự động:
   - Vào **Vercel Account Settings ➔ Tokens** ➔ tạo token mới ➔ lưu làm `VERCEL_TOKEN`.
   - Vào **Project Settings ➔ General** ➔ lấy **Project ID** (`VERCEL_PROJECT_ID`).
   - Vào **Team/Account Settings ➔ General** ➔ lấy **Team/Org ID** (`VERCEL_ORG_ID`).

---

## BƯỚC 4: ĐỒNG BỘ TỰ ĐỘNG QUA GITHUB ACTIONS (`linhgotech/congnghebdsvn`)

Mở repository `https://github.com/linhgotech/congnghebdsvn` ➔ **Settings ➔ Secrets and variables ➔ Actions ➔ New repository secret**, thêm đủ **7 Secrets**:

| # | Tên GitHub Secret | Nguồn lấy | Tác dụng trong CI/CD |
| :---: | :--- | :--- | :--- |
| 1 | `DATABASE_URL` | Supabase (cổng `6543`) | Kết nối Prisma khi migrate |
| 2 | `DIRECT_URL` | Supabase (cổng `5432`) | Chạy `prisma migrate deploy` tự động lên Supabase |
| 3 | `RENDER_API_DEPLOY_HOOK_URL` | Render `propflow-api` | Kích hoạt deploy mới NestJS API sau khi migrate xong |
| 4 | `RENDER_WORKER_DEPLOY_HOOK_URL` | Render `propflow-syndication-worker` | Kích hoạt deploy mới BullMQ Worker đồng bộ cùng API |
| 5 | `VERCEL_TOKEN` | Vercel Account Tokens | Xác thực CLI deploy Vercel từ GitHub Actions |
| 6 | `VERCEL_ORG_ID` | Vercel Team/Account ID | Định danh tổ chức Vercel |
| 7 | `VERCEL_PROJECT_ID` | Vercel Project Settings | Định danh dự án `apps/web` trên Vercel |

### Cơ chế đồng bộ sau khi hoàn tất Bước 4
Từ thời điểm này trở đi, mỗi khi bạn cập nhật mã nguồn (hoặc thêm bảng `cnbds_*` mới) và chạy:
```powershell
git add .
git commit -m "feat: mo ta tinh nang moi"
git push origin main
```
**GitHub Actions (`.github/workflows/deploy.yml`) sẽ tự động chạy toàn bộ 7 pha liên hoàn:**
1. Kiểm tra 100% bảng CSDL mang tiếp đầu ngữ `cnbds_` (`npm run verify:db-prefix`).
2. Chạy `lint` + `typecheck` + `test` (`TC-01` → `TC-07`) + `build` toàn Monorepo + `npm audit`.
3. Chỉ khi 100% PASS, tự động chạy `prisma migrate deploy` cập nhật bảng `cnbds_*` lên **Supabase**.
4. Gọi Deploy Hook cập nhật đồng thời **Render API** và **Render BullMQ Worker**.
5. Build & phát hành bản Production lên **Vercel**.

> **Mẹo tránh deploy trùng lặp:** Khi đã bật Deploy Hook trên GitHub Actions, bạn có thể tắt `Auto-Deploy` trên Render (hoặc giữ nguyên nếu muốn deploy tức thì) và cấu hình `Ignored Build Step` trên Vercel nếu muốn chỉ deploy sau khi GitHub Actions test PASS.

---

## BƯỚC 5: CHECKLIST KIỂM THỬ GO-LIVE & XỬ LÝ SỰ CỐ NHANH

### Checklist nghiệm thu sau khi đồng bộ (5 phút)
1. **API Health:** `GET https://<render-api>/health` ➔ `database: "up"`, `redis: "PONG"`.
2. **Client Portal SEO:** Mở `https://<vercel-domain>/can-tho/ban-nha-pho/ninh-kieu`, mở `View Page Source` xác nhận có `<link rel="canonical">`, `BreadcrumbList`, `FAQPage` và **không lộ số điện thoại thô**.
3. **Zero-404 SoldOut:** Mở trang chi tiết căn `CT00113` (`/bds/ban-nha-pho-mat-tien-mau-than-ninh-kieu-ct00113`) ➔ trả HTTP 200, hiện banner *"Đã giao dịch"* và 6 căn thay thế.
4. **Admin Login & Realtime:** Đăng nhập `https://<vercel-domain>/admin/login` với `admin@propflow.vn` / `PropFlow@2026` (nhớ đổi mật khẩu ngay sau lần đăng nhập đầu tiên!), mở `/admin/dashboard` kiểm tra đèn xanh **Live Realtime**.
5. **Mở rộng 34 Tỉnh/Thành khi sẵn sàng:** Đổi `ENABLE_34_PROVINCES=true` trên Render + Vercel hoặc gọi `PATCH /api/v1/admin-units/<code>/toggle` bằng tài khoản `SUPER_ADMIN`.

### Xử lý nhanh 4 lỗi hay gặp khi cấu hình lần đầu
| Triệu chứng | Nguyên nhân | Cách khắc phục |
| :--- | :--- | :--- |
| Lỗi `CORS blocked` khi đăng nhập `/admin/login` | `CORS_ORIGIN` trên Render sai domain hoặc dư dấu `/` cuối | Đặt chính xác `https://domain-vercel.vercel.app` (không có `/`), Redeploy API |
| `prisma migrate deploy` bị treo (hang) trên Supabase | Dùng cổng `6543` (Transaction Pooler) cho `DIRECT_URL` | Đổi `DIRECT_URL` sang cổng `5432` (Direct/Session Pooler) |
| Đèn `Live Realtime` không tự nhảy khi tạo Lead mới | Chưa bật Replication cho 4 bảng `cnbds_*` trên Supabase | Vào Supabase `Database -> Replication -> supabase_realtime` bật 4 bảng `cnbds_properties`, `cnbds_channel_posts`, `cnbds_customers`, `cnbds_post_analytics_events` |
| Đẩy lô đăng tin báo HTTP `422` | Trong lô có BĐS chưa ở trạng thái `AVAILABLE` hoặc thiếu `legalStatus` | Cập nhật pháp lý & chuyển trạng thái sang `AVAILABLE` trong `/admin/inventory` |
