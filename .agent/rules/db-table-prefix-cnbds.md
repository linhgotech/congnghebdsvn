# QUY TẮC BẮT BUỘC: TIẾP ĐẦU NGỮ BẢNG CSDL `cnbds_`

Từ nay về sau, mọi thao tác khởi tạo, bổ sung hoặc chỉnh sửa cấu trúc cơ sở dữ liệu trong dự án **PropFlow VN / CNBDS** bắt buộc tuân thủ tuyệt đối các nguyên tắc sau:

1. **Tiếp đầu ngữ bắt buộc (`cnbds_`):**
   - 100% bảng dữ liệu trong schema `public` của PostgreSQL / Supabase PHẢI bắt đầu bằng `cnbds_` (snake_case, chữ thường), ví dụ: `cnbds_properties`, `cnbds_customers`, `cnbds_zalo_campaigns`.
2. **Prisma ORM (`apps/api/prisma/schema.prisma`):**
   - Mọi `model <ModelName>` mới PHẢI khai báo `@@map("cnbds_<ten_bang_so_nhieu>")`.
3. **SQL Migrations, RLS & Supabase Realtime:**
   - Mọi câu lệnh `CREATE TABLE`, `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`, `CREATE POLICY`, và `ALTER PUBLICATION supabase_realtime ADD TABLE` PHẢI dùng đúng tên bảng có tiền tố `cnbds_`.
   - Mọi kênh đăng ký Supabase Realtime ở Frontend (`apps/web/src/hooks/useRealtimeMetrics.ts`) PHẢI dùng tên bảng `cnbds_*`.
4. **Cơ chế Kiểm tra Tự động (Không được bỏ qua):**
   - Trước khi commit hoặc deploy, bắt buộc chạy `npm run verify:db-prefix` (đã tích hợp sẵn vào `npm run lint`, Jest `TC-07` và GitHub Actions CI/CD).
