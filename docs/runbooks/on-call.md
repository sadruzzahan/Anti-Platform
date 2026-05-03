# On-Call Rotation

## Schedule

- Primary on-call rotates **weekly**, Mon 09:00 UTC handover.
- Secondary on-call shadows for the first 4 weeks of joining.
- Pager: PagerDuty schedule `anti-platform-primary` /
  `anti-platform-secondary`. Source of truth is the PD UI; grep this
  file's "Schedule" header if PD ever moves.

## Severities

| Sev | Definition | Page | Public ack | Resolve target |
|---|---|---|---|---|
| **SEV-1** | Customer-impacting outage; revenue at risk; PII/security incident | Yes, immediate | Status page within 15 min | < 1 h |
| **SEV-2** | Significant degradation, partial outage, or single-customer payout failure | Yes, business hours otherwise next day | Status page within 1 h | < 4 h |
| **SEV-3** | Minor / cosmetic; no revenue impact | No | None | Next business day |

## First responder duties

1. **Acknowledge** the page in PagerDuty within 5 min.
2. **Open** an incident channel: `#inc-YYYYMMDD-<short-title>`.
3. **Assess** severity using the table above. If unsure, treat as one
   sev higher than your gut says.
4. **Communicate**:
   - SEV-1/2: post a status-page incident immediately, even if you don't
     have a root cause yet ("We are investigating reports of …").
   - Update the channel every 15 min for SEV-1, every hour for SEV-2.
5. **Mitigate first, root-cause second.** A rollback is always the
   correct first move if the bad release is < 1 h old. See
   `incident-response.md` for the rollback procedure.
6. **Close out:** post-mortem within 5 business days for any SEV-1 or
   any SEV-2 that exceeded its resolve target.

## Escalation

- 30 min without progress on SEV-1 → page secondary.
- 60 min without progress on SEV-1 → page on-call lead.
- Customer data exposed → immediately notify legal + security lead in
  parallel with mitigation. Do not wait for root cause.

## Common runbooks at-a-glance

| Symptom | Runbook |
|---|---|
| `/api/readyz` returning 503 | `incident-response.md` § "Readiness failing" |
| Database corruption / data loss | `db-restore.md` |
| Wallet payouts stuck or duplicated | `payouts-incident.md` |
| Vault OAuth provider down | `oauth-outage.md` |
| Suspected PII exposure | `pii-leak.md` |

## Tools

- **Status page**: `status.anti-platform.example`
- **Sentry**: `https://sentry.io/organizations/anti-platform/`
- **Logs**: configured log aggregator (see `LOG_DESTINATION_URL` secret)
- **Deploys**: Replit deploy console + `release.json` SHA
- **Rollback**: Replit deploy → "Promote previous release"
