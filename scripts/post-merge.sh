#!/bin/bash
set -euo pipefail
pnpm install --frozen-lockfile
# Apply pending Drizzle migrations. Idempotent: already-applied migrations are
# skipped via the __drizzle_migrations journal table. Running this here means
# every task merge — and every fresh clone — converges the schema before the
# API boots. Local dev that wants to iterate on the schema without generating
# a migration can still use `pnpm --filter db push`.
pnpm --filter @workspace/db run migrate
