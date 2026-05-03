-- Drop legacy plaintext columns once their AES-256-GCM ciphertext
-- counterparts are populated. Each drop is preceded by a SQL-level parity
-- check that raises if any row still has plaintext but no ciphertext, so a
-- partially-backfilled DB fails loudly rather than losing data. Idempotent:
-- DROP COLUMN IF EXISTS makes re-runs and fresh DBs (which never had the
-- legacy column) no-ops.
--
-- The parity probe uses EXECUTE because plain SQL identifier resolution
-- happens at parse time, and on fresh DBs the legacy columns don't exist.

DO $$
DECLARE n int;
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public'
                AND table_name = 'vault_connections'
                AND column_name = 'external_account_id') THEN
    EXECUTE 'SELECT count(*) FROM vault_connections
              WHERE external_account_id IS NOT NULL
                AND external_account_id_encrypted IS NULL' INTO n;
    IF n > 0 THEN
      RAISE EXCEPTION 'refusing to drop vault_connections.external_account_id: % rows have plaintext but no ciphertext. Run the backfill in lib/db/src/migrate.ts then retry.', n;
    END IF;
  END IF;
END $$;--> statement-breakpoint
ALTER TABLE "vault_connections" DROP COLUMN IF EXISTS "external_account_id";--> statement-breakpoint

DO $$
DECLARE n int;
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public'
                AND table_name = 'agent_preferences'
                AND column_name = 'goals') THEN
    EXECUTE 'SELECT count(*) FROM agent_preferences
              WHERE goals IS NOT NULL
                AND goals_encrypted IS NULL' INTO n;
    IF n > 0 THEN
      RAISE EXCEPTION 'refusing to drop agent_preferences.goals: % rows have plaintext but no ciphertext.', n;
    END IF;
  END IF;
END $$;--> statement-breakpoint
ALTER TABLE "agent_preferences" DROP COLUMN IF EXISTS "goals";--> statement-breakpoint

DO $$
DECLARE n int;
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public'
                AND table_name = 'agent_preferences'
                AND column_name = 'values') THEN
    EXECUTE 'SELECT count(*) FROM agent_preferences
              WHERE "values" IS NOT NULL
                AND values_encrypted IS NULL' INTO n;
    IF n > 0 THEN
      RAISE EXCEPTION 'refusing to drop agent_preferences.values: % rows have plaintext but no ciphertext.', n;
    END IF;
  END IF;
END $$;--> statement-breakpoint
ALTER TABLE "agent_preferences" DROP COLUMN IF EXISTS "values";--> statement-breakpoint

DO $$
DECLARE n int;
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public'
                AND table_name = 'agent_preferences'
                AND column_name = 'filters') THEN
    EXECUTE 'SELECT count(*) FROM agent_preferences
              WHERE filters IS NOT NULL
                AND filters_encrypted IS NULL' INTO n;
    IF n > 0 THEN
      RAISE EXCEPTION 'refusing to drop agent_preferences.filters: % rows have plaintext but no ciphertext.', n;
    END IF;
  END IF;
END $$;--> statement-breakpoint
ALTER TABLE "agent_preferences" DROP COLUMN IF EXISTS "filters";
