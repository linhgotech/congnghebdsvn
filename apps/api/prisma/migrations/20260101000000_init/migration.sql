-- ==============================================================================
-- PropFlow VN (CNBDS) — Initial Migration (PostgreSQL 16 + PostGIS + pgvector + RLS + Realtime)
-- QUY TẮC BẮT BUỘC: Toàn bộ bảng trong schema public đều mang tiếp đầu ngữ `cnbds_`
-- ==============================================================================

-- 1. Required Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "vector";

-- 2. Enums
CREATE TYPE "AdminUnitLevel" AS ENUM ('PROVINCE', 'WARD');
CREATE TYPE "UserRole" AS ENUM ('SUPER_ADMIN', 'MANAGER', 'AGENT');
CREATE TYPE "TransactionType" AS ENUM ('SALE', 'RENT');
CREATE TYPE "PropertyType" AS ENUM ('TOWNHOUSE', 'LAND', 'VILLA', 'APARTMENT', 'SHOPHOUSE', 'COMMERCIAL');
CREATE TYPE "PropertyStatus" AS ENUM ('DRAFT', 'AVAILABLE', 'RESERVED_DEPOSIT', 'SOLD_LEASED', 'OFF_MARKET');
CREATE TYPE "PublishStatus" AS ENUM ('QUEUED', 'PUBLISHING', 'PUBLISHED', 'FAILED_RETRYABLE', 'MANUAL_EXPORT_READY');
CREATE TYPE "AnalyticsEventType" AS ENUM ('IMPRESSION', 'VERIFIED_VIEW', 'PHONE_CLICK', 'ZALO_CLICK', 'LEAD_SUBMIT');
CREATE TYPE "LeadTier" AS ENUM ('HOT', 'WARM', 'COLD');
CREATE TYPE "DemandHorizon" AS ENUM ('PAST', 'PRESENT', 'FUTURE');
CREATE TYPE "DemandStatus" AS ENUM ('ACTIVE', 'FULFILLED', 'DROPPED', 'SCHEDULED');
CREATE TYPE "ActorType" AS ENUM ('AI_AGENT', 'HUMAN_AGENT', 'SYSTEM');

-- 3. Core Tables (All prefixed with `cnbds_`)
CREATE TABLE "cnbds_admin_units" (
    "code" TEXT NOT NULL,
    "parent_code" TEXT,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "level" "AdminUnitLevel" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "cnbds_admin_units_pkey" PRIMARY KEY ("code"),
    CONSTRAINT "cnbds_admin_units_parent_code_fkey" FOREIGN KEY ("parent_code") REFERENCES "cnbds_admin_units"("code") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "cnbds_users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "phone" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'AGENT',
    "province_scope" TEXT[] NOT NULL DEFAULT ARRAY['92']::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cnbds_users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cnbds_properties" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "transaction_type" "TransactionType" NOT NULL,
    "property_type" "PropertyType" NOT NULL,
    "price_vnd" BIGINT NOT NULL,
    "area_m2" DECIMAL(10,2) NOT NULL,
    "bedrooms" INTEGER,
    "bathrooms" INTEGER,
    "floors" INTEGER,
    "direction" TEXT,
    "road_width_m" DECIMAL(6,2),
    "address_detail" TEXT,
    "legal_status" TEXT,
    "status" "PropertyStatus" NOT NULL DEFAULT 'DRAFT',
    "province_code" TEXT NOT NULL,
    "ward_code" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "geom" geography(Point, 4326),
    "images" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "assigned_agent_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cnbds_properties_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cnbds_properties_province_code_fkey" FOREIGN KEY ("province_code") REFERENCES "cnbds_admin_units"("code") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "cnbds_properties_ward_code_fkey" FOREIGN KEY ("ward_code") REFERENCES "cnbds_admin_units"("code") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "cnbds_properties_assigned_agent_id_fkey" FOREIGN KEY ("assigned_agent_id") REFERENCES "cnbds_users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "cnbds_property_audit_logs" (
    "id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "changed_by_id" TEXT,
    "field_name" TEXT NOT NULL,
    "old_value" TEXT,
    "new_value" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cnbds_property_audit_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cnbds_property_audit_logs_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "cnbds_properties"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "cnbds_property_audit_logs_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "cnbds_users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "cnbds_distribution_channels" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "auth_config_encrypted" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cnbds_distribution_channels_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cnbds_channel_posts" (
    "id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "channel_code" TEXT NOT NULL,
    "external_post_id" TEXT,
    "external_url" TEXT,
    "tracking_short_code" TEXT NOT NULL,
    "utm_params" JSONB,
    "publish_status" "PublishStatus" NOT NULL DEFAULT 'QUEUED',
    "custom_content" TEXT,
    "export_package" JSONB,
    "raw_views" INTEGER NOT NULL DEFAULT 0,
    "verified_views" INTEGER NOT NULL DEFAULT 0,
    "phone_clicks" INTEGER NOT NULL DEFAULT 0,
    "lead_count" INTEGER NOT NULL DEFAULT 0,
    "published_at" TIMESTAMP(3),
    "error_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cnbds_channel_posts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cnbds_channel_posts_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "cnbds_properties"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "cnbds_channel_posts_channel_code_fkey" FOREIGN KEY ("channel_code") REFERENCES "cnbds_distribution_channels"("code") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "cnbds_post_analytics_events" (
    "id" BIGSERIAL NOT NULL,
    "channel_post_id" TEXT,
    "property_id" TEXT NOT NULL,
    "event_type" "AnalyticsEventType" NOT NULL,
    "visitor_hash" TEXT NOT NULL,
    "utm_source" TEXT,
    "dwell_time_ms" INTEGER,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cnbds_post_analytics_events_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cnbds_post_analytics_events_channel_post_id_fkey" FOREIGN KEY ("channel_post_id") REFERENCES "cnbds_channel_posts"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "cnbds_post_analytics_events_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "cnbds_properties"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "cnbds_customers" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "email" TEXT,
    "zalo_id" TEXT,
    "lead_score" INTEGER NOT NULL DEFAULT 0,
    "lead_tier" "LeadTier" NOT NULL DEFAULT 'COLD',
    "source_channel" TEXT,
    "assigned_agent_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cnbds_customers_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cnbds_customers_assigned_agent_id_fkey" FOREIGN KEY ("assigned_agent_id") REFERENCES "cnbds_users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "cnbds_customer_demands" (
    "id" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "horizon" "DemandHorizon" NOT NULL,
    "status" "DemandStatus" NOT NULL DEFAULT 'ACTIVE',
    "province_code" TEXT NOT NULL,
    "ward_codes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "property_types" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "budget_min" BIGINT,
    "budget_max" BIGINT,
    "target_date" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cnbds_customer_demands_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cnbds_customer_demands_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "cnbds_customers"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "cnbds_lead_activities" (
    "id" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "property_id" TEXT,
    "channel_post_id" TEXT,
    "actor_type" "ActorType" NOT NULL,
    "activity_type" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cnbds_lead_activities_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cnbds_lead_activities_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "cnbds_customers"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "cnbds_lead_activities_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "cnbds_properties"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "cnbds_lead_activities_channel_post_id_fkey" FOREIGN KEY ("channel_post_id") REFERENCES "cnbds_channel_posts"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "cnbds_knowledge_chunks" (
    "id" TEXT NOT NULL,
    "property_id" TEXT,
    "doc_type" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "metadata" JSONB NOT NULL,
    "embedding" vector(768),
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cnbds_knowledge_chunks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cnbds_knowledge_chunks_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "cnbds_properties"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 4. Unique Constraints & Indexes
CREATE UNIQUE INDEX "cnbds_admin_units_level_slug_parent_code_key" ON "cnbds_admin_units"("level", "slug", "parent_code");
CREATE INDEX "cnbds_admin_units_parent_code_is_active_idx" ON "cnbds_admin_units"("parent_code", "is_active");
CREATE INDEX "cnbds_admin_units_level_is_active_idx" ON "cnbds_admin_units"("level", "is_active");

CREATE UNIQUE INDEX "cnbds_users_email_key" ON "cnbds_users"("email");

CREATE UNIQUE INDEX "cnbds_properties_code_key" ON "cnbds_properties"("code");
CREATE UNIQUE INDEX "cnbds_properties_slug_key" ON "cnbds_properties"("slug");
CREATE INDEX "cnbds_properties_province_code_status_transaction_type_price_vnd_idx" ON "cnbds_properties"("province_code", "status", "transaction_type", "price_vnd");
CREATE INDEX "cnbds_properties_ward_code_status_idx" ON "cnbds_properties"("ward_code", "status");
CREATE INDEX "cnbds_properties_geom_gix" ON "cnbds_properties" USING GIST ("geom");

CREATE INDEX "cnbds_property_audit_logs_property_id_created_at_idx" ON "cnbds_property_audit_logs"("property_id", "created_at");

CREATE UNIQUE INDEX "cnbds_distribution_channels_code_key" ON "cnbds_distribution_channels"("code");

CREATE UNIQUE INDEX "cnbds_channel_posts_tracking_short_code_key" ON "cnbds_channel_posts"("tracking_short_code");
CREATE INDEX "cnbds_channel_posts_property_id_channel_code_idx" ON "cnbds_channel_posts"("property_id", "channel_code");
CREATE INDEX "cnbds_channel_posts_publish_status_idx" ON "cnbds_channel_posts"("publish_status");

CREATE INDEX "cnbds_post_analytics_events_channel_post_id_occurred_at_idx" ON "cnbds_post_analytics_events"("channel_post_id", "occurred_at");
CREATE INDEX "cnbds_post_analytics_events_occurred_at_idx" ON "cnbds_post_analytics_events"("occurred_at");

CREATE UNIQUE INDEX "cnbds_customers_phone_key" ON "cnbds_customers"("phone");
CREATE INDEX "cnbds_customers_lead_tier_lead_score_idx" ON "cnbds_customers"("lead_tier", "lead_score");

CREATE INDEX "cnbds_customer_demands_customer_id_horizon_status_idx" ON "cnbds_customer_demands"("customer_id", "horizon", "status");
CREATE INDEX "cnbds_customer_demands_horizon_target_date_idx" ON "cnbds_customer_demands"("horizon", "target_date");

CREATE INDEX "cnbds_lead_activities_customer_id_created_at_idx" ON "cnbds_lead_activities"("customer_id", "created_at");

CREATE INDEX "cnbds_knowledge_chunks_property_id_idx" ON "cnbds_knowledge_chunks"("property_id");
CREATE INDEX "cnbds_knowledge_chunks_embedding_hnsw_idx" ON "cnbds_knowledge_chunks" USING hnsw ("embedding" vector_cosine_ops);

-- 5. PostGIS Trigger to automatically populate geography point from lat/lng
CREATE OR REPLACE FUNCTION cnbds_sync_property_geom() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
    NEW.geom := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
  ELSE
    NEW.geom := NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_cnbds_properties_sync_geom
BEFORE INSERT OR UPDATE OF latitude, longitude ON "cnbds_properties"
FOR EACH ROW EXECUTE FUNCTION cnbds_sync_property_geom();

-- 6. Supabase Row Level Security (RLS) on all cnbds_* tables
ALTER TABLE "cnbds_admin_units" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cnbds_users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cnbds_properties" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cnbds_property_audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cnbds_distribution_channels" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cnbds_channel_posts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cnbds_post_analytics_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cnbds_customers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cnbds_customer_demands" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cnbds_lead_activities" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cnbds_knowledge_chunks" ENABLE ROW LEVEL SECURITY;

-- Public read policies (safe, non-PII catalog)
CREATE POLICY "cnbds_public_read_admin_units" ON "cnbds_admin_units"
  FOR SELECT USING (true);

CREATE POLICY "cnbds_public_read_published_properties" ON "cnbds_properties"
  FOR SELECT USING ("status" IN ('AVAILABLE', 'RESERVED_DEPOSIT', 'SOLD_LEASED'));

CREATE POLICY "cnbds_public_read_channel_posts_metrics" ON "cnbds_channel_posts"
  FOR SELECT USING ("publish_status" = 'PUBLISHED');

-- Service role / authenticated policies (compatible with Supabase & standard PostgreSQL)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'CREATE POLICY "cnbds_service_role_all_admin_units" ON "cnbds_admin_units" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "cnbds_service_role_all_users" ON "cnbds_users" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "cnbds_service_role_all_properties" ON "cnbds_properties" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "cnbds_service_role_all_audit" ON "cnbds_property_audit_logs" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "cnbds_service_role_all_channels" ON "cnbds_distribution_channels" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "cnbds_service_role_all_posts" ON "cnbds_channel_posts" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "cnbds_service_role_all_events" ON "cnbds_post_analytics_events" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "cnbds_service_role_all_customers" ON "cnbds_customers" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "cnbds_service_role_all_demands" ON "cnbds_customer_demands" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "cnbds_service_role_all_activities" ON "cnbds_lead_activities" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "cnbds_service_role_all_knowledge" ON "cnbds_knowledge_chunks" FOR ALL TO service_role USING (true) WITH CHECK (true)';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'CREATE POLICY "cnbds_auth_read_crm_dashboard" ON "cnbds_customers" FOR SELECT TO authenticated USING (true)';
    EXECUTE 'CREATE POLICY "cnbds_auth_read_demands" ON "cnbds_customer_demands" FOR SELECT TO authenticated USING (true)';
    EXECUTE 'CREATE POLICY "cnbds_auth_read_analytics" ON "cnbds_post_analytics_events" FOR SELECT TO authenticated USING (true)';
    EXECUTE 'CREATE POLICY "cnbds_auth_read_all_posts" ON "cnbds_channel_posts" FOR SELECT TO authenticated USING (true)';
  END IF;
END
$$;

-- 7. Supabase Realtime Publication for live Admin Dashboard updates (cnbds_* tables)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE "cnbds_properties";
    ALTER PUBLICATION supabase_realtime ADD TABLE "cnbds_channel_posts";
    ALTER PUBLICATION supabase_realtime ADD TABLE "cnbds_customers";
    ALTER PUBLICATION supabase_realtime ADD TABLE "cnbds_post_analytics_events";
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

-- 8. Database-Level Naming Enforcement (Prevents creating future tables without `cnbds_` prefix)
-- Safely skips on managed Postgres roles lacking superuser event-trigger privileges;
-- CI/CD + `npm run verify:db-prefix` + Jest TC-07 enforce this globally across all environments.
CREATE OR REPLACE FUNCTION cnbds_enforce_table_prefix() RETURNS event_trigger AS $$
DECLARE
  obj RECORD;
  tbl_name TEXT;
BEGIN
  FOR obj IN SELECT * FROM pg_event_trigger_ddl_commands() WHERE object_type = 'table' AND schema_name = 'public'
  LOOP
    tbl_name := split_part(obj.object_identity, '.', 2);
    tbl_name := trim(both '"' from tbl_name);
    IF tbl_name NOT LIKE 'cnbds_%'
       AND tbl_name <> '_prisma_migrations'
       AND tbl_name <> 'spatial_ref_sys' THEN
      RAISE EXCEPTION 'CNBDS Naming Policy Violation: Bảng "%" phải bắt đầu bằng tiếp đầu ngữ "cnbds_"!', tbl_name;
    END IF;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_event_trigger WHERE evtname = 'trg_cnbds_enforce_table_prefix') THEN
    CREATE EVENT TRIGGER trg_cnbds_enforce_table_prefix
    ON ddl_command_end
    WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS')
    EXECUTE FUNCTION cnbds_enforce_table_prefix();
  END IF;
EXCEPTION
  WHEN insufficient_privilege THEN NULL;
END
$$;
