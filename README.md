# PropFlow VN — Nền tảng PropTech Đa Kênh, SEO Geo-Silo & CRM 360°

**PropFlow VN** là hệ thống Monorepo chuẩn Production phục vụ phân phối bất động sản chuyên nghiệp, triển khai Phase 1 cho **TP. Cần Thơ** (Ninh Kiều, Cái Răng, Bình Thủy, Ô Môn, Thốt Nốt...) và nạp sẵn khung **34 Tỉnh/Thành phố** để mở rộng toàn quốc bằng Feature Flag mà không sửa kiến trúc.

## 1. Cấu trúc Monorepo
```text
propflow-vn/
├── apps/
│   ├── web/                  # Next.js 15 App Router (Client Portal + Admin Command Center) -> Vercel
│   └── api/                  # NestJS API + BullMQ Syndication Worker + Prisma -> Render
├── packages/
│   └── shared/               # Shared Zod schemas, Enums, Lead Scoring Engine & DTOs
├── docs/                     # PROJECT_CHARTER, ROADMAP_SPRINTS, RISK_REGISTER, SECURITY_CHECKLIST, DATABASE_NAMING_STANDARD, PLATFORM_DEPLOYMENT_GUIDE
├── scripts/                  # verify-db-prefix.mjs (kiểm tra tự động tiếp đầu ngữ cnbds_)
├── infra/
│   ├── nginx/nginx.conf      # Reverse proxy TLS 1.3 / HTTP2 / Gzip / Rate Limiting
│   └── k6/load-test.js       # Load test 50 -> 300 -> 500 VU
├── .github/workflows/deploy.yml
├── docker-compose.yml
├── render.yaml
└── package.json
```

## 2. Khởi chạy nhanh tại Local

### Bước 1: Cài đặt & sinh Prisma Client
```bash
npm install
npm run build:shared
npm run prisma:generate
```

### Bước 2: Khởi động PostgreSQL (`pgvector`) & Redis 7
```bash
docker compose up -d postgres redis
```
Sao chép file mẫu biến môi trường:
- `.env.example` -> `.env`
- `apps/api/.env.example` -> `apps/api/.env`
- `apps/web/.env.example` -> `apps/web/.env.local`

### Bước 3: Chạy Migration & Seed dữ liệu TP. Cần Thơ + 34 Tỉnh
```bash
npm run prisma:migrate
npm run prisma:seed
```
> **Tài khoản quản trị Seed mặc định:**
> - Super Admin: `admin@propflow.vn` / `PropFlow@2026`
> - Manager Cần Thơ: `manager.cantho@propflow.vn` / `PropFlow@2026`
> - Agent Cần Thơ: `sale.cantho@propflow.vn` / `PropFlow@2026`

### Bước 4: Khởi chạy đồng thời API, BullMQ Worker và Web
```bash
npm run dev:api      # http://localhost:4000 (Health: /health, Metrics: /metrics)
npm run dev:worker   # BullMQ Syndication Worker độc lập
npm run dev:web      # http://localhost:3000 (Admin: /admin/dashboard)
```

## 3. Kiểm thử Tự động & Load Test
```bash
npm run lint
npm run typecheck
npm run test         # Chạy toàn bộ Shared unit tests + NestJS Supertest TC-01 -> TC-06
npm run build        # Build toàn bộ Monorepo (shared + api + web)

# Chạy k6 Load Test (50 -> 300 -> 500 VU)
k6 run -e API_BASE_URL=http://localhost:4000 infra/k6/load-test.js
```

## 4. Quy chuẩn CSDL (`cnbds_`) & Triển khai Production
- **Quy tắc bắt buộc:** 100% bảng CSDL (hiện tại & phát sinh mới về sau) đều bắt buộc mang tiếp đầu ngữ `cnbds_` (`cnbds_admin_units`, `cnbds_properties`, `cnbds_customers`, ...). Xem chi tiết tại [docs/DATABASE_NAMING_STANDARD.md](./docs/DATABASE_NAMING_STANDARD.md) và kiểm tra bằng `npm run verify:db-prefix`.
- **Hướng dẫn cấu hình chi tiết từng nền tảng & đồng bộ CI/CD (GitHub ↔ Supabase ↔ Render ↔ Vercel):** Xem đầy đủ từng bước tại [docs/PLATFORM_DEPLOYMENT_GUIDE.md](./docs/PLATFORM_DEPLOYMENT_GUIDE.md).
# congnghebdsvn
