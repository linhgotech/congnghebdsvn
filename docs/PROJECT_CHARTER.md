# PROJECT CHARTER — PROPFLOW VN

## 1. Tầm nhìn & Định vị Sản phẩm
**PropFlow VN** là nền tảng PropTech hợp nhất dành cho doanh nghiệp phân phối và môi giới bất động sản tại Việt Nam, tích hợp 4 trụ cột vận hành khép kín trên một kiến trúc Monorepo chuẩn Production:

1. **Đăng tin hàng loạt đa kênh & Đo lường lượt xem thực tế:** Phân phối tự động 1-N bất động sản tới Website SEO, Facebook Page, Zalo OA và Cổng tin BĐS qua kiến trúc *Channel Adapter Pattern* + hàng đợi *BullMQ*, gắn mã theo dõi (`trackingShortCode` + UTM) cho từng bài đăng và phân tách tuyệt đối `raw_views` vs `verified_views` (lọc bot, yêu cầu thời gian đọc thực >= 5 giây).
2. **Quản lý Kho BĐS & Vòng đời Trạng thái chặt chẽ:** Kiểm soát vòng đời `DRAFT -> AVAILABLE -> RESERVED_DEPOSIT -> SOLD_LEASED -> OFF_MARKET`, bắt buộc lưu `PropertyAuditLog` cho mọi thay đổi trạng thái/giá và chặn cứng (HTTP 422) thao tác đăng tin với tài sản không khả dụng hoặc thiếu pháp lý.
3. **CRM 360° theo 3 Trục Thời gian (Quá khứ – Hiện tại – Tương lai):** Tự động gộp hồ sơ khách hàng theo SĐT (UNIQUE), lưu trữ tách bạch nhu cầu `PAST`, `PRESENT`, `FUTURE` (kèm nhắc việc tự động trước 14 ngày đến `targetDate`), chấm điểm Lead tự động (`HOT` / `WARM` / `COLD`) và vận hành Trợ lý AI CSKH 24/7 dùng RAG (`pgvector`).
4. **Admin Command Center & Báo cáo Realtime:** Theo dõi biến động kho hàng, hiệu suất từng bài đăng theo nguồn, phễu chuyển đổi Lead và bản đồ nhiệt cung-cầu theo phường/xã cập nhật tức thời qua Supabase Realtime.

## 2. Phạm vi Triển khai Địa lý (34 Tỉnh/Thành Ready)
- **Phase 1 (Go-Live mặc định):** **TP. Cần Thơ** (`provinceCode: "92"`, `slug: "can-tho"`), kích hoạt trọng điểm khu vực Ninh Kiều, Cái Răng, Bình Thủy, Ô Môn, Thốt Nốt và các phường/xã trực thuộc.
- **Phase 2 (Nhân bản toàn quốc):** Kiến trúc bảng `cnbds_admin_units` 2 cấp (`PROVINCE -> WARD`) nạp sẵn khung **34 tỉnh/thành phố** kết hợp Feature Flag `ENABLE_34_PROVINCES` và công tắc kích hoạt theo tỉnh trên Admin UI — mở rộng toàn quốc mà không sửa schema hay URL SEO.
- **Quy chuẩn CSDL:** 100% bảng CSDL (hiện tại & tương lai) bắt buộc có tiếp đầu ngữ `cnbds_` (chi tiết xem `docs/DATABASE_NAMING_STANDARD.md`).

## 3. Hạ tầng Công nghệ Bắt buộc
| Tầng hệ thống | Công nghệ chuẩn | Nền tảng triển khai |
| :--- | :--- | :--- |
| Monorepo & CI/CD | npm Workspaces (`apps/web`, `apps/api`, `packages/shared`) | GitHub & GitHub Actions |
| Database, Auth, Realtime, Vector | PostgreSQL 16 + PostGIS + `pgvector` + RLS + Realtime (Prisma ORM) | Supabase |
| Backend API & Worker | NestJS (TypeScript) + Zod + BullMQ + Redis | Render (`render.yaml`) |
| Frontend Portal & Admin | Next.js 15 (App Router) + Tailwind CSS + TanStack Query + Recharts | Vercel (`vercel.json`) |

## 4. Chỉ số Thành công (KPIs & SLAs)
- **Core Web Vitals (Client Portal):** LCP < 2.5s, CLS < 0.1, INP < 200ms.
- **API Performance (k6 Load Test 500 VU):** Error rate < 1%, `p(95) < 350ms`, `p(99) < 800ms`.
- **Lead Handover SLA:** Lead `HOT` (>= 80 điểm) phát cảnh báo Realtime + Webhook Sale khu vực < 5 phút.
- **Zero-404 SEO Equity:** 100% URL BĐS đã giao dịch (`SOLD_LEASED`) duy trì HTTP 200, Schema `SoldOut` và đề xuất 6 căn tương tự (±15% giá).
