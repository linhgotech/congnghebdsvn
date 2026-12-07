-- ==============================================================================
-- Script Chuyển đổi An toàn (Idempotent) — Dùng nếu DB cũ đã từng tạo bảng chưa có prefix `cnbds_`
-- Nếu cài mới hoàn toàn bằng `npm run prisma:migrate`, KHÔNG cần chạy file này.
-- ==============================================================================
DO $$
DECLARE
  pair RECORD;
BEGIN
  FOR pair IN
    SELECT * FROM (VALUES
      ('admin_units', 'cnbds_admin_units'),
      ('users', 'cnbds_users'),
      ('properties', 'cnbds_properties'),
      ('property_audit_logs', 'cnbds_property_audit_logs'),
      ('distribution_channels', 'cnbds_distribution_channels'),
      ('channel_posts', 'cnbds_channel_posts'),
      ('post_analytics_events', 'cnbds_post_analytics_events'),
      ('customers', 'cnbds_customers'),
      ('customer_demands', 'cnbds_customer_demands'),
      ('lead_activities', 'cnbds_lead_activities'),
      ('knowledge_chunks', 'cnbds_knowledge_chunks')
    ) AS t(old_name, new_name)
  LOOP
    IF to_regclass('public.' || quote_ident(pair.old_name)) IS NOT NULL
       AND to_regclass('public.' || quote_ident(pair.new_name)) IS NULL THEN
      EXECUTE format('ALTER TABLE public.%I RENAME TO %I', pair.old_name, pair.new_name);
    END IF;
  END LOOP;
END
$$;
