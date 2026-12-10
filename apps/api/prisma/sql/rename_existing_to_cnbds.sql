-- ==============================================================================
-- Script Chuyển đổi An toàn (Idempotent & Shared-DB Safe)
-- CHỈ đổi tên bảng thuộc PropFlow VN (chỉ đổi `users` khi có cột `province_scope`
-- đặc trưng của PropFlow VN, tuyệt đối KHÔNG chạm bảng `users` của dự án khác!)
-- ==============================================================================
DO $$
DECLARE
  pair RECORD;
  is_propflow_users BOOLEAN;
BEGIN
  -- Chỉ rename bảng `users` nếu đúng là bảng của PropFlow VN (có cột province_scope)
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'province_scope'
  ) INTO is_propflow_users;

  IF is_propflow_users
     AND to_regclass('public.cnbds_users') IS NULL THEN
    ALTER TABLE public.users RENAME TO cnbds_users;
  END IF;

  FOR pair IN
    SELECT * FROM (VALUES
      ('admin_units', 'cnbds_admin_units'),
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
