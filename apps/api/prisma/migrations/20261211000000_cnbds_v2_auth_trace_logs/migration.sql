-- ==============================================================================
-- Công Nghệ Bất Động Sản (CNBDS) — Migration v2
-- Adds: OAuth Accounts, Password Reset OTPs, Post Trace Runs/Matches, Member Activity Logs
-- QUY TẮC BẮT BUỘC: 100% bảng mới mang tiếp đầu ngữ `cnbds_`
-- ==============================================================================

SET search_path TO public, extensions;

-- 1. Update Enums & Create New Enums
DO $$ BEGIN ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'MEMBER'; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "OAuthProvider" AS ENUM ('GOOGLE', 'FACEBOOK', 'ZALO'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ActivityStatus" AS ENUM ('SUCCESS', 'FAILED', 'BLOCKED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Extend cnbds_users for OAuth, Avatar & Verification
ALTER TABLE "cnbds_users" ADD COLUMN IF NOT EXISTS "avatar_url" TEXT;
ALTER TABLE "cnbds_users" ADD COLUMN IF NOT EXISTS "auth_provider" TEXT NOT NULL DEFAULT 'LOCAL';
ALTER TABLE "cnbds_users" ADD COLUMN IF NOT EXISTS "email_verified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "cnbds_users" ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "cnbds_users" ADD COLUMN IF NOT EXISTS "last_login_at" TIMESTAMP(3);

-- 3. New Tables (All prefixed with `cnbds_`)
CREATE TABLE IF NOT EXISTS "cnbds_oauth_accounts" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "provider" "OAuthProvider" NOT NULL,
    "provider_account_id" TEXT NOT NULL,
    "email" TEXT,
    "display_name" TEXT,
    "avatar_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cnbds_oauth_accounts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cnbds_oauth_accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "cnbds_users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "cnbds_password_reset_otps" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "ip_address" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cnbds_password_reset_otps_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "cnbds_post_trace_runs" (
    "id" TEXT NOT NULL,
    "source_url" TEXT NOT NULL,
    "source_title" TEXT,
    "source_description" TEXT,
    "source_price_vnd" BIGINT,
    "source_images" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "source_channel" TEXT,
    "source_author" TEXT,
    "source_posted_at" TIMESTAMP(3),
    "total_scanned" INTEGER NOT NULL DEFAULT 0,
    "matches_count" INTEGER NOT NULL DEFAULT 0,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cnbds_post_trace_runs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cnbds_post_trace_runs_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "cnbds_users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "cnbds_post_trace_matches" (
    "id" TEXT NOT NULL,
    "trace_run_id" TEXT NOT NULL,
    "property_id" TEXT,
    "channel_post_id" TEXT,
    "channel_code" TEXT NOT NULL,
    "post_url" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "price_vnd" BIGINT,
    "price_diff_pct" DOUBLE PRECISION,
    "thumbnail_url" TEXT,
    "author_name" TEXT,
    "posted_at" TIMESTAMP(3),
    "content_score" INTEGER NOT NULL DEFAULT 0,
    "image_score" INTEGER NOT NULL DEFAULT 0,
    "price_score" INTEGER NOT NULL DEFAULT 0,
    "overall_score" INTEGER NOT NULL DEFAULT 0,
    "match_reasons" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cnbds_post_trace_matches_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cnbds_post_trace_matches_trace_run_id_fkey" FOREIGN KEY ("trace_run_id") REFERENCES "cnbds_post_trace_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "cnbds_member_activity_logs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "user_email" TEXT,
    "user_full_name" TEXT,
    "user_role" TEXT,
    "action" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "target_id" TEXT,
    "target_label" TEXT,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "status" "ActivityStatus" NOT NULL DEFAULT 'SUCCESS',
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cnbds_member_activity_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cnbds_member_activity_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "cnbds_users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- 4. Indexes
CREATE UNIQUE INDEX IF NOT EXISTS "cnbds_oauth_accounts_provider_provider_account_id_key" ON "cnbds_oauth_accounts"("provider", "provider_account_id");
CREATE INDEX IF NOT EXISTS "cnbds_oauth_accounts_user_id_idx" ON "cnbds_oauth_accounts"("user_id");

CREATE INDEX IF NOT EXISTS "cnbds_password_reset_otps_email_created_at_idx" ON "cnbds_password_reset_otps"("email", "created_at");

CREATE INDEX IF NOT EXISTS "cnbds_post_trace_runs_created_at_idx" ON "cnbds_post_trace_runs"("created_at");
CREATE INDEX IF NOT EXISTS "cnbds_post_trace_matches_trace_run_id_overall_score_idx" ON "cnbds_post_trace_matches"("trace_run_id", "overall_score");
CREATE INDEX IF NOT EXISTS "cnbds_post_trace_matches_channel_code_posted_at_idx" ON "cnbds_post_trace_matches"("channel_code", "posted_at");

CREATE INDEX IF NOT EXISTS "cnbds_member_activity_logs_user_id_created_at_idx" ON "cnbds_member_activity_logs"("user_id", "created_at");
CREATE INDEX IF NOT EXISTS "cnbds_member_activity_logs_module_created_at_idx" ON "cnbds_member_activity_logs"("module", "created_at");
CREATE INDEX IF NOT EXISTS "cnbds_member_activity_logs_created_at_idx" ON "cnbds_member_activity_logs"("created_at");

-- 5. Enable Row Level Security (RLS) on all new cnbds_* tables
ALTER TABLE "cnbds_oauth_accounts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cnbds_password_reset_otps" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cnbds_post_trace_runs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cnbds_post_trace_matches" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cnbds_member_activity_logs" ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'CREATE POLICY "cnbds_service_role_all_oauth" ON "cnbds_oauth_accounts" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "cnbds_service_role_all_otps" ON "cnbds_password_reset_otps" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "cnbds_service_role_all_trace_runs" ON "cnbds_post_trace_runs" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "cnbds_service_role_all_trace_matches" ON "cnbds_post_trace_matches" FOR ALL TO service_role USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "cnbds_service_role_all_member_logs" ON "cnbds_member_activity_logs" FOR ALL TO service_role USING (true) WITH CHECK (true)';
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

-- 6. Add Activity Logs & Trace Runs to Supabase Realtime Publication
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE "cnbds_post_trace_runs";
    ALTER PUBLICATION supabase_realtime ADD TABLE "cnbds_member_activity_logs";
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;
