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
├── docs/                     # PROJECT_CHARTER, ROADMAP_SPRINTS, RISK_REGISTER, SECURITY_CHECKLIST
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

## 4. Triển khai Production (Supabase + Render + Vercel + GitHub Actions)
1. **Supabase:** Tạo Project PostgreSQL 16 -> chạy `npm run prisma:migrate` (tự động kích hoạt `postgis`, `vector`, `pgcrypto`, RLS và Supabase Realtime Publication cho 4 bảng cốt lõi) -> chạy `npm run prisma:seed`.
2. **Render:** Kết nối repo GitHub với `render.yaml` để tự động khởi tạo `propflow-api`, `propflow-syndication-worker` và `propflow-redis`.
3. **Vercel:** Import thư mục `apps/web` (Root Directory: `apps/web`), điền biến môi trường `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. **GitHub Secrets:** Điền `DATABASE_URL`, `DIRECT_URL`, `RENDER_API_DEPLOY_HOOK_URL`, `RENDER_WORKER_DEPLOY_HOOK_URL`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` để kích hoạt CI/CD tự động mỗi lần push vào `main`.
# congnghebdsvn
