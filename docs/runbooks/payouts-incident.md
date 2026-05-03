# Payouts Incident Runbook

For symptoms involving the wallet / payout flow: stuck transfers,
duplicated payouts, mismatched balances.

## Quick triage

| Symptom | First check |
|---|---|
| Customer reports "I requested a payout, nothing happened" | `wallet_transactions` for that user — does the row exist? Is `status = "pending"` for > 1 h? |
| Customer reports duplicate payout | Check `wallet_transactions` for two rows with the same `idempotency_key` |
| Stripe dashboard shows transfers we don't have rows for | Reconciliation drift — see § Reconciliation |
| `/api/wallet/balance` returns 500 | Likely Stripe API outage; check `status.stripe.com` |

## STOP-the-bleeding actions

If you suspect duplicate payouts are being created **right now**:

1. **Disable the payout endpoint** by flipping the `payouts.enabled`
   feature flag to `false`. The `/api/wallet/payouts` route reads this
   on every call and returns 503 when disabled.
2. **Verify** with `curl -X POST .../api/wallet/payouts` — must 503.
3. **Communicate** to status page: "Payouts paused while we investigate
   a discrepancy. Existing balances are safe."

## Investigation queries

```sql
-- All payouts in the last hour
SELECT id, user_id, amount_cents, status, stripe_transfer_id, idempotency_key, created_at
FROM wallet_transactions
WHERE type = 'payout' AND created_at > now() - interval '1 hour'
ORDER BY created_at DESC;

-- Duplicate idempotency keys (should be empty)
SELECT idempotency_key, count(*)
FROM wallet_transactions
GROUP BY idempotency_key
HAVING count(*) > 1;

-- Drift: rows with status=pending older than 30 min
SELECT id, user_id, amount_cents, stripe_transfer_id, created_at
FROM wallet_transactions
WHERE status = 'pending' AND created_at < now() - interval '30 minutes';
```

## Reconciliation

If the Stripe dashboard and `wallet_transactions` disagree:

1. Pull the Stripe transfer list for the disputed window via the Stripe
   CLI: `stripe transfers list --created.gte $UNIX_TS`.
2. Diff against `SELECT stripe_transfer_id FROM wallet_transactions
   WHERE created_at > <ts>`.
3. **Never** create or delete rows by hand. Either:
   - Replay the missing webhook (`stripe events resend evt_xxx`), or
   - Open a SEV-2 and pair with on-call lead before any DB write.

## Refund a duplicate payout

1. Stripe dashboard → Transfers → find the duplicate → "Reverse".
2. Insert a reversal row in `wallet_transactions` with the original
   `idempotency_key + ":reversal"` to keep the journal complete.
3. Notify the customer via email; copy support@.

## Recovery

Once the underlying bug is fixed and deployed:

1. Re-enable `payouts.enabled = true`.
2. Run `pnpm smoke:prod` and confirm `/api/wallet/payouts` smoke check
   passes (when added — Task #14).
3. Status page → resolved.
