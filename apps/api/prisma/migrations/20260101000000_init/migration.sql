-- ==============================================================================
-- PropFlow VN — Initial Migration (PostgreSQL 16 + PostGIS + pgvector + Supabase RLS + Realtime)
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

-- 3. Core Tables
CREATE TABLE "admin_units" (
    "code" TEXT NOT NULL,
    "parent_code" TEXT,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "level" "AdminUnitLevel" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "admin_units_pkey" PRIMARY KEY ("code"),
    CONSTRAINT "admin_units_parent_code_fkey" FOREIGN KEY ("parent_code") REFERENCES "admin_units"("code") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "phone" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'AGENT',
    "province_scope" TEXT[] NOT NULL DEFAULT ARRAY['92']::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "properties" (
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
    CONSTRAINT "properties_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "properties_province_code_fkey" FOREIGN KEY ("province_code") REFERENCES "admin_units"("code") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "properties_ward_code_fkey" FOREIGN KEY ("ward_code") REFERENCES "admin_units"("code") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "properties_assigned_agent_id_fkey" FOREIGN KEY ("assigned_agent_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "property_audit_logs" (
    "id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "changed_by_id" TEXT,
    "field_name" TEXT NOT NULL,
    "old_value" TEXT,
    "new_value" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "property_audit_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "property_audit_logs_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "property_audit_logs_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "distribution_channels" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "auth_config_encrypted" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "distribution_channels_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "channel_posts" (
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
    CONSTRAINT "channel_posts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "channel_posts_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "channel_posts_channel_code_fkey" FOREIGN KEY ("channel_code") REFERENCES "distribution_channels"("code") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "post_analytics_events" (
    "id" BIGSERIAL NOT NULL,
    "channel_post_id" TEXT,
    "property_id" TEXT NOT NULL,
    "event_type" "AnalyticsEventType" NOT NULL,
    "visitor_hash" TEXT NOT NULL,
    "utm_source" TEXT,
    "dwell_time_ms" INTEGER,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "post_analytics_events_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "post_analytics_events_channel_post_id_fkey" FOREIGN KEY ("channel_post_id") REFERENCES "channel_posts"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "post_analytics_events_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "customers" (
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
    CONSTRAINT "customers_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "customers_assigned_agent_id_fkey" FOREIGN KEY ("assigned_agent_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "customer_demands" (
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
    CONSTRAINT "customer_demands_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "customer_demands_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "lead_activities" (
    "id" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "property_id" TEXT,
    "channel_post_id" TEXT,
    "actor_type" "ActorType" NOT NULL,
    "activity_type" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lead_activities_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "lead_activities_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "lead_activities_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "lead_activities_channel_post_id_fkey" FOREIGN KEY ("channel_post_id") REFERENCES "channel_posts"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "knowledge_chunks" (
    "id" TEXT NOT NULL,
    "property_id" TEXT,
    "doc_type" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "metadata" JSONB NOT NULL,
    "embedding" vector(768),
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "knowledge_chunks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "knowledge_chunks_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 4. Unique Constraints & Indexes
CREATE UNIQUE INDEX "admin_units_level_slug_parent_code_key" ON "admin_units"("level", "slug", "parent_code");
CREATE INDEX "admin_units_parent_code_is_active_idx" ON "admin_units"("parent_code", "is_active");
CREATE INDEX "admin_units_level_is_active_idx" ON "admin_units"("level", "is_active");

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

CREATE UNIQUE INDEX "properties_code_key" ON "properties"("code");
CREATE UNIQUE INDEX "properties_slug_key" ON "properties"("slug");
CREATE INDEX "properties_province_code_status_transaction_type_price_vnd_idx" ON "properties"("province_code", "status", "transaction_type", "price_vnd");
CREATE INDEX "properties_ward_code_status_idx" ON "properties"("ward_code", "status");
CREATE INDEX "properties_geom_gix" ON "properties" USING GIST ("geom");

CREATE INDEX "property_audit_logs_property_id_created_at_idx" ON "property_audit_logs"("property_id", "created_at");

CREATE UNIQUE INDEX "distribution_channels_code_key" ON "distribution_channels"("code");

CREATE UNIQUE INDEX "channel_posts_tracking_short_code_key" ON "channel_posts"("tracking_short_code");
CREATE INDEX "channel_posts_property_id_channel_code_idx" ON "channel_posts"("property_id", "channel_code");
CREATE INDEX "channel_posts_publish_status_idx" ON "channel_posts"("publish_status");

CREATE INDEX "post_analytics_events_channel_post_id_occurred_at_idx" ON "post_analytics_events"("channel_post_id", "occurred_at");
CREATE INDEX "post_analytics_events_occurred_at_idx" ON "post_analytics_events"("occurred_at");

CREATE UNIQUE INDEX "customers_phone_key" ON "customers"("phone");
CREATE INDEX "customers_lead_tier_lead_score_idx" ON "customers"("lead_tier", "lead_score");

CREATE INDEX "customer_demands_customer_id_horizon_status_idx" ON "customer_demands"("customer_id", "horizon", "status");
CREATE INDEX "customer_demands_horizon_target_date_idx" ON "customer_demands"("horizon", "target_date");

CREATE INDEX "lead_activities_customer_id_created_at_idx" ON "lead_activities"("customer_id", "created_at");

CREATE INDEX "knowledge_chunks_property_id_idx" ON "knowledge_chunks"("property_id");
CREATE INDEX "knowledge_chunks_embedding_hnsw_idx" ON "knowledge_chunks" USING hnsw ("embedding" vector_cosine_ops);

-- 5. PostGIS Trigger to automatically populate geography point from lat/lng
CREATE OR REPLACE FUNCTION sync_property_geom() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
    NEW.geom := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
  ELSE
    NEW.geom := NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_properties_sync_geom
BEFORE INSERT OR UPDATE OF latitude, longitude ON "properties"
FOR EACH ROW EXECUTE FUNCTION sync_property_geom();

-- 6. Supabase Row Level Security (RLS)
ALTER TABLE "admin_units" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "properties" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "property_audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "distribution_channels" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "channel_posts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "post_analytics_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "customers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "customer_demands" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lead_activities" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "knowledge_chunks" ENABLE ROW LEVEL SECURITY;

-- Public read policies (safe, non-PII catalog)
CREATE POLICY "public_read_admin_units" ON "admin_units"
  FOR SELECT USING (true);

CREATE POLICY "public_read_published_properties" ON "properties"
  FOR SELECT USING ("status" IN ('AVAILABLE', 'RESERVED_DEPOSIT', 'SOLD_LEASED'));

CREATE POLICY "public_read_channel_posts_metrics" ON "channel_posts"
  FOR SELECT USING ("publish_status" = 'PUBLISHED');

-- Service role / backend full access (works on both Supabase & standard PostgreSQL)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'CREATE POLICY "service_role_all_admin_units" ON "admin_units" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "service_role_all_users" ON "users" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "service_role_all_properties" ON "properties" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "service_role_all_audit" ON "property_audit_logs" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "service_role_all_channels" ON "distribution_channels" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "service_role_all_posts" ON "channel_posts" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "service_role_all_events" ON "post_analytics_events" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "service_role_all_customers" ON "customers" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "service_role_all_demands" ON "customer_demands" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "service_role_all_activities" ON "lead_activities" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "service_role_all_knowledge" ON "knowledge_chunks" FOR ALL TO service_role USING (true) WITH CHECK (true)';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'CREATE POLICY "auth_read_crm_dashboard" ON "customers" FOR SELECT TO authenticated USING (true)';
    EXECUTE 'CREATE POLICY "auth_read_demands" ON "customer_demands" FOR SELECT TO authenticated USING (true)';
    EXECUTE 'CREATE POLICY "auth_read_analytics" ON "post_analytics_events" FOR SELECT TO authenticated USING (true)';
    EXECUTE 'CREATE POLICY "auth_read_all_posts" ON "channel_posts" FOR SELECT TO authenticated USING (true)';
  END IF;
END
$$;

-- 7. Supabase Realtime Publication for live Admin Dashboard updates
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE "properties";
    ALTER PUBLICATION supabase_realtime ADD TABLE "channel_posts";
    ALTER PUBLICATION supabase_realtime ADD TABLE "customers";
    ALTER PUBLICATION supabase_realtime ADD TABLE "post_analytics_events";
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;
