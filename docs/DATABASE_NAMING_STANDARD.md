# CHUẨN ĐẶT TÊN BẢNG CSDL (`cnbds_` PREFIX STANDARD)

## 1. Quy tắc Bắt buộc Toàn Hệ Thống
Để đảm bảo tính nhất quán khi vận hành chung hạ tầng PostgreSQL / Supabase và phòng tránh xung đột namespace khi mở rộng đa dự án, **100% bảng dữ liệu trong hệ thống Công Nghệ Bất Động Sản (cả hiện tại lẫn mọi bảng phát sinh mới về sau) bắt buộc phải có tiếp đầu ngữ `cnbds_`**.

## 2. Danh mục 16 Bảng Hiện hành (`cnbds_*`)
| # | Prisma Model | Tên bảng PostgreSQL / Supabase | RLS | Realtime |
| :---: | :--- | :--- | :---: | :---: |
| 1 | `AdminUnit` | `cnbds_admin_units` | Bật | — |
| 2 | `User` | `cnbds_users` | Bật | — |
| 3 | `OAuthAccount` | `cnbds_oauth_accounts` | Bật | — |
| 4 | `PasswordResetOtp` | `cnbds_password_reset_otps` | Bật | — |
| 5 | `Property` | `cnbds_properties` | Bật | **Live** |
| 6 | `PropertyAuditLog` | `cnbds_property_audit_logs` | Bật | — |
| 7 | `DistributionChannel` | `cnbds_distribution_channels` | Bật | — |
| 8 | `ChannelPost` | `cnbds_channel_posts` | Bật | **Live** |
| 9 | `PostAnalyticsEvent` | `cnbds_post_analytics_events` | Bật | **Live** |
| 10 | `Customer` | `cnbds_customers` | Bật | **Live** |
| 11 | `CustomerDemand` | `cnbds_customer_demands` | Bật | — |
| 12 | `LeadActivity` | `cnbds_lead_activities` | Bật | — |
| 13 | `KnowledgeChunk` | `cnbds_knowledge_chunks` | Bật | — |
| 14 | `PostTraceRun` | `cnbds_post_trace_runs` | Bật | **Live** |
| 15 | `PostTraceMatch` | `cnbds_post_trace_matches` | Bật | — |
| 16 | `MemberActivityLog` | `cnbds_member_activity_logs` | Bật | **Live** |

## 3. Các Tầng Bảo vệ Tự động cho Bảng Phát sinh Mới Về sau
1. **AI Workspace Rule:** `.agent/rules/db-table-prefix-cnbds.md` tự động áp đặt quy tắc cho mọi AI Agent khi thêm bảng mới.
2. **CLI Guard (`npm run verify:db-prefix`):** Script `scripts/verify-db-prefix.mjs` kiểm tra toàn bộ `schema.prisma`, mọi file SQL trong `prisma/migrations/**` và hook `useRealtimeMetrics.ts`; chặn build/CI ngay lập tức nếu phát hiện bảng thiếu `cnbds_`.
3. **Automated Jest Test (`TC-07`):** Kiểm thử tự động trong `apps/api/test/propflow.e2e.spec.ts` xác nhận 100% Prisma Model và toàn bộ SQL migration đều map sang `cnbds_*`.
