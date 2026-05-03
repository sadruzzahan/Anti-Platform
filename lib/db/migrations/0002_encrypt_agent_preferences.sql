-- Add AES-256-GCM ciphertext columns alongside the legacy plaintext jsonb
  -- columns. Backfill (lib/db/src/migrate.ts:backfillAgentEncryption) copies
  -- legacy values into these columns; the legacy plaintext columns are then
  -- dropped by 0003.
  ALTER TABLE "agent_preferences" ADD COLUMN IF NOT EXISTS "goals_encrypted" text;--> statement-breakpoint
  ALTER TABLE "agent_preferences" ADD COLUMN IF NOT EXISTS "values_encrypted" text;--> statement-breakpoint
  ALTER TABLE "agent_preferences" ADD COLUMN IF NOT EXISTS "filters_encrypted" text;
  