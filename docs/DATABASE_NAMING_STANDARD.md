# CHUẨN ĐẶT TÊN BẢNG CSDL (`cnbds_` PREFIX STANDARD)

## 1. Quy tắc Bắt buộc Toàn Hệ Thống
Để đảm bảo tính nhất quán khi vận hành chung hạ tầng PostgreSQL / Supabase và phòng tránh xung đột namespace khi mở rộng đa dự án, **100% bảng dữ liệu trong hệ thống (cả hiện tại lẫn mọi bảng phát sinh mới về sau) bắt buộc phải có tiếp đầu ngữ `cnbds_`**.

## 2. Danh mục 11 Bảng Hiện hành (`cnbds_*`)
| # | Prisma Model | Tên bảng PostgreSQL / Supabase | RLS | Realtime |
| :---: | :--- | :--- | :---: | :---: |
| 1 | `AdminUnit` | `cnbds_admin_units` | Bật | — |
| 2 | `User` | `cnbds_users` | Bật | — |
| 3 | `Property` | `cnbds_properties` | Bật | **Live** |
| 4 | `PropertyAuditLog` | `cnbds_property_audit_logs` | Bật | — |
| 5 | `DistributionChannel` | `cnbds_distribution_channels` | Bật | — |
| 6 | `ChannelPost` | `cnbds_channel_posts` | Bật | **Live** |
| 7 | `PostAnalyticsEvent` | `cnbds_post_analytics_events` | Bật | **Live** |
| 8 | `Customer` | `cnbds_customers` | Bật | **Live** |
| 9 | `CustomerDemand` | `cnbds_customer_demands` | Bật | — |
| 10 | `LeadActivity` | `cnbds_lead_activities` | Bật | — |
| 11 | `KnowledgeChunk` | `cnbds_knowledge_chunks` | Bật | — |

## 3. 4 Tầng Bảo vệ Tự động cho Bảng Phát sinh Mới Về sau
1. **AI Workspace Rule:** `.agent/rules/db-table-prefix-cnbds.md` tự động áp đặt quy tắc cho mọi AI Agent khi thêm bảng mới.
2. **CLI Guard (`npm run verify:db-prefix`):** Script `scripts/verify-db-prefix.mjs` kiểm tra toàn bộ `schema.prisma`, mọi file SQL trong `prisma/migrations/**` và hook `useRealtimeMetrics.ts`; chặn build/CI ngay lập tức nếu phát hiện bảng thiếu `cnbds_`.
3. **Automated Jest Test (`TC-07`):** Kiểm thử tự động trong `apps/api/test/propflow.e2e.spec.ts` xác nhận 100% Prisma Model đều map sang `cnbds_*`.
4. **PostgreSQL Event Trigger (`trg_cnbds_enforce_table_prefix`):** Chặn trực tiếp ở tầng DDL PostgreSQL nếu có lệnh `CREATE TABLE` thiếu tiền tố `cnbds_` (bỏ qua an toàn các bảng hệ thống `_prisma_migrations`, `spatial_ref_sys`).
