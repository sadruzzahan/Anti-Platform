-- Add `clerk_user_id` to the users table for the Clerk auth integration
-- (Task #6). Nullable so soft-deleted / legacy rows that pre-date Clerk
-- still validate. Unique only across LIVE rows with a non-null id, so:
--   * a soft-deleted account (deleted_at IS NOT NULL) doesn't lock its
--     Clerk id out of re-use,
--   * legacy rows with no Clerk id (clerk_user_id IS NULL) don't all
--     collide on the unique constraint.

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "clerk_user_id" text;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "users_clerk_user_id_live_idx"
  ON "users" ("clerk_user_id")
  WHERE "deleted_at" IS NULL AND "clerk_user_id" IS NOT NULL;
