-- Encrypt agent_preferences user-authored arrays (goals, values, filters)
-- at rest. Adds AES-256-GCM ciphertext columns alongside the legacy plaintext
-- jsonb columns. The migration runner backfills existing rows and then drops
-- the plaintext columns once parity is verified (see lib/db/src/migrate.ts:
-- backfillAgentEncryption + dropLegacyPlaintextColumns).
ALTER TABLE "agent_preferences" ADD COLUMN IF NOT EXISTS "goals_encrypted" text;--> statement-breakpoint
ALTER TABLE "agent_preferences" ADD COLUMN IF NOT EXISTS "values_encrypted" text;--> statement-breakpoint
ALTER TABLE "agent_preferences" ADD COLUMN IF NOT EXISTS "filters_encrypted" text;
