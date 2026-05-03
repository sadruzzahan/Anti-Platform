# PII Leak Runbook

> Suspected PII exposure is a **SEV-1, always.** Page security lead and
> legal in parallel with the steps below.

## What counts as PII for us

- Email addresses
- Display names
- Vault contents (any platform data we've ingested for the user)
- Wallet balances or payout-method details
- IP addresses tied to a user id
- OAuth tokens (treated as PII because they grant access to PII)

## First 15 minutes

1. **Confirm the leak.** Is the exposure live right now, or only in a
   historical artifact (logs, backups, error reports)?
2. **Stop the bleeding** — pick the relevant action:
   - Public endpoint leaking data → take the route offline (feature
     flag or hot-fix → rollback).
   - Secret committed to git → rotate the secret immediately, regardless
     of whether anyone has fetched it.
   - Token exposed in logs → revoke the token, force the user to
     reconnect (`UPDATE vault_connections SET token_revoked_at = now()
     WHERE id = ...`).
3. **Page** security lead + legal lead. Use the
   `#inc-pii-YYYYMMDD-<title>` channel.
4. **Preserve evidence.** Do not delete logs or DB rows. Take a
   read-only snapshot before any cleanup that touches data.

## Investigation

- Pull access logs for the affected route from the log aggregator.
- Identify: who made the request? when? what records were returned?
- For each affected user, build a list with: user id, email, what data
  was exposed, when.

## Notification

Legal owns the notification timeline (jurisdiction-dependent).
Engineering's job is to give legal a complete affected-users list within
24 h of confirmation.

Default templates live in `docs/runbooks/templates/`. Do not improvise
the wording — coordinate with legal first.

## Recovery

1. Patch the underlying bug; CI must include a regression test.
2. If tokens were exposed: every affected user must be force-reconnected.
3. If passwords/secrets were exposed: rotate every dependent credential.
4. Post-mortem within 5 business days. Include:
   - Root cause
   - Detection delay (when it started → when we noticed)
   - Notification timeline
   - Prevention plan with named owners

## Common scenarios

| Leak | Immediate action |
|---|---|
| Stack trace with a user email shipped to Sentry | Configure Sentry's `beforeSend` to scrub; redeploy |
| OAuth token logged via `req.body` | Add the field to pino's `redact` list; redeploy; revoke any token that hit logs |
| `/api/users/:id` returning another user's data | Roll back; add an integration test that asserts the auth-scoped query before re-enabling |
| Backup taken without encryption | Delete the unencrypted backup; verify backup pipeline now encrypts; document in post-mortem |
