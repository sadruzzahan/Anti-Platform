CREATE TABLE IF NOT EXISTS "waitlist" (
  "id" serial PRIMARY KEY NOT NULL,
  "email" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN IF NOT EXISTS "email" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "users" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "email" text NOT NULL,
  "display_name" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "display_name" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vault_activity" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "connection_id" uuid,
  "platform" text NOT NULL,
  "event_type" text NOT NULL,
  "message" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "vault_activity" ADD COLUMN IF NOT EXISTS "user_id" uuid NOT NULL;
--> statement-breakpoint
ALTER TABLE "vault_activity" ADD COLUMN IF NOT EXISTS "connection_id" uuid;
--> statement-breakpoint
ALTER TABLE "vault_activity" ADD COLUMN IF NOT EXISTS "platform" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "vault_activity" ADD COLUMN IF NOT EXISTS "event_type" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "vault_activity" ADD COLUMN IF NOT EXISTS "message" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "vault_activity" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
ALTER TABLE "vault_activity" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vault_connections" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "platform" text NOT NULL,
  "account_label" text NOT NULL,
  "status" text DEFAULT 'connected' NOT NULL,
  "data_points_count" integer DEFAULT 0 NOT NULL,
  "connected_at" timestamp with time zone DEFAULT now() NOT NULL,
  "provider" text,
  "external_account_id_encrypted" text,
  "external_account_id_hash" text,
  "last_synced_at" timestamp with time zone,
  "deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "vault_connections" ADD COLUMN IF NOT EXISTS "user_id" uuid NOT NULL;
--> statement-breakpoint
ALTER TABLE "vault_connections" ADD COLUMN IF NOT EXISTS "platform" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "vault_connections" ADD COLUMN IF NOT EXISTS "account_label" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "vault_connections" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'connected' NOT NULL;
--> statement-breakpoint
ALTER TABLE "vault_connections" ADD COLUMN IF NOT EXISTS "data_points_count" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "vault_connections" ADD COLUMN IF NOT EXISTS "connected_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
ALTER TABLE "vault_connections" ADD COLUMN IF NOT EXISTS "provider" text;
--> statement-breakpoint
ALTER TABLE "vault_connections" ADD COLUMN IF NOT EXISTS "external_account_id_encrypted" text;
--> statement-breakpoint
ALTER TABLE "vault_connections" ADD COLUMN IF NOT EXISTS "external_account_id_hash" text;
--> statement-breakpoint
ALTER TABLE "vault_connections" ADD COLUMN IF NOT EXISTS "last_synced_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "vault_connections" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "attention_earnings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "day" date NOT NULL,
  "amount_cents" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attention_earnings" ADD COLUMN IF NOT EXISTS "user_id" uuid NOT NULL;
--> statement-breakpoint
ALTER TABLE "attention_earnings" ADD COLUMN IF NOT EXISTS "day" date NOT NULL;
--> statement-breakpoint
ALTER TABLE "attention_earnings" ADD COLUMN IF NOT EXISTS "amount_cents" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "attention_rules" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "name" text NOT NULL,
  "context" text NOT NULL,
  "action" text NOT NULL,
  "price_cents" integer DEFAULT 0 NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attention_rules" ADD COLUMN IF NOT EXISTS "user_id" uuid NOT NULL;
--> statement-breakpoint
ALTER TABLE "attention_rules" ADD COLUMN IF NOT EXISTS "name" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "attention_rules" ADD COLUMN IF NOT EXISTS "context" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "attention_rules" ADD COLUMN IF NOT EXISTS "action" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "attention_rules" ADD COLUMN IF NOT EXISTS "price_cents" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "attention_rules" ADD COLUMN IF NOT EXISTS "active" boolean DEFAULT true NOT NULL;
--> statement-breakpoint
ALTER TABLE "attention_rules" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "marketplace_listings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "category" text NOT NULL,
  "terms" text NOT NULL,
  "price_cents" integer DEFAULT 0 NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "data_sold_count" integer DEFAULT 0 NOT NULL,
  "revenue_cents" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "marketplace_listings" ADD COLUMN IF NOT EXISTS "user_id" uuid NOT NULL;
--> statement-breakpoint
ALTER TABLE "marketplace_listings" ADD COLUMN IF NOT EXISTS "category" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "marketplace_listings" ADD COLUMN IF NOT EXISTS "terms" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "marketplace_listings" ADD COLUMN IF NOT EXISTS "price_cents" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "marketplace_listings" ADD COLUMN IF NOT EXISTS "active" boolean DEFAULT true NOT NULL;
--> statement-breakpoint
ALTER TABLE "marketplace_listings" ADD COLUMN IF NOT EXISTS "data_sold_count" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "marketplace_listings" ADD COLUMN IF NOT EXISTS "revenue_cents" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "marketplace_listings" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
ALTER TABLE "marketplace_listings" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "agent_preferences" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "goals" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "values" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "filters" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "tone" text DEFAULT 'direct' NOT NULL,
  "hourly_rate_cents" integer DEFAULT 0 NOT NULL,
  "minimum_engagement_minutes" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agent_preferences" ADD COLUMN IF NOT EXISTS "user_id" uuid NOT NULL;
--> statement-breakpoint
ALTER TABLE "agent_preferences" ADD COLUMN IF NOT EXISTS "goals" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "agent_preferences" ADD COLUMN IF NOT EXISTS "values" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "agent_preferences" ADD COLUMN IF NOT EXISTS "filters" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "agent_preferences" ADD COLUMN IF NOT EXISTS "tone" text DEFAULT 'direct' NOT NULL;
--> statement-breakpoint
ALTER TABLE "agent_preferences" ADD COLUMN IF NOT EXISTS "hourly_rate_cents" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "agent_preferences" ADD COLUMN IF NOT EXISTS "minimum_engagement_minutes" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "agent_preferences" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "earning_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "source" text NOT NULL,
  "source_id" uuid,
  "payer_name" text NOT NULL,
  "description" text NOT NULL,
  "amount_cents" integer NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "earning_events" ADD COLUMN IF NOT EXISTS "user_id" uuid NOT NULL;
--> statement-breakpoint
ALTER TABLE "earning_events" ADD COLUMN IF NOT EXISTS "source" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "earning_events" ADD COLUMN IF NOT EXISTS "source_id" uuid;
--> statement-breakpoint
ALTER TABLE "earning_events" ADD COLUMN IF NOT EXISTS "payer_name" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "earning_events" ADD COLUMN IF NOT EXISTS "description" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "earning_events" ADD COLUMN IF NOT EXISTS "amount_cents" integer NOT NULL;
--> statement-breakpoint
ALTER TABLE "earning_events" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "payout_methods" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "type" text NOT NULL,
  "label" text NOT NULL,
  "last4" text,
  "status" text DEFAULT 'pending' NOT NULL,
  "provider_account_id" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "payout_methods" ADD COLUMN IF NOT EXISTS "user_id" uuid NOT NULL;
--> statement-breakpoint
ALTER TABLE "payout_methods" ADD COLUMN IF NOT EXISTS "type" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "payout_methods" ADD COLUMN IF NOT EXISTS "label" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "payout_methods" ADD COLUMN IF NOT EXISTS "last4" text;
--> statement-breakpoint
ALTER TABLE "payout_methods" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'pending' NOT NULL;
--> statement-breakpoint
ALTER TABLE "payout_methods" ADD COLUMN IF NOT EXISTS "provider_account_id" text;
--> statement-breakpoint
ALTER TABLE "payout_methods" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "payouts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "payout_method_id" uuid,
  "amount_cents" integer NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "destination_label" text NOT NULL,
  "failure_reason" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "completed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "user_id" uuid NOT NULL;
--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "payout_method_id" uuid;
--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "amount_cents" integer NOT NULL;
--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'pending' NOT NULL;
--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "destination_label" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "failure_reason" text;
--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "completed_at" timestamp with time zone;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "api_rate_limits" (
  "bucket_key" text NOT NULL,
  "window_start" timestamp with time zone NOT NULL,
  "hits" integer DEFAULT 0 NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  CONSTRAINT "api_rate_limits_bucket_key_window_start_pk" PRIMARY KEY("bucket_key","window_start")
);
--> statement-breakpoint
ALTER TABLE "api_rate_limits" ADD COLUMN IF NOT EXISTS "bucket_key" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "api_rate_limits" ADD COLUMN IF NOT EXISTS "window_start" timestamp with time zone NOT NULL;
--> statement-breakpoint
ALTER TABLE "api_rate_limits" ADD COLUMN IF NOT EXISTS "hits" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "api_rate_limits" ADD COLUMN IF NOT EXISTS "expires_at" timestamp with time zone NOT NULL;
--> statement-breakpoint
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'vault_activity_user_id_users_id_fk') THEN
      ALTER TABLE "vault_activity" ADD CONSTRAINT "vault_activity_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
    END IF;
  END $$;
--> statement-breakpoint
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'vault_activity_connection_id_vault_connections_id_fk') THEN
      ALTER TABLE "vault_activity" ADD CONSTRAINT "vault_activity_connection_id_vault_connections_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."vault_connections"("id") ON DELETE set null ON UPDATE no action;
    END IF;
  END $$;
--> statement-breakpoint
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'vault_connections_user_id_users_id_fk') THEN
      ALTER TABLE "vault_connections" ADD CONSTRAINT "vault_connections_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
    END IF;
  END $$;
--> statement-breakpoint
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attention_earnings_user_id_users_id_fk') THEN
      ALTER TABLE "attention_earnings" ADD CONSTRAINT "attention_earnings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
    END IF;
  END $$;
--> statement-breakpoint
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attention_rules_user_id_users_id_fk') THEN
      ALTER TABLE "attention_rules" ADD CONSTRAINT "attention_rules_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
    END IF;
  END $$;
--> statement-breakpoint
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketplace_listings_user_id_users_id_fk') THEN
      ALTER TABLE "marketplace_listings" ADD CONSTRAINT "marketplace_listings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
    END IF;
  END $$;
--> statement-breakpoint
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agent_preferences_user_id_users_id_fk') THEN
      ALTER TABLE "agent_preferences" ADD CONSTRAINT "agent_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
    END IF;
  END $$;
--> statement-breakpoint
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'earning_events_user_id_users_id_fk') THEN
      ALTER TABLE "earning_events" ADD CONSTRAINT "earning_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
    END IF;
  END $$;
--> statement-breakpoint
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payout_methods_user_id_users_id_fk') THEN
      ALTER TABLE "payout_methods" ADD CONSTRAINT "payout_methods_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
    END IF;
  END $$;
--> statement-breakpoint
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payouts_user_id_users_id_fk') THEN
      ALTER TABLE "payouts" ADD CONSTRAINT "payouts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
    END IF;
  END $$;
--> statement-breakpoint
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payouts_payout_method_id_payout_methods_id_fk') THEN
      ALTER TABLE "payouts" ADD CONSTRAINT "payouts_payout_method_id_payout_methods_id_fk" FOREIGN KEY ("payout_method_id") REFERENCES "public"."payout_methods"("id") ON DELETE set null ON UPDATE no action;
    END IF;
  END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "waitlist_email_idx" ON "waitlist" USING btree ("email");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "users_email_live_idx" ON "users" USING btree ("email") WHERE "users"."deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "users_alive_idx" ON "users" USING btree ("created_at") WHERE "users"."deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vault_activity_user_created_idx" ON "vault_activity" USING btree ("user_id","created_at") WHERE "vault_activity"."deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vault_connections_user_alive_idx" ON "vault_connections" USING btree ("user_id","connected_at") WHERE "vault_connections"."deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vault_connections_provider_hash_idx" ON "vault_connections" USING btree ("user_id","provider","external_account_id_hash");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "attention_earnings_user_day_idx" ON "attention_earnings" USING btree ("user_id","day");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "attention_rules_user_idx" ON "attention_rules" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "marketplace_listings_user_alive_idx" ON "marketplace_listings" USING btree ("user_id","created_at") WHERE "marketplace_listings"."deleted_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "agent_preferences_user_idx" ON "agent_preferences" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "earning_events_user_created_idx" ON "earning_events" USING btree ("user_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "earning_events_source_idx" ON "earning_events" USING btree ("source","source_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "payout_methods_user_idx" ON "payout_methods" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payouts_user_created_idx" ON "payouts" USING btree ("user_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payouts_status_idx" ON "payouts" USING btree ("status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "api_rate_limits_expires_idx" ON "api_rate_limits" USING btree ("expires_at");
