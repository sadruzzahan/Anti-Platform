# OAuth Provider Outage

What to do when one of the vault providers (Google, GitHub, Discord,
Stripe) is failing.

## Quick triage

```bash
curl https://api.anti-platform.example/api/readyz | jq .checks.connectors
```

`connectors.<provider>` shows `"ok"` per healthy provider and the error
string per unhealthy one. A single unhealthy provider is **not** a
service-wide outage — readiness still returns 200 because users on
other providers are unaffected.

## Severity

| Failing provider scope | Severity |
|---|---|
| All providers down | SEV-1 (Replit Connectors itself is down) |
| One provider, > 50 % of active users affected | SEV-2 |
| One provider, < 50 % of active users affected | SEV-3 |

## Mitigation steps

### Step 1 — Confirm the provider is the problem

- Provider status page (`status.google.com`, `status.github.com`, etc.)
- Try the provider's own API directly (curl with a test token) — does
  it 5xx?
- Sentry: filter `tags.provider = "<name>"` for the last 15 min.

### Step 2 — Communicate

Status page: "<Provider> integration is currently unavailable. Existing
data is safe; new connections will fail until <Provider> is restored."

Affected users see an error toast in the dashboard; that's the
authoritative customer-facing surface.

### Step 3 — Disable new connect attempts (optional, only if storm)

If failed-connect retries are flooding our error budget:

```sql
UPDATE feature_flags SET enabled = false WHERE key = 'vault.connect.<provider>';
```

The vault router checks this flag on `POST
/api/vault/integrations/:provider/connect` and returns a clean 503 with
a customer-friendly message instead of letting Sentry fill up.

### Step 4 — Recovery

When the provider is back:

1. Verify with `curl /api/readyz | jq .checks.connectors.<name>` — must
   be `"ok"`.
2. Re-enable the flag if it was flipped.
3. Status page → resolved. Note that any in-flight syncs that errored
   during the outage will retry on the next scheduled sync (max 1 h).

## Token refresh failures

Different from a provider outage: the provider is up but our refresh
token is rejected.

1. Check Sentry for `OAuthRefreshError` grouped by provider.
2. If a single user → ask them to reconnect via the dashboard. The
   "Reconnect" button replaces the stored token end-to-end.
3. If many users on the same provider → the OAuth app's credentials
   were rotated or revoked. Generate fresh client credentials with the
   provider, update `OAUTH_<PROVIDER>_CLIENT_SECRET`, redeploy.
